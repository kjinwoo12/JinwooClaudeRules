// PreToolUse hook (Edit, Write, Bash, PowerShell): a failing test is fixed in the product, never by bending the test.
// Changing or removing an existing assert, test value ([Values], [TestCase]) or test name in a Tests/ file is denied unless
// <work folder>/temp/test-change-reason.txt, written in the last 30 minutes, starts with 「테스트 변경 근거:」 and names the test file.
// The transcript keeps mid-turn text only as a summarized thinking block, so the reason can't be read from there.
// Shell edits of test files are denied so the check can't be skipped (user 12/18 「아니 테스트가 실패해서 테스트를 고치셨어요」).
// Arg: the work folder (default: CLAUDE_PROJECT_DIR).
const fs = require('fs');
const path = require('path');

const WORK = (process.argv[2] && process.argv[2] !== '--test' ? process.argv[2] : process.env.CLAUDE_PROJECT_DIR) ?? process.cwd();
const REASON_FILE = path.join(WORK, 'temp', 'test-change-reason.txt');
const FRESH_MS = 30 * 60 * 1000;
const TEST_FILE = /[\\/]Tests?[\\/][^'"\s]*\.cs\b/i;
const TEST_LINE = /\bAssert\.|\[(Values|TestCase|ValueSource|Range)\b|^\s*public\s+(void|IEnumerator)\s+\w+\s*\(/;
const SHELL_WRITE = /\bsed\s+-i|\bpython\b|\bperl\b|>|Set-Content|Out-File|Add-Content|WriteAllText/i;
const REASON = '실패한 테스트는 제품을 고쳐서 통과시킨다. 이미 있는 Assert, 테스트 값, 테스트 이름을 바꾸거나 지우려면 먼저 '
  + `${REASON_FILE}에 「테스트 변경 근거:」로 시작해 고칠 테스트 파일 이름과 테스트가 틀렸다는 근거(잰 값, 확인한 코드, 사용자 지시)를 쓰고, `
  + '최종 보고에도 같은 근거를 적는다. 테스트 파일은 셸이 아니라 Edit로 고친다 (user 12/18 「아니 테스트가 실패해서 테스트를 고치셨어요」).';

function testLines(text) {
  return (text ?? '').split('\n').filter(line => TEST_LINE.test(line)).map(line => line.trim());
}

function bends(before, after) {
  const kept = new Set((after ?? '').split('\n').map(line => line.trim()));
  return testLines(before).some(line => !kept.has(line));
}

function justified(testFile, reasonFile) {
  try {
    if (Date.now() - fs.statSync(reasonFile).mtimeMs > FRESH_MS) return false;
    const text = fs.readFileSync(reasonFile, 'utf8');
    return /^\s*테스트 변경 근거:/.test(text) && text.includes(path.basename(testFile.replace(/\\/g, '/')));
  } catch {
    return false;
  }
}

function check(input, readFile = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''), reasonFile = REASON_FILE) {
  const { tool_name, tool_input } = input;
  if (tool_name === 'Bash' || tool_name === 'PowerShell') {
    const cmd = tool_input?.command ?? '';
    return TEST_FILE.test(cmd) && SHELL_WRITE.test(cmd) && !/^\s*(git|node \.github)/.test(cmd) ? REASON : null;
  }
  const file = tool_input?.file_path ?? '';
  if (!TEST_FILE.test(file)) return null;
  const bent = tool_name === 'Edit' ? bends(tool_input.old_string, tool_input.new_string)
    : tool_name === 'Write' ? bends(readFile(file), tool_input.content) : false;
  return bent && !justified(file, reasonFile) ? REASON : null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const f = 'F:\\git\\P\\Assets\\Gil\\Scripts\\Tests\\PlayMode\\X.cs';
  const none = path.join(__dirname, 'tests', 'no-reason.txt');
  const e = (o, n) => check({ tool_name: 'Edit', tool_input: { file_path: f, old_string: o, new_string: n } }, undefined, none);
  assert.ok(e('[Values(0f, 135f)] float turn', '[Values(0f, 90f)] float turn'));
  assert.ok(e('    Assert.That(x, Is.InRange(2, 2.6), "a");', '    Assert.That(x, Is.InRange(1.8, 2.6), "a");'));
  assert.ok(e('        public void A_FreezesWithHitStop()\n', '        public void A_RunsOnGameTime()\n'));
  assert.equal(e('    var a = 1;', '    var a = 2;'), null);
  assert.equal(e('    Assert.That(x, Is.True, "a");', '    Assert.That(x, Is.True, "a");\n    Assert.That(y, Is.True, "b");'), null);
  assert.equal(check({ tool_name: 'Edit', tool_input: { file_path: 'F:\\P\\Assets\\Gil\\Scripts\\Visual\\X.cs', old_string: 'Assert.That(a)', new_string: '' } }, undefined, none), null);
  const w = (prev, next) => check({ tool_name: 'Write', tool_input: { file_path: f, content: next } }, () => prev, none);
  assert.ok(w('Assert.That(a, Is.True);\nAssert.That(b, Is.True);', 'Assert.That(a, Is.True);'));
  assert.equal(w('', 'Assert.That(a, Is.True);'), null);
  const b = c => check({ tool_name: 'Bash', tool_input: { command: c } });
  assert.ok(b("sed -i 's/135f/90f/' Assets/Gil/Scripts/Tests/PlayMode/CombatFlow/X.cs"));
  assert.ok(b('python - "Assets/Gil/Scripts/Tests/PlayMode/X.cs" <<EOF'));
  assert.equal(b('grep -n Assert Assets/Gil/Scripts/Tests/PlayMode/X.cs'), null);
  assert.equal(b('git add Assets/Gil/Scripts/Tests/PlayMode/X.cs'), null);
  const tmp = path.join(__dirname, 'tests', 'test-weaken-guard.fixture.txt');
  const edit = { tool_name: 'Edit', tool_input: { file_path: f, old_string: '[Values(1f)] float a', new_string: '[Values(2f)] float a' } };
  fs.writeFileSync(tmp, '테스트 변경 근거: X.cs 사용자가 이 레이어를 빼라고 했다.');
  assert.equal(check(edit, undefined, tmp), null);
  fs.writeFileSync(tmp, '테스트 변경 근거: Y.cs만 고친다.');
  assert.ok(check(edit, undefined, tmp));
  fs.writeFileSync(tmp, '테스트 변경 근거: X.cs');
  const old = new Date(Date.now() - 2 * FRESH_MS);
  fs.utimesSync(tmp, old, old);
  assert.ok(check(edit, undefined, tmp));
  fs.unlinkSync(tmp);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const r = check(JSON.parse(input));
  if (r) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: r },
    }));
  }
});
