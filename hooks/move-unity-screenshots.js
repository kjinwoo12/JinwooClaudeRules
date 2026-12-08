// PC PostToolUse hook: Unity MCP saves captures only inside the project (default Assets/Screenshots); move them out of every repo under the work folder (argv[2]) into its temp/screenshots/<repo>.
const fs = require('fs');
const path = require('path');

function moveShots(root) {
  const moved = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const shots = path.join(root, entry.name, 'Assets', 'Screenshots');
    if (!entry.isDirectory() || !fs.existsSync(shots)) continue;
    const dest = path.join(root, 'temp', 'screenshots', entry.name);
    fs.mkdirSync(dest, { recursive: true });
    for (const file of fs.readdirSync(shots, { recursive: true })) {
      const from = path.join(shots, file);
      if (fs.statSync(from).isDirectory() || file.endsWith('.meta')) continue;
      fs.mkdirSync(path.dirname(path.join(dest, file)), { recursive: true });
      fs.renameSync(from, path.join(dest, file));
      moved.push(path.join(dest, file));
    }
    fs.rmSync(shots, { recursive: true });
    fs.rmSync(`${shots}.meta`, { force: true });
  }
  return moved;
}

module.exports = { moveShots };

if (require.main === module) {
  process.stdin.resume();
  process.stdin.on('end', () => {
    const moved = moveShots(process.argv[2]);
    if (!moved.length) return;
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `Unity 스크린샷을 저장소 밖으로 옮겼다: ${moved.join(', ')}` } }));
  });
}
