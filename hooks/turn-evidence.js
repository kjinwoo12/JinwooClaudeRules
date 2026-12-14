// Prints what the last turn did, for the claim-check Stop hook (agent type): the user's message, each tool call with a short result, and the final answer.
// Usage: node turn-evidence.js <transcript_path>   (or --test)
const fs = require('fs');

const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

function summarize(transcript) {
  const entries = [];
  for (const line of transcript.split('\n')) { try { entries.push(JSON.parse(line)); } catch {} }
  const isUserText = e => e?.type === 'user' && (typeof e.message?.content === 'string'
    || (Array.isArray(e.message?.content) && e.message.content.some(c => c?.type === 'text') && !e.message.content.some(c => c?.type === 'tool_result')));
  let start = 0;
  for (let i = entries.length - 1; i >= 0; i--) if (isUserText(entries[i])) { start = i; break; }
  const out = [];
  const u = entries[start]?.message?.content;
  out.push('USER: ' + clip(typeof u === 'string' ? u : (u ?? []).filter(c => c?.type === 'text').map(c => c.text).join(' '), 600));
  let finalText = '';
  for (const e of entries.slice(start + 1)) {
    const content = Array.isArray(e?.message?.content) ? e.message.content : [];
    for (const c of content) {
      if (e.type === 'assistant' && c?.type === 'tool_use') out.push(`CALL ${c.name}: ${clip(JSON.stringify(c.input), 300)}`);
      if (e.type === 'user' && c?.type === 'tool_result') out.push(`  RESULT: ${clip(typeof c.content === 'string' ? c.content : JSON.stringify(c.content), 300)}`);
    }
    const text = e?.type === 'assistant' ? content.filter(c => c?.type === 'text').map(c => c.text).join('\n') : '';
    if (text) finalText = text;
  }
  const head = out.slice(0, 1), calls = out.slice(1);
  const kept = calls.length > 120 ? ['(earlier calls omitted: ' + (calls.length - 120) + ' lines)', ...calls.slice(-120)] : calls;
  return [...head, `TOOL LINES: ${calls.length}`, ...kept, 'FINAL ANSWER:', finalText].join('\n');
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const t = [
    { type: 'user', message: { content: '이전 질문' } },
    { type: 'assistant', message: { content: [{ type: 'text', text: '이전 답' }] } },
    { type: 'user', message: { content: [{ type: 'text', text: 'C# 되는지 봐' }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: 'curl x' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', content: 'csharp:1' }] } },
    { type: 'assistant', message: { content: [{ type: 'text', text: '됩니다.' }] } },
  ].map(e => JSON.stringify(e)).join('\n');
  const s = summarize(t);
  assert.ok(s.startsWith('USER: C# 되는지 봐'));
  assert.ok(s.includes('CALL Bash') && s.includes('RESULT: csharp:1') && s.endsWith('됩니다.'));
  assert.ok(!s.includes('이전 답'));
  console.log('ok');
  process.exit(0);
}

console.log(summarize(fs.readFileSync(process.argv[2], 'utf8')));
