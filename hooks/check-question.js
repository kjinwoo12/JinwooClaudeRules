// PreToolUse hook (PC, AskUserQuestion): no question whose recommended option is "keep what exists now", and no middle dots in the card.
const KEEP = /유지|그대로|지금대로|현행/;
const RECOMMENDED = /\(Recommended\)|추천/i;
const MIDDLE_DOT = /[·ㆍ・]/;

function check(questions) {
  for (const q of questions ?? []) {
    const texts = [q.question, ...(q.options ?? []).flatMap(o => [o.label, o.description])];
    if (texts.some(t => MIDDLE_DOT.test(t ?? ''))) {
      return '가운뎃점을 쓰지 않는다(쉼표나 「와」로 쓴다).';
    }
    const kept = (q.options ?? []).find(o => RECOMMENDED.test(o.label ?? '') && KEEP.test(o.label ?? ''));
    if (kept) {
      return '추천안이 지금 상태 유지인 질문은 하지 않는다. 요청이 바꾸라고 하지 않은 것은 그대로 둔다고 정하고, 가정을 한 줄로 알린 뒤 진행한다(user 11/30 「현재 조작 방식을 설정에서 자유롭게 선택할 수 있게 만드는게 이 이슈의 내용이야」).';
    }
  }
  return null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const card = (label, extra = {}) => [{ question: '마우스 이동 방식의 키를 어떻게 할까요?', options: [{ label, description: '우클릭 이동' }, { label: '좌클릭 이동', description: '평타 키를 새로 정한다' }], ...extra }];
  assert.ok(check(card('지금 키 유지 (Recommended)')));
  assert.ok(check(card('그대로 둔다 (추천)')));
  assert.equal(check(card('설정 창에 넣는다 (Recommended)')), null);
  assert.equal(check(card('지금 키 유지')), null);
  assert.ok(check(card('설정 창', { question: '기술은 Shift·E·Q로 할까요?' })));
  assert.equal(check(undefined), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const reason = check(JSON.parse(input).tool_input?.questions);
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }));
  }
});
