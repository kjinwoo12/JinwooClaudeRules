// PreToolUse hook (Bash, PowerShell, mcp__github__create_branch|merge_pull_request): no rebase, git clean, or stash; team branch names; no commit or upstream push on develop/main; no commit, push, or switch after another job changed this session's checked-out branch; merge method by base; no editor noise or middle dot in commits. argv[2]: team repo name.
const { MIDDLE_DOT, MIDDLE_DOT_MSG } = require('./lib/shared');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const TEAM = (process.argv[2] ?? '').toLowerCase();
const BRANCH_OK = /^(feature\/\d+-[a-z0-9]+(-[a-z0-9]+)*|release\/\S+|hotfix\/\S+|sync\/main-to-develop)$/;
const GIT = /(?:^|[;&|(\n])\s*git(?:\s+-C\s+("[^"]*"|'[^']*'|\S+))?\s+(\S+)([^\n;|&]*)/g;
// A cd right after `(` stays inside that subshell, so it is not followed.
const CD = /(?:^|[;&|\n])\s*cd\s+("[^"]*"|'[^']*'|[^\s;&|]+)/g;
const GH_MERGE = /(?:^|[;&|(\n])\s*gh\s+pr\s+merge\b([^\n;|&]*)/;
const WINGET_GH = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'GitHub CLI', 'bin', 'gh.exe');
const GH = fs.existsSync(WINGET_GH) ? WINGET_GH : 'gh';
const REFS = ['--json', 'baseRefName,headRefName', '-q', '.baseRefName + " " + .headRefName'];
const NOISE = [
  { file: / SDF\.asset$/, status: 'M' },
  { file: /Build Profiles\// },
  { file: /ProjectSettings\/AudioManager\.asset$/, added: /m_DisableAudio: 1/ },
  { file: /FMODStudioSettings\.asset$/, added: /OutputTypeName: NOSOUND/ },
  { file: /UniversalRP[^/]*\.asset$/, every: /m_Prefilter/ },
  { file: /UniversalRenderPipelineGlobalSettings\.asset$/, every: /\brid: -?\d+|type: \{class:|^\s*data:\s*$/ },
  { file: /ProjectSettings\/ProjectSettings\.asset$/, every: /[Ss]plash|[Ff]ullscreen|[Ww]indow|runInBackground|preloadedAssets|managedCodeVariant|^\s*- \{fileID/ },
];

function deny(reason) {
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }));
  process.exit(0);
}

const SESSION_BRANCHES = path.join(os.tmpdir(), 'check-git-session-branches.json');
const readBranches = () => { try { return JSON.parse(fs.readFileSync(SESSION_BRANCHES, 'utf8')); } catch { return {}; } };

const unquote = text => text.replace(/^["']|["']$/g, '');
const resolveDir = (base, dir) => path.resolve(base ?? '.', unquote(dir).replace(/^\/([a-z])(?=\/|$)/i, '$1:'));
// The folder the shell is in at `index` of the command; a cd to a folder that does not exist (or a variable) is ignored.
function dirAt(command, index, cwd) {
  return [...command.matchAll(CD)].filter(cd => cd.index < index)
    .reduce((dir, cd) => { const next = resolveDir(dir, cd[1]); return fs.existsSync(next) ? next : dir; }, cwd);
}
const run = (cmd, args, cwd) => { try { return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

// `commit -a` commits tracked changes, so compare against HEAD instead of the index.
function noisePaths(dir, all) {
  const diff = all ? ['diff', 'HEAD'] : ['diff', '--cached'];
  const staged = run('git', [...diff, '--name-status'], dir).split('\n').filter(Boolean).map(line => line.split('\t'));
  return staged.filter(([status, file]) => NOISE.some(rule => {
    if (!rule.file.test(file) || (rule.status && status[0] !== rule.status)) return false;
    const lines = run('git', [...diff, '-U0', '--', file], dir).split('\n').filter(line => /^[+-](?![+-]{2})/.test(line));
    if (rule.added) return lines.some(line => line[0] === '+' && rule.added.test(line));
    return !rule.every || (lines.length > 0 && lines.every(line => rule.every.test(line.slice(1))));
  })).map(([, file]) => file);
}

// Feature PRs into develop and the main -> develop sync use a merge commit; release and hotfix PRs squash into main.
function checkMerge(refs, method) {
  const [base, head] = refs.split(/\s+/).map(ref => ref.split(':').pop());
  const expected = head === 'main' ? 'merge' : base === 'main' ? 'squash' : base === 'develop' ? 'merge' : null;
  if (method === 'rebase' || (expected && method !== expected)) deny(`이 PR은 ${expected ?? 'squash나 merge'}로 머지한다(develop과 main→develop 동기화는 merge commit, main은 squash).`);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const { tool_name: tool, tool_input: args, cwd, session_id: session } = JSON.parse(input);
  if (tool.endsWith('create_branch')) {
    if (args.repo?.toLowerCase() === TEAM && !BRANCH_OK.test(args.branch)) deny(`팀 저장소 브랜치 이름은 feature/<이슈번호>-<영어-소문자>, release/*, hotfix/*, sync/main-to-develop(RELEASE.md 충돌 해결)다: ${args.branch}`);
    return;
  }
  if (tool.endsWith('merge_pull_request')) {
    if (args.repo?.toLowerCase() !== TEAM) return;
    const marker = path.join(os.tmpdir(), `pr-base-${TEAM}-${args.pullNumber}`);
    const refs = fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8')
      : run(GH, ['pr', 'view', String(args.pullNumber), '-R', `${args.owner}/${args.repo}`, ...REFS]);
    if (!refs.trim()) deny('머지 방식을 고르려면 PR의 base를 알아야 한다. pull_request_read(method get)로 이 PR을 먼저 읽고 다시 머지한다.');
    checkMerge(refs, args.merge_method ?? 'merge');
    return;
  }
  const command = args?.command ?? '';
  // Records are checked against the state before this command and written only once every part of it passed.
  const branches = readBranches();
  const updates = {};
  for (const { 1: dirArg, 2: sub, 3: rest, index } of command.matchAll(GIT)) {
    const start = dirAt(command, index, cwd);
    const dir = dirArg ? resolveDir(start, dirArg) : start;
    if (sub === 'rebase' || (sub === 'pull' && /--rebase\b|\s-r\b/.test(rest))) deny('rebase하지 않는다. 원격이 앞서면 pull(merge)한다.');
    if (sub === 'clean' && !/\s(-n|--dry-run)\b/.test(rest)) deny('git clean은 쓰지 않는다. 추적 안 되는 파일은 목록으로 보고하고, 노이즈는 그 경로만 지운다.');
    if (sub === 'stash' && !/^\s+(list|show)\b/.test(rest)) deny('stash하지 않는다. 노이즈는 git restore로 버리고, 남의 작업은 그대로 둔다(unity-editor-noise).');
    const created = rest.match(sub === 'switch' ? /\s-[cC]\s+(\S+)/ : sub === 'checkout' ? /\s-[bB]\s+(\S+)/ : sub === 'branch' ? /^\s+([^-\s]\S*)/ : null);
    if (created && TEAM && run('git', ['remote', '-v'], dir).toLowerCase().includes(TEAM) && !BRANCH_OK.test(unquote(created[1]))) {
      deny(`팀 저장소 브랜치 이름은 feature/<이슈번호>-<영어-소문자>, release/*, hotfix/*, sync/main-to-develop(RELEASE.md 충돌 해결)다: ${created[1]}`);
    }
    const team = !!TEAM && run('git', ['remote', '-v'], dir).toLowerCase().includes(TEAM);
    const current = team ? run('git', ['branch', '--show-current'], dir) : '';
    const switching = (sub === 'checkout' || sub === 'switch') && !/\s--(\s|$)/.test(rest);
    const words = rest.replace(/\s\d*[<>].*$/, '').trim().split(/\s+/).filter(Boolean).map(unquote);
    const operands = words.filter(word => !word.startsWith('-'));
    const target = created ? unquote(created[1]) : operands[0];
    const root = (team && run('git', ['rev-parse', '--show-toplevel'], dir)) || dir || '.';
    const key = `${session}|${path.resolve(root).toLowerCase()}`;
    // A record is written before the command runs. If the command never ran (another check denied it), the folder is still on the branch recorded as `from`.
    const record = branch => { updates[key] = branch; updates[`${key}|from`] = current; };
    const unrun = branches[`${key}|from`] === current;
    if (team && session && branches[key] && branches[key] !== current && !unrun && (sub === 'commit' || sub === 'push' || switching)) {
      deny(`이 폴더에는 이 세션이 쓰던 ${branches[key]}이 아니라 ${current}가 체크아웃돼 있다. 다른 작업이 같은 폴더를 쓰고 있으니 이 폴더는 건드리지 말고 빈 풀 worktree(pc-worktree)에서 이어 한다.`);
    }
    // A detached HEAD records '' so the next switch passes; `branch -m [old] new` follows this session's own rename.
    if (team && session && switching && words.some(word => word === '--detach' || (sub === 'switch' && word === '-d'))) record('');
    else if (team && session && switching && target && (created || run('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${target}`], dir))) record(target);
    if (team && session && sub === 'branch' && words.some(word => /^(-m|-M|--move)$/.test(word))) {
      const [old, renamed] = operands.length > 1 ? operands : [current, operands[0]];
      if (renamed && old === branches[key]) record(renamed);
    }
    if ((sub === 'commit' || (sub === 'push' && !/\sorigin\b/.test(rest))) && team && /^(develop|main)$/.test(current)) {
      deny(`팀 저장소 기본 브랜치(${current})에서 커밋하거나 upstream으로 push하지 않는다. 다른 스레드가 같은 폴더를 체크아웃했을 수 있다: git branch --show-current로 작업 브랜치로 돌아간 뒤 한다(포크 동기화는 git push origin develop).`);
    }
    if (sub === 'commit' && MIDDLE_DOT.test(rest)) deny(MIDDLE_DOT_MSG);
    const unity = () => fs.existsSync(path.join(run('git', ['rev-parse', '--show-toplevel'], dir) || dir || '.','ProjectSettings', 'ProjectVersion.txt'));
    if (sub === 'commit' && /\bgit\b[^\n;|&]*\s(add|stage)\b/.test(command.slice(0, command.indexOf(rest))) && unity()) {
      deny('git add와 git commit을 한 명령으로 묶지 않는다. 노이즈 검사가 add한 뒤의 상태를 봐야 하니 따로 실행한다.');
    }
    if (sub === 'commit') {
      const noise = noisePaths(dir, /\s(-a\b|-[a-zA-Z]*a[a-zA-Z]*\b|--all\b)/.test(rest));
      if (noise.length) deny(`스테이징에 에디터 노이즈가 있다. 빼고 커밋한다(unity-editor-noise): ${noise.join(', ')}`);
    }
  }
  const merge = command.match(GH_MERGE);
  if (merge) {
    const number = merge[1].match(/^\s+(\d+)/)?.[1];
    const refs = run(GH, ['pr', 'view', ...(number ? [number] : []), ...REFS], cwd);
    const method = /\s(--squash|-s)\b/.test(merge[1]) ? 'squash' : /\s(--rebase|-r)\b/.test(merge[1]) ? 'rebase' : /\s(--merge|-m)\b/.test(merge[1]) ? 'merge' : '';
    checkMerge(refs, method);
  }
  if (Object.keys(updates).length) fs.writeFileSync(SESSION_BRANCHES, JSON.stringify({ ...readBranches(), ...updates }));
});
