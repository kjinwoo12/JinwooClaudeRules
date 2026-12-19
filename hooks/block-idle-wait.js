// PreToolUse hook (Bash, PowerShell): deny a command that only waits (sleep / Start-Sleep of 60 s or more with nothing but echo around it).
// Idle waits on a subagent or a check cost the user 15 minutes on 12/19 (user: 「변경을 얼마나 많이 했길래 리뷰를 ㅅㅂ 1시간이나 하냐」).
const LIMIT_SECONDS = 60;
const WAIT = /^\s*(?:sleep\s+(\d+)|Start-Sleep\s+(?:-Seconds\s+|-s\s+)?(\d+))\s*$/i;
const FILLER = /^\s*(?:echo\b.*|Write-Output\b.*|true|:)?\s*$/i;

function waitsOnly(command) {
  const parts = command.split(/;|&&|\n/);
  let longest = 0;
  for (const part of parts) {
    const wait = part.match(WAIT);
    if (wait) {
      longest = Math.max(longest, Number(wait[1] ?? wait[2]));
    } else if (!FILLER.test(part)) {
      return 0;
    }
  }
  return longest;
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const command = JSON.parse(input).tool_input?.command ?? '';
  const seconds = waitsOnly(command);
  if (seconds >= LIMIT_SECONDS) {
    console.log(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${seconds}초를 그냥 기다리는 명령이다. 서브에이전트나 검사를 기다리며 멈춰 있지 않는다: 그 결과 없이 할 수 있는 일을 하고, 이 스레드가 쓴 코드의 리뷰는 직접 읽어서 끝낸다. 에이전트가 5분 넘게 안 끝나면 멈추고 직접 한다 (user 12/19 「왜 이렇게 오래걸려」).`,
      },
    }));
  }
});
