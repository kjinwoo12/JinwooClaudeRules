// PC Stop hook: after the spec's done criteria are approved (feature-flow step 4), steps 5 to 9 run without asking.
// Blocks a stop whose last message asks the user to approve the implementation plan
// (user 11/30 「완료 기준 승인하면 구현 계획부터 결과 확인까지는 오토로 해 왜 자꾸 물어」).
const fs = require('fs');

const PLAN_APPROVAL_ASK = /계획[^.\n]{0,20}승인(하시면|해 주|해주|을 기다|이 필요| 대기)/;

function lastAssistantText(transcript) {
  const lines = transcript.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry;
    try { entry = JSON.parse(lines[i]); } catch { continue; }
    if (entry?.type !== 'assistant') continue;
    const text = (entry.message?.content ?? []).filter(c => c?.type === 'text').map(c => c.text).join('\n');
    if (text) return text;
  }
  return '';
}

function check(text) {
  if (!PLAN_APPROVAL_ASK.test(text)) return null;
  return '구현 계획은 승인을 받지 않는다. 완료 기준(feature-flow 4단계)이 승인됐으면 계획 링크만 알리고 6단계부터 결과 확인까지 묻지 않고 진행한다(user 11/30 「완료 기준 승인하면 구현 계획부터 결과 확인까지는 오토로 해 왜 자꾸 물어」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const line = text => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  assert.ok(check('이 계획을 승인하시면 이슈를 만들고 6단계부터 진행합니다.'));
  assert.ok(check('구현 계획 승인 대기 중입니다.'));
  assert.equal(check('이 기획을 승인하시면 5단계로 넘어갑니다.'), null);
  assert.equal(check('구현 계획을 올렸습니다. 6단계 테스트를 쓰는 중입니다.'), null);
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
  try { transcript = fs.readFileSync(data.transcript_path, 'utf8'); } catch {}
  const reason = check(lastAssistantText(transcript));
  if (reason) console.log(JSON.stringify({ decision: 'block', reason }));
});
