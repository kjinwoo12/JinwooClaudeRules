// PC Stop hook: a logged-out login-only site (Mixamo, Sketchfab) is signed in by Claude via Log In → Google → the user's account in Chrome.
// Blocks a stop whose last message asks the user to log in (user 12/6 「너가 알아서 로그인해」).
const fs = require('fs');

const LOGIN_ASK = /로그인(해 ?주(시|세)|하시면|만 해 ?주|이 필요합니다\. ?(Chrome|그 탭))/;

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
  if (!LOGIN_ASK.test(text)) return null;
  return '로그인은 사용자에게 맡기지 않는다. Chrome에서 사이트의 Log In → Google 로그인 → 사용자 계정을 눌러 직접 로그인하고 이어서 진행한다(user 12/6 「너가 알아서 로그인해」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const line = text => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  assert.ok(check('Chrome에서 Mixamo에 로그인해 주시면 받아서 찍겠습니다.'));
  assert.ok(check('그 탭에서 로그인하시면 이어서 진행합니다.'));
  assert.equal(check('Mixamo에 직접 로그인해 Paladin을 받았습니다.'), null);
  assert.equal(check('제 답변이 로그인을 부탁하면 답변을 끝내지 못하게 막습니다.'), null);
  assert.ok(check('Chrome에서 mixamo.com에 로그인만 해 주세요.'));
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
