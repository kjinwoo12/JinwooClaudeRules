// PC Stop hook: the session's own todo list says whether the work is done, not the wording of the last answer.
// If the latest TodoWrite or update_plan list still has an item that is not done, the session goes back to it. A stop passes
// when the answer names a block only the user can clear with what was tried (same test as no-leftover-stop), or after
// 2 send-backs for the same user message. Done means the end state in general.md 「Done means the end state」
// (user 11/25 「다음부턴 끝까지 다 해」, 12/8 「남은 일이 있으면 끝내라고」, 12/19 「못한 거를 끝까지 하겠구나」).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { userBlocked, userTurns, lastAssistantText } = require('./lib/shared');

const MAX = 2;
const DONE = /^(completed|complete|done|cancelled|canceled|skipped)$/i;

// Items of the newest todo or plan list in the transcript: [{ content, status }].
function latestList(transcript) {
  const lines = transcript.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry;
    try { entry = JSON.parse(lines[i]); } catch { continue; }
    const content = entry?.type === 'assistant' ? entry.message?.content : null;
    if (!Array.isArray(content)) continue;
    for (const c of [...content].reverse()) {
      if (c?.type !== 'tool_use') continue;
      if (c.name === 'TodoWrite' && Array.isArray(c.input?.todos)) return c.input.todos;
      if (/update_plan$/.test(c.name ?? '') && Array.isArray(c.input?.items)) return c.input.items;
    }
  }
  return [];
}

function openItems(items) {
  return items.filter(i => !DONE.test(String(i?.status ?? '')) && !/^\s*(✓|\[x\])/i.test(i?.content ?? ''));
}

function decide(transcript, state) {
  const open = openItems(latestList(transcript));
  if (!open.length || userBlocked(lastAssistantText(transcript)) || state.count >= MAX) return null;
  state.count += 1;
  return `할 일 목록에 끝나지 않은 항목이 ${open.length}개 있다: ${open.slice(0, 3).map(i => `「${i.content}」`).join(', ')}. `
    + `보고로 끝내지 말고 지금 이어서 한다. 사용자만 풀 수 있는 막힘(권한, 로그인, 사용자 결정, 접근 거부)이면 같은 줄에 무엇이 막았는지와 해 본 것을 적고 멈춘다. `
    + `하지 않기로 한 항목은 목록에서 cancelled로 바꾼다. (${state.count}/${MAX})`;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const todo = todos => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'TodoWrite', input: { todos } }] } });
  const plan = items => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__ccd_turn__update_plan', input: { items } }] } });
  const say = text => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  const user = JSON.stringify({ type: 'user', message: { content: '해 줘' } });
  const fresh = () => ({ count: 0 });
  const t = [user, todo([{ content: 'PR 머지', status: 'completed' }, { content: '브랜치 정리', status: 'pending' }]), say('머지했어요.')].join('\n');
  assert.match(decide(t, fresh()), /브랜치 정리/);
  assert.equal(decide([user, todo([{ content: 'a', status: 'completed' }]), say('끝')].join('\n'), fresh()), null);
  assert.equal(decide([user, plan([{ content: 'a', status: 'done' }, { content: 'b', status: 'cancelled' }])].join('\n'), fresh()), null);
  assert.ok(decide([user, plan([{ content: 'b', status: 'in_progress' }])].join('\n'), fresh()));
  assert.equal(decide([user, say('계획 없음')].join('\n'), fresh()), null);
  assert.equal(decide([user, todo([{ content: '머지', status: 'pending' }]), say('머지하지 못했습니다. gh와 Chrome을 시도했지만 permission 오류로 거부됐습니다.')].join('\n'), fresh()), null);
  const s = fresh();
  assert.ok(decide(t, s)); assert.ok(decide(t, s)); assert.equal(decide(t, s), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  let transcript = '';
  try { transcript = fs.readFileSync(data.transcript_path, 'utf8'); } catch {}
  const file = path.join(os.tmpdir(), `todo-open-${String(data.session_id ?? 'x').replace(/[^\w-]/g, '')}.json`);
  const turn = userTurns(transcript);
  let state;
  try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  if (!state || state.turn !== turn) state = { turn, count: 0 };
  const reason = decide(transcript, state);
  try { fs.writeFileSync(file, JSON.stringify(state)); } catch {}
  if (reason) console.log(JSON.stringify({ decision: 'block', reason }));
});
