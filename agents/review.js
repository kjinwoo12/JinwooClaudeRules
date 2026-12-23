// 백그라운드에 맡긴 일이 아직 할 만한 일인지 본다: 얼마나 됐는지, 최근에 무엇을 고쳤는지, 무엇을 되풀이하는지, 지금 무엇을 하는지.
//   node review.js [분]    이보다 오래 돈 것만 (기본 30). 최근에 기록이 움직인 세션을 모두 본다.
// 읽는 법: 최근 30분에 고친 것이 없거나 같은 실행만 되풀이하면 결과물을 직접 보고, 됐으면 멈추고 마무리한다.
const fs = require('fs'), path = require('path'), os = require('os');
const most = Number(process.argv[2] || 30), minute = 60000, now = Date.now();
const root = path.join(os.homedir(), '.claude', 'projects');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const lines = file => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
const clock = t => new Date(t).toTimeString().slice(0, 5);
const count = list => Object.entries(list.reduce((n, k) => (n[k] = (n[k] || 0) + 1, n), {})).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} x${n}`).join(', ');

const files = fs.readdirSync(root).flatMap(p => fs.readdirSync(path.join(root, p), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(root, p, e.name, 'subagents')))
  .filter(fs.existsSync).flatMap(walk).filter(f => /agent-[^/\\]+\.jsonl$/.test(f) && now - fs.statSync(f).mtimeMs < most * minute);
let shown = 0;
for (const file of files) {
  const id = path.basename(file, '.jsonl').replace('agent-', ''), journal = path.join(path.dirname(file), 'journal.jsonl');
  const book = fs.existsSync(journal) ? lines(journal) : [];
  if (book.some(b => b.type === 'result' && b.agentId === id)) continue;
  const own = book.find(b => b.type === 'started' && b.agentId === id), all = lines(file).filter(x => x.timestamp);
  // 대화를 물려받은 에이전트의 기록에는 띄우기 전의 것도 들어 있다: 파일이 생긴 때부터 센다
  const born = Math.max(Date.parse(all[0]?.timestamp) || now, fs.statSync(file).birthtimeMs), ran = (now - born) / minute;
  if (ran < most) continue;
  const did = all.filter(x => x.type === 'assistant' && Array.isArray(x.message?.content)).flatMap(x => x.message.content.map(c => ({ at: Date.parse(x.timestamp), ...c })));
  const uses = did.filter(d => d.type === 'tool_use' && d.at >= born), late = uses.filter(d => now - d.at < 30 * minute);
  const edits = list => list.filter(d => /^(Edit|Write)$/.test(d.name) || /sed -i|cat >/.test(d.input?.command || '')).length;
  const commits = list => list.filter(d => /git (-C \S+ )?commit/.test(d.input?.command || '')).length;
  const runs = list => list.flatMap(d => [...new Set((d.input?.command || '').match(/[\w.-]+\.(sh|ps1|cmd)\b/g) || [])]);
  const says = did.filter(d => d.type === 'text' && d.text.length > 30).slice(-3);
  shown++;
  console.log(`\n${own?.label || id}: ${Math.round(ran)}분째 (${clock(born)}부터), 마지막 움직임 ${clock(all.at(-1).timestamp)}`);
  console.log(`  최근 30분: 파일 고침 ${edits(late)}, 커밋 ${commits(late)} (모두 ${edits(uses)}, ${commits(uses)})  |  돌린 것: ${count(runs(late)) || '없음'}`);
  for (const s of says) console.log(`  ${clock(s.at)} ${s.text.replace(/\s+/g, ' ').slice(0, 160)}`);
}
console.log(shown ? '\n각각 결과물을 직접 보고 정한다: 됐으면 멈추고 마무리, 헤매면 범위를 줄인다, 아직 할 만하면 둔다.' : `${most}분 넘게 도는 일이 없다`);
