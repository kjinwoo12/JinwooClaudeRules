// node --test hooks/tests: check-git.js denies commit and push on develop/main and when another job switched this session's branch.
const { test } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HOOK = path.join(__dirname, '..', 'check-git.js');
const TEAM = 'projectgilrpgclient';

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-git-test-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  git('init', '-q', '-b', 'develop');
  git('remote', 'add', 'upstream', 'https://github.com/ProjectGil-RPG/ProjectGilRpgClient.git');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init');
  return { dir, git };
}

function denied(dir, session, command) {
  const input = JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: dir, session_id: session });
  return execFileSync('node', [HOOK, TEAM], { input, encoding: 'utf8' }).includes('"deny"');
}

test('commit and implicit push on develop are denied, push to origin is allowed', () => {
  const { dir } = repo();
  assert.ok(denied(dir, 'a', 'git commit -m x'));
  assert.ok(denied(dir, 'a', 'git push'));
  assert.ok(!denied(dir, 'a', 'git push origin develop'));
});

test('another job switching this session\'s folder blocks commit, push, and switch', () => {
  const { dir, git } = repo();
  const session = `s-${Date.now()}`;
  assert.ok(!denied(dir, session, 'git checkout -b feature/1-mine'));
  git('checkout', '-q', '-b', 'feature/1-mine');
  assert.ok(!denied(dir, session, 'git commit -m x'));
  git('checkout', '-q', '-b', 'feature/2-other');
  assert.ok(denied(dir, session, 'git commit -m x'));
  assert.ok(denied(dir, session, 'git push origin feature/1-mine'));
  assert.ok(denied(dir, session, 'git checkout feature/1-mine'));
  assert.ok(!denied(dir, 'other-session', 'git commit -m x'));
});

test('this session\'s own flagged switch, detach, and rename keep its record', () => {
  const { dir, git } = repo();
  const session = `s-${Date.now()}-own`;
  assert.ok(!denied(dir, session, 'git checkout -b feature/1-mine'));
  git('checkout', '-q', '-b', 'feature/1-mine');
  assert.ok(!denied(dir, session, 'git checkout -q develop'));
  git('checkout', '-q', 'develop');
  assert.ok(!denied(dir, session, 'git switch --quiet feature/1-mine'));
  git('switch', '-q', 'feature/1-mine');
  assert.ok(!denied(dir, session, 'git checkout --detach'));
  git('checkout', '-q', '--detach');
  assert.ok(!denied(dir, session, 'git switch -q feature/1-mine'));
  git('switch', '-q', 'feature/1-mine');
  assert.ok(!denied(dir, session, 'git branch -m feature/3-renamed'));
  git('branch', '-m', 'feature/3-renamed');
  assert.ok(!denied(dir, session, 'git commit -m x'));
  assert.ok(!denied(dir, session, 'git branch -M feature/3-renamed feature/4-again 2>/dev/null'));
  git('branch', '-M', 'feature/3-renamed', 'feature/4-again');
  assert.ok(!denied(dir, session, 'git push origin feature/4-again'));
});

test('git -C with a Git Bash drive path (/f/...) is checked and recorded like the Windows path', { skip: process.platform !== 'win32' }, () => {
  const { dir, git } = repo();
  const bashDir = dir.replace(/^([a-z]):/i, (_, drive) => `/${drive.toLowerCase()}`).replace(/\\/g, '/');
  const session = `s-${Date.now()}-bash-path`;
  assert.ok(denied(os.tmpdir(), session, `git -C ${bashDir} commit -m x`));
  assert.ok(!denied(dir, session, 'git checkout -q develop'));
  assert.ok(!denied(os.tmpdir(), session, `git -C ${bashDir} checkout -q -b feature/1-mine`));
  git('checkout', '-q', '-b', 'feature/1-mine');
  assert.ok(!denied(dir, session, 'git commit -m x'));
});

test('cd before git is followed, and a subfolder shares its repo\'s record', () => {
  const { dir, git } = repo();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'check-git-outside-'));
  const session = `s-${Date.now()}-cd`;
  const sub = path.join(dir, 'sub');
  fs.mkdirSync(sub);
  assert.ok(denied(outside, session, `cd "${dir}" && git commit -m x`));
  assert.ok(!denied(dir, session, 'git checkout -q develop'));
  assert.ok(!denied(outside, session, `cd "${dir}" && git checkout -b feature/1-mine`));
  git('checkout', '-q', '-b', 'feature/1-mine');
  assert.ok(!denied(dir, session, 'git commit -m x'));
  assert.ok(!denied(dir, session, 'cd sub && git checkout -b feature/2-mine'));
  git('checkout', '-q', '-b', 'feature/2-mine');
  assert.ok(!denied(dir, session, 'git commit -m x'));
  git('checkout', '-q', '-b', 'feature/3-other');
  assert.ok(denied(outside, session, `cd "${dir}" && git commit -m x`));
  assert.ok(denied(sub, session, 'git commit -m x'));
});

test('a cd that does not move the later git leaves the starting folder checked', () => {
  const { dir } = repo();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'check-git-outside-'));
  assert.ok(denied(dir, 'a', `(cd "${outside}" && ls); git commit -m x`));
  assert.ok(denied(dir, 'a', 'cd missing-folder; git commit -m x'));
});

test('a switch chained before push in one command neither denies itself nor leaves a record when denied', () => {
  const { dir, git } = repo();
  const session = `s-${Date.now()}-chain`;
  assert.ok(!denied(dir, session, 'git checkout -b feature/1-mine'));
  git('checkout', '-q', '-b', 'feature/1-mine');
  assert.ok(denied(dir, session, 'git switch -q develop && git stash'));
  assert.ok(!denied(dir, session, 'git commit -m x'));
  assert.ok(!denied(dir, session, 'git switch -q develop && git pull -q upstream develop && git push -q origin develop'));
});

test('a switch the hook passed but that never ran does not block the session afterwards', () => {
  const { dir, git } = repo();
  const session = `s-${Date.now()}-unrun`;
  assert.ok(!denied(dir, session, 'git checkout -b feature/1-mine'));
  git('checkout', '-q', '-b', 'feature/1-mine');
  assert.ok(!denied(dir, session, 'git checkout -q develop'));
  assert.ok(!denied(dir, session, 'git push origin feature/1-mine'));
  assert.ok(!denied(dir, session, 'git checkout -q develop'));
  git('checkout', '-q', '-b', 'feature/2-other');
  assert.ok(denied(dir, session, 'git push origin feature/1-mine'));
});

test('git add and commit in one command is denied only in a Unity repo', () => {
  const { dir, git } = repo();
  git('checkout', '-q', '-b', 'feature/1-mine');
  const session = `s-${Date.now()}-unity`;
  assert.ok(!denied(dir, session, 'git add a.txt && git commit -m x'));
  fs.mkdirSync(path.join(dir, 'ProjectSettings'));
  fs.writeFileSync(path.join(dir, 'ProjectSettings', 'ProjectVersion.txt'), 'm_EditorVersion: 6000.0.0f1\n');
  assert.ok(denied(dir, session, 'git add a.txt && git commit -m x'));
});
