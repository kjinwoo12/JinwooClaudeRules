// node --test hooks/tests: pc-scratch-stop.js names a repo's leftover Assets/Screenshots even when an earlier session made it.
const { test } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function run(root, session) {
  const transcript = path.join(root, '.transcript');
  fs.writeFileSync(transcript, '');
  const input = JSON.stringify({ session_id: session, transcript_path: transcript, stop_hook_active: false });
  return execFileSync('node', [path.join(__dirname, '..', 'pc-scratch-stop.js'), root], { input, encoding: 'utf8' });
}

test('old MCP screenshots inside a repo block the stop', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scratch-'));
  fs.mkdirSync(path.join(root, 'Repo', '.git'), { recursive: true });
  fs.mkdirSync(path.join(root, 'Repo', 'Assets', 'Screenshots'), { recursive: true });
  const old = new Date('2020-01-01');
  for (const dir of ['Repo', path.join('Repo', 'Assets', 'Screenshots')]) fs.utimesSync(path.join(root, dir), old, old);
  const session = `test-${process.pid}-shots`;
  const out = JSON.parse(run(root, session));
  assert.equal(out.decision, 'block');
  assert.ok(out.reason.includes(path.join('Repo', 'Assets', 'Screenshots')));
  fs.rmSync(path.join(os.tmpdir(), `scratch-checked-${session}`));
  fs.rmSync(root, { recursive: true });
});

test('a repo without screenshots passes', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scratch-'));
  fs.mkdirSync(path.join(root, 'Repo', '.git'), { recursive: true });
  assert.equal(run(root, `test-${process.pid}-clean`), '');
  fs.rmSync(root, { recursive: true });
});
