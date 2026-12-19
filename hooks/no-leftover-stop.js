// PC Stop and SubagentStop hook: an unfinished final answer goes back to work instead of ending.
// One hook for what used to be no-leftover, unverified-claim, hard-claim and unbacked-judgment (user 12/19: they exist so that
// 「못 했어요」 never ends the work; the blocked stop sends the session back to finish it, 「못한 거를 끝까지 하겠구나」).
// - Unfinished signals: leftovers, 「하지 못했」, 「확인 못 함」, memory or unchecked claims, "hard / impossible", unsourced
//   "common / fine" judgments, claims about code files never opened. Each sends the session back to do that work now.
// - A stop is allowed only when the answer names a block only the user can clear (permission, login, the user's decision,
//   access refused) and what was tried; asking the user for a next message (「원하시면」, 「보내 주시면」) never passes.
// - Loop cap: the same signal is sent back at most 2 times and any signals at most 4 times per user message; after that
//   the honest unfinished report passes.
// Sources: user 12/8 「남은 일이 있으면 끝내라고」, 12/14 「기억에 의존하지 말고 검증하도록 훅 걸어놔」, 12/6 「섣불리 어렵다고 판단하지 말고 어려우면 방법을 찾아」,
// 12/13 「판단에는 반드시 객관적인 근거가 있어야 한다」, 12/19 「왜 잘못설명하지?」.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { TRIED, lastAssistantText } = require('./lib/shared');

const LEFTOVER = /(남은 (일|것|작업|항목)|남아 있(어요|습니다|는)|못 했|하지 못했|손대지 않았|넣지 않았|반영하지 않았|확인해 주세요|(보내|말씀해|알려|요청해|입력해) ?주시면|다시 (요청|보내)해? ?주세요|확인이 필요|봐 주세요|원하시면|필요하면 .{0,20}(할게요|하겠습니다|하세요)|추후|나중에 .{0,10}(할|하겠|해야)|후속 (작업|과제)|(하|보|확인하|돌리|고치|옮기|넣|건드리|대조하|만들|렌더링하|렌더하|렌더링해 보|렌더해 보)지(는|도)? (않았|못했)|이 순서는 고치지|(did not|didn't) (re-?render|render|re-?view|re-?check|check|run|view|look|fix|add|do)|not done|left (it|this|that|these|them) (alone|as is))/i;
const NONE_LEFT = /남은 (일|것|작업|항목)(은|이)? (없|모두 끝)/;
const ASK_USER = /((보내|말씀해|알려|요청해|입력해) ?주시면|다시 (요청|보내)해? ?주세요|확인해 주세요|봐 주세요|원하시면|필요하면 .{0,20}(할게요|하겠습니다|하세요))/;
const UNVERIFIED = /(제 기억|기억에 (따른|의존)|기억으로는|기억하기로|기억나는 대로|확인하기 전|확인 전입니다|검증하기 전|검증 전입니다|검증한 것(은|이) 아닙|검증하지 (않|못)|확인하지 (않|못)|로 알고 있습니다|것으로 압니다|추정입니다|일 겁니다|(확인|검증|대조|실행|테스트) ?안 (한|함|했)|안 (봄|봤|읽어 ?봄|읽어 ?봤|열어 ?봄|열어 ?봤|돌림|돌렸|돌려 ?봄|돌려 ?봤))/;
const CANNOT = /확인 못 함/;
const HARD_CLAIM = /(어려워요|어렵습니다|어렵다고 (봐|판단)|(안|못) ?돼요|안 됩니다|불가능|(만들|할) 수 없|못 만들|그대로(는)? 안 나와)/;
const JUDGMENT = /(흔합니다|흔해요|흔한 (방식|구성|편|일)|일반적(입니다|이에요|인 (방식|구성|교육|과정|편))|보편적|표준적|대부분[^\n.]{0,40}니다|보통 [^\n.]{0,40}(합니다|씁니다|둡니다|찍습니다)|(양호|우수)(합니다|해요|해서|하고|하며|하니|한 (편|수준|상태)))/;
const EVIDENCE = /(https?:\/\/|근거|출처|확인 못 함)/;
const FILE_CLAIM = /(이미 [^\n]{0,20}(합니다|해요)|막습니다|막아 줍니다|검사합니다|강제합니다|보장합니다)/;
const CODE_FILE = /`([\w./\\-]+\.(?:js|cs|py|sh|ps1|yml|asmdef))(?::\d+)?`/g;
const USER_BLOCK = /(권한|승인이 필요|사용자 결정|결정 카드|로그인이 필요|비밀번호|접근(이)? (안 ?돼|불가|막혀|거부)|거부(됐|되었|당했)|denied|permission|\b40[13]\b|결제가 필요|사용자만)/i;
const SAME_MAX = 2;
const TURN_MAX = 4;

function toolInputs(transcript) {
  return transcript.split('\n').flatMap(line => {
    let entry;
    try { entry = JSON.parse(line); } catch { return []; }
    if (entry?.type !== 'assistant' || !Array.isArray(entry.message?.content)) return [];
    return entry.message.content.filter(c => c?.type === 'tool_use').map(c => JSON.stringify(c.input));
  }).join('\n');
}

// What in the answer is unfinished: [{ key, kind }]. kind 'ask' never passes, 'open' passes with a user-only block.
function signals(raw, inputs = '') {
  const text = raw.replace(/「[^」]*」/g, '').replace(new RegExp(NONE_LEFT.source, 'g'), '');
  const found = [];
  const add = (m, kind) => { if (m) found.push({ key: m[0].trim(), kind }); };
  add(text.match(ASK_USER), 'ask');
  add(text.match(LEFTOVER), 'open');
  add(text.match(UNVERIFIED), 'open');
  add(text.match(CANNOT), 'open');
  add(text.match(HARD_CLAIM), 'open');
  if (JUDGMENT.test(text) && !EVIDENCE.test(text)) add(text.match(JUDGMENT), 'open');
  const unopened = text.split(/\n|(?<=다\.)\s/)
    .filter(s => FILE_CLAIM.test(s) && !s.includes('확인 못 함'))
    .flatMap(s => [...s.matchAll(CODE_FILE)].map(m => m[1].split(/[\\/]/).pop()))
    .filter(name => !inputs.includes(name));
  for (const name of new Set(unopened)) found.push({ key: `열지 않은 ${name}`, kind: 'open' });
  return found;
}

// A stop the user has to clear: the same line names the block and what was tried.
function userBlocked(raw) {
  return raw.split('\n').some(line => USER_BLOCK.test(line) && TRIED.test(line));
}

function reason(hit, same, turn) {
  return `끝나지 않은 일이 있다(「${hit.key}」). 보고로 끝내지 말고 지금 그 일을 이어서 한다: 확인 안 한 것은 실행하거나 원본을 열어 확인하고, 어렵다고 한 것은 다른 방법을 해 보고, 판단에는 이번 턴에 연 근거를 붙인다. `
    + `사용자만 풀 수 있는 막힘(권한, 로그인, 사용자 결정, 접근 거부)이면 같은 줄에 무엇이 막았는지와 해 본 것을 적고 멈춘다. 사용자 결정은 결정 카드로 묻는다. `
    + `(같은 일 ${same}/${SAME_MAX}, 이번 메시지 ${turn}/${TURN_MAX})`;
}

// Real user messages so far: the cap resets on each one.
function userTurns(transcript) {
  return transcript.split('\n').filter(line => {
    try {
      const e = JSON.parse(line);
      if (e?.type !== 'user') return false;
      const c = e.message?.content;
      return typeof c === 'string' || (Array.isArray(c) && c.some(x => x?.type === 'text'));
    } catch { return false; }
  }).length;
}

function decide(text, inputs, state) {
  const found = signals(text, inputs);
  if (!found.length) return null;
  const asks = found.filter(f => f.kind === 'ask');
  if (!asks.length && userBlocked(text)) return null;
  if (state.total >= TURN_MAX) return null;
  const hit = [...asks, ...found].find(f => (state.counts[f.key] ?? 0) < SAME_MAX);
  if (!hit) return null;
  state.counts[hit.key] = (state.counts[hit.key] ?? 0) + 1;
  state.total += 1;
  return reason(hit, state.counts[hit.key], state.total);
}

function statePath(id) { return path.join(os.tmpdir(), `finish-stop-${String(id).replace(/[^\w-]/g, '')}.json`); }

function run(data) {
  const transcriptPath = data.agent_transcript_path || data.transcript_path;
  let transcript = '';
  try { transcript = fs.readFileSync(transcriptPath, 'utf8'); } catch {}
  const file = statePath(`${data.session_id ?? 'x'}-${data.agent_id ?? 'main'}`);
  const turn = userTurns(transcript);
  let state;
  try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  if (!state || state.turn !== turn) state = { turn, counts: {}, total: 0 };
  const out = decide(lastAssistantText(transcript, { handback: true }), toolInputs(transcript), state);
  try { fs.writeFileSync(file, JSON.stringify(state)); } catch {}
  return out;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const fresh = () => ({ turn: 1, counts: {}, total: 0 });
  const blocks = t => !!decide(t, '', fresh());
  // unfinished work goes back
  for (const t of ['덱은 고쳤어요. 남은 일: 3장 슬라이드 정리.', '넘치는 내용은 넣지 않았습니다.', '그림 두 장은 추후 넣겠습니다.',
    'I did not re-render the whole deck after the edits.', '나머지 슬라이드는 다시 보지 않았음.', '이 둘은 고치지 않았습니다.',
    'glTF로 세 번 내보내 봤지만 텍스처가 빠져 하지 못했습니다.', '문제 내용이 같은 개념인지는 제 기억에 따른 것이고, 직접 풀어 확인하기 전입니다.',
    'PlayMode 테스트는 안 돌림.', '확인 안 한 것: 메서드 길이는 정규식으로 센 근사치.', '규칙을 둔 이유는 확인 못 함. 커밋 기록과 규칙 파일을 검색했지만 설명이 없었습니다.',
    '똑같이는 어려워요. 대신 가깝게는 할 수 있어요.', '이 방식으로는 만들 수 없어요.', '격자 맵 위에서 가르치는 것은 흔한 방식입니다.',
    '렌더 결과를 한 번 확인해 주세요.', '원하시면 나머지 장도 고칠게요.', '어느 파일을 보셨는지 알려 주시면 확인하겠습니다.'])
    assert.ok(blocks(t), t);
  // finished or sourced answers pass
  for (const t of ['모든 덱을 고치고 렌더로 확인했어요. 남은 일은 없어요.', 'DB 01장 정답 코드를 고치고 푸시했어요.', '넘치지 않았고 잘리지 않았습니다.',
    'No changes needed. I rendered all 31 slides.', '흔한 구성입니다. 근거: https://example.com/curriculum 의 3주차 표.', '「보내 주시면」 같은 말로 끝나면 막는 검사를 넣었습니다.',
    '모델을 넣고 골목을 다시 만들었어요.'])
    assert.equal(decide(t, '', fresh()), null, t);
  // a block only the user can clear, with what was tried, passes; a request to the user never does
  assert.equal(decide('Actions 워크플로를 머지하지 못했습니다. gh와 Chrome 머지를 시도했지만 둘 다 permission 오류로 거부됐습니다.', '', fresh()), null);
  assert.equal(decide('비밀번호가 필요한 로그인이라 계속하지 못했습니다. Google 로그인과 이메일 코드를 시도했지만 실패했습니다.', '', fresh()), null);
  assert.ok(decide('권한이 없어 하지 못했습니다.', '', fresh()), 'block without what was tried');
  assert.ok(decide('권한 오류로 시도했지만 실패했습니다. 원하시면 다시 할게요.', '', fresh()), 'ask never passes');
  // file claims need the file opened in the session
  const claim = '다만 `repo-lint.js`가 이미 그 일을 합니다.';
  assert.ok(decide(claim, '', fresh()));
  assert.equal(decide(claim, 'cat .github/scripts/repo-lint.js', fresh()), null);
  // loop cap: same thing at most 2 times, 4 per user message, then the honest report passes
  const s = fresh();
  assert.ok(decide('PlayMode 테스트는 안 돌림.', '', s));
  assert.ok(decide('PlayMode 테스트는 안 돌림.', '', s));
  assert.equal(decide('PlayMode 테스트는 안 돌림.', '', s), null);
  assert.ok(decide('이 둘은 고치지 않았습니다.', '', s));
  assert.ok(decide('그림 두 장은 추후 넣겠습니다.', '', s));
  assert.equal(decide('남은 일: 하나 더.', '', s), null);
  assert.equal(userTurns([JSON.stringify({ type: 'user', message: { content: '해 줘' } }), JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result' }] } })].join('\n')), 1);
  assert.equal(lastAssistantText(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'SubagentHandback', input: { report: 'not done' } }] } }), { handback: true }), '{"report":"not done"}');
  const ponytail = fs.readFileSync(path.join(__dirname, '..', 'plugins', 'ponytail', 'skills', 'ponytail', 'SKILL.md'), 'utf8');
  assert.match(ponytail, /what you skipped or did not check/, 'ponytail 맺음 줄이 이 훅이 잡을 말을 적게 한다(user 12/19 「이걸 이용해서 덜 끝낸 일을 마져 하도록 시키는 원리인데」).');
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const r = run(JSON.parse(input));
  if (r) console.log(JSON.stringify({ decision: 'block', reason: r }));
});
