const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const { wants } = require('./review-before-pr.js');
let wrong = 0, all = 0;
const check = (name, ok) => { all++; if (!ok) { wrong++; console.log(`WRONG ${name}`); } };

for (const [want, command] of [
  ['create', 'gh pr create --title a --body b'], ['create', 'git push -u origin x && gh pr create --fill'], ['create', '"/c/Users/a/GitHub CLI/gh.exe" pr create -t a'], ['create', '& "C:\\a\\GitHub CLI\\gh.exe" pr create -t a'],
  ['create', '$gh pr create -t a'], ['create', 'bash $G pr create -R o/r'], ['create', 'bash /f/temp/gh.sh pr create'], ['create', '"$GH" -R o/r pr create -t a'], ['merge', 'gh pr merge 12 --merge'], ['merge', 'cd /f/a; "$(ls /c/Users/a/Programs/GitHub*CLI/bin/gh.exe)" pr merge 12 -R o/r --merge'], ['create', '$(which gh) pr create -t a'], ['merge', 'gh --repo o/r pr merge 12'],
  [undefined, 'gh pr view 12'], [undefined, 'gh pr checks 12'], [undefined, 'git merge develop'], [undefined, 'gh pr create --help'], [undefined, 'gh issue create -t "pr create"'],
  [undefined, "cat > a.js <<'EOF'\ngh pr create -t a\nEOF"], [undefined, 'echo "gh pr create -t a"'], [undefined, "git commit -m 'gh pr merge 를 막는다'"], ['create', "cat > b.md <<'E'\n본문\nE\ngh pr create -F b.md"],
]) check(command, wants(command) === want);

// 진짜 저장소에서: 막는다 -> 점검이 있으면 지나간다 -> 고치면 다시 막는다 -> 기본 브랜치만 합치면 지나간다
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'review-test-')), repo = path.join(home, 'repo'), up = path.join(home, 'up.git');
const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { cwd: fs.existsSync(repo) ? repo : home, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const write = (name, text) => fs.writeFileSync(path.join(repo, name), text);
const ask = (command, transcript_path) => execFileSync('node', [path.join(__dirname, 'review-before-pr.js')], { env: { ...process.env, TEMP: home, TMP: home, TMPDIR: home }, input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: home, transcript_path }) }).toString();
const create = `cd "${repo}" && gh pr create --base main --title a --body b`;
try {
  git('init', '-q', '--bare', '-b', 'main', up); git('init', '-q', '-b', 'main', repo);
  write('a.txt', '1\n'); git('add', '.'); git('commit', '-qm', 'a'); git('remote', 'add', 'origin', up); git('push', '-q', 'origin', 'main');
  git('switch', '-qc', 'work'); write('b.txt', '2\n'); fs.writeFileSync(path.join(repo, 'p.bin'), Buffer.from([0, 1, 2, 0, 255])); git('add', '.'); git('commit', '-qm', 'b');
  const talk = path.join(home, 't.jsonl');
  fs.writeFileSync(talk, [
    { type: 'user', timestamp: '2026-01-01T00:00:00Z', origin: { kind: 'human' }, message: { content: '점프를 고쳐' } },
    { type: 'user', timestamp: '2026-01-01T00:01:00Z', origin: { kind: 'task-notification' }, message: { content: '알림' } },
    { type: 'assistant', timestamp: '2026-01-01T00:02:00Z', message: { content: [{ type: 'tool_use', id: '1', name: 'Bash', input: { command: 'run-tests' } }] } },
    { type: 'user', timestamp: '2026-01-01T00:03:00Z', message: { content: [{ type: 'tool_result', tool_use_id: '1', is_error: true, content: '2 failed' }] } },
  ].map(x => JSON.stringify(x)).join('\n'));

  const first = ask(create, talk), dir = first.match(/"?([A-Za-z]:?[^" ]*claude-review\/\w+)\/brief\.md/)?.[1];
  check('점검이 없으면 막는다', first.includes('"deny"') && dir);
  const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
  check('사용자의 말만 담는다', read('user.md').includes('점프를 고쳐') && !read('user.md').includes('알림'));
  check('돌린 것과 실패를 담는다', read('log.txt').includes('run-tests') && read('log.txt').includes('실패: 2 failed'));
  check('변경을 담는다', read('change.diff').includes('b.txt') && !read('change.diff').includes('a.txt'));
  fs.writeFileSync(path.join(home, 'body.md'), '테스트를 돌렸습니다\n');
  ask(create.replace('--body b', `--body-file "${path.join(home, 'body.md')}"`), talk);
  check('본문 파일을 담는다', read('body.md').includes('테스트를 돌렸습니다'));
  check('점검 전에는 또 막는다', ask(create, talk).includes('"deny"'));
  fs.writeFileSync(path.join(dir, 'verdict.md'), '통과\n');
  check('점검이 있으면 지나간다', ask(create, talk) === '');
  git('switch', '-q', 'main'); write('c.txt', '3\n'); git('add', '.'); git('commit', '-qm', 'c'); git('push', '-q', 'origin', 'main'); git('switch', '-q', 'work'); git('merge', '-q', '--no-edit', 'main');
  check('기본 브랜치만 합치면 지나간다', ask(create, talk) === '');
  git('config', 'core.abbrev', '20');
  check('바이너리가 있어도 해시 길이만 다르면 지나간다', ask(create, talk) === '');
  write('b.txt', '22\n');
  check('커밋까지 섞은 명령은 커밋부터 하라고 한다', ask(`cd "${repo}" && git commit -qam d && gh pr create --base main -t a -b b`, talk).includes('커밋과 push를 먼저'));
  check('본문에 적힌 git commit은 커밋이 아니다', !ask(create.replace('--body b', '--body "git commit 을 막는다"'), talk).includes('커밋과 push를 먼저'));
  git('commit', '-qam', 'd');
  check('고치면 다시 막는다', ask(create, talk).includes('"deny"'));
  check('다른 명령은 그냥 둔다', ask(`cd "${repo}" && git status`, talk) === '');
  check('변경을 못 읽으면 알리고 지나간다', ask('gh pr create -t a -b b', talk).includes('점검 없이'));
} finally { fs.rmSync(home, { recursive: true, force: true }); }
console.log(`${all - wrong}/${all}`);
process.exitCode = wrong ? 1 : 0;
