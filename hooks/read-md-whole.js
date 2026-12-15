// PreToolUse hook (PC, Read): a whole-file Read of a Markdown doc gets an explicit line range, so context-mode's
// PostToolUse keeps it whole (it cuts outputs over 4 KB but never a ranged Read). Docs like CONTRIBUTING.md must be read in full.
const LIMIT = 2000;

function update(input) {
  const p = input?.file_path ?? '';
  if (!/\.md$/i.test(p) || input.offset != null || input.limit != null) return null;
  return { ...input, offset: 1, limit: LIMIT };
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  assert.deepEqual(update({ file_path: 'F:\\x\\CONTRIBUTING.md' }), { file_path: 'F:\\x\\CONTRIBUTING.md', offset: 1, limit: LIMIT });
  assert.equal(update({ file_path: 'a.md', offset: 10 }), null);
  assert.equal(update({ file_path: 'a.cs' }), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const updatedInput = update(JSON.parse(input).tool_input);
  if (updatedInput) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', updatedInput } }));
  }
});
