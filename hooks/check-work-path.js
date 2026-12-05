// PreToolUse hook (PC, Bash/PowerShell/Write): work files and projects go in <work folder>\temp, never a drive-root folder like F:\_shots_x.
// Arg: the work folder.
const WORK = (process.argv[2] ?? '').replace(/\//g, '\\');
const ROOT_DIR = /(?:\b[A-Za-z]:[\\/]+|(?:^|[\s'"=])\/[a-z]\/)_[^\\/\s'"]+/;
const CREATE = /\b(mkdir|md|New-Item|ni|Copy-Item|cp|copy|Move-Item|mv|Expand-Archive|Out-File|Set-Content|Add-Content|tar|unzip|curl|Invoke-WebRequest)\b|>/i;

function reason() {
  return `작업 파일과 프로젝트는 ${WORK}\\temp 안에 만든다(user 12/5 「다음에 뭐 만들면 여기경로에다 만들어 상위폴더 말고」, 「temp 폴더를 만들던 해라」). 드라이브 루트에 _ 폴더를 만들지 않는다.`;
}

function check(input) {
  const { tool_name, tool_input } = input;
  if (tool_name === 'Write') return ROOT_DIR.test(tool_input?.file_path ?? '') ? reason() : null;
  const cmd = tool_input?.command ?? '';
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
