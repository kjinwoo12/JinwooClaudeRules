// PC Stop hook: once a subagent that was handed VFX captures (judge or worker) has reported back, the thread must open an image itself before it stops.
// Blocks a stop where the last such report came in and the thread Read no image after it: it took the scores and ended
// (user 12/18 「너가 시키고 끝내지 말고, 결과물을 네가 좀 본 다음에 어떻게 할지 판단 좀 해봐」).
const fs = require('fs');

const VFX = /vfx|이펙트|effect|파티클|particle|strip/i;
const IMAGE = /\.(png|jpe?g|webp)$/i;
const NOTE = /<tool-use-id>(toolu_\w+)</g;
const REASON = 'VFX 캡처를 넘긴 서브에이전트의 결과가 돌아온 뒤 캡처를 직접 열어 보지 않았다. 스트립이나 캡처 PNG를 Read로 열어 보이는 것, 결함, 다음에 바꿀 것을 스스로 적고, 심사 결과와 맞춰 다음 단계를 정한 뒤 보고한다(vfx-review 「Judge blind」; user 12/18 「너가 시키고 끝내지 말고, 결과물을 네가 좀 본 다음에 어떻게 할지 판단 좀 해봐」).';

function check(transcript) {
  const pending = new Set();
  let returned = -1, seen = -1;
  const arrive = (id, i) => { if (pending.delete(id) && pending.size === 0) returned = i; };
  transcript.split('\n').forEach((line, i) => {
    for (const note of line.matchAll(NOTE)) arrive(note[1], i);
    if (!line.includes('tool_use')) return;
    let entry;
    try { entry = JSON.parse(line); } catch { return; }
    if (entry.isSidechain || !Array.isArray(entry.message?.content)) return;
    for (const c of entry.message.content) {
      if (entry.type === 'assistant' && c?.type === 'tool_use') {
        const prompt = String(c.input?.prompt ?? '');
        if (/^(Agent|Task)$/.test(c.name) && VFX.test(prompt) && /\.png/i.test(prompt)) pending.add(c.id);
        if (c.name === 'Read' && IMAGE.test(c.input?.file_path ?? '')) seen = i;
      }
      if (entry.type === 'user' && c?.type === 'tool_result' && !/Async agent launched/.test(JSON.stringify(c.content))) arrive(c.tool_use_id, i);
    }
  });
  return returned > seen ? REASON : null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const call = (name, input, id, extra) => JSON.stringify({ type: 'assistant', ...extra, message: { content: [{ type: 'tool_use', id, name, input }] } });
  const result = (id, text) => JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text }] }] } });
  const note = id => JSON.stringify({ type: 'queue-operation', content: `<task-notification>\n<tool-use-id>${id}</tool-use-id>` });
  const judge = call('Agent', { prompt: 'Judge these VFX strips: F:/t/film/strip_A.png. Reply in JSON.' }, 'toolu_j1');
  const launched = result('toolu_j1', 'Async agent launched successfully.');
  const read = (p, extra) => call('Read', { file_path: p }, 'toolu_r', extra);
  const t = (...lines) => lines.join('\n');
  assert.equal(check(t(read('F:/t/film/strip_A.png'), judge, launched)), null);
  assert.ok(check(t(read('F:/t/film/strip_A.png'), judge, launched, note('toolu_j1'))));
  assert.ok(check(t(judge, result('toolu_j1', '{"readability":6,"art":5}'))));
  assert.ok(check(t(judge, launched, note('toolu_j1'), read('F:/t/film/key.json'))));
  assert.ok(check(t(judge, launched, note('toolu_j1'), read('F:/t/film/strip_A.png', { isSidechain: true }))));
  assert.equal(check(t(judge, launched, note('toolu_j1'), read('F:\\t\\film\\strip_A.png'))), null);
  assert.equal(check(t(judge, launched, note('toolu_j1'), read('F:/t/film/strip_A.png'), note('toolu_j1'))), null);
  const judge2 = call('Agent', { prompt: 'Judge these VFX strips: F:/t/film/strip_A.png. Reply in JSON.' }, 'toolu_j2');
  assert.equal(check(t(judge, judge2, note('toolu_j1'))), null);
  assert.ok(check(t(judge, judge2, note('toolu_j1'), note('toolu_j2'))));
  assert.equal(check(t(call('Agent', { prompt: 'Find where the parry effect prefab is wired.' }, 'toolu_a'), result('toolu_a', 'done'))), null);
  assert.equal(check(t(call('Agent', { prompt: 'Review docs/a.png layout in the lecture chapter.' }, 'toolu_b'), result('toolu_b', 'done'))), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  if (data.stop_hook_active) return;
  let transcript = '';
  try { transcript = fs.readFileSync(data.transcript_path, 'utf8'); } catch {}
  const reason = check(transcript);
  if (reason) console.log(JSON.stringify({ decision: 'block', reason }));
});
