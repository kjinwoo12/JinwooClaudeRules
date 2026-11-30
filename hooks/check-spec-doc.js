// PreToolUse hook (PC, browser tools): creating a new Google Doc, Sheet, or Slides file asks the user first.
// System features (menus, settings, tools) keep their spec in the thread (dev:feature-flow step 2).
// Trashing an implementation plan doc (_구현계획) asks too: planners keep reading and editing them.
const CREATE = /docs\.google\.com\/(document|spreadsheets|presentation)\/create/;
const TRASH_PLAN = /구현계획[\s\S]*(휴지통|trash)|(휴지통|trash)[\s\S]*구현계획/i;

function check(args) {
  const text = JSON.stringify(args ?? {});
  if (TRASH_PLAN.test(text)) return '구현계획 문서를 휴지통으로 옮긴다. 구현계획은 작업이 끝나도 기획자가 보고 고칠 수 있게 남긴다(user 11/30 「공방 구현 계획은 기획자가 보고 수정할 수 있도록 남겨두자」).';
  if (!CREATE.test(text)) return null;
  return '새 Google 문서를 만든다. 메뉴, 설정, 도구 같은 시스템 기능의 기획은 Drive 문서 없이 스레드에서 한다(user 11/27 「이건 굳이 구글 시트로 설계 안해도 되는디」, dev:feature-flow 2단계). 게임 기획 내용일 때만 허용한다.';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  assert.ok(check({ url: 'https://docs.google.com/document/create?folder=abc' }));
  assert.ok(check({ actions: [{ name: 'navigate', input: { url: 'docs.google.com/spreadsheets/create' } }] }));
  assert.equal(check({ url: 'https://docs.google.com/document/d/abc/edit' }), null);
  assert.equal(check({ url: 'https://drive.google.com/drive/folders/abc' }), null);
  assert.ok(check({ text: "if(title.startsWith('프로젝트길_보스공방_구현계획')) clickMenu('휴지통으로 이동')" }));
  assert.equal(check({ text: "clickMenu('휴지통으로 이동') // 프로젝트길_패링흐름_시안" }), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const reason = check(JSON.parse(input).tool_input);
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason },
    }));
  }
});
