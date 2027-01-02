const { execFileSync } = require('child_process');
const wrap = 'mcp__ccd_turn__wrap_up', start = 'mcp__ccd_session__start_session';
const ask = labels => ({ questions: [{ question: '어느 것으로 할까요?', options: labels.map(label => ({ label, description: '' })) }] });
const cases = [
  ['deny', wrap, { recap: '끝', ask: '어떻게 할까요?', actions: [{ label: '고쳐 줘' }] }], ['deny', wrap, { recap: '끝', actions: [{ action: 'archive' }] }],
  ['deny', wrap, { recap: '끝', ask: '이어서 할까요?', steps: [{ text: '다음' }] }], ['deny', wrap, { recap: '끝', ask: '할까요?', blocked: false }],
  ['ok', wrap, { recap: '끝' }], ['ok', wrap, { recap: '끝', actions: [] }], ['ok', wrap, { recap: '막힘', ask: '로그인하셨나요?', actions: [{ label: '했어요' }], blocked: true }],
  ['deny', wrap, { recap: '아직 지우지 않았습니다. 어떻게 뺄지 답을 기다립니다.', blocked: true }], ['deny', wrap, { recap: '확인함', ask: '어느 쪽으로 할까요?', blocked: true }],
  ['ok', wrap, { recap: '푸시가 막혔습니다.', ask: 'GitHub에 로그인해 주실까요?', blocked: true }], ['ok', wrap, { recap: '영구 삭제는 허락이 필요합니다.', ask: '원본을 영구 삭제할까요?', blocked: true }],
  ['ok', wrap, { recap: '1번으로 골라 끝까지 했고 푸시만 로그인에서 막혔습니다.', ask: '로그인하셨나요?', blocked: true }], ['ok', wrap, { recap: '색을 고르는 창을 고쳤습니다.' }],
  ['deny', wrap, { recap: '확인함', ask: '1번과 2번 중 무엇을 원하시나요?', blocked: true }], ['deny', wrap, { recap: '1번을 권합니다.', ask: '이대로 진행해도 괜찮으세요?', blocked: true }],
  ['deny', wrap, { recap: '확인함', ask: '선택해 주세요', blocked: true }], ['deny', wrap, { recap: '확인함', steps: [{ text: '어느 쪽으로 할까요?' }], blocked: true }],
  ['deny', wrap, { recap: '로그인 화면을 만들었습니다.', ask: '1번과 2번 중 어느 쪽으로 할까요?', blocked: true }], ['ok', wrap, { recap: '훅이 답을 기다리지 않게 고쳤습니다.' }],
  ['ok', wrap, { recap: '푸시가 막혔습니다.', ask: '2번 창에 비밀번호를 입력해 주시겠어요?', blocked: true }], ['ok', wrap, { recap: '로그인 창이 떠 있습니다.', ask: '회사 계정을 선택해 주세요', blocked: true }],
  ['ok', 'AskUserQuestion', { questions: [{ question: 'GitHub에 로그인하셨나요?', options: [{ label: '했어요' }, { label: '아직' }] }] }],
  ['deny', wrap, { recap: '1번을 권합니다. 어느 쪽으로 할까요?' }], ['deny', wrap, { recap: '답을 기다립니다.' }],
  ['deny', 'AskUserQuestion', { questions: [{ question: '1번처럼 바꿀까요, 2번처럼 없앨까요?', options: [] }] }], ['deny', 'AskUserQuestion', { questions: [{ question: '방법', options: [{ label: '1번', description: '가장 안전해서 권합니다' }] }] }],
  ['deny', start, { initiation: 'own_initiative', title: 'a', prompt: 'b' }], ['ok', start, { initiation: 'user_asked', title: 'a', prompt: 'b' }], ['ok', start, { initiation: 'offer', title: 'a' }], ['ok', start, { proposal_id: 'x' }],
  ['deny', 'AskUserQuestion', ask(['A (Recommended)', 'B'])], ['deny', 'AskUserQuestion', ask(['A (추천)', 'B'])], ['deny', 'AskUserQuestion', ask(['A', 'B'])],
  ['deny', 'SuggestSkills', { keywords: ['a'], trigger: 'proactive' }], ['ok', 'SuggestSkills', { keywords: ['a'], trigger: 'user_asked' }],
  ['deny', 'SuggestPluginInstall', { trigger: 'proactive' }], ['ok', 'Bash', { command: 'echo 추천' }],
];
let wrong = 0;
for (const [want, tool_name, tool_input] of cases) {
  const out = execFileSync('node', [__dirname + '/no-recommend-cards.js'], { input: JSON.stringify({ tool_name, tool_input }) }).toString();
  const got = out.includes('"deny"') ? 'deny' : 'ok';
  if (got !== want) { wrong++; console.log(`WRONG want ${want} got ${got}: ${tool_name} ${JSON.stringify(tool_input)}`); }
}
console.log(`${cases.length - wrong}/${cases.length}`);
process.exitCode = wrong ? 1 : 0;
