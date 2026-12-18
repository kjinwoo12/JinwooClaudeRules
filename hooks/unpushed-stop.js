// PC Stop hook: a commit is always pushed in the same turn (user 12/18 「커밋하면 푸시도 그냥 해라」).
// Blocks the stop once while the session's repo has commits that no remote has.
const { execFileSync } = require('child_process');

const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

function unpushed(cwd) {
  try {
    if (!git(cwd, 'remote')) return 0;
    return Number(git(cwd, 'rev-list', '--count', 'HEAD', '--not', '--remotes'));
  } catch {
    return 0;
  }
}

function check(cwd) {
  const count = unpushed(cwd);
  if (!count) return null;
  return `푸시하지 않은 커밋이 ${count}개 있다. 커밋하면 같은 턴에 바로 푸시한다(user 12/18 「커밋하면 푸시도 그냥 해라」).`;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'unpushed-'));
  const remote = path.join(root, 'remote.git');
  const work = path.join(root, 'work');
  execFileSync('git', ['init', '-q', '--bare', remote]);
  execFileSync('git', ['init', '-q', work]);
  const commit = () => git(work, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  commit();
  assert.equal(check(work), null);
  git(work, 'remote', 'add', 'origin', remote);
  assert.ok(check(work).includes('1개'));
  git(work, 'push', '-q', 'origin', 'HEAD:main');
  assert.equal(check(work), null);
  commit();
  commit();
  assert.ok(check(work).includes('2개'));
  assert.equal(check(path.join(root, 'nowhere')), null);
  fs.rmSync(root, { recursive: true, force: true });
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  if (data.stop_hook_active) return;
  const reason = check(data.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd());
  if (reason) console.log(JSON.stringify({ decision: 'block', reason }));
});
