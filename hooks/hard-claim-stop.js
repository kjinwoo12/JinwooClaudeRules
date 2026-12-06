// PC Stop hook: a message that calls a task hard or impossible must report the ways tried, never just stop there.
// Blocks a stop whose last message claims it can't be done without saying what was tried (user 12/6 「섣불리 어렵다고 판단하지 말고 어려우면 방법을 찾아」).
const fs = require('fs');

const HARD_CLAIM = /(어려워요|어렵습니다|어렵다고 (봐|판단)|(안|못) ?돼요|안 됩니다|불가능|(만들|할) 수 없|못 만들|그대로(는)? 안 나와)/;
const TRIED = /(해 ?봤|시도(했|해 ?봤)|써 ?봤|돌려 ?봤)/;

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
  if (!HARD_CLAIM.test(text) || TRIED.test(text)) return null;
  return '어렵다, 안 된다고 끝내지 않는다. 방법을 찾아 직접 해 보고, 그래도 막히면 해 본 방법과 결과를 적어 보고한다(user 12/6 「섣불리 어렵다고 판단하지 말고 어려우면 방법을 찾아」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const line = text => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  assert.ok(check('똑같이는 어려워요. 대신 가깝게는 할 수 있어요.'));
  assert.ok(check('실시간 화면에서는 그대로 안 나와요.'));
  assert.ok(check('이 방식으로는 만들 수 없어요.'));
  assert.equal(check('Blender로 변환해 봤는데 텍스처가 빠져서 어려워요. 다음은 glTF 직접 내보내기예요.'), null);
  assert.equal(check('모델을 넣고 골목을 다시 만들었어요.'), null);
  assert.equal(lastAssistantText([line('앞'), JSON.stringify({ type: 'user' }), line('뒤')].join('\n')), '뒤');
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
