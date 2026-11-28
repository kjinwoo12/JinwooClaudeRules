// node --test hooks/tests: after-pr.js records a merged PR per session; merge-done-stop.js names what is left after it.
const { test } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { missing, recorded } = require('../merge-done-stop.js');

const PR = { number: 459, headRefName: 'feature/452-x', mergedAt: '2026-11-28T16:20:23Z', body: 'Closes #452' };
const DONE = {
  pr: PR,
  closes: [{ number: 452, state: 'CLOSED', statuses: ['Done'] }],
  refs: [],
  local: { worktreeOnHead: null, localBranch: false, mainBehind: false },
  forkBranch: false,
};

test('nothing left when every step is done', () => {
  assert.deepEqual(missing(DONE), []);
});

test('each step left is named', () => {
  const left = missing({
    ...DONE,
    closes: [{ number: 452, state: 'OPEN', statuses: ['In review'] }],
    refs: [{ number: 400, commented: false }],
    local: { worktreeOnHead: 'F:/wt1', localBranch: true, mainBehind: true },
    forkBranch: true,
  });
  assert.equal(left.length, 7);
  assert.ok(left.some(line => line.includes('#452') && line.includes('닫히지')));
  assert.ok(left.some(line => line.includes('#452') && line.includes('Done')));
  assert.ok(left.some(line => line.includes('#400')));
  assert.ok(left.some(line => line.includes('F:/wt1')));
});

test('local checks are skipped for a repo outside the PC clone', () => {
  assert.deepEqual(missing({ ...DONE, local: null }), []);
});

test('after-pr.js records gh pr merge with its number and repo for the session', () => {
  const session = `test-${process.pid}`;
  const input = JSON.stringify({
    session_id: session,
    cwd: os.tmpdir(),
    tool_name: 'Bash',
    tool_input: { command: 'gh pr merge 459 --repo ProjectGil-RPG/ProjectGilRpgClient --merge' },
    tool_response: { stdout: '' },
  });
  execFileSync('node', [path.join(__dirname, '..', 'after-pr.js')], { input, encoding: 'utf8' });
  assert.deepEqual(recorded(session), [{ repo: 'ProjectGil-RPG/ProjectGilRpgClient', number: 459 }]);
  fs.rmSync(path.join(os.tmpdir(), `merged-prs-${session}`));
});
