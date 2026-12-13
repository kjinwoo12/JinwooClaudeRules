// PC Stop hook: after HTML is pasted into a Google Doc through Chrome, the whole doc's text export must be scanned before the session stops.
// Blocks a stop where the last paste has no later `export?format=txt` read (user 12/13 「이상한 html 짤린 것까지 들어가있는데 확인좀」: a head-and-tail check missed broken table cells).
const fs = require('fs');

const isPaste = s => s.includes('docs-texteventtarget-iframe') && s.includes('ClipboardEvent');
const isScan = s => s.includes('export?format=txt');

function check(transcript) {
  let pasted = false;
  for (const line of transcript.split('\n')) {
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    if (entry?.type !== 'assistant') continue;
    for (const c of entry.message?.content ?? []) {
      if (c?.type !== 'tool_use' || !/javascript_tool|browser_batch/.test(c.name ?? '')) continue;
      const s = JSON.stringify(c.input ?? {});
      if (isPaste(s)) pasted = true;
      // A paste and a scan in one call (browser_batch): the scan comes after the paste.
      if (isScan(s) && s.lastIndexOf('export?format=txt') > s.lastIndexOf('ClipboardEvent')) pasted = false;
    }
  }
  if (!pasted) return null;
  return 'Google 문서에 HTML을 붙여 넣은 뒤 문서 전체를 검사하지 않았다. 같은 탭에서 `export?format=txt` 전체를 읽어 마크업 조각(`<`, `>`, `"`, `style=`, `padding`, `border`, `href`)이 든 줄과 첫 줄 앞의 잘못된 글자를 찾고, 있으면 고친 뒤 보고한다. 앞부분과 끝부분만 보지 않는다(user 12/13 「이상한 html 짤린 것까지 들어가있는데 확인좀」).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const use = (input, name = 'mcp__claude-in-chrome__javascript_tool') => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
  const paste = use({ text: "document.querySelector('.docs-texteventtarget-iframe'); new ClipboardEvent('paste')" });
  const scan = use({ text: "fetch('/document/d/x/export?format=txt')" });
  const md = use({ text: "fetch('/document/d/x/export?format=md')" });
  assert.ok(check(paste));
  assert.ok(check([paste, md].join('\n')));
  assert.ok(check([paste, scan, paste].join('\n')));
  assert.equal(check([paste, scan].join('\n')), null);
  assert.equal(check(scan), null);
  assert.equal(check(use({ content: "docs-texteventtarget-iframe ClipboardEvent" }, 'Write')), null);
  assert.equal(check(use({ actions: [{ input: { text: "docs-texteventtarget-iframe ClipboardEvent" } }, { input: { text: 'export?format=txt' } }] })), null);
  assert.ok(check(use({ actions: [{ input: { text: 'export?format=txt' } }, { input: { text: "docs-texteventtarget-iframe ClipboardEvent" } }] })));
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
  const reason = check(transcript);
  if (reason) console.log(JSON.stringify({ decision: 'block', reason }));
});
