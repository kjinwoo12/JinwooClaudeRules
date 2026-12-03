// PreToolUse hook (Bash, PowerShell): deny PC commands that open a visible window and take the user's focus.
// A script file the command runs (.sh, .ps1, .bat, .cmd) is read and checked too.
// Unity in batchmode still takes focus when it renders (no -nographics), so that run must start hidden
// (user 11/30 「포커스 가져가지말고 백그라운드로 돌려」).
const fs = require('fs');
// A Unity editor in off-screen capture mode moves its own window off screen without focus, so it may start
// minimized with UI (user 12/3 「이거 계속 나오는데 좀 고쳐라」).
const OFFSCREEN_UNITY = /LANTERN_SHOT_OFFSCREEN\s*=\s*["']?1\b[\s\S]*unity(\.exe)?\b[\s\S]*-WindowStyle\s+(Minimized|Hidden)/i;
// Only the editor or Hub executable, or a -projectPath argument, counts as a Unity launch: a folder like F:\Unity\...
// or Get-Process Unity in a script is not one (user 12/3 「훅 고치고 찍기」).
const UNITY = /\bunity( hub)?\.exe\b|-projectPath\b/i;
const CHECKS = [
  { launches: UNITY, allowed: /-batchmode/i, what: 'Unity를 -batchmode 없이' },
  { launches: UNITY, allowed: /-nographics|-WindowStyle\s+Hidden/i, what: 'Unity를 -nographics도 Start-Process -WindowStyle Hidden도 없이' },
  { launches: /blender(\.exe)?\b/i, allowed: /\s(-b|--background)\b/i, what: 'Blender를 -b 없이' },
  { launches: /chrome(\.exe)?\b/i, allowed: /--headless/i, what: 'Chrome 창을' },
  { launches: /start-process/i, allowed: /-WindowStyle\s+Hidden/i, what: 'Start-Process를 -WindowStyle Hidden 없이' },
];
const LAUNCH = /start-process|(^|[;|&(]\s*)(start\s|(?<!&)&\s|"[^"]*\.exe"|[^\s"]*\.exe\b)/im;

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  let command = JSON.parse(input).tool_input?.command ?? '';
  for (const [, file] of command.matchAll(/["']?([^\s"']+\.(?:sh|ps1|bat|cmd))["']?/gi)) {
    try { command += '\n' + fs.readFileSync(file, 'utf8'); } catch {}
  }
  if (!LAUNCH.test(command)) return;
  if (OFFSCREEN_UNITY.test(command) && !/chrome(\.exe)?\b|blender(\.exe)?\b/i.test(command)) return;
  const hit = CHECKS.find(check => check.launches.test(command) && !check.allowed.test(command));
  if (!hit) return;
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `${hit.what} 실행하면 사용자 화면에 창이 떠서 hook이 막는다. 창 없는 방법(batchmode, -b, 이미 열린 에디터의 MCP, Claude in Chrome의 기존 탭)을 쓰고, 그래도 안 되면 보고한다.`,
    },
  }));
});
