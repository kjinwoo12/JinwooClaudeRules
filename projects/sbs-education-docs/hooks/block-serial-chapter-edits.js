// PreToolUse hook (Edit|Write): the thread itself edits at most one chapter file (docs/<course>/NN-*.md) per session; more chapters go to one subagent each (dev:lecture (doc-fanout); user 12/7 「문서 수정할 때 자꾸 서브 에이전트 안쓰고 하나씩 처리하니까 스킬로 만들어」). Subagent calls carry agent_id and pass.
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHAPTER = /[\\/]docs[\\/][^\\/]+[\\/]\d\d-[^\\/]+\.md$/;

function check(input, seen) {
  if (input.agent_id) return null;
  const file = (input.tool_input?.file_path ?? '').replace(/\\/g, '/').toLowerCase();
  if (!CHAPTER.test(file)) return null;
  if (seen.length === 0 || seen.includes(file)) { if (!seen.includes(file)) seen.push(file); return null; }
  return `장 문서를 스레드가 하나씩 고치지 않는다(이미 고친 장: ${path.basename(seen[0])}). 장마다 서브에이전트 하나를 한 번에 띄운다: JinwooClaudeRules/plugins/dev/skills/lecture/SKILL.md`;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const seen = [];
  const e = f => ({ tool_input: { file_path: f } });
  assert.equal(check(e('F:\\r\\docs\\algorithm\\01-a.md'), seen), null);
  assert.equal(check(e('F:/r/docs/algorithm/01-a.md'), seen), null);
  assert.equal(check(e('F:/r/docs/algorithm/README.md'), seen), null);
  assert.equal(check(e('F:/r/temp/deck/ALGO.md'), seen), null);
  assert.ok(check(e('F:/r/docs/algorithm/02-b.md'), seen));
  assert.equal(check({ ...e('F:/r/docs/algorithm/02-b.md'), agent_id: 'x' }, seen), null);
  console.log('ok');
  process.exit(0);
}

let raw = '';
process.stdin.on('data', c => { raw += c; });
process.stdin.on('end', () => {
  const input = JSON.parse(raw);
  const store = path.join(os.tmpdir(), `chapter-edits-${input.session_id ?? 'none'}.json`);
  let seen = [];
  try { seen = JSON.parse(fs.readFileSync(store, 'utf8')); } catch {}
  const reason = check(input, seen);
  fs.writeFileSync(store, JSON.stringify(seen));
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }));
  }
});
