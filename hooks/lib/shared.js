// Shared by several hooks so each rule has one wording and one pattern.
const fs = require('fs');

const MIDDLE_DOT = /[·ㆍ・]/;
const MIDDLE_DOT_MSG = '가운뎃점(·)은 쓰지 않는다. 쉼표나 와/과로 쓴다.';

const RECOMMENDED = /\(추천\)|\(Recommended\)|추천(합니다|드립니다|은|안은|하는 건)/i;
const RECOMMEND_MSG = '추천안이 있는 질문은 하지 않는다: 추천안으로 정하고 끝까지 만든 뒤, 고른 것과 이유를 결과 보고(PR이면 「기획 확인 필요」)에 한 줄로 적는다(user 12/6 「추천이면 추천대로 알아서 끝까지 만들면 안되냐」).';

// Words that show something was tried; a stop passes only when a user-only block and this are on the same line (no-leftover-stop).
const TRIED = /(찾아|검색|열어|읽어|돌려|실행|시도|조회|해 ?봤|써 ?봤|봤지만|봤는데|했지만|했으나|없었|실패|거부)/;

function lastAssistantText(transcript, { handback = false } = {}) {
  const lines = transcript.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry;
    try { entry = JSON.parse(lines[i]); } catch { continue; }
    if (entry?.type !== 'assistant') continue;
    const text = (entry.message?.content ?? []).map(c =>
      c?.type === 'text' ? c.text
        : handback && c?.type === 'tool_use' && /handback/i.test(c.name) ? JSON.stringify(c.input) : '')
      .filter(Boolean).join('\n');
    if (text) return text;
  }
  return '';
}

// Runs a Stop hook: reads stdin, skips a second block in a row, blocks with the reason check() returns.
function runStop(check, { subagent = false } = {}) {
  let input = '';
  process.stdin.on('data', chunk => { input += chunk; });
  process.stdin.on('end', () => {
    const data = JSON.parse(input);
    if (data.stop_hook_active) return;
    let transcript = '';
    try { transcript = fs.readFileSync((subagent && data.agent_transcript_path) || data.transcript_path, 'utf8'); } catch {}
    const reason = check(transcript);
    if (reason) console.log(JSON.stringify({ decision: 'block', reason }));
  });
}

module.exports = { MIDDLE_DOT, MIDDLE_DOT_MSG, RECOMMENDED, RECOMMEND_MSG, TRIED, lastAssistantText, runStop };
