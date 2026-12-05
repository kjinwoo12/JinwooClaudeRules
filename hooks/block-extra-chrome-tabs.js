// PreToolUse hook (PC and cloud, mcp__claude-in-chrome__tabs_create_mcp|tabs_context_mcp|computer|browser_batch): the first tab (tabs_create_mcp or createIfEmpty) is allowed once per session; later ones are denied. A double_click is denied too: on a Drive file it opens a second tab.
const fs = require('fs');
const os = require('os');
const path = require('path');

function deny(reason) {
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }));
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const { session_id: session, tool_name: tool, tool_input: args } = JSON.parse(input);
  const calls = tool.endsWith('browser_batch')
    ? (args.actions || []).map(a => ({ name: a.name, input: a.input || {} }))
    : [{ name: tool.split('__').pop(), input: args }];
  if (calls.some(c => c.name === 'computer' && c.input.action === 'double_click')) {
    deny('Chrome에서 double_click은 쓰지 않는다(Drive 파일은 새 탭으로 열린다). 파일은 지금 탭에서 navigate로 그 URL을 연다.');
    return;
  }
  const creates = calls.some(c => c.name === 'tabs_create_mcp' || (c.name === 'tabs_context_mcp' && c.input.createIfEmpty));
  if (!creates) return;
  const marker = path.join(os.tmpdir(), `chrome-tab-created-${session}`);
  if (fs.existsSync(marker)) {
    deny('이 세션은 이미 Chrome 탭을 하나 만들었다. createIfEmpty 없이 tabs_context_mcp로 그 탭을 찾아 navigate로 계속 쓴다.');
    return;
  }
  fs.writeFileSync(marker, '');
});
