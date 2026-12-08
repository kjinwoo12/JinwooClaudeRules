// node --test hooks/tests: close-crash-reports.js kills a running crash report dialog.
const { test } = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HOOK = path.join(__dirname, '..', 'close-crash-reports.js');

test('a running UnityBugReporter.exe is closed', { skip: process.platform !== 'win32' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crash-report-test-'));
  const fake = path.join(dir, 'UnityBugReporter.exe');
  fs.copyFileSync(path.join(process.env.SystemRoot, 'System32', 'PING.EXE'), fake);
  const child = spawn(fake, ['-n', '60', '127.0.0.1'], { stdio: 'ignore', windowsHide: true });
  const exited = new Promise(resolve => child.on('exit', resolve));
  await new Promise(resolve => setTimeout(resolve, 300));
  execFileSync('node', [HOOK], { input: '{}' });
  await Promise.race([exited, new Promise((_, reject) => setTimeout(() => reject(new Error('still running')), 5000))]);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('no dialog running: exits 0', () => {
  execFileSync('node', [HOOK], { input: '{}' });
});
