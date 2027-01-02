const { execFileSync } = require('child_process');
const wrap = 'mcp__ccd_turn__wrap_up', start = 'mcp__ccd_session__start_session';
const ask = labels => ({ questions: [{ question: '어느 것으로 할까요?', options: labels.map(label => ({ label, description: '' })) }] });
const cases = [
  ['deny', wrap, { recap: '끝', ask: '어떻게 할까요?', actions: [{ label: '고쳐 줘' }] }], ['deny', wrap, { recap: '끝', actions: [{ action: 'archive' }] }],
  ['deny', wrap, { recap: '끝', ask: '이어서 할까요?', steps: [{ text: '다음' }] }], ['deny', wrap, { recap: '끝', ask: '할까요?', blocked: false }],
  ['ok', wrap, { recap: '끝' }], ['ok', wrap, { recap: '끝', actions: [] }], ['ok', wrap, { recap: '막힘', ask: '로그인하셨나요?', actions: [{ label: '했어요' }], blocked: true }],
  ['deny', wrap, { recap: '아직 지우지 않았습니다. 어떻게 뺄지 답을 기다립니다.', blocked: true }], ['deny', wrap, { recap: '확인함', ask: '어느 쪽으로 할까요?', blocked: true }],
  ['deny', start, { initiation: 'own_initiative', title: 'a', prompt: 'b' }], ['ok', start, { initiation: 'user_asked', title: 'a', prompt: 'b' }], ['ok', start, { initiation: 'offer', title: 'a' }], ['ok', start, { proposal_id: 'x' }],
  ['deny', 'AskUserQuestion', ask(['A (Recommended)', 'B'])], ['deny', 'AskUserQuestion', ask(['A (추천)', 'B'])], ['ok', 'AskUserQuestion', ask(['A', 'B'])],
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
