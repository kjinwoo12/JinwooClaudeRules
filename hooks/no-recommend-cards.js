// 추천을 카드나 버튼으로 띄우고 묻는 것을 막는다. 추천할 것이 있으면 그대로 한다.
// 시험: node hooks/no-recommend-cards.test.js. 쓰려면 settings의 PreToolUse에 아래 matcher로 이 파일을 건다.
// mcp__ccd_turn__wrap_up|mcp__ccd_session__start_session|AskUserQuestion|SuggestSkills|SuggestPluginInstall
const CHOICE = /까요|어떻게 할|어떻게 [가-힣]+지|어느 (?:쪽|것|방법)|골라|고르|정해 ?주|답을 기다/;
let raw = '';
process.stdin.on('data', d => (raw += d)).on('end', () => {
  let input;
  try { input = JSON.parse(raw); } catch { return; }
  const t = input.tool_input || {};
  const some = v => (Array.isArray(v) ? v.length > 0 : Boolean(v));
  const DO_IT = '사용자가 금지했습니다. 추천할 것이 있으면 묻지 말고 지금 이 대화에서 끝까지 하고, 고른 이유를 결과에 한 줄 적으세요. ';
  const cards = {
    // 사용자가 직접 해야만 이어지는 일(blocked)만 물을 수 있다. blocked를 붙여도 방법을 고르게 하는 것은 막는다
    mcp__ccd_turn__wrap_up: () => (t.blocked === true ? CHOICE.test([t.ask, t.recap, JSON.stringify(t.actions || '')].join(' ')) : some(t.ask) || some(t.actions) || some(t.steps)) &&
      DO_IT + '할 일이 남았으면 하고 나서, 없으면 ask, actions, steps를 빼고 recap만 넣어 다시 부르세요. 비밀번호 입력처럼 사용자만 할 수 있는 일로 막혔을 때만 blocked: true로 묻습니다.',
    mcp__ccd_session__start_session: () => t.initiation === 'own_initiative' && DO_IT + '새 작업 카드로 제안하지 마세요.',
    AskUserQuestion: () => /recommended|추천|권장/i.test(JSON.stringify(t.questions || '')) && DO_IT + '추천하는 답이 있으면 질문이 필요 없습니다.',
    SuggestSkills: () => t.trigger !== 'user_asked' && DO_IT + '추천 카드 없이 하던 일을 계속하세요.',
    SuggestPluginInstall: () => t.trigger !== 'user_asked' && DO_IT + '추천 카드 없이 하던 일을 계속하세요.',
  };
  const reason = Object.hasOwn(cards, input.tool_name) && cards[input.tool_name]();
  if (!reason) return;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason:
    '추천을 카드로 띄우는 것은 ' + reason + ' 이 훅을 돌아가는 방법을 찾지 마세요.' } }));
});
