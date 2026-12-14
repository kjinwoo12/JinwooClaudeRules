// PC Stop hook: a final answer must not rest on memory or on something not checked yet.
// Blocks a stop whose last message admits a claim came from memory or is still unverified (user 12/14 「기억에 의존하지 말고 검증하도록 훅 걸어놔」).
const fs = require('fs');

const UNVERIFIED = /(제 기억|기억에 (따른|의존)|기억으로는|기억하기로|기억나는 대로|확인하기 전|확인 전입니다|검증하기 전|검증 전입니다|검증한 것(은|이) 아닙|검증하지 (않|못)|확인하지 (않|못)|로 알고 있습니다|것으로 압니다|추정입니다|일 겁니다)/;
const TRIED = /확인 못 함/;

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
  if (!UNVERIFIED.test(text) || TRIED.test(text)) return null;
  return '최종 답에 기억에 기댄 내용이나 아직 검증하지 않은 내용이 있다. 지금 실행하거나 원본(파일, 페이지, 실행 결과)을 열어 검증한 뒤, 무엇으로 확인했는지와 함께 다시 보고한다. 찾아봐도 확인할 수 없으면 「확인 못 함」과 해 본 것을 적는다(user 12/14 「기억에 의존하지 말고 검증하도록 훅 걸어놔」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  assert.ok(check('문제 내용이 같은 개념인지는 제 기억에 따른 것이고, 직접 풀어 확인하기 전입니다.'));
  assert.ok(check('그 열은 검증한 것이 아닙니다.'));
  assert.ok(check('이 문제는 C#을 지원하는 것으로 압니다.'));
  assert.equal(check('문제 페이지를 열어 C# 지원을 확인했습니다. 다섯 문제를 풀어 예제 13개가 통과했습니다.'), null);
  assert.equal(check('규칙을 둔 이유는 확인 못 함. 커밋 기록과 규칙 파일을 검색했지만 설명이 없었습니다.'), null);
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
