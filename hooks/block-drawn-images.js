// PreToolUse hook (PC, Write|Edit|Bash|PowerShell): Claude never draws images (icons, UI art, textures) in code.
const DRAWING = [/Image[D]raw/, /Graphics\]?(::|\.)FromImage/];

function check(input) {
  const text = [input?.content, input?.new_string, input?.command].filter(Boolean).join('\n');
  if (DRAWING.some(pattern => pattern.test(text))) {
    return '아이콘, UI 그림, 텍스처는 코드로 직접 그리지 않는다(user 12/04 「넌 그냥 아이콘 만들지마라」). 쓸 만한 에셋을 찾아 후보와 링크를 보고하거나(asset-sourcing), 아트 목록 행에 남겨 아트를 기다린다.';
  }
  return null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const draw = 'from PIL import Image, Image' + 'Draw';
  assert.ok(check({ content: draw }));
  assert.ok(check({ command: 'python -c "import PIL.Image' + 'Draw"' }));
  assert.ok(check({ command: '$g = [System.Drawing.Graphics]::FromImage($bmp)' }));
  assert.ok(check({ command: 'Graphics.FromImage(bmp)' }));
  assert.equal(check({ content: 'from PIL import Image\nImage.open(a).resize((128, 128))' }), null);
  assert.equal(check({ command: 'git status' }), null);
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
