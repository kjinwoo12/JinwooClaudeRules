// PreToolUse hook (PC, Bash/PowerShell, Unity MCP run_tests): a Unity test run, EditMode or PlayMode, must be silent.
// The command, or a script file it runs, has to mute audio around the run: audioMasterMute in an open editor,
// m_DisableAudio plus FMOD output NOSOUND in batchmode (FMOD ignores m_DisableAudio, user 12/19)
// (user 12/15 「소리 끄고해라」, 「왜 자꾸 어겨」; rule: unity-work 「PlayMode runs on the PC are silent」).
const fs = require('fs');

const SCRIPT = /[A-Za-z]:[\\/][^"'\s;|&]+\.(?:ps1|sh|bat|cmd)|\/[a-z]\/[^"'\s;|&]+\.(?:ps1|sh|bat|cmd)/gi;
const RUN = /(?<![a-z])run_?tests/i;
const MODE = /PlayMode|EditMode/i;

function isMuted(text) {
  return /audioMasterMute/.test(text) || (/m_DisableAudio/.test(text) && /NOSOUND/.test(text));
}

function toWindows(path) {
  return path.replace(/^\/([a-z])\//i, (_, drive) => drive.toUpperCase() + ':/');
}

function withScripts(command, read, depth = 2) {
  let text = command ?? '';
  if (depth === 0) return text;
  for (const path of text.match(SCRIPT) ?? []) {
    const body = read(toWindows(path));
    if (body) text += '\n' + withScripts(body, read, depth - 1);
  }
  return text;
}

function commandOf(data) {
  return data.tool_input?.command ?? `${data.tool_name} ${JSON.stringify(data.tool_input ?? {})}`;
}

function check(command, read) {
  const text = withScripts(command, read);
  if (!RUN.test(text) || !MODE.test(text) || isMuted(text)) return null;
  return 'Unity 테스트 실행(EditMode, PlayMode)은 소리를 끄고 한다. 닫힌 폴더는 dev:unity의 scripts/batch.ps1(Unity 소리와 FMOD를 끄고 끝나면 되돌림), 열린 에디터는 scripts/tests.sh로 돌린다(user 12/15 「소리 끄고해라」, 12/19).';
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const files = {
    'F:/t/tests.ps1': 'param($Platform) & "F:\\t\\unity.ps1" -Extra @("-runTests", "-testPlatform", $Platform)',
    'F:/t/unityOnly.ps1': 'param($Platform) m_DisableAudio: 1; & "F:\\t\\unity.ps1" -Extra @("-runTests", "-testPlatform", $Platform)',
    'F:/t/muted.ps1': 'param($Platform) m_DisableAudio: 1; OutputTypeName: NOSOUND; & "F:\\t\\unity.ps1" -Extra @("-runTests", "-testPlatform", $Platform)',
    'F:/t/unity.ps1': 'Start-Process Unity.exe',
  };
  const read = path => files[path.replace(/\\/g, '/')];
  assert.ok(check('& "F:\\t\\tests.ps1" -Platform PlayMode -Filter X', read));
  assert.ok(check('Unity.exe -batchmode -runTests -testPlatform PlayMode', read));
  assert.ok(check('bash /f/t/runtests.sh PlayMode A,B', () => 'curl run_tests'));
  assert.equal(check('& "F:\\t\\muted.ps1" -Platform PlayMode -Filter X', read), null);
  assert.ok(check('& "F:\\t\\tests.ps1" -Platform EditMode -Filter X', read));
  assert.ok(check('& "F:\\t\\unityOnly.ps1" -Platform PlayMode -Filter X', read));
  assert.equal(check('audioMasterMute = true; run_tests PlayMode', read), null);
  assert.equal(check('& "F:\\t\\unity.ps1" -Method A.B', read), null);
  assert.equal(check('git status', read), null);
  assert.equal(check('cat Tests/PlayMode/TmpSilentRunTests.cs', read), null);
  const runner = fs.readFileSync(require('path').join(__dirname, '../plugins/dev/skills/unity-work/scripts/batch.ps1'), 'utf8');
  assert.equal(check('& "F:\\t\\batch.ps1" -Mode play -Arg X', () => runner), null);
  assert.ok(check(commandOf({ tool_name: 'mcp__unityMCP__run_tests', tool_input: { mode: 'PlayMode' } }), read));
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  const read = path => { try { return fs.readFileSync(path, 'utf8'); } catch { return ''; } };
  const reason = check(commandOf(data), read);
  if (reason) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
  }
});
