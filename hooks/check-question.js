// PreToolUse hook (PC, AskUserQuestion and wrap_up's ask): no question whose recommended option is "keep what exists now", no middle dots in the card, and never ask about merging or branch cleanup.
const KEEP = /유지|그대로|지금대로|현행/;
const RECOMMENDED = /\(Recommended\)|추천/i;
const MIDDLE_DOT = /[·ㆍ・]/;
const MERGE_ASK = /머지|병합|브랜치 정리|merge/i;
const MERGE_REASON = '머지와 브랜치 정리는 묻지 않고 한다: gh가 막히면(워크플로 PR의 workflow 권한 등) 로그인된 Chrome의 PR 페이지에서 javascript_tool로 Merge, Confirm merge를 누른다(user 12/5 「머지와 브랜치 정리는 왜 자꾸 나한테 되묻는거지」).';

function check(questions) {
  for (const q of questions ?? []) {
    if (MERGE_ASK.test(q.question ?? '')) return MERGE_REASON;
  }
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

// wrap_up's ask and reply buttons as one question card; no ask means nothing to check.
function wrapUp(args) {
  return args?.ask ? [{ question: args.ask, options: (args.actions ?? []).map(a => ({ label: a.label })) }] : [];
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
  assert.ok(check([{ question: 'PR을 머지해 주시겠어요?', options: [{ label: '머지했어' }] }]));
  assert.ok(check([{ question: '브랜치 정리할까요?' }]));
  assert.ok(check(wrapUp({ ask: 'PR 페이지에서 머지해 주시겠어요?', actions: [{ label: '머지했어' }] })));
  assert.equal(check(wrapUp({ recap: 'PR을 머지했습니다.' })), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const { tool_name: tool, tool_input: args } = JSON.parse(input);
  const reason = check(tool?.endsWith('wrap_up') ? wrapUp(args) : args?.questions);
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }));
  }
});
