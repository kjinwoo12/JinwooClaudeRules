// PreToolUse hook (PC, Bash/PowerShell): no `gh pr create` while the user is still giving improvement rounds.
// After a user message that asks for an improvement (개선, 다듬기), a PR needs a later (or the same) user message
// that says the improvement is done or orders the PR (user 12/14 「개선 다 끝나면 PR하자 개선 중간에 마음대로 PR 하지말고」).
const fs = require('fs');

const PR_CREATE = /\bgh(\.exe|\.sh)?["']?\s+(.*\s)?pr\s+create\b/i;
const IMPROVE = /개선|다듬|손보/;
const GO = /(PR|피알|풀\s*리퀘)[^.\n]{0,12}(하자|해|올려|열어|만들|ㄱ)|(PR|피알)\s*$|머지\s*(해|하자|ㄱ)|개선[^.\n]{0,8}(끝났|끝$|끝\s|됐다|완료)|이대로\s*(올려|머지)/i;
const HOLD = /끝나면|하지\s*말|하지\s*마|말고/;

function userTexts(transcript) {
  const texts = [];
  for (const line of transcript.split('\n')) {
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    if (entry?.type !== 'user') continue;
    const content = entry.message?.content;
    const parts = typeof content === 'string' ? [content] : (content ?? []).filter(c => c?.type === 'text').map(c => c.text);
    const text = parts.join('\n').replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
    if (text) texts.push(text);
  }
  return texts;
}

function check(command, texts) {
  if (!PR_CREATE.test(command ?? '')) return null;
  let asked = -1;
  texts.forEach((text, i) => { if (IMPROVE.test(text)) asked = i; });
  if (asked < 0) return null;
  const mayOpen = texts.slice(asked).some(text => GO.test(text) && !HOLD.test(text));
  if (mayOpen) return null;
  return '사용자가 개선을 보고 있는 중이다. 브랜치에 커밋하고 결과만 보여 준다. PR은 사용자가 개선이 끝났다고 하거나 PR을 시킨 뒤에 연다(user 12/14 「개선 다 끝나면 PR하자 개선 중간에 마음대로 PR 하지말고」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const create = 'bash F:/x/temp/gh.sh pr create -R o/r --base develop --body-file F:/x/pr.md';
  assert.ok(check(create, ['스킬2 개선']));
  assert.ok(check(create, ['이펙트나 개선해보자', '날아차기인데 바닥 부채꼴 먼지는 왜...']));
  assert.ok(check(create, ['스킬2 개선', '개선 다 끝나면 PR하자 개선 중간에 마음대로 PR 하지말고']));
  assert.ok(check('"C:/Program Files/GitHub CLI/gh.exe" pr create --title x', ['이펙트 좀 다듬자']));
  assert.equal(check(create, ['스킬2 개선', '좋네 이제 PR하자']), null);
  assert.equal(check(create, ['스킬2 개선하고 PR까지 올려']), null);
  assert.equal(check(create, ['스킬2 개선', '개선 끝났다 머지해']), null);
  assert.equal(check(create, ['새 이슈 만들어서 진행']), null);
  assert.equal(check(create, ['이펙트 개선', '실제 패링으로 바꾸고 PR']), null);
  assert.equal(check('gh pr view 602', ['스킬2 개선']), null);
  assert.ok(check(create, ['이제 PR하자', '충격파 더 다듬자']));
  const line = content => JSON.stringify({ type: 'user', message: { content } });
  assert.deepEqual(userTexts([line('가'), line([{ type: 'tool_result', content: 'x' }]), line([{ type: 'text', text: '<system-reminder>a</system-reminder>나' }])].join('\n')), ['가', '나']);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  let transcript = '';
  try { transcript = fs.readFileSync(data.transcript_path, 'utf8'); } catch {}
  const reason = check(data.tool_input?.command, userTexts(transcript));
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
    }));
  }
});
