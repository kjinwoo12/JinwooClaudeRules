// PreToolUse hook (PC, Read): a whole-file Read of any text file (docs and code alike) gets an explicit line range, so
// context-mode's PostToolUse keeps it whole (it cuts outputs over 4 KB but never a ranged Read). Images, PDFs, notebooks are left as is.
const LIMIT = 2000;
const BINARY = /\.(png|jpe?g|gif|webp|bmp|ico|pdf|ipynb)$/i;

function update(input) {
  const p = input?.file_path ?? '';
  if (!p || BINARY.test(p) || input.offset != null || input.limit != null) return null;
  return { ...input, offset: 1, limit: LIMIT };
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  assert.deepEqual(update({ file_path: 'F:\\x\\CONTRIBUTING.md' }), { file_path: 'F:\\x\\CONTRIBUTING.md', offset: 1, limit: LIMIT });
  assert.equal(update({ file_path: 'a.md', offset: 10 }), null);
  assert.deepEqual(update({ file_path: 'a.cs' }), { file_path: 'a.cs', offset: 1, limit: LIMIT });
  assert.equal(update({ file_path: 'shot.png' }), null);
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
