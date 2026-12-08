// PC PostToolUse (Bash|PowerShell) and Stop hook: closes crash report dialogs that a crashed Unity or Unreal editor left on the user's screen
// (user 12/8 「크래쉬 리포트 나오면 좀 꺼라」). Crash handlers attached to running editors (UnityCrashHandler64) are left alone.
const { spawnSync } = require('child_process');

const NAMES = ['UnityBugReporter.exe', 'CrashReportClient.exe', 'CrashReportClientEditor.exe'];

if (process.platform === 'win32') {
  spawnSync('taskkill', ['/F', ...NAMES.flatMap(n => ['/IM', n])], { stdio: 'ignore', windowsHide: true });
}
