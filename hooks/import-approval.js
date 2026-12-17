// SessionStart hook (PC): CLAUDE.md @imports outside the project (the rules junction) load only when
// ~/.claude.json approves them for that project. The desktop app never shows the approval prompt, so a
// new folder or worktree silently runs without general.md. This approves it for the next session and
// tells this session to read the rules now. Test: node hooks/import-approval.js --test
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const rules = path.join(__dirname, '..', 'CLAUDE.md');

function projectKey(cwd) {
  let root = cwd;
  try { root = execFileSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || cwd; } catch {}
  return root.replace(/\\/g, '/');
}

function hasImport(cwd) {
  for (let dir = cwd; ; dir = path.dirname(dir)) {
    try { if (/^@\S/m.test(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8'))) return true; } catch {}
    if (path.dirname(dir) === dir) return false;
  }
}

// Returns the message for this session, or '' when nothing was missing.
function check(cwd, config) {
  if (!hasImport(cwd)) return '';
  const j = JSON.parse(fs.readFileSync(config, 'utf8'));
  j.projects = j.projects || {};
  const want = projectKey(cwd);
  const key = Object.keys(j.projects).find(k => k.toLowerCase() === want.toLowerCase()) || want;
  const p = j.projects[key] = j.projects[key] || { allowedTools: [] };
  if (p.hasClaudeMdExternalIncludesApproved === true) return '';
  p.hasClaudeMdExternalIncludesApproved = true;
  p.hasClaudeMdExternalIncludesWarningShown = true;
  fs.writeFileSync(config + '.tmp', JSON.stringify(j, null, 2));
  fs.renameSync(config + '.tmp', config);
  return `CLAUDE.md imports were not approved for ${key}, so the rules (general.md, project info.md) are NOT in your context. `
    + `Before anything else, read ${rules} and every file it @imports. Approval is now set; later sessions load them.`;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'import-approval-'));
  const proj = path.join(t, 'proj');
  fs.mkdirSync(proj);
  const config = path.join(t, 'claude.json');
  fs.writeFileSync(config, JSON.stringify({ projects: {} }));
  assert.strictEqual(check(proj, config), '', 'no CLAUDE.md import: silent');
  fs.writeFileSync(path.join(t, 'CLAUDE.md'), '@rules/CLAUDE.md\n');
  assert.match(check(proj, config), /NOT in your context/, 'parent import, unapproved: warns');
  const saved = JSON.parse(fs.readFileSync(config, 'utf8')).projects[projectKey(proj)];
  assert.strictEqual(saved.hasClaudeMdExternalIncludesApproved, true, 'approval written');
  assert.strictEqual(check(proj, config), '', 'already approved: silent');
  fs.rmSync(t, { recursive: true, force: true });
  console.log('ok');
} else {
  let input = '';
  process.stdin.on('data', d => { input += d; });
  process.stdin.on('end', () => {
    let cwd = process.cwd();
    try { cwd = JSON.parse(input).cwd || cwd; } catch {}
    let msg = '';
    try { msg = check(cwd, path.join(os.homedir(), '.claude.json')); } catch {}
    if (msg) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: msg } }));
  });
}
