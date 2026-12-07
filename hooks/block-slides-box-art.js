// PreToolUse hook (Slides update_presentation): no diagrams drawn with box-drawing text; fonts give ┌─┐ and Korean different widths, so boxes break (user 12/7 「글씨로 그림 표시하려고 한 것 같은데 크기 깨짐」). Draw boxes and arrows as shapes and lines.
function check(toolInput) {
  for (const r of toolInput?.requests ?? []) {
    const text = r?.insertText?.text ?? '';
    if (/[┌┐┘┬┴┼]/.test(text)) {
      return '슬라이드에 ┌─┐ 같은 글자로 그림을 그리지 않는다(폰트 폭이 달라 깨짐). createShape 사각형과 createLine 화살표로 그린다.';
    }
  }
  return null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  assert.ok(check({ requests: [{ insertText: { text: '┌──────┐\n│ Hub │\n└──────┘' } }] }));
  assert.equal(check({ requests: [{ insertText: { text: 'C:\\Projects\\\n└── MyBastion\\\n    ├── Assets\\' } }] }), null);
  assert.equal(check({ requests: [{ deleteText: { objectId: 'x' } }] }), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const reason = check(JSON.parse(input).tool_input);
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }));
  }
});
