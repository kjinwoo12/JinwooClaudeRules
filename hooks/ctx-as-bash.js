// PreToolUse wrapper (PC, context-mode ctx_execute/ctx_batch): runs a Bash hook on the code or commands these tools run,
// so the Bash checks also cover them. Usage: node ctx-as-bash.js <hook.js> [hook args...]
const { spawnSync } = require('child_process');

function asBash(data) {
  const args = data.tool_input ?? {};
  const cmds = Array.isArray(args.commands) ? args.commands.map(c => (typeof c === 'string' ? c : c?.command ?? '')) : [];
  const command = [args.code, ...cmds].filter(Boolean).join('\n');
  return { ...data, tool_name: 'Bash', tool_input: { command } };
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const e = asBash({ tool_name: 'mcp__plugin_context-mode_context-mode__ctx_execute', tool_input: { language: 'shell', code: 'git stash' } });
  assert.deepEqual([e.tool_name, e.tool_input.command], ['Bash', 'git stash']);
  const b = asBash({ tool_input: { commands: ['git status', { label: 'x', command: 'git rebase main' }], queries: ['q'] } });
  assert.equal(b.tool_input.command, 'git status\ngit rebase main');
  const r = spawnSync(process.execPath, [__filename, require('path').join(__dirname, 'check-git.js'), 'ProjectGilRpgClient'],
    { input: JSON.stringify({ tool_name: 'mcp__plugin_context-mode_context-mode__ctx_execute', tool_input: { language: 'shell', code: 'git stash' }, cwd: __dirname }), encoding: 'utf8' });
  assert.match(r.stdout + r.stderr, /stash/);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const [hook, ...rest] = process.argv.slice(2);
  const r = spawnSync(process.execPath, [hook, ...rest], { input: JSON.stringify(asBash(JSON.parse(input))), encoding: 'utf8' });
  process.stdout.write(r.stdout ?? '');
  process.stderr.write(r.stderr ?? '');
  process.exit(r.status ?? 0);
});
