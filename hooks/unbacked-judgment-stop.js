// PC Stop hook: a judgment about what is common, standard, or usual must carry its evidence in the same message.
// Blocks a stop whose last message says something is common or typical without a source or 「확인 못 함」 (user 12/13 「판단에는 반드시 객관적인 근거가 있어야 한다」).
const fs = require('fs');

const JUDGMENT = /(흔합니다|흔해요|흔한 (방식|구성|편|일)|일반적(입니다|이에요|인 (방식|구성|교육|과정|편))|보편적|표준적|대부분[^\n.]{0,40}니다|보통 [^\n.]{0,40}(합니다|씁니다|둡니다|찍습니다)|(양호|우수)(합니다|해요|해서|하고|하며|하니|한 (편|수준|상태)))/;
const EVIDENCE = /(https?:\/\/|근거|출처|확인 못 함)/;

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
  if (!JUDGMENT.test(text) || EVIDENCE.test(text)) return null;
  return '흔하다, 일반적이다, 양호하다 같은 판단에 근거가 없다. 이번 턴에 연 자료(링크, 파일 줄)를 근거로 붙이거나, 찾아보고 없으면 「확인 못 함」과 찾아본 것을 적는다. 근거를 못 대는 판단은 뺀다(user 12/13 「판단에는 반드시 객관적인 근거가 있어야 한다」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  assert.ok(check('네, 장르 자체는 일반적입니다. 학원 과정에서 콘솔 게임을 만드는 것은 흔한 구성입니다.'));
  assert.ok(check('입문 자료 대부분이 한 칸에 한 글자씩 그대로 찍습니다.'));
  assert.ok(check('격자 맵 위에서 가르치는 것은 흔한 방식입니다.'));
  assert.ok(check('메서드 길이는 양호해서, 새 규칙을 넣을 필요는 작습니다.'));
  assert.equal(check('흔한 구성입니다. 근거: https://example.com/curriculum 의 3주차 표.'), null);
  assert.equal(check('일반적인 구성인지는 확인 못 함. 학원 세 곳의 공개 커리큘럼을 찾아봤지만 과목 표가 없었습니다.'), null);
  assert.equal(check('네 장을 지우고 번호를 다시 매겼습니다.'), null);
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
