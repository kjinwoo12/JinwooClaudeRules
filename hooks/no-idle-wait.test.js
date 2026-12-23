const { execFileSync } = require('child_process');
const cases = [
  ['deny', 'sleep 590; cat x'], ['deny', 'cd /a && sleep 6'], ['deny', 'sleep 1'], ['deny', 'Start-Sleep -Seconds 30'], ['deny', 'Start-Sleep 30'],
  ['deny', 'bash -c "sleep 20"'], ['deny', 'sleep $N'], ['deny', 'while ! test -f x; do sleep 2; done'], ['deny', 'sleep 500', true],
  ['deny', 'read -t 2 < <(tail -f /dev/null)'], ['ok', 'tail -f log.txt', true],
  ['deny', 'while true; do sleep 5; done', true], ['deny', "python - <<'E'\nimport time\ntime.sleep(100)\nE"],
  ['ok', "grep -rn 'sleep 60' ."], ['ok', 'until test -f x; do sleep 2; done', true], ['ok', 'ls; git status'], ['ok', "cat > a.txt <<'E'\nsleep 600\nE\nls"],
];
let wrong = 0;
for (const [want, command, run_in_background] of cases) {
  const out = execFileSync('node', [__dirname + '/no-idle-wait.js'], { input: JSON.stringify({ tool_input: { command, run_in_background } }) }).toString();
  const got = out.includes('deny') ? 'deny' : 'ok';
  if (got !== want) { wrong++; console.log(`WRONG want ${want} got ${got}: ${command}`); }
}
console.log(`${cases.length - wrong}/${cases.length}`);
