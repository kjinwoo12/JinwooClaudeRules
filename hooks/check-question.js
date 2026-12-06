// PreToolUse hook (PC, AskUserQuestion and wrap_up's ask): no question that already carries a recommended pick, no middle dots in the card, and never ask about merging or branch cleanup.
// A feature-flow step 1 interview card (AskUserQuestion with metadata.source "interview") may carry a recommended pick (user 12/7 「인터뷰할 때는 질문해도 돼」).
const RECOMMENDED = /\(Recommended\)|추천/i;
const MIDDLE_DOT = /[·ㆍ・]/;
const MERGE_ASK = /머지|병합|브랜치 정리|merge/i;
const MERGE_REASON = '머지와 브랜치 정리는 묻지 않고 한다: gh가 막히면(워크플로 PR의 workflow 권한 등) 로그인된 Chrome의 PR 페이지에서 javascript_tool로 Merge, Confirm merge를 누른다(user 12/5 「머지와 브랜치 정리는 왜 자꾸 나한테 되묻는거지」).';

function check(questions, interview = false) {
  for (const q of questions ?? []) {
    if (MERGE_ASK.test(q.question ?? '')) return MERGE_REASON;
  }
  for (const q of questions ?? []) {
    const texts = [q.question, ...(q.options ?? []).flatMap(o => [o.label, o.description])];
    if (texts.some(t => MIDDLE_DOT.test(t ?? ''))) {
      return '가운뎃점을 쓰지 않는다(쉼표나 「와」로 쓴다).';
    }
    if (!interview && texts.some(t => RECOMMENDED.test(t ?? ''))) {
      return '추천안이 있는 질문은 하지 않는다: 추천안으로 정하고 끝까지 만든 뒤, 고른 것과 이유를 결과 보고(PR이면 「기획 확인 필요」)에 한 줄로 적는다(user 12/6 「추천이면 추천대로 알아서 끝까지 만들면 안되냐」).';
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
  assert.ok(check(card('설정 창에 넣는다 (Recommended)')));
  assert.ok(check(card('설정 창', { question: '추천은 A인데 어떻게 할까요?' })));
  assert.equal(check(card('지금 키 유지')), null);
  assert.ok(check(card('설정 창', { question: '기술은 Shift·E·Q로 할까요?' })));
  assert.equal(check(undefined), null);
  assert.equal(check(card('팔꿈치 (추천)'), true), null);
  assert.ok(check(card('팔꿈치·무릎'), true));
  assert.ok(check([{ question: 'PR을 머지할까요?' }], true));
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
  const reason = tool?.endsWith('wrap_up') ? check(wrapUp(args)) : check(args?.questions, args?.metadata?.source === 'interview');
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }));
  }
});
