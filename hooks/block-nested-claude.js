// PreToolUse hook (Bash, PowerShell): deny launching the Claude Code CLI (`claude`, `claude -p`, `npx @anthropic-ai/claude-code`)
// from a session to test or delegate. A fresh session is made in the app instead (user 12/19 「클로드가 클로드를 새로 부르면 어떡하냐」,
// 「CLI로 왜 하냐고. 그냥 새 세션을 네가 만들면 되잖아, 여기 앱에서」). Rule text: instructions/general.md 「No nested Claude」.
const LAUNCH = /(?:^|[;&|(\n`{]|\$\(|\b(?:Start-Process|exec|start|call|nohup|timeout\s+\d+)\s+)\s*(?:["']?[\w:.\\/ -]*[\\/])?(?:npx\s+(?:-y\s+)?@anthropic-ai\/claude-code|claude(?:\.exe|\.cmd|\.ps1)?)["']?(?=\s|$|[;&|)])/i;

const launchesClaude = command => LAUNCH.test(command || '');

if (process.argv[2] === '--test') {
  const assert = require('assert');
  for (const c of ['claude -p "check the hook"', 'echo hi | claude -p x', 'cd F:\\git && claude --print hi',
    'npx -y @anthropic-ai/claude-code -p x', 'Start-Process claude -ArgumentList "-p"', '& "C:\\Users\\a\\.local\\bin\\claude.exe" -p x',
    'out=$(claude -p x)', 'claude']) assert.ok(launchesClaude(c), c);
  for (const c of ['cat ~/.claude/settings.json', 'node hooks/propose-first.js --test', 'git -C JinwooClaudeRules pull',
    'ls .claude', 'grep -r claude-code-remote .', 'echo "use claude in the app"', 'code ~/.claude/CLAUDE.md']) assert.ok(!launchesClaude(c), c);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const command = JSON.parse(input).tool_input?.command ?? '';
  if (!launchesClaude(command)) return;
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: 'Claude Code CLI(claude, claude -p)를 세션 안에서 띄우지 않는다. 확인이나 위임에 새 세션이 필요하면 멈추고 보고에 「새 세션 필요: <할 일>」을 적는다. 새 세션은 앱(Claude Duet)이 만든다 (user 12/19 「클로드가 클로드를 새로 부르면 어떡하냐」).',
    },
  }));
});
