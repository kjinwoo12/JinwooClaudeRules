// PreToolUse hook (PC, Bash/PowerShell/Write): work files and projects go in <work folder>\temp, never a drive-root folder like F:\_shots_x
// and never AppData (system temp, session scratchpad). Reading from AppData is fine.
// Arg: the work folder.
const WORK = (process.argv[2] ?? '').replace(/\//g, '\\');
const ROOT_DIR = /(?:\b[A-Za-z]:[\\/]+|(?:^|[\s'"=])\/[a-z]\/)_[^\\/\s'"]+/;
const CREATE = /\b(mkdir|md|New-Item|ni|Copy-Item|cp|copy|Move-Item|mv|Expand-Archive|Out-File|Set-Content|Add-Content|tar|unzip|curl|Invoke-WebRequest)\b|>/i;
const TMP = /AppData[\\/]|\$env:TE?MP\b|%TE?MP%|\$TMPDIR|(?:^|[\s'"=])\/tmp\//i;
const MAKE = /\b(mkdir|md|New-Item|ni|Out-File|Set-Content|Add-Content|tee)\b/i;
const COPY = /\b(cp|copy|Copy-Item|mv|Move-Item)\b/i;

function reason() {
  return `작업 파일과 프로젝트는 ${WORK}\\temp 안에 만든다(user 12/5 「다음에 뭐 만들면 여기경로에다 만들어 상위폴더 말고」, 「temp 폴더를 만들던 해라」). 드라이브 루트에 _ 폴더를 만들지 않는다.`;
}

function tmpReason() {
  return `임시 파일, 스크립트, 렌더 결과는 AppData(시스템 temp, 세션 scratchpad) 말고 ${WORK}\\temp 안에 만든다(user 12/7 「appdata 는 왠만하면 쓰지마」).`;
}

// A command segment that writes into AppData: a make verb naming it, a redirect into it, or a copy/move whose last argument is in it.
function writesTmp(cmd) {
  return cmd.split(/[|;&\n]/).some(seg => {
    const words = seg.trim().split(/\s+/);
    return (MAKE.test(seg) && TMP.test(seg))
      || (seg.includes('>') && TMP.test(' ' + seg.slice(seg.lastIndexOf('>') + 1).trim()))
      || (COPY.test(seg) && words.length > 2 && TMP.test(' ' + words[words.length - 1]));
  });
}

function check(input) {
  const { tool_name, tool_input } = input;
  if (tool_name === 'Write') {
    const file = tool_input?.file_path ?? '';
    return ROOT_DIR.test(file) ? reason() : TMP.test(file) ? tmpReason() : null;
  }
  const cmd = tool_input?.command ?? '';
  if (writesTmp(cmd)) return tmpReason();
  return ROOT_DIR.test(cmd) && CREATE.test(cmd) ? reason() : null;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const b = c => check({ tool_name: 'Bash', tool_input: { command: c } });
  assert.ok(b('mkdir -p /f/_shots_unreal/x'));
  assert.ok(b('New-Item -ItemType Directory F:\\_deck_new'));
  assert.ok(b('cp a.png F:/_shots_x/a.png'));
  assert.ok(check({ tool_name: 'Write', tool_input: { file_path: 'F:\\_notes\\a.md' } }));
  assert.equal(b('ls F:\\_deck_unity'), null);
  assert.equal(b('Remove-Item -LiteralPath F:\\_deck_unity -Recurse'), null);
  assert.equal(b('mkdir F:\\git\\SBSGameAcademy_EducationDocs\\temp\\x'), null);
  assert.equal(b('cat $env:TEMP\\ue_shots\\proj.txt'), null);
  assert.equal(check({ tool_name: 'Write', tool_input: { file_path: 'F:\\git\\SBSGameAcademy_EducationDocs\\temp\\a.md' } }), null);
  const w = f => check({ tool_name: 'Write', tool_input: { file_path: f } });
  assert.ok(w('C:\\Users\\u\\AppData\\Local\\Temp\\claude\\s\\1\\scratchpad\\a.py'));
  assert.ok(b('cp a.cs C:/Users/u/AppData/Local/Temp/x/a.cs'));
  assert.ok(b('python dump.py > /tmp/out.txt'));
  assert.ok(b('mkdir -p /c/Users/u/AppData/Local/Temp/frames'));
  assert.ok(b('New-Item -ItemType Directory $env:TEMP\\shots'));
  assert.equal(b('cat C:/Users/u/AppData/Local/Temp/claude/x/tasks/b1.output'), null);
  assert.equal(b('mv C:/Users/u/AppData/Local/Temp/s/* F:/git/w/temp/k/'), null);
  assert.equal(b('ls /tmp/x 2>/dev/null'), null);
  assert.equal(b('grep -n AppData run.sh > F:/git/w/temp/hits.txt'), null);
  assert.equal(w('F:\\git\\ProjectGilOrganization\\temp\\kimodo\\a.py'), null);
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
