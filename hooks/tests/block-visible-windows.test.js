// node --test hooks/tests: block-visible-windows.js denies visible launches, not bash && chains that only mention an app name.
const { test } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const path = require('path');

const HOOK = path.join(__dirname, '..', 'block-visible-windows.js');

function denied(command) {
  const input = JSON.stringify({ tool_name: 'Bash', tool_input: { command } });
  return execFileSync('node', [HOOK], { input, encoding: 'utf8' }).includes('"deny"');
}

test('visible launches are denied', () => {
  assert.ok(denied('& "F:\\Unity\\6000.6.7f1\\Editor\\Unity.exe" -projectPath x'));
  assert.ok(denied('cd x; & Unity.exe -projectPath x'));
  assert.ok(denied('Start-Process chrome.exe'));
});

test('hidden launches are allowed', () => {
  assert.ok(!denied('& "F:\\Unity\\6000.6.7f1\\Editor\\Unity.exe" -batchmode -nographics -projectPath x'));
  assert.ok(!denied('Start-Process -FilePath Unity.exe -ArgumentList "-batchmode" -WindowStyle Hidden'));
});

test('Unity batchmode that renders must start hidden', () => {
  assert.ok(denied('& "F:\\Unity\\6000.6.7f1\\Editor\\Unity.exe" -batchmode -projectPath x -runTests'));
  assert.ok(!denied('Start-Process -FilePath Unity.exe -ArgumentList "-batchmode -runTests" -WindowStyle Hidden -Wait'));
});

test('Unity editor launched in off-screen capture mode is allowed', () => {
  // user 12/3 「이거 계속 나오는데 좀 고쳐라」: the capture editor moves its own window off screen
  const offscreen = '$env:LANTERN_SHOT_WATCH="1"; $env:LANTERN_SHOT_OFFSCREEN="1"; $env:LANTERN_SHOT_X="0"; ';
  assert.ok(!denied(offscreen + 'Start-Process "F:\\Unity\\6000.6.7f1\\Editor\\Unity.exe" -ArgumentList "-force-d3d11 -projectPath x" -WindowStyle Minimized'));
  assert.ok(denied('$env:LANTERN_SHOT_OFFSCREEN="0"; Start-Process "F:\\Unity\\6000.6.7f1\\Editor\\Unity.exe" -ArgumentList "-projectPath x" -WindowStyle Minimized'));
  assert.ok(denied(offscreen + 'Start-Process chrome.exe'));
});

test('a script file the command runs is checked too', () => {
  const fs = require('fs');
  const os = require('os');
  const script = path.join(os.tmpdir(), 'block-visible-windows-test.sh').split(path.sep).join('/');
  fs.writeFileSync(script, '"F:/Unity/6000.6.7f1/Editor/Unity.exe" -batchmode -projectPath x -runTests\n');
  assert.ok(denied(`bash "${script}" PlayMode`));
  fs.writeFileSync(script, "powershell -Command \"Start-Process -FilePath Unity.exe -ArgumentList '-batchmode' -WindowStyle Hidden -Wait\"\n");
  assert.ok(!denied(`bash "${script}" PlayMode`));
  fs.unlinkSync(script);
});

test('a hidden launch whose path or text only names Unity is allowed', () => {
  // user 12/3 「훅 고치고 찍기」: explorer on F:\Unity\... and scripts calling Get-Process Unity were denied as Unity launches
  assert.ok(!denied('Start-Process explorer.exe -ArgumentList \'/select,"F:\\Unity\\6000.6.7f1\\Editor\\Data\\Mono.Data.Sqlite.dll"\' -WindowStyle Hidden'));
  assert.ok(!denied('$p = Get-Process Unity; Start-Process "F:\\tools\\app.exe" -WindowStyle Hidden'));
  assert.ok(denied('& "F:\\Unity\\6000.6.7f1\\Editor\\Unity" -projectPath x'));
  assert.ok(denied('Start-Process "C:\\Program Files\\Unity Hub\\Unity Hub.exe" -WindowStyle Hidden'));
});

test('a bash && chain that only names Unity is allowed', () => {
  assert.ok(!denied('cd x && git commit -m "unity-work: fix" && git push'));
  assert.ok(!denied('cd memory && rm unity-mcp-off-use-cli.md && ls'));
});
