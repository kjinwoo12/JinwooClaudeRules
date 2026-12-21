// PreToolUse hook (PC, Bash/PowerShell, Unity MCP run_tests): a Unity test run, EditMode or PlayMode, must be silent.
// The command, or a script file it runs, has to mute audio around the run: audioMasterMute in an open editor,
// m_DisableAudio plus FMOD output NOSOUND in batchmode (FMOD ignores m_DisableAudio, user 12/19)
// (user 12/15 「소리 끄고해라」, 「왜 자꾸 어겨」; rule: unity-work 「PlayMode runs on the PC are silent」).
// A full PlayMode run (split.ps1) also needs the user's latest message to ask for a full run or a release (user 12/22).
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

function lastUserText(transcript) {
  let text = '';
  for (const line of (transcript ?? '').split('\n')) {
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e?.type !== 'user') continue;
    const c = e.message?.content;
    if (typeof c === 'string') text = c;
    else if (Array.isArray(c) && c.some(x => x?.type === 'text') && !c.some(x => x?.type === 'tool_result')) text = c.filter(x => x?.type === 'text').map(x => x.text).join(' ');
  }
  return text;
}

function check(command, read, userText = '') {
  if (/(?:^|[&;|]|-File)\s*["']?[^"'\s;|&]*split\.ps1/im.test(command) && !/전체|풀\s*테스트|릴리스|release|split/i.test(userText))
    return '전체 PlayMode 실행(split.ps1)은 사용자가 이번 메시지에서 전체 실행이나 릴리스를 말했을 때만 돌린다. 질문에 답하는 턴에서 측정 안 한 숫자는 「측정 안 함」으로 말하고 테스트를 새로 돌리지 않는다(user 12/22 「테스트 관련 물어보기만 하면 전체 테스트 계속 돌리네」, 「누가 시간 확인하랬냐」).';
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
  const split = '& "C:\\r\\scripts\\split.ps1" -Projects F:\\a,F:\\b -Out F:\\t\\o';
  const said = t => JSON.stringify({ type: 'user', message: { content: t } });
  const result = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', content: 'x' }] } });
  assert.ok(check(split, () => runner, lastUserText([said('플레이모드 테스트를 극단적으로 줄이는 방법'), result].join('\n'))));
  assert.equal(check(split, () => runner, lastUserText([said('릴리스 전에 전체 테스트 돌려'), result].join('\n'))), null);
  assert.ok(check('powershell -File C:\\r\\split.ps1 -Projects a', read, '방법'));
  assert.equal(check('git commit -m "guard denies split.ps1 runs"', read, '방법'), null);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(input);
  const read = path => { try { return fs.readFileSync(path, 'utf8'); } catch { return ''; } };
  const reason = check(commandOf(data), read, lastUserText(read(data.transcript_path)));
  if (reason) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
  }
});
