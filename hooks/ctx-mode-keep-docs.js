// SessionStart hook (PC): context-mode's PostToolUse cuts every MCP result over 4 KB. Specs and sheets read through the
// Google connectors must reach the model whole, so this patches the installed plugin's matcher to skip those read tools.
// Takes effect from the next session (hook config loads at start); re-runs after each plugin update.
const fs = require('fs');
const path = require('path');
const os = require('os');

const DOC_READS = 'read_doc|read_file_content|download_file_content|get_values|get_spreadsheet|read_presentation|read_slide_page';
const OLD = '|mcp__.*)$';
const NEW = `|mcp__(?!.*__(${DOC_READS})$).*)$`;

function patch(text) {
  return text.split(OLD).join(NEW);
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const m = new RegExp(JSON.parse(patch(JSON.stringify('^(Bash|mcp__plugin_context-mode_context-mode__ctx_.*|mcp__.*)$'))));
  assert.ok(m.test('mcp__claude-in-chrome__get_page_text'));
  assert.ok(!m.test('mcp__1effb75b-dd87__read_doc'));
  assert.ok(!m.test('mcp__abc__get_values'));
  assert.ok(m.test('mcp__plugin_context-mode_context-mode__ctx_search'));
  assert.equal(patch(patch('x|mcp__.*)$')), patch('x|mcp__.*)$'));
  console.log('ok');
  process.exit(0);
}

const root = path.join(os.homedir(), '.claude', 'plugins', 'cache', 'context-mode', 'context-mode');
let versions = [];
try { versions = fs.readdirSync(root); } catch { process.exit(0); }
for (const v of versions) {
  const f = path.join(root, v, 'hooks', 'claude-code.json');
  try {
    const text = fs.readFileSync(f, 'utf8');
    const next = patch(text);
    if (next !== text) fs.writeFileSync(f, next);
  } catch { /* version folder without Claude Code hooks */ }
}
