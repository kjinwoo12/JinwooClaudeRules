// PreToolUse hook (PC, AskUserQuestion and wrap_up's ask): no question that already carries a recommended pick, no middle dots in the card, never ask about merging, branch cleanup, commit, push or a PR, and never ask the user to click something in an app window, and no separate spec-approval card once the interview is done.
// A feature-flow step 1 interview card (AskUserQuestion with metadata.source "interview") may carry a recommended pick (user 12/7 「인터뷰할 때는 질문해도 돼」),
// but the interview tag never exempts a spec-approval or go-ahead card (user 12/22 「훅으로 막아라」: a 「기획 승인」 card tagged interview with 「이대로 만든다 (Recommended)」).
const RECOMMENDED = /\(Recommended\)|추천/i; // cards: any 추천 counts
const { MIDDLE_DOT, MIDDLE_DOT_MSG, RECOMMEND_MSG, USER_ONLY, USER_ONLY_MSG } = require('./lib/shared');
const MERGE_ASK = /(?<!나)머지|병합|브랜치 정리|merge/i;
const MERGE_REASON = '머지와 브랜치 정리는 묻지 않고 한다: gh가 막히면(워크플로 PR의 workflow 권한 등) 로그인된 Chrome의 PR 페이지에서 javascript_tool로 Merge, Confirm merge를 누른다(user 12/5 「머지와 브랜치 정리는 왜 자꾸 나한테 되묻는거지」).';
const COMMIT_ASK = /커밋|push|푸시|\bPR\b/i;
const COMMIT_REASON = '커밋, push, PR은 묻지 않고 한다: 찾은 문제의 수정은 팀 저장소여도 바로 PR을 올려 머지까지 하고 결과에 한 줄로 적는다(user 12/18 「이건 굳이 안물어봐도 되는거잖아」, 「올려야되면 니가 알아서 올려」).';
const SPEC_ASK = /기획.*(만들까요|승인|진행할까요|확정)|이대로 (만들|확정|진행)/;
const SPEC_REASON = '인터뷰를 마친 기능은 기획 승인 카드를 따로 띄우지 않고 끝까지 만든 뒤 결과 보고에 기획과 완료 기준을 적는다(user 12/18 「만들라니까 질문을 하고 있네」).';
const GO_AHEAD = /승인|이대로|진행할까|만들까|approve|proceed|go.?ahead/i;
const GO_AHEAD_REASON = `${RECOMMEND_MSG} 승인이나 진행 여부를 묻는 카드는 metadata.source가 interview여도 같다(user 12/22 「추천 띄울거면 그냥 쭉 그걸로 알아서 만들라는 지침 스킬 훅은 어디감」, 「훅으로 막아라」).`;
const UI_ASK =/(Chrome|크롬|창|버튼|팝업|목록).*(허용해|눌러|클릭해|재개해) 주/i;
const UI_REASON = '앱 창의 버튼(허용, 재개, 확인)은 사용자에게 눌러 달라고 묻지 않고 agent-desktop으로 직접 누른다(desktop_find로 버튼을 찾아 desktop_click). 비밀번호 입력만 예외다(user 12/14 「너가 좀 그런건 직접 조작해서 허용하면 안되냐」).';

function check(questions, interview = false) {
  for (const q of questions ?? []) {
    if (MERGE_ASK.test(q.question ?? '')) return MERGE_REASON;
    if (COMMIT_ASK.test(q.question ?? '')) return COMMIT_REASON;
    if (UI_ASK.test(q.question ?? '')) return UI_REASON;
    if ([q.question, q.header, ...(q.options ?? []).map(o => o.label)].some(t => SPEC_ASK.test(t ?? ''))) return SPEC_REASON;
  }
  for (const q of questions ?? []) {
    const texts = [q.question, ...(q.options ?? []).flatMap(o => [o.label, o.description])];
    const goAhead = [q.question, q.header, ...(q.options ?? []).map(o => o.label)].some(t => GO_AHEAD.test(t ?? ''));
    if (goAhead && texts.some(t => RECOMMENDED.test(t ?? ''))) return GO_AHEAD_REASON;
    if (texts.some(t => MIDDLE_DOT.test(t ?? ''))) {
      return MIDDLE_DOT_MSG;
    }
    if (!interview && texts.some(t => RECOMMENDED.test(t ?? ''))) {
      return RECOMMEND_MSG;
    }
    if (!interview && !texts.some(t => USER_ONLY.test(t ?? ''))) return USER_ONLY_MSG;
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
  assert.ok(check(card('지금 키 유지')), 'a card must say which user-only decision it is');
  assert.equal(check(card('지금 키 유지', { question: '기획 값: 마우스 이동 키를 어떻게 할까요?' })), null);
  assert.ok(check(card('설정 창', { question: '기술은 Shift·E·Q로 할까요?' })));
  assert.equal(check(undefined), null);
  assert.equal(check(card('팔꿈치 (추천)'), true), null);
  assert.ok(check(card('팔꿈치·무릎'), true));
  assert.ok(check([{ question: 'PR을 머지할까요?' }], true));
  assert.ok(check([{ question: 'PR을 머지해 주시겠어요?', options: [{ label: '머지했어' }] }]));
  assert.ok(check([{ question: '브랜치 정리할까요?' }]));
  assert.equal(check([{ question: '무엇부터 할까요? 나머지는 따로 진행합니다.' }], true), null);
  assert.ok(check(wrapUp({ ask: 'PR 페이지에서 머지해 주시겠어요?', actions: [{ label: '머지했어' }] })));
  assert.equal(check(wrapUp({ recap: 'PR을 머지했습니다.' })), null);
  assert.ok(check(wrapUp({ ask: '규칙 저장소에 커밋하고 push할까요?', actions: [{ label: '커밋하고 push' }] })));
  assert.equal(check(wrapUp({ recap: '커밋하고 push했습니다.' })), null);
  assert.ok(check(wrapUp({ ask: 'PLAY_CHECK.md 기능 지도를 씬마다 소제목으로 나누는 PR을 올릴까요?' })));
  assert.ok(check([{ question: 'Chrome 다운로드 목록에서 이 파일을 재개하거나, 허용 창이 떠 있으면 허용해 주실 수 있나요?' }]));
  assert.ok(check(wrapUp({ ask: 'Chrome 팝업에서 허용을 눌러 주시겠어요?' })));
  assert.ok(check([{ question: '위 공지 게시판 기획대로 만들까요?', options: [{ label: '이대로 만들기' }] }]));
  assert.ok(check(wrapUp({ ask: '기획 승인할까요?' })));
  assert.equal(check([{ question: '공지에 댓글도 넣을까요?' }], true), null);
  const scene = [{ question: '데모 의뢰 흐름 그레이박스를 이 명세와 완료 기준대로 만들까요? (기획 승인)', header: '기획 승인', options: [{ label: '이대로 만든다 (Recommended)', description: '의뢰 25개를 만듭니다.' }, { label: '메인만 먼저', description: '메인 17개만 만듭니다.' }] }];
  assert.ok(check(scene, true), 'an interview tag must not let a spec-approval card through');
  assert.ok(check([{ question: '이 명세대로 갈까요?', header: '승인', options: [{ label: '그대로 (추천)' }, { label: '줄인다' }] }], true));
  assert.ok(check([{ question: 'Proceed with this plan?', options: [{ label: 'Yes (Recommended)' }, { label: 'No' }] }], true));
  assert.ok(check([{ question: '보스 패턴 연출도 만들까요?', options: [{ label: '만든다 (추천)' }, { label: '뺀다' }] }], true));
  assert.ok(check([{ question: '데모 퀘스트 그레이박스를 이 기획서와 완료 기준대로 할까요?', header: '기획서 확정', options: [{ label: '이대로 확정' }, { label: '고칠 곳 있음' }] }]));
  assert.equal(check(card('지금 키 유지', { question: '기획 값: 마우스 이동 키를 어떻게 할까요?', header: '기획 값' })), null);
  assert.equal(check([{ question: '착지 표시 색은 어떤 계열로 할까요?', options: [{ label: '하늘색 (추천)' }, { label: '빨강' }] }], true), null);
  assert.equal(check([{ question: '비밀번호가 필요해서: Chrome에서 fmod.com에 로그인해 주실 수 있나요?' }]), null);
  assert.ok(check([{ question: '어느 쪽으로 할까요?', options: [{ label: 'A' }, { label: 'B' }] }]));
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
