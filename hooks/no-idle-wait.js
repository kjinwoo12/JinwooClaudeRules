// 시간만 보내는 명령을 막는다. Bash, PowerShell, ctx_execute의 PreToolUse에서 부른다.
// 시험: node hooks/no-idle-wait.test.js. 쓰려면 settings의 PreToolUse(Bash, PowerShell, ctx_execute)에 이 파일을 건다.
let raw = '';
process.stdin.on('data', d => (raw += d)).on('end', () => {
  let input;
  try { input = JSON.parse(raw); } catch { return; }
  const t = input.tool_input || {};
  const background = t.run_in_background === true || t.background === true;
  // cat으로 글을 파일에 쓰는 heredoc 본문은 실행되는 것이 아니다
  const code = String(t.command || t.code || '').replace(/cat\s*>+[^\n]*<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\n|$)/g, '');
  const start = String.raw`(?:^|[;&|({\n]|\b(?:do|then|else|exec|time|command)\s|-c\s+['"]|-Command\s+['"]?)\s*`;
  const waits = [
    new RegExp(start + String.raw`sleep\s+["']?(\d|\.\d|\$|infinity)`, 'i'),
    /Start-Sleep\b\s+(-|\d|\$)/i,
    /\btime\.sleep\(/,
    /Thread\]?(::|\.)Sleep\(/,
    /\btimeout(\.exe)?\s+\/t\s/i,
    /\btail\s+(-\S+\s+)*-[fF]\s+["']?\/dev\/(null|zero)\b/,
  ].some(re => re.test(code));
  if (!waits) return;
  // 배경에서 조건을 보며 도는 고리만 둔다. 조건이 맞으면 스스로 끝나 알려 주기 때문이다
  if (background && /\b(until|while)\s+(?!true\b|:|1\b)/i.test(code)) return;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason:
    '시간만 보내는 명령입니다. 사용자가 금지했습니다. 오래 걸리는 명령은 run_in_background로 돌리세요. 끝나면 알림이 옵니다. 그동안 다른 개선을 하세요. 실시간 실행은 프레임 시간을 고정해 줄이고, 바꾼 부분만 돌리세요. 이 훅을 돌아가는 방법을 찾지 마세요.' } }));
});
