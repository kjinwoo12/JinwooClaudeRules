// PC Stop hook: a final answer must not rest on memory or on something not checked yet.
// Blocks a stop whose last message admits a claim came from memory or is still unverified (user 12/14 「기억에 의존하지 말고 검증하도록 훅 걸어놔」),
// lists things it did not check in short form, or says 「확인 못 함」 without what was tried (user 12/19 「확인 안 한 것 이거는 또 지침 어긴거 아니냐」).
const fs = require('fs');

const UNVERIFIED = /(제 기억|기억에 (따른|의존)|기억으로는|기억하기로|기억나는 대로|확인하기 전|확인 전입니다|검증하기 전|검증 전입니다|검증한 것(은|이) 아닙|검증하지 (않|못)|확인하지 (않|못)|로 알고 있습니다|것으로 압니다|추정입니다|일 겁니다|(확인|검증|대조|실행|테스트) ?안 (한|함|했)|안 (봄|봤|읽어 ?봄|읽어 ?봤|열어 ?봄|열어 ?봤|돌림|돌렸|돌려 ?봄|돌려 ?봤))/;
const CANNOT = /확인 못 함/;
const TRIED = /확인 못 함[^\n]*(찾아|검색|열어|읽어|돌려|실행|시도|조회|해 ?봤|했지만|했으나|없었|실패|거부)/;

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

function check(raw) {
  const text = raw.replace(/「[^」]*」/g, '');
  if (CANNOT.test(text) && !TRIED.test(text)) return '확인하지 못했다고만 적고 해 본 것이 없다. 지금 실행하거나 원본을 열어 확인한다. 그래도 확인할 수 없을 때만, 같은 줄에 무엇을 해 봤는지 적는다(user 12/19 「확인 안 한 것 이거는 또 지침 어긴거 아니냐」).';
  if (!UNVERIFIED.test(text) || TRIED.test(text)) return null;
  return'최종 답에 기억에 기댄 내용이나 아직 검증하지 않은 내용이 있다. 지금 실행하거나 원본(파일, 페이지, 실행 결과)을 열어 검증한 뒤, 무엇으로 확인했는지와 함께 다시 보고한다. 찾아봐도 확인할 수 없으면 「확인 못 함」과 해 본 것을 적는다(user 12/14 「기억에 의존하지 말고 검증하도록 훅 걸어놔」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  assert.ok(check('문제 내용이 같은 개념인지는 제 기억에 따른 것이고, 직접 풀어 확인하기 전입니다.'));
  assert.ok(check('그 열은 검증한 것이 아닙니다.'));
  assert.ok(check('이 문제는 C#을 지원하는 것으로 압니다.'));
  assert.equal(check('문제 페이지를 열어 C# 지원을 확인했습니다. 다섯 문제를 풀어 예제 13개가 통과했습니다.'), null);
  assert.equal(check('규칙을 둔 이유는 확인 못 함. 커밋 기록과 규칙 파일을 검색했지만 설명이 없었습니다.'), null);
  assert.ok(check('확인 안 한 것: 메서드 길이는 정규식으로 센 근사치.'));
  assert.ok(check('각 파일이 책임을 여러 개 지는지는 안 읽어봄.'));
  assert.ok(check('두 파일의 같은 이름 헬퍼가 실제로 같은 코드인지는 안 봄.'));
  assert.ok(check('PlayMode 테스트는 안 돌림.'));
  assert.ok(check('내 추론(출처 없음): 실제 충돌 횟수는 확인 못 함. 주제 수는 근사치.'));
  assert.equal(check('「확인 안 한 것」 목록과 「안 봄」을 막는 검사를 넣었습니다.'), null);
  assert.equal(check('재병합으로 세어 보니 충돌은 3번이었습니다.'), null);
  const ponytail = fs.readFileSync(require('path').join(__dirname, '..', 'plugins', 'ponytail', 'skills', 'ponytail', 'SKILL.md'), 'utf8');
  assert.match(ponytail, /what you skipped or did not check/, 'ponytail 맺음 줄이 이 훅이 잡을 말을 적게 한다. 그 줄을 빼면 덜 한 일이 드러나지 않는다(user 12/19 「이걸 이용해서 덜 끝낸 일을 마져 하도록 시키는 원리인데」).');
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
