// PC Stop hook: the final answer's claims rest on what this turn checked. One hook for what used to be three
// (unverified-claim, hard-claim, unbacked-judgment): one process, one shared transcript reader, one message per stop.
// - memory or unchecked claims, or 「확인 못 함」 without what was tried (user 12/14 「기억에 의존하지 말고 검증하도록 훅 걸어놔」, 12/19 「확인 안 한 것 이거는 또 지침 어긴거 아니냐」)
// - "hard / impossible" without what was tried (user 12/6 「섣불리 어렵다고 판단하지 말고 어려우면 방법을 찾아」)
// - "common / standard / fine" without a source, or a claim about a code file the session never opened (user 12/13 「판단에는 반드시 객관적인 근거가 있어야 한다」, 12/19 「왜 잘못설명하지?」)
const fs = require('fs');
const { lastAssistantText, runStop } = require('./lib/shared');

const UNVERIFIED = /(제 기억|기억에 (따른|의존)|기억으로는|기억하기로|기억나는 대로|확인하기 전|확인 전입니다|검증하기 전|검증 전입니다|검증한 것(은|이) 아닙|검증하지 (않|못)|확인하지 (않|못)|로 알고 있습니다|것으로 압니다|추정입니다|일 겁니다|(확인|검증|대조|실행|테스트) ?안 (한|함|했)|안 (봄|봤|읽어 ?봄|읽어 ?봤|열어 ?봄|열어 ?봤|돌림|돌렸|돌려 ?봄|돌려 ?봤))/;
const CANNOT = /확인 못 함/;
const CANNOT_TRIED = /확인 못 함[^\n]*(찾아|검색|열어|읽어|돌려|실행|시도|조회|해 ?봤|했지만|했으나|없었|실패|거부)/;
const HARD_CLAIM = /(어려워요|어렵습니다|어렵다고 (봐|판단)|(안|못) ?돼요|안 됩니다|불가능|(만들|할) 수 없|못 만들|그대로(는)? 안 나와)/;
const HARD_TRIED = /(해 ?봤|시도(했|해 ?봤)|써 ?봤|돌려 ?봤)/;
const JUDGMENT = /(흔합니다|흔해요|흔한 (방식|구성|편|일)|일반적(입니다|이에요|인 (방식|구성|교육|과정|편))|보편적|표준적|대부분[^\n.]{0,40}니다|보통 [^\n.]{0,40}(합니다|씁니다|둡니다|찍습니다)|(양호|우수)(합니다|해요|해서|하고|하며|하니|한 (편|수준|상태)))/;
const EVIDENCE = /(https?:\/\/|근거|출처|확인 못 함)/;
const FILE_CLAIM = /(이미 [^\n]{0,20}(합니다|해요)|막습니다|막아 줍니다|검사합니다|강제합니다|보장합니다)/;
const CODE_FILE = /`([\w./\\-]+\.(?:js|cs|py|sh|ps1|yml|asmdef))(?::\d+)?`/g;

function checkUnverified(raw) {
  const text = raw.replace(/「[^」]*」/g, '');
  if (CANNOT.test(text) && !CANNOT_TRIED.test(text)) return '확인하지 못했다고만 적고 해 본 것이 없다. 지금 실행하거나 원본을 열어 확인한다. 그래도 확인할 수 없을 때만, 같은 줄에 무엇을 해 봤는지 적는다(user 12/19 「확인 안 한 것 이거는 또 지침 어긴거 아니냐」).';
  if (!UNVERIFIED.test(text) || CANNOT_TRIED.test(text)) return null;
  return'최종 답에 기억에 기댄 내용이나 아직 검증하지 않은 내용이 있다. 지금 실행하거나 원본(파일, 페이지, 실행 결과)을 열어 검증한 뒤, 무엇으로 확인했는지와 함께 다시 보고한다. 찾아봐도 확인할 수 없으면 「확인 못 함」과 해 본 것을 적는다(user 12/14 「기억에 의존하지 말고 검증하도록 훅 걸어놔」).';
}

function checkHard(text) {
  if (!HARD_CLAIM.test(text) || HARD_TRIED.test(text)) return null;
  return '어렵다, 안 된다고 끝내지 않는다. 방법을 찾아 직접 해 보고, 그래도 막히면 해 본 방법과 결과를 적어 보고한다(user 12/6 「섣불리 어렵다고 판단하지 말고 어려우면 방법을 찾아」).';
}

function checkJudgment(text) {
  if (!JUDGMENT.test(text) || EVIDENCE.test(text)) return null;
  return '흔하다, 일반적이다, 양호하다 같은 판단에 근거가 없다. 이번 턴에 연 자료(링크, 파일 줄)를 근거로 붙이거나, 찾아보고 없으면 「확인 못 함」과 찾아본 것을 적는다. 근거를 못 대는 판단은 뺀다(user 12/13 「판단에는 반드시 객관적인 근거가 있어야 한다」).';
}

function toolInputs(transcript) {
  return transcript.split('\n').flatMap(line => {
    let entry;
    try { entry = JSON.parse(line); } catch { return []; }
    if (entry?.type !== 'assistant' || !Array.isArray(entry.message?.content)) return [];
    return entry.message.content.filter(c => c?.type === 'tool_use').map(c => JSON.stringify(c.input));
  }).join('\n');
}

function checkFileClaims(text, inputs) {
  const unopened = text.split(/\n|(?<=다\.)\s/)
    .filter(sentence => FILE_CLAIM.test(sentence) && !sentence.includes('확인 못 함'))
    .flatMap(sentence => [...sentence.matchAll(CODE_FILE)].map(m => m[1].split(/[\\/]/).pop()))
    .filter(name => !inputs.includes(name));
  if (!unopened.length) return null;
  return `열어 보지 않은 파일이 무엇을 한다고 단정했다: ${[...new Set(unopened)].join(', ')}. 지금 파일을 읽고 맞는지 확인한 뒤 고쳐 답한다. 소개 문서만 읽은 것은 확인이 아니다(user 12/19 「왜 잘못설명하지?」).`;
}

function check(transcript) {
  const text = lastAssistantText(transcript);
  const reasons = [checkUnverified(text), checkHard(text), checkJudgment(text) ?? checkFileClaims(text, toolInputs(transcript))].filter(Boolean);
  return reasons.length ? reasons.join('\n') : null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const line = text => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  assert.ok(checkUnverified('문제 내용이 같은 개념인지는 제 기억에 따른 것이고, 직접 풀어 확인하기 전입니다.'));
  assert.ok(checkUnverified('그 열은 검증한 것이 아닙니다.'));
  assert.ok(checkUnverified('이 문제는 C#을 지원하는 것으로 압니다.'));
  assert.equal(checkUnverified('문제 페이지를 열어 C# 지원을 확인했습니다. 다섯 문제를 풀어 예제 13개가 통과했습니다.'), null);
  assert.equal(checkUnverified('규칙을 둔 이유는 확인 못 함. 커밋 기록과 규칙 파일을 검색했지만 설명이 없었습니다.'), null);
  assert.ok(checkUnverified('확인 안 한 것: 메서드 길이는 정규식으로 센 근사치.'));
  assert.ok(checkUnverified('각 파일이 책임을 여러 개 지는지는 안 읽어봄.'));
  assert.ok(checkUnverified('두 파일의 같은 이름 헬퍼가 실제로 같은 코드인지는 안 봄.'));
  assert.ok(checkUnverified('PlayMode 테스트는 안 돌림.'));
  assert.ok(checkUnverified('내 추론(출처 없음): 실제 충돌 횟수는 확인 못 함. 주제 수는 근사치.'));
  assert.equal(checkUnverified('「확인 안 한 것」 목록과 「안 봄」을 막는 검사를 넣었습니다.'), null);
  assert.equal(checkUnverified('재병합으로 세어 보니 충돌은 3번이었습니다.'), null);
  const ponytail = fs.readFileSync(require('path').join(__dirname, '..', 'plugins', 'ponytail', 'skills', 'ponytail', 'SKILL.md'), 'utf8');
  assert.match(ponytail, /what you skipped or did not check/, 'ponytail 맺음 줄이 이 훅이 잡을 말을 적게 한다. 그 줄을 빼면 덜 한 일이 드러나지 않는다(user 12/19 「이걸 이용해서 덜 끝낸 일을 마져 하도록 시키는 원리인데」).');
  assert.ok(checkHard('똑같이는 어려워요. 대신 가깝게는 할 수 있어요.'));
  assert.ok(checkHard('실시간 화면에서는 그대로 안 나와요.'));
  assert.ok(checkHard('이 방식으로는 만들 수 없어요.'));
  assert.equal(checkHard('Blender로 변환해 봤는데 텍스처가 빠져서 어려워요. 다음은 glTF 직접 내보내기예요.'), null);
  assert.equal(checkHard('모델을 넣고 골목을 다시 만들었어요.'), null);
  assert.ok(checkJudgment('네, 장르 자체는 일반적입니다. 학원 과정에서 콘솔 게임을 만드는 것은 흔한 구성입니다.'));
  assert.ok(checkJudgment('입문 자료 대부분이 한 칸에 한 글자씩 그대로 찍습니다.'));
  assert.ok(checkJudgment('격자 맵 위에서 가르치는 것은 흔한 방식입니다.'));
  assert.ok(checkJudgment('메서드 길이는 양호해서, 새 규칙을 넣을 필요는 작습니다.'));
  assert.equal(checkJudgment('흔한 구성입니다. 근거: https://example.com/curriculum 의 3주차 표.'), null);
  assert.equal(checkJudgment('일반적인 구성인지는 확인 못 함. 학원 세 곳의 공개 커리큘럼을 찾아봤지만 과목 표가 없었습니다.'), null);
  assert.equal(checkJudgment('네 장을 지우고 번호를 다시 매겼습니다.'), null);
  const claim = '다만 `Gil.Logic.asmdef`, VContainer, `repo-lint.js`가 이미 그 일을 합니다. 예시에 C#과 Unity가 없습니다.';
  const opened = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', input: { command: 'cat .github/scripts/repo-lint.js Gil.Logic.asmdef' } }] } });
  assert.match(checkFileClaims(claim, toolInputs('')), /Gil\.Logic\.asmdef, repo-lint\.js/);
  assert.equal(checkFileClaims(claim, toolInputs(opened)), null);
  assert.equal(checkFileClaims('`CombatFlowBoss.cs`가 755줄로 가장 큽니다.', ''), null);
  assert.equal(lastAssistantText([line('앞'), JSON.stringify({ type: 'user' }), line('뒤')].join('\n')), '뒤');
  assert.equal(check(line('제 기억으로는 흔한 방식입니다.')).split('\n').length, 2);
  console.log('ok');
  process.exit(0);
}

runStop(check);
