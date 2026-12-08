// PC PreToolUse hook on Drive create_file: a deck (presentation) is uploaded only when a search_files in this transcript found no deck for it.
// An existing deck is edited in place with update_presentation, never rebuilt as a new file (user 12/8 「왜 자꾸 새로 만들어 기존에 있는거 수정하면 안될까」).
const fs = require('fs');

const isDeck = input => /presentation/i.test(`${input?.contentMimeType ?? ''} ${input?.mimeType ?? ''}`);

// Result text of the latest search_files call that looked for presentations, or null if there was none.
function lastDeckSearch(transcript) {
  const uses = {};
  let last = null;
  for (const line of transcript.split('\n')) {
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    for (const c of entry?.message?.content ?? []) {
      if (c?.type === 'tool_use' && /search_files$/.test(c.name) && /presentation/.test(JSON.stringify(c.input))) uses[c.id] = true;
      if (c?.type === 'tool_result' && uses[c.tool_use_id]) last = JSON.stringify(c.content);
    }
  }
  return last;
}

function check(input, transcript) {
  if (!isDeck(input)) return null;
  const found = lastDeckSearch(transcript);
  if (found === null) return '덱을 새로 올리기 전에 search_files로 과정 폴더에서 이 장의 덱을 찾는다. 있으면 update_presentation으로 그 덱을 고친다(user 12/8 「기존에 있는거 수정하면 안될까」).';
  if (/\\?"id\\?"\s*:/.test(found)) return '이 장의 덱이 이미 있다. 새 파일로 다시 만들지 말고 update_presentation으로 기존 덱을 고친다(user 12/8 「왜 자꾸 새로 만들어 기존에 있는거 수정하면 안될까」).';
  return null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const use = (id, q) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: 'mcp__x__search_files', input: { query: `mimeType = 'application/vnd.google-apps.presentation' and ${q}` } }] } });
  const res = (id, text) => JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text }] }] } });
  const pptx = { title: 'Chapter 10', contentMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
  assert.ok(check(pptx, ''));
  assert.ok(check(pptx, [use('a', "title contains 'Chapter 10'"), res('a', '{"files":[{"id":"1cc8","title":"Chapter 10"}]}')].join('\n')));
  assert.equal(check(pptx, [use('a', "title contains 'Chapter 09'"), res('a', '{"files":[]}')].join('\n')), null);
  assert.equal(check({ title: 'notes', contentMimeType: 'text/plain' }, ''), null);
  console.log('ok');
  process.exit(0);
}

let raw = '';
process.stdin.on('data', chunk => { raw += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(raw);
  let transcript = '';
  try { transcript = fs.readFileSync(data.agent_transcript_path || data.transcript_path, 'utf8'); } catch {}
  const reason = check(data.tool_input, transcript);
  if (reason) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
});
