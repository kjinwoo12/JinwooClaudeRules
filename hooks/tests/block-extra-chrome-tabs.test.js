// node --test hooks/tests: block-extra-chrome-tabs.js allows one Chrome tab per session and denies double_click.
const { test } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const path = require('path');

const HOOK = path.join(__dirname, '..', 'block-extra-chrome-tabs.js');
const P = 'mcp__claude-in-chrome__';

function denied(session, tool, args) {
  const input = JSON.stringify({ session_id: session, tool_name: P + tool, tool_input: args });
  return execFileSync('node', [HOOK], { input, encoding: 'utf8' }).includes('"deny"');
}

test('first tab is allowed, a second one is denied', () => {
  const s = `t-${Date.now()}`;
  assert.ok(!denied(s, 'tabs_context_mcp', {}));
  assert.ok(!denied(s, 'tabs_context_mcp', { createIfEmpty: true }));
  assert.ok(denied(s, 'tabs_create_mcp', {}));
  assert.ok(denied(s, 'browser_batch', { actions: [{ name: 'tabs_create_mcp', input: {} }] }));
});

test('double_click is denied alone and inside browser_batch', () => {
  const s = `d-${Date.now()}`;
  assert.ok(denied(s, 'computer', { action: 'double_click', ref: 'ref_1', tabId: 1 }));
  assert.ok(denied(s, 'browser_batch', { actions: [{ name: 'computer', input: { action: 'double_click', tabId: 1 } }] }));
  assert.ok(!denied(s, 'computer', { action: 'left_click', ref: 'ref_1', tabId: 1 }));
});
