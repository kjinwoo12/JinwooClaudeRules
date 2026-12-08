// PC Stop and SubagentStop hook: a final reply or subagent report must not hand leftover work to the user, the parent, or a later turn.
// Blocks a stop whose last message lists work left undone instead of doing it (user 12/8 「일 남겨두는 일이 너무 빈번한데 남은 일이 있으면 끝내라고」),
// or that ends by asking the user to send another message before work goes on (user 12/8 「중간에 멈추고 그지랄하지 말라고 했지」).
const fs = require('fs');

const LEFTOVER = /(남은 (일|것|작업|항목)|남아 있(어요|습니다|는)|못 했|하지 못했|손대지 않았|넣지 않았|반영하지 않았|확인해 주세요|(보내|말씀해|알려|요청해|입력해) ?주시면|다시 (요청|보내)해? ?주세요|확인이 필요|봐 주세요|원하시면|필요하면 .{0,20}(할게요|하겠습니다|하세요)|추후|나중에 .{0,10}(할|하겠|해야)|후속 (작업|과제)|(하|보|확인하|돌리|고치|옮기|넣|건드리|대조하|만들|렌더링하|렌더하|렌더링해 보|렌더해 보)지(는|도)? (않았|못했)|이 순서는 고치지|(did not|didn't) (re-?render|render|re-?view|re-?check|check|run|view|look|fix|add|do)|not done|left (it|this|that|these|them) (alone|as is))/i;
const NONE_LEFT = /남은 (일|것|작업|항목)(은|이)? (없|모두 끝)/;

function lastAssistantText(transcript) {
  const lines = transcript.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry;
    try { entry = JSON.parse(lines[i]); } catch { continue; }
    if (entry?.type !== 'assistant') continue;
    const text = (entry.message?.content ?? []).map(c =>
      c?.type === 'text' ? c.text : c?.type === 'tool_use' && /handback/i.test(c.name) ? JSON.stringify(c.input) : '').filter(Boolean).join('\n');
    if (text) return text;
  }
  return '';
}

function check(text) {
  const rest = text.replace(/「[^」]*」/g, '').replace(new RegExp(NONE_LEFT.source, 'g'), '');
  const hit = rest.match(LEFTOVER);
  if (!hit) return null;
  return `최종 답에 남은 일(「${hit[0]}」)이 있다. 보고로 넘기지 말고 지금 끝까지 처리한 뒤 다시 보고한다. 사용자만 정할 수 있는 결정이면 결정 카드로 묻는다(user 12/8 「남은 일이 있으면 끝내라고」).`;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const line = text => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  assert.ok(check('덱은 고쳤어요. 남은 일: 3장 슬라이드 정리.'));
  assert.ok(check('넘치는 내용은 넣지 않았습니다.'));
  assert.ok(check('렌더 결과를 한 번 확인해 주세요.'));
  assert.ok(check('원하시면 나머지 장도 고칠게요.'));
  assert.ok(check('그림 두 장은 추후 넣겠습니다.'));
  assert.ok(check('I did not re-render the whole deck after the edits.'));
  assert.ok(check('I left this alone because the task was a render check.'));
  assert.ok(check('나머지 슬라이드는 다시 보지 않았음.'));
  assert.ok(check('시트 이미지를 다시 만들어 눈으로 보지는 않았다.'));
  assert.ok(check('작아서 세부까지는 보지 못했습니다.'));
  assert.ok(check('이 둘은 고치지 않았습니다.'));
  assert.ok(check('수정 후 덱 전체를 한 번에 다시 렌더링해 보지는 않았습니다.'));
  assert.ok(check('I did not re-view slides 1-45.'));
  assert.ok(check('"언리얼도 시작해"라고 한 번만 보내 주시면 바로 띄우겠습니다.'));
  assert.ok(check('어느 파일을 보셨는지 알려 주시면 확인하겠습니다.'));
  assert.ok(check('이 수정 뒤에는 다시 렌더링하지 않았고 치환만 확인했습니다.'));
  assert.equal(check('「보내 주시면」 같은 말로 끝나면 막는 검사를 넣었습니다.'), null);
  assert.equal(check('넘치지 않았고 잘리지 않았습니다.'), null);
  assert.equal(check('No changes needed. I rendered all 31 slides.'), null);
  assert.equal(lastAssistantText(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'SubagentHandback', input: { report: 'not done' } }] } })), '{"report":"not done"}');
  assert.equal(check('모든 덱을 고치고 렌더로 확인했어요. 남은 일은 없어요.'), null);
  assert.equal(check('DB 01장 정답 코드를 고치고 푸시했어요.'), null);
  assert.equal(lastAssistantText([line('앞'), JSON.stringify({ type: 'user' }), line('뒤')].join('\n')), '뒤');
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  if (data.stop_hook_active) return;
  let transcript = '';
  try { transcript = fs.readFileSync(data.agent_transcript_path || data.transcript_path, 'utf8'); } catch {}
  const reason = check(lastAssistantText(transcript));
  if (reason) console.log(JSON.stringify({ decision: 'block', reason }));
});
