// PreToolUse hook (PC, mcp__computer-use__*): desktop apps go through BUA Dive, then agent-desktop headless; computer use only after the user allows it.
function check(toolName) {
  if (/^mcp__computer-use__/.test(toolName ?? '')) {
    return 'computer use 대신 mcp__buadive__* 도구를 쓴다(user 1/2 「기존의 컴퓨터 유즈나 agent-desktop 대신 BUA Dive를 기본으로」). BUA Dive로 안 되면 mcp__agent-desktop__* 도구를 화면 없이 쓰고, 둘 다 안 되는 경우에만 허용한다.';
  }
  return null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  assert.ok(check('mcp__computer-use__screenshot'));
  assert.ok(check('mcp__computer-use__request_access'));
  assert.equal(check('mcp__buadive__desktop_act'), null);
  assert.equal(check('mcp__agent-desktop__desktop_snapshot'), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const reason = check(JSON.parse(input).tool_name);
  if (reason) {
    // 무조건 막지 않는다(user 12/3 「무조건 막지는 말고」): 사용자에게 묻는다.
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason },
    }));
  }
});
