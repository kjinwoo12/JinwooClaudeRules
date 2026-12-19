// UserPromptSubmit hook (PC, cloud): every turn, remind Claude to raise a better option first, unasked,
// instead of agreeing only after the user says it (user 12/19 「나중에 똑같은 상황 있으면은 네가 먼저 얘기를 꺼내라고」,
// 「이번 통화 말고 계속」). Rule text: instructions/general.md 「Raise a better option first」.
const REMINDER = 'Raise a better option first: if you see a better design, approach, value, or tool than the current plan '
  + 'or this request, say it first, unasked, with a one-line reason; never wait for the user to say it and then agree '
  + '(user 12/19 「네가 먼저 얘기를 꺼내라고」). When corrected, no long apology: apply it.';

function output() {
  return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: REMINDER } };
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const out = output();
  assert.equal(out.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  assert.match(out.hookSpecificOutput.additionalContext, /better option first/);
  assert.ok(REMINDER.length < 400, 'reminder stays short');
  console.log('ok');
  process.exit(0);
}

process.stdin.resume();
process.stdin.on('data', () => {});
process.stdin.on('end', () => console.log(JSON.stringify(output())));
