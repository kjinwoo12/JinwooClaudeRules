// PC Stop hook (education docs repo): a chapter document edited in this session (Edit or Write, here or in a
// subagent) whose deck is listed in temp/pedagogy-audit/jobs.tsv must get that deck edited (update_presentation
// with its id) or the final answer must say 「덱에 해당 내용 없음」 (lecture-docs). argv[2]: the repo folder.
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_BLOCKS = 3;
const CHAPTER = /docs\/[^/"]+\/\d\d-[^/"]+\.md/g;

function deckMap(tsv) {
  const map = new Map();
  for (const line of tsv.split('\n')) {
    const [file, rest] = line.split('\t');
    if (file && rest) map.set(file.trim(), rest.trim().split(' ')[0]);
  }
  return map;
}

// chapter paths written by Edit or Write calls in the transcripts
function edited(logs) {
  return logs.flatMap(log => log.split('\n').filter(l => /"name":"(Edit|Write)"/.test(l))
    .flatMap(l => l.replace(/\\+/g, '/').match(CHAPTER) ?? []));
}

// changed: chapter paths; decks: path -> id; logs: transcript texts; last: final assistant text
function unsynced(changed, decks, logs, last) {
  if (last.includes('덱에 해당 내용 없음')) return [];
  const edits = logs.flatMap(log => log.split('\n').filter(l => l.includes('update_presentation')));
  return [...new Set(changed)]
    .filter(file => decks.has(file))
    .filter(file => !edits.some(l => l.includes(decks.get(file))))
    .map(file => `${file} → 덱 ${decks.get(file)}`);
}

function lastText(lines) {
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const e = JSON.parse(lines[i]);
      if (e.type !== 'assistant') continue;
      const text = (e.message?.content ?? []).filter(c => c.type === 'text').map(c => c.text).join('\n');
      if (text) return text;
    } catch {}
  }
  return '';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const decks = deckMap('docs/u/14-a.md\tID14 [언리얼] 14\ndocs/u/26-b.md\tID26 [언리얼] 26\n');
  assert.deepStrictEqual(unsynced(['docs/u/14-a.md'], decks, ['{"name":"update_presentation","presentationId":"ID14"}'], ''), []);
  assert.deepStrictEqual(unsynced(['docs/u/14-a.md', 'docs/u/26-b.md'], decks, ['update_presentation ID14'], ''), ['docs/u/26-b.md → 덱 ID26']);
  assert.deepStrictEqual(unsynced(['docs/u/26-b.md'], decks, ['read_presentation ID26'], ''), ['docs/u/26-b.md → 덱 ID26']);
  assert.deepStrictEqual(unsynced(['docs/u/26-b.md'], decks, [], '26장: 덱에 해당 내용 없음'), []);
  assert.deepStrictEqual(unsynced(['docs/u/99-x.md'], decks, [], ''), []);
  const edit = JSON.stringify({ name: 'Edit', input: { file_path: 'F:\\r\\docs\\u\\14-a.md' } });
  const read = JSON.stringify({ name: 'Read', input: { file_path: 'F:/r/docs/u/26-b.md' } });
  assert.deepStrictEqual(edited([edit + '\n' + read]), ['docs/u/14-a.md']);
  console.log('ok');
} else {
  let input = '';
  process.stdin.on('data', chunk => { input += chunk; });
  process.stdin.on('end', () => {
    const repo = process.argv[2];
    const { session_id: session, transcript_path: tp } = JSON.parse(input);
    const blockFile = path.join(os.tmpdir(), `deck-sync-blocks-${session}`);
    const blocks = fs.existsSync(blockFile) ? fs.readFileSync(blockFile, 'utf8').split('\n').filter(Boolean).length : 0;
    const tsv = path.join(repo, 'temp', 'pedagogy-audit', 'jobs.tsv');
    if (blocks >= MAX_BLOCKS || !tp || !fs.existsSync(tp) || !fs.existsSync(tsv)) return;
    const main = fs.readFileSync(tp, 'utf8');
    const subDir = path.join(path.dirname(tp), session, 'subagents');
    const logs = [main, ...(fs.existsSync(subDir) ? fs.readdirSync(subDir).filter(f => f.endsWith('.jsonl'))
      .map(f => fs.readFileSync(path.join(subDir, f), 'utf8')) : [])];
    const left = unsynced(edited(logs), deckMap(fs.readFileSync(tsv, 'utf8')), logs, lastText(main.split('\n').filter(Boolean)));
    if (!left.length) return;
    fs.appendFileSync(blockFile, 'x\n');
    console.log(JSON.stringify({
      decision: 'block',
      reason: `이번 세션에서 고친 장 문서의 덱을 고치지 않았다(lecture-docs: 문서를 고치면 같은 작업에서 덱도 고친다). 덱마다 update_presentation으로 반영하거나, 덱에 해당 내용이 없으면 최종 답에 장마다 「덱에 해당 내용 없음」을 적는다.\n${left.join('\n')}`,
    }));
  });
}
