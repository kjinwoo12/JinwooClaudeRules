// PC Stop hook: a message that says work matches a reference (video, frame, image) must point to a side-by-side comparison image.
// Blocks a stop that claims a look like the reference without one (user 12/6 「대충 만들지말고, 영상이랑 정확하게 "똑같은" 퀄리티로 만들어야해」).
const fs = require('fs');

const MATCH_CLAIM = /(영상|티저|레퍼런스|참고 이미지|원본)(처럼|과 같|이랑 같|과 똑같|이랑 똑같|에 가깝|과 비슷|이랑 비슷|풍)/;
const COMPARISON = /(비교|compare)[^\s]*\.(png|jpg|jpeg|webp)/i;

function lastAssistantText(transcript) {
  const lines = transcript.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry;
    try { entry = JSON.parse(lines[i]); } catch { continue; }
    if (entry?.type !== 'assistant') continue;
    const text = (entry.message?.content ?? []).filter(c => c?.type === 'text').map(c => c.text).join('\n');
    if (text) return text;
  }
  return '';
}

function check(text) {
  if (!MATCH_CLAIM.test(text) || COMPARISON.test(text)) return null;
  return '참고 영상이나 이미지와 같다, 가깝다고 말하려면 같은 구도로 찍은 나란히 비교 이미지(파일 이름에 비교 또는 compare)를 만들어 경로를 붙인다. 비교 없이 닮았다고 보고하지 않는다(user 12/6 「대충 만들지말고, 영상이랑 정확하게 "똑같은" 퀄리티로 만들어야해」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const line = text => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  assert.ok(check('티저처럼 비 오는 골목을 만들었습니다.'));
  assert.ok(check('영상에 가깝게 만든 부분'));
  assert.ok(check('영상과 똑같은 화면입니다.'));
  assert.equal(check('티저처럼 만들었습니다. 비교: shots/teaser_compare_f05.png'), null);
  assert.equal(check('골목 배경을 다시 만들었습니다.'), null);
  assert.equal(lastAssistantText([line('a'), JSON.stringify({ type: 'user' }), line('b')].join('\n')), 'b');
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
  const reason = check(lastAssistantText(transcript));
  if (reason) console.log(JSON.stringify({ decision: 'block', reason }));
});
