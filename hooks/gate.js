// One hook entry per event. The PC (or cloud) settings wire only this file; which check runs on which event and tool lives
// in hooks/gates.json, tracked here (before 12/19 it lived only in the PC's .claude/settings.local.json, outside the repo).
// Usage: node gate.js <Event> [--where pc|cloud] [--project <name>] [--work <folder>] [--team <repo name>] [--repo <folder>]
// Each matching check runs with the same stdin; their answers are merged (deny > ask > allow, Stop blocks joined into one
// reason). Every deny, ask and block is logged to <tmp>/claude-gate-log.tsv; `node gate.js --report` counts them, so a
// check that never fires shows up for removal and one that fires often shows a weak instruction (README 「운영」).
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LOG = path.join(os.tmpdir(), 'claude-gate-log.tsv');
const CTX = /^mcp__plugin_context-mode_context-mode__ctx_(execute|batch)$/;

function options(argv) {
  const o = { event: argv[0], where: 'pc' };
  for (let i = 1; i < argv.length; i += 2) o[argv[i].replace(/^--/, '')] = argv[i + 1];
  return o;
}

function checksFor(o, tool) {
  const all = JSON.parse(fs.readFileSync(path.join(__dirname, 'gates.json'), 'utf8')).checks;
  return all.filter(c => c.events.includes(o.event)
    && (c.where === 'both' || c.where === o.where)
    && (!c.project || c.project === o.project)
    && (!c.tool || tool === undefined || new RegExp(c.tool, c.flags ?? '').test(tool)));
}

function argsFor(c, o) {
  return (c.args ?? []).map(a => a.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? ''));
}

function run(c, o, data) {
  const r = spawnSync(process.execPath, [path.join(ROOT, c.script), ...argsFor(c, o)],
    { input: JSON.stringify(data), encoding: 'utf8', timeout: 60000 });
  if (r.stderr) process.stderr.write(r.stderr);
  const line = (r.stdout ?? '').trim().split('\n').filter(Boolean).pop();
  if (!line) return null;
  try { return JSON.parse(line); } catch { return { text: line }; }
}

function log(o, c, kind) {
  try { fs.appendFileSync(LOG, `${new Date().toISOString()}\t${o.event}\t${c.script}\t${kind}\n`); } catch {}
}

// context-mode tools run shell code: show it to the Bash checks as a Bash call (was ctx-as-bash.js).
function asBash(data) {
  const args = data.tool_input ?? {};
  const cmds = Array.isArray(args.commands) ? args.commands.map(c => (typeof c === 'string' ? c : c?.command ?? '')) : [];
  return { ...data, tool_name: 'Bash', tool_input: { command: [args.code, ...cmds].filter(Boolean).join('\n') } };
}

function preToolUse(o, data) {
  const viaCtx = CTX.test(data.tool_name ?? '');
  let input = viaCtx ? asBash(data) : data;
  let updated = null;
  const ctx = [];
  let allow = null;
  for (const c of checksFor(o, input.tool_name)) {
    const out = run(c, o, input)?.hookSpecificOutput;
    if (!out) continue;
    if (out.additionalContext) ctx.push(out.additionalContext);
    const d = out.permissionDecision;
    if (d === 'deny' || d === 'ask') {
      log(o, c, d);
      return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: d, permissionDecisionReason: out.permissionDecisionReason } };
    }
    if (out.updatedInput && !viaCtx) { updated = { ...(updated ?? {}), ...out.updatedInput }; input = { ...input, tool_input: { ...input.tool_input, ...out.updatedInput } }; }
    if (d === 'allow' && !viaCtx) allow = out.permissionDecisionReason ?? '';
  }
  if (!updated && allow === null && !ctx.length) return null;
  const out = { hookEventName: 'PreToolUse' };
  if (allow !== null || updated) out.permissionDecision = 'allow';
  if (allow) out.permissionDecisionReason = allow;
  if (updated) out.updatedInput = updated;
  if (ctx.length) out.additionalContext = ctx.join('\n');
  return { hookSpecificOutput: out };
}

function stop(o, data) {
  const reasons = [];
  for (const c of checksFor(o, data.tool_name)) {
    const out = run(c, o, data);
    if (out?.decision === 'block') { log(o, c, 'block'); reasons.push(out.reason); }
  }
  return reasons.length ? { decision: 'block', reason: reasons.join('\n') } : null;
}

function other(o, data) {
  const ctx = [];
  let block = null;
  for (const c of checksFor(o, data.tool_name)) {
    const out = run(c, o, data);
    if (!out) continue;
    if (out.decision === 'block') { log(o, c, 'block'); block = block ? `${block}\n${out.reason}` : out.reason; }
    if (out.hookSpecificOutput?.additionalContext) ctx.push(out.hookSpecificOutput.additionalContext);
    if (out.text) ctx.push(out.text);
  }
  if (block) return { decision: 'block', reason: block };
  return ctx.length ? { hookSpecificOutput: { hookEventName: o.event, additionalContext: ctx.join('\n') } } : null;
}

function report() {
  let lines = [];
  try { lines = fs.readFileSync(LOG, 'utf8').trim().split('\n').filter(Boolean); } catch {}
  const count = {};
  for (const l of lines) { const [, , script, kind] = l.split('\t'); count[`${script} ${kind}`] = (count[`${script} ${kind}`] ?? 0) + 1; }
  const fired = new Set(lines.map(l => l.split('\t')[2]));
  const checks = JSON.parse(fs.readFileSync(path.join(__dirname, 'gates.json'), 'utf8')).checks.map(c => c.script);
  console.log(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n}\t${k}`).join('\n'));
  console.log(`never fired since ${lines[0]?.split('\t')[0] ?? '-'}: ${[...new Set(checks)].filter(s => !fired.has(s)).join(', ')}`);
}

if (process.argv[2] === '--report') { report(); process.exit(0); }

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'gates.json'), 'utf8')).checks;
  for (const c of cfg) assert.ok(fs.existsSync(path.join(ROOT, c.script)), `missing ${c.script}`);
  const o = { event: 'PreToolUse', where: 'pc', project: 'project-gil', work: os.tmpdir(), team: 'ProjectGilRpgClient' };
  const deny = preToolUse(o, { tool_name: 'Bash', tool_input: { command: 'git stash' }, cwd: __dirname, session_id: 't' });
  assert.equal(deny?.hookSpecificOutput?.permissionDecision, 'deny');
  const viaCtx = preToolUse(o, { tool_name: 'mcp__plugin_context-mode_context-mode__ctx_execute', tool_input: { language: 'shell', code: 'git stash' }, cwd: __dirname, session_id: 't' });
  assert.equal(viaCtx?.hookSpecificOutput?.permissionDecision, 'deny');
  const viaBatch = preToolUse(o, { tool_name: 'mcp__plugin_context-mode_context-mode__ctx_batch', tool_input: { commands: ['git stash'] }, cwd: __dirname, session_id: 't' });
  assert.equal(viaBatch?.hookSpecificOutput?.permissionDecision, 'deny');
  assert.deepEqual(argsFor(cfg.find(c => c.script === 'hooks/merge-done-stop.js'), { work: 'W', team: 'T' }), ['W/T']);
  assert.equal(preToolUse(o, { tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: __dirname, session_id: 't' })?.hookSpecificOutput?.permissionDecision, undefined);
  const card = { tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: '어느 쪽?', options: [{ label: 'A (추천)', description: 'x' }, { label: 'B', description: 'y' }] }] } };
  assert.equal(preToolUse(o, card)?.hookSpecificOutput?.permissionDecision, 'deny');
  assert.equal(checksFor({ ...o, where: 'cloud' }, 'AskUserQuestion').length, 0);
  assert.ok(checksFor({ event: 'Stop', where: 'pc', project: 'sbs-education-docs' }).some(c => c.script.includes('deck-sync')));
  assert.ok(!checksFor({ event: 'Stop', where: 'pc', project: 'project-gil' }).some(c => c.script.includes('deck-sync')));
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const o = options(process.argv.slice(2));
  const data = JSON.parse(input || '{}');
  const out = o.event === 'PreToolUse' ? preToolUse(o, data)
    : o.event === 'Stop' || o.event === 'SubagentStop' ? stop(o, data)
    : other(o, data);
  if (out) console.log(JSON.stringify(out));
});
