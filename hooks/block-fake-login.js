// PreToolUse hook (javascript_tool and browser_batch of the built-in browser and Claude in Chrome): never check a feature with a fake account or faked server answers (user 12/18 「가짜 강사 하지말라니까」). Denies page scripts that replace fetch or XMLHttpRequest or build a Response, which is how a fake login or fake API data gets in.
const FAKE_PATTERNS = [
  /\bfetch\s*=(?!=)/,
  /XMLHttpRequest\.prototype/,
  /\bnew\s+Response\s*\(/,
];

const REASON = '가짜 강사, 가짜 로그인, 가짜 서버 응답으로 확인하지 않는다(user 12/18 「가짜 강사 하지말라니까」). 실제 서버와 실제 데이터로 확인한다. 로그인이 필요한 화면은 사용자가 브라우저에서 직접 로그인한 상태에서 확인하고, 비밀번호는 Claude가 입력하지 않는다.';

function scripts(tool, args) {
  if (tool.endsWith('browser_batch')) {
    return (args?.actions ?? []).filter(a => a?.name === 'javascript_tool').map(a => a.input?.text ?? '');
  }
  return tool.endsWith('javascript_tool') ? [args?.text ?? ''] : [];
}

function check(tool, args) {
  return scripts(tool, args).some(text => FAKE_PATTERNS.some(p => p.test(text))) ? REASON : null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const JS = 'mcp__Claude_Browser__javascript_tool';
  assert.ok(check(JS, { text: 'const real = window.fetch.bind(window); window.fetch = async (url) => real(url);' }));
  assert.ok(check(JS, { text: 'return new Response(JSON.stringify({ role: "teacher" }), { status: 200 });' }));
  assert.ok(check('mcp__claude-in-chrome__javascript_tool', { text: 'XMLHttpRequest.prototype.open = function () {}' }));
  assert.ok(check('mcp__Claude_Browser__browser_batch', { actions: [{ name: 'javascript_tool', input: { text: 'globalThis.fetch = () => null' } }] }));
  assert.equal(check(JS, { text: 'await fetch("/api/timetable").then(r => r.json())' }), null);
  assert.equal(check(JS, { text: 'document.querySelector(".ccard").click(); window.fetch === undefined' }), null);
  assert.equal(check('mcp__Claude_Browser__browser_batch', { actions: [{ name: 'computer', input: { action: 'screenshot' } }] }), null);
  assert.equal(check('Bash', { command: 'window.fetch = 1' }), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const { tool_name: tool, tool_input: args } = JSON.parse(input);
  const reason = check(tool, args);
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }));
  }
});
