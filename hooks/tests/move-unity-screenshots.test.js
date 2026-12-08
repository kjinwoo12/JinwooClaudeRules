// node --test hooks/tests: move-unity-screenshots.js leaves no Assets/Screenshots in a repo and keeps the shots in temp.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { moveShots } = require('../move-unity-screenshots.js');

test('shots move to temp/screenshots/<repo> and the repo folder is gone', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shots-'));
  const shots = path.join(root, 'Repo', 'Assets', 'Screenshots');
  fs.mkdirSync(path.join(shots, 'trail'), { recursive: true });
  fs.writeFileSync(path.join(shots, 'a.png'), 'a');
  fs.writeFileSync(path.join(shots, 'a.png.meta'), 'm');
  fs.writeFileSync(path.join(shots, 'trail', 'b.png'), 'b');
  fs.writeFileSync(`${shots}.meta`, 'm');

  const moved = moveShots(root);

  assert.equal(moved.length, 2);
  assert.ok(!fs.existsSync(shots) && !fs.existsSync(`${shots}.meta`));
  assert.equal(fs.readFileSync(path.join(root, 'temp', 'screenshots', 'Repo', 'trail', 'b.png'), 'utf8'), 'b');
  fs.rmSync(root, { recursive: true });
});

test('nothing to move without the folder', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shots-'));
  fs.mkdirSync(path.join(root, 'Repo'));
  assert.deepEqual(moveShots(root), []);
  fs.rmSync(root, { recursive: true });
});
