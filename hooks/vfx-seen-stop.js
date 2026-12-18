// PC Stop hook: after handing VFX captures to a subagent (judge or worker), the thread must open an image itself before it stops.
// Blocks a stop where a VFX Agent call named a PNG and the thread never Read one of those files, nor any image after the call
// (user 12/18 「너가 시키고 끝내지 말고, 결과물을 네가 좀 본 다음에 어떻게 할지 판단 좀 해봐」).
const fs = require('fs');
const path = require('path');

const VFX = /vfx|이펙트|effect|파티클|particle|strip/i;
const IMAGE = /\.(png|jpe?g|webp)$/i;
const PNG_PATHS = /[^\s"'`()]+\.png/gi;
const base = p => path.basename(String(p).replace(/\\/g, '/')).toLowerCase();

function check(transcript) {
  const calls = [];
  for (const line of transcript.split('\n')) {
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    if (entry?.type !== 'assistant' || entry.isSidechain) continue;
    for (const c of entry.message?.content ?? []) if (c?.type === 'tool_use') calls.push(c);
  }
  let last = -1;
  for (let i = 0; i < calls.length; i++) {
    const prompt = String(calls[i].input?.prompt ?? '');
    if (/^(Agent|Task)$/.test(calls[i].name) && VFX.test(prompt) && /\.png/i.test(prompt)) last = i;
  }
  if (last < 0) return null;
  const handed = new Set((String(calls[last].input.prompt).match(PNG_PATHS) ?? []).map(base));
  const seen = calls.some((c, i) => c.name === 'Read' && IMAGE.test(c.input?.file_path ?? '')
    && (i > last || handed.has(base(c.input.file_path))));
  if (seen) return null;
  return 'VFX 캡처를 서브에이전트에게 넘기기만 하고 직접 열어 보지 않았다. 스트립이나 캡처 PNG를 Read로 열어 보이는 것, 결함, 다음에 바꿀 것을 스스로 적고, 심사 결과와 맞춰 다음 단계를 정한다(vfx-review 「Judge blind」; user 12/18 「너가 시키고 끝내지 말고, 결과물을 네가 좀 본 다음에 어떻게 할지 판단 좀 해봐」). 아직 결과물이 없으면 그대로 멈춘다.';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const call = (name, input, extra) => JSON.stringify({ type: 'assistant', ...extra, message: { content: [{ type: 'tool_use', name, input }] } });
  const judge = call('Agent', { prompt: 'Judge these VFX strips: F:/t/film/strip_A.png F:/t/film/strip_B.png. Reply in JSON.' });
  const t = (...lines) => lines.join('\n');
  assert.ok(check(t(judge)));
  assert.ok(check(t(call('Read', { file_path: 'F:/t/old/other.png' }), judge)));
  assert.ok(check(t(judge, call('Read', { file_path: 'F:/t/film/key.json' }))));
  assert.ok(check(t(judge, call('Read', { file_path: 'F:/t/film/strip_A.png' }, { isSidechain: true }))));
  assert.equal(check(t(judge, call('Read', { file_path: 'F:\\t\\film\\strip_A.png' }))), null);
  assert.equal(check(t(call('Read', { file_path: 'F:/t/film/strip_B.png' }), judge)), null);
  assert.equal(check(t(judge, call('Read', { file_path: 'F:/t/film/close_012.png' }))), null);
  assert.equal(check(t(call('Agent', { prompt: 'Find where the parry effect prefab is wired.' }))), null);
  assert.equal(check(t(call('Agent', { prompt: 'Review docs/a.png layout in the lecture chapter.' }))), null);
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
