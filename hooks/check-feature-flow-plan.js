// PreToolUse hook (PC, mcp__ccd_turn__update_plan): once dev:feature-flow is read in the session,
// a new task's list (scope first_task or new_task) must keep step 1 (인터뷰) instead of jumping to design or build
// (user 11/29 「인터뷰는 어디갔냐」). Continuation lists are free: the interview may already be done, or the work is not a feature.
const fs = require('fs');

// True only when a tool call read the skill file (Read, or cat/Get-Content in a shell). The system prompt's link to it,
// and edits whose text merely mentions the path, do not count.
const SKILL = /feature-flow[\\/]+SKILL\.md/;
const SHELL_READ = /(^|[\n;&|(]\s*)(cat|head|tail|sed|less|type|Get-Content|gc)\s[^|;&\n]*feature-flow[\\/]+SKILL\.md/;
function readFeatureFlow(transcript) {
  return transcript.split('\n').some(line => {
    let entry;
    try { entry = JSON.parse(line); } catch { return false; }
    const content = entry?.message?.content;
    return Array.isArray(content) && content.some(c => c?.type === 'tool_use' &&
      (c.name === 'Read' ? SKILL.test(c.input?.file_path ?? '') : SHELL_READ.test(c.input?.command ?? '')));
  });
}

function check(toolInput, transcript) {
  const items = toolInput?.items;
  if (!Array.isArray(items) || toolInput.scope === 'continuation' || !readFeatureFlow(transcript)) return null;
  if (items.some(i => /인터뷰/.test(i.content ?? ''))) return null;
  return 'dev:feature-flow를 읽은 작업이다. 할 일 목록에 1단계 인터뷰(brainstorming 질문)를 넣고 단계 번호를 붙인다. 인터뷰를 건너뛰고 설계나 구현으로 가지 않는다(user 11/29 「인터뷰는 어디갔냐」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const toolUse = (name, input) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
  const read = toolUse('Bash', { command: 'cat plugins/dev/skills/feature-flow/SKILL.md' });
  const winRead = toolUse('Read', { file_path: 'F:\\rules\\plugins\\dev\\skills\\feature-flow\\SKILL.md' });
  const linkOnly = [
    JSON.stringify({ type: 'system', content: 'see [dev:feature-flow](../plugins/dev/skills/feature-flow/SKILL.md)' }),
    JSON.stringify({ type: 'user', message: { content: [{ type: 'text', text: '../plugins/dev/skills/feature-flow/SKILL.md' }] } }),
    toolUse('Read', { file_path: 'hooks/check-git.js' }),
    toolUse('Edit', { file_path: 'hooks/x.js', new_string: "cat plugins/dev/skills/feature-flow/SKILL.md" }),
    toolUse('Bash', { command: "python - <<'EOF'\n  read = 'cat plugins/dev/skills/feature-flow/SKILL.md'\nEOF" }),
  ].join('\n');
  assert.ok(check({ items: [{ content: '설계 확정' }, { content: '구현' }], scope: 'first_task' }, read));
  assert.equal(check({ items: [{ content: 'hook 만들기' }], scope: 'continuation' }, read), null);
  assert.equal(check({ items: [{ content: '1 인터뷰: 질문' }, { content: '구현' }] }, read), null);
  assert.equal(check({ items: [{ content: '구현' }] }, 'no skill read'), null);
  assert.equal(check({ advance: true }, read), null);
  assert.ok(check({ items: [{ content: '구현' }], scope: 'new_task' }, winRead));
  assert.ok(check({ items: [{ content: '구현' }] }, toolUse('Bash', { command: 'cd rules && cat plugins/dev/skills/feature-flow/SKILL.md' })));
  assert.equal(check({ items: [{ content: '회의록 정리' }], scope: 'first_task' }, linkOnly), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  let transcript = '';
  try { transcript = fs.readFileSync(data.transcript_path, 'utf8'); } catch {}
  const reason = check(data.tool_input, transcript);
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }));
  }
});
