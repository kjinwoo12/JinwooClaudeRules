// Shared by several hooks so each rule has one wording and one pattern.
const fs = require('fs');

const MIDDLE_DOT = /[·ㆍ・]/;
const MIDDLE_DOT_MSG = '가운뎃점(·)은 쓰지 않는다. 쉼표나 와/과로 쓴다.';

const RECOMMENDED = /\(추천\)|\(Recommended\)|추천(합니다|드립니다|은|안은|하는 건)/i;
const RECOMMEND_MSG = '추천안이 있는 질문은 하지 않는다: 추천안으로 정하고 끝까지 만든 뒤, 고른 것과 이유를 결과 보고(PR이면 「기획 확인 필요」)에 한 줄로 적는다(user 12/6 「추천이면 추천대로 알아서 끝까지 만들면 안되냐」).';

// The only things the user decides (general.md 「Decide and do」); a question card must say which one it is.
const USER_ONLY = /(기획 ?값|기획서|느낌|범위|되돌릴 수 없|되돌리기 어려|헛수고|아키텍처|전역 설정|오탐|비밀번호|사용자만)/;
const USER_ONLY_MSG = '사용자에게 묻는 카드는 사용자만 정할 것(정하지 않은 기획 값이나 느낌, 기획서 승인, 범위 추가, 틀리면 헛수고거나 되돌리기 어려운 선택: 아키텍처, 전역 설정, 오탐이라 본 리뷰 지적, 비밀번호) 중 무엇인지 질문에 적는다. 그게 아니면 정해서 끝까지 하고 고른 것과 이유를 결과에 한 줄로 적는다(user 12/6 「추천이면 추천대로 알아서 끝까지 만들면 안되냐」, 12/18 「이건 굳이 안물어봐도 되는거잖아」).';

// Words that show something was tried; a stop passes only when a user-only block and this are on the same line (no-leftover-stop).
const TRIED = /(찾아|검색|열어|읽어|돌려|실행|시도|조회|해 ?봤|써 ?봤|봤지만|봤는데|했지만|했으나|없었|실패|거부)/;

const USER_BLOCK = /(권한|승인이 필요|사용자 결정|결정 카드|로그인이 필요|비밀번호|접근(이)? (안 ?돼|불가|막혀|거부)|거부(됐|되었|당했)|denied|permission|\b40[13]\b|결제가 필요|사용자만)/i;

// A stop the user has to clear: the same line names the block and what was tried.
function userBlocked(raw) {
  return raw.split('\n').some(line => USER_BLOCK.test(line) && TRIED.test(line));
}

// Real user messages so far: per-message caps reset on each one.
function userTurns(transcript) {
  return transcript.split('\n').filter(line => {
    try {
      const e = JSON.parse(line);
      if (e?.type !== 'user') return false;
      const c = e.message?.content;
      return typeof c === 'string' || (Array.isArray(c) && c.some(x => x?.type === 'text'));
    } catch { return false; }
  }).length;
}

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

module.exports = { USER_ONLY, USER_ONLY_MSG, MIDDLE_DOT, MIDDLE_DOT_MSG, RECOMMENDED, RECOMMEND_MSG, TRIED, USER_BLOCK, userBlocked, userTurns, lastAssistantText, runStop };
