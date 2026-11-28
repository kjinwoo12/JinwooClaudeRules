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
  assert.ok(!denied('& "F:\\Unity\\6000.6.7f1\\Editor\\Unity.exe" -batchmode -projectPath x'));
  assert.ok(!denied('Start-Process -FilePath Unity.exe -ArgumentList "-batchmode" -WindowStyle Hidden'));
});

test('a bash && chain that only names Unity is allowed', () => {
  assert.ok(!denied('cd x && git commit -m "unity-work: fix" && git push'));
  assert.ok(!denied('cd memory && rm unity-mcp-off-use-cli.md && ls'));
});
