// PreToolUse hook (PC, Bash|PowerShell): git and gh run as the GitHub account that owns the repo. argv[2]: default account, argv[3..]: other accounts.
// Each GitHub repo gets its owner's account (another account if a remote is theirs, else the default) as its local git credential username; a gh command gets `gh auth switch` to the wanted account.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const [DEFAULT, ...OTHERS] = process.argv.slice(2).filter(arg => arg !== '--test');
const GIT_DIR = /(?:^|[;&|(\n])\s*git\s+-C\s+("[^"]*"|'[^']*'|\S+)/g;
const HAS_GIT = /(?:^|[;&|(\n])\s*git\s/;
const HAS_GH = /\bgh(\.exe)?\b/i;
const USERNAME_KEY = 'credential.https://github.com.username';
const WINGET_GH = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'GitHub CLI', 'bin', 'gh.exe');
const GH = fs.existsSync(WINGET_GH) ? WINGET_GH : 'gh';

const run = (cmd, args, cwd) => { try { return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const owner = (text, others = OTHERS) => others.find(account => new RegExp(`(^|[^\\w-])${account}/`, 'i').test(text));

if (process.argv.includes('--test')) {
  const assert = require('assert');
  assert.equal(owner('origin https://github.com/Other/Repo.git (push)', ['other']), 'other');
  assert.equal(owner('gh pr list -R other/repo', ['other']), 'other');
  assert.equal(owner('origin https://github.com/main/Repo.git', ['other']), undefined);
  assert.equal(owner('origin https://github.com/otherwise/Repo.git', ['other']), undefined);
  assert.equal(owner('origin https://github.com/another/Repo.git', ['other']), undefined);
  assert.ok(HAS_GIT.test('cd x; git push') && !HAS_GIT.test('echo digit x'));
  assert.ok(HAS_GH.test('& "C:\\x\\gh.exe" pr list') && !HAS_GH.test('echo high'));
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const { tool_input: args, cwd } = JSON.parse(input);
  const command = args?.command ?? '';
  const gh = HAS_GH.test(command);
  if (!gh && !HAS_GIT.test(command)) return;
  const dirs = [cwd, ...[...command.matchAll(GIT_DIR)].map(match => path.resolve(cwd ?? '.', match[1].replace(/^["']|["']$/g, '')))];
  let wanted = owner(command);
  for (const dir of new Set(dirs)) {
    const remotes = run('git', ['remote', '-v'], dir) ?? '';
    if (!/github\.com/i.test(remotes)) continue;
    // Without a username the credential manager opens an account picker window once two accounts are stored.
    const account = owner(remotes) ?? DEFAULT;
    if (account !== DEFAULT) wanted ??= account;
    if (run('git', ['config', '--local', USERNAME_KEY], dir) !== account) run('git', ['config', '--local', USERNAME_KEY, account], dir);
  }
  if (!gh) return;
  wanted ??= DEFAULT;
  if (run(GH, ['auth', 'switch', '-h', 'github.com', '-u', wanted]) === null && wanted !== DEFAULT) {
    console.log(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `gh에 ${wanted} 계정 로그인이 없어 ${DEFAULT}로 실행될 뻔했다. 사용자에게 gh auth login(${wanted})을 요청한다.`,
      },
    }));
  }
});
