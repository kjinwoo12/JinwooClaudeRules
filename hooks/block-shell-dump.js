// PreToolUse hook (PC, Bash, PowerShell): context-mode cuts shell output over 4 KB down to a search pointer, so printing a
// file with cat, Get-Content, head, tail, or sed -n loses it. A ranged Read is never cut: deny the dump and point to Read.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const CAP = 4096;
const DUMP = /^(cat|type|Get-Content|gc|head|tail|sed)$/i;
const LIMITERS = /^(head|tail|Select-Object|select|more|less)$/i;

const words = text => (text.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map(w => w.replace(/^["']|["']$/g, ''));

function resolve(file, cwd, dir = false) {
  const drive = file.match(/^\/([a-zA-Z])(\/.*)?$/);
  const p = drive ? `${drive[1]}:/${drive[2] ?? ''}` : file.replace(/^~(?=[\\/]|$)/, process.env.USERPROFILE ?? process.env.HOME ?? '~');
  try {
    const full = path.resolve(cwd ?? '.', p);
    const stat = fs.statSync(full);
    return (dir ? stat.isDirectory() : stat.isFile()) ? full : null;
  } catch { return null; }
}

// Lines a limiter (head -n 20, tail -5, Select-Object -First 20, Get-Content -TotalCount 20, sed -n 'a,bp') keeps.
function pick(lines, cmd, args) {
  const bytes = args.indexOf('-c');
  if (bytes >= 0 && /^(head|tail)$/i.test(cmd)) return [lines.join('\n').slice(0, Math.abs(parseInt(args[bytes + 1], 10)) || 0)];
  const num = args.find(a => /^-?\d+$/.test(a.replace(/^-n/, '')) || /^\d+$/.test(a));
  const n = num ? Math.abs(parseInt(num.replace(/^-n/, ''), 10)) : 10;
  const flag = (re) => { const i = args.findIndex(a => re.test(a)); return i >= 0 ? parseInt(args[i + 1], 10) : null; };
  if (/^sed$/i.test(cmd)) {
    const m = args.join(' ').match(/(\d+)(?:,(\d+|\$))?p/);
    if (!m) return lines;
    return lines.slice(+m[1] - 1, !m[2] ? +m[1] : m[2] === '$' ? lines.length : +m[2]);
  }
  if (/^(Select-Object|select)$/i.test(cmd)) {
    const first = flag(/^-First$/i); const last = flag(/^-Last$/i);
    return first != null ? lines.slice(0, first) : last != null ? lines.slice(-last) : lines;
  }
  if (/^(more|less)$/i.test(cmd)) return lines;
  return /^tail$/i.test(cmd) ? lines.slice(-n) : lines.slice(0, n);
}

function dumpedBytes(command, cwd) {
  let total = 0;
  const files = [];
  const gits = [];
  for (const segment of command.split(/\n|;|&&|\|\|/)) {
    const stages = segment.split('|').map(s => words(s.trim().replace(/^(do|then|else)\s+/, '')));
    const [cmd, ...args] = stages[0];
    if (/^(cd|Set-Location|pushd)$/i.test(cmd ?? '') && args[0]) cwd = resolve(args[0], cwd, true) ?? cwd;
    if (/<<|>/.test(segment)) continue;
    if (!stages.slice(1).every(([c]) => c && LIMITERS.test(c))) continue;
    // Read-only git output (diff, log, show) is measured by running the same command.
    const [gitDir, gitArgs] = args[0] === '-C' ? [resolve(args[1] ?? '', cwd, true) ?? cwd, args.slice(2)] : [cwd, args];
    if (cmd === 'git' && /^(diff|log|show)$/.test(gitArgs[0] ?? '')) {
      let out = '';
      try {
        out = execFileSync('git', ['--no-pager', ...gitArgs], { cwd: gitDir, encoding: 'utf8', timeout: 3000, maxBuffer: 1 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
      } catch (e) { out = e.code === 'ENOBUFS' ? String(e.stdout ?? '') : ''; }
      let lines = out.split('\n');
      for (const [c, ...a] of stages.slice(1)) lines = pick(lines, c, a);
      total += Buffer.byteLength(lines.join('\n'));
      gits.push(`git ${gitArgs.join(' ')}`);
      continue;
    }
    if (!cmd || !DUMP.test(cmd) || (/^sed$/i.test(cmd) && !args.includes('-n'))) continue;
    const valueFlags = /^-(Encoding|n|First|Last|TotalCount|Head|Tail|ReadCount|Delimiter)$/i;
    const operands = args.filter((a, i) => !a.startsWith('-') && !valueFlags.test(args[i - 1] ?? '') && !/^\d+$/.test(a) && !/^\d+(,(\d+|\$))?p$/.test(a));
    const found = operands.map(a => resolve(a, cwd)).filter(Boolean);
    if (!found.length) continue;
    let lines = found.flatMap(f => fs.readFileSync(f, 'utf8').split('\n'));
    if (!/^(cat|type)$/i.test(cmd)) {
      const count = args.find((a, i) => /^-(TotalCount|Head|First)$/i.test(args[i - 1] ?? '')) ?? null;
      const tail = args.find((a, i) => /^-(Tail|Last)$/i.test(args[i - 1] ?? '')) ?? null;
      if (/^(Get-Content|gc)$/i.test(cmd)) lines = count ? lines.slice(0, +count) : tail ? lines.slice(-tail) : lines;
      else lines = pick(lines, cmd, args);
    }
    for (const [c, ...a] of stages.slice(1)) lines = pick(lines, c, a);
    total += Buffer.byteLength(lines.join('\n'));
    files.push(...found);
  }
  return { total, files, gits };
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const os = require('os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dump-'));
  fs.writeFileSync(path.join(dir, 'big.md'), 'x'.repeat(99) + '\n'.repeat(1) + Array(100).fill('y'.repeat(99)).join('\n'));
  fs.writeFileSync(path.join(dir, 'small.md'), 'short\n');
  const over = c => dumpedBytes(c, dir).total > CAP;
  assert.ok(over('cat big.md'));
  assert.ok(over('cat small.md; echo ---; cat big.md | head -150'));
  assert.ok(over('Get-Content big.md -Encoding utf8'));
  assert.ok(over("sed -n '1,90p' big.md"));
  assert.ok(!over('cat small.md'));
  assert.ok(!over('head -20 big.md'));
  assert.ok(!over("sed -n '1,20p' big.md"));
  assert.ok(!over('Get-Content big.md -TotalCount 20'));
  assert.ok(!over('cat big.md | grep y | wc -l'));
  assert.ok(!over('cat big.md > copy.md'));
  assert.ok(!over('cat $f'));
  assert.ok(!over('tail -c 300 big.md'));
  assert.ok(dumpedBytes(`cd "${dir}" && sed -n '1,90p' big.md`, os.homedir()).total > CAP);
  assert.ok(dumpedBytes('git log -p', __dirname).total > CAP);
  assert.ok(dumpedBytes('git log --oneline -3', __dirname).total <= CAP);
  assert.ok(dumpedBytes(`git -C "${__dirname}" log -p | head -5`, dir).total <= CAP);
  assert.ok(over(`cat ${path.join(dir, 'big.md').replace(/^([A-Za-z]):\\/, (m, d) => `/${d.toLowerCase()}/`).replace(/\\/g, '/')}`));
  fs.rmSync(dir, { recursive: true });
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const { tool_input: args, cwd } = JSON.parse(input);
  const { total, files, gits } = dumpedBytes(args?.command ?? '', cwd);
  if (total <= CAP) return;
  const how = [
    files.length && `파일은 Read 도구에 offset: 1, limit: 2000(일부면 그 줄 범위)을 붙여 읽는다(범위 붙인 Read는 잘리지 않는다): ${files.join(', ')}`,
    gits.length && `git 출력은 --stat으로 먼저 보고 경로 하나씩 보거나, ctx_execute에서 필요한 답만 출력한다: ${gits.join(', ')}`,
  ].filter(Boolean).join(' ');
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `이 명령은 ${total} B를 출력한다. context-mode가 4 KB 넘는 셸 출력을 잘라 검색 안내만 남긴다. ${how}`,
    },
  }));
});
