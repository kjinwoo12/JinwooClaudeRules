const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'keep-open-unity-')).replace(/\\/g, '/');
const open = `${root}/Open`, shut = `${root}/Open-wt1`;
for (const dir of [open, shut]) { fs.mkdirSync(`${dir}/Temp`, { recursive: true }); fs.mkdirSync(`${dir}/Assets`); fs.writeFileSync(`${dir}/Temp/UnityLockfile`, ''); }
const cases = [
  ['deny', `git -C ${open} pull -q --ff-only upstream develop`], ['deny', `M=${open}; ls $M; git -C $M pull --ff-only`], ['deny', `cd "${open}" && git switch develop`],
  ['deny', `git -C ${open}/Assets restore .`], ['deny', `git -c a=b -C ${open} merge x 2>/dev/null; echo`], ['deny', 'git pull', open], ['deny', `$M="${open}"; git -C $M checkout x`],
  ['ok', `git -C ${open} status -sb`], ['ok', `git -C ${open} fetch upstream`], ['ok', `git -C ${open} stash list`], ['ok', `git -C ${shut} pull --ff-only`],
  ['ok', `git -C ${shut} switch -c a && git -C ${open} log -1`], ['ok', `echo "git pull ${open}"`], ['ok', 'git pull', shut],
];
const holder = spawn('powershell', ['-NoProfile', '-Command', `$f=[IO.File]::Open('${open}/Temp/UnityLockfile','Open','ReadWrite','None'); 'held'; $null=[Console]::In.ReadLine()`]);
holder.stdout.once('data', () => {
  let wrong = 0;
  for (const [want, command, cwd = root] of cases) {
    const out = execFileSync('node', [path.join(__dirname, 'keep-open-unity.js')], { input: JSON.stringify({ tool_name: 'Bash', cwd, tool_input: { command } }) }).toString();
    const got = out.includes('"deny"') ? 'deny' : 'ok';
    if (got !== want) { wrong++; console.log(`WRONG want ${want} got ${got}: ${command}`); }
  }
  console.log(`${cases.length - wrong}/${cases.length}`);
  process.exitCode = wrong ? 1 : 0;
  holder.once('exit', () => fs.rmSync(root, { recursive: true, force: true }));
  holder.stdin.end('\n');
});
