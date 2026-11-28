// PC Stop hook: for each PR this session merged (recorded by after-pr.js), block the stop until branch-cleanup and pr-issue-sync are done.
// argv[2]: the PC clone's main folder; local checks run only for the repo its upstream points to.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const WINGET_GH = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'GitHub CLI', 'bin', 'gh.exe');
const GH = fs.existsSync(WINGET_GH) ? WINGET_GH : 'gh';
const MAX_BLOCKS = 3;

const file = (kind, session) => path.join(os.tmpdir(), `${kind}-${session}`);
const lines = name => (fs.existsSync(name) ? fs.readFileSync(name, 'utf8').split('\n').filter(Boolean) : []);

function recorded(session) {
  return lines(file('merged-prs', session)).map(line => {
    const [repo, number] = line.split(' ');
    return { repo, number: Number(number) };
  });
}

function missing({ pr, closes, refs, local, forkBranch }) {
  const left = [];
  for (const issue of closes) {
    if (issue.state !== 'CLOSED') left.push(`#${issue.number}이 닫히지 않았다`);
    if (issue.statuses.some(status => status !== 'Done')) left.push(`#${issue.number} 보드 상태가 Done이 아니다`);
  }
  for (const issue of refs) {
    if (!issue.commented) left.push(`Refs #${issue.number}에 #${pr.number} 머지 코멘트가 없다(pr-issue-sync)`);
  }
  if (local) {
    if (local.worktreeOnHead) left.push(`${local.worktreeOnHead}가 아직 ${pr.headRefName}에 있다(pc-worktree 「After merge」)`);
    if (local.localBranch) left.push(`로컬 브랜치 ${pr.headRefName}가 남아 있다`);
    if (local.mainBehind) left.push('메인 폴더 기본 브랜치가 upstream보다 뒤처져 있다');
  }
  if (forkBranch) left.push(`fork에 ${pr.headRefName} 브랜치가 남아 있다`);
  return left;
}

const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const gh = args => JSON.parse(run(GH, args));
const exists = (cmd, args, cwd) => { try { run(cmd, args, cwd); return true; } catch { return false; } };

function localFacts(main, repo, head) {
  let upstream = '';
  try { upstream = run('git', ['-C', main, 'remote', 'get-url', 'upstream']); } catch { return null; }
  if (!upstream.toLowerCase().includes(repo.toLowerCase())) return null;
  const worktrees = run('git', ['-C', main, 'worktree', 'list', '--porcelain']).split('\n\n');
  const onHead = worktrees.find(block => block.includes(`branch refs/heads/${head}\n`) || block.endsWith(`branch refs/heads/${head}`));
  const base = gh(['repo', 'view', repo, '--json', 'defaultBranchRef']).defaultBranchRef.name;
  let mainBehind = false;
  if (run('git', ['-C', main, 'branch', '--show-current']) === base) {
    exists('git', ['-C', main, 'fetch', '-q', 'upstream', base]);
    mainBehind = !exists('git', ['-C', main, 'merge-base', '--is-ancestor', `upstream/${base}`, 'HEAD']);
  }
  return {
    worktreeOnHead: onHead ? onHead.split('\n')[0].replace(/^worktree /, '') : null,
    localBranch: exists('git', ['-C', main, 'rev-parse', '--verify', '-q', `refs/heads/${head}`]),
    mainBehind,
  };
}

function facts(main, { repo, number }) {
  const pr = gh(['pr', 'view', String(number), '--repo', repo, '--json',
    'state,number,headRefName,mergedAt,body,closingIssuesReferences,headRepositoryOwner,headRepository']);
  if (pr.state !== 'MERGED') return null;
  const closes = pr.closingIssuesReferences.map(({ number: n }) => {
    const issue = gh(['issue', 'view', String(n), '--repo', repo, '--json', 'state,projectItems']);
    return { number: n, state: issue.state, statuses: issue.projectItems.map(item => item.status?.name ?? '') };
  });
  const closing = new Set(closes.map(issue => issue.number));
  const refs = [...new Set([...pr.body.matchAll(/\bRefs\s+#(\d+)/gi)].map(match => Number(match[1])))]
    .filter(n => !closing.has(n))
    .map(n => {
      const { comments } = gh(['issue', 'view', String(n), '--repo', repo, '--json', 'comments']);
      return { number: n, commented: comments.some(c => c.createdAt >= pr.mergedAt && c.body.includes(`#${number}`)) };
    });
  const fork = `${pr.headRepositoryOwner.login}/${pr.headRepository.name}`;
  const forkBranch = fork.toLowerCase() !== repo.toLowerCase()
    && exists(GH, ['api', `repos/${fork}/branches/${encodeURIComponent(pr.headRefName)}`]);
  return { pr, closes, refs, local: main ? localFacts(main, repo, pr.headRefName) : null, forkBranch };
}

if (require.main === module) {
  let input = '';
  process.stdin.on('data', chunk => { input += chunk; });
  process.stdin.on('end', () => {
    const { session_id: session } = JSON.parse(input);
    const doneFile = file('merged-prs-done', session);
    const done = new Set(lines(doneFile));
    const blocks = lines(file('merge-stop-blocks', session)).length;
    if (blocks >= MAX_BLOCKS) return;
    const left = [];
    for (const merged of recorded(session)) {
      const key = `${merged.repo} ${merged.number}`;
      if (done.has(key)) continue;
      let found;
      try { found = facts(process.argv[2], merged); } catch { continue; }
      const steps = found ? missing(found) : [];
      if (steps.length) left.push(`PR #${merged.number}: ${steps.join('; ')}`);
      else fs.appendFileSync(doneFile, `${key}\n`);
    }
    if (!left.length) return;
    fs.appendFileSync(file('merge-stop-blocks', session), 'x\n');
    console.log(JSON.stringify({
      decision: 'block',
      reason: `머지한 PR의 마무리가 남았다. branch-cleanup과 pr-issue-sync로 끝낸다. 막혀서 못 하는 단계는 무엇이 막았는지 보고한다.\n${left.join('\n')}`,
    }));
  });
}

module.exports = { missing, recorded };
