// 유니티가 열어 둔 프로젝트 폴더의 파일을 git으로 바꿔 치우는 것을 막는다. 유니티는 열려 있는 동안 Temp/UnityLockfile을 붙들고 있다.
// 시험: node hooks/keep-open-unity.test.js. 쓰려면 settings의 PreToolUse에 Bash|PowerShell matcher로 이 파일을 건다.
const fs = require('fs'), path = require('path');
const CHANGES = /^(?:pull|merge|rebase|switch|checkout|reset|restore|stash|clean|cherry-pick|revert|am|apply)$/;
const win = p => p.replace(/^["']|["']$/g, '').replace(/^\/([a-z])\//i, '$1:/');

function heldByUnity(folder) {
  for (let dir = path.resolve(folder); ; dir = path.dirname(dir)) {
    const lock = path.join(dir, 'Temp', 'UnityLockfile');
    if (fs.existsSync(lock)) {
      try { fs.closeSync(fs.openSync(lock, 'r+')); return ''; } catch (e) { return e.code === 'EBUSY' || e.code === 'EPERM' || e.code === 'EACCES' ? dir : ''; }
    }
    if (path.dirname(dir) === dir) return '';
  }
}

// 명령 속 변수(M=...; git -C $M ...)를 풀고, cd와 -C를 따라가며 바꾸는 git 명령이 닿는 폴더를 찾는다.
function touched(command, cwd) {
  const vars = {}, found = [];
  let here = cwd;
  for (const part of command.split(/\r?\n|&&|\|\||;|\|/)) {
    const text = part.trim().replace(/\$\{?(\w+)\}?/g, (all, name) => vars[name] ?? all);
    const words = (text.match(/"[^"]*"|'[^']*'|\S+/g) || []).filter(w => !/^[({]$/.test(w));
    while (words.length && /^\$?\w+=/.test(words[0])) { const [, name, value] = words.shift().match(/^\$?(\w+)=(.*)$/); vars[name] = win(value); }
    if (/^(?:cd|Set-Location|pushd)$/i.test(words[0]) && words[1]) { here = path.resolve(here, win(words[1])); continue; }
    if (words[0] === '&') words.shift();
    if (!/^(?:.*[\\/])?git(?:\.exe)?$/i.test(win(words[0] || ''))) continue;
    let folder = here, i = 1;
    for (; i < words.length && words[i].startsWith('-'); i++) {
      if (words[i] === '-C') folder = path.resolve(folder, win(words[++i] || '.'));
      else if (words[i] === '-c') i++;
    }
    if (CHANGES.test(words[i]) && !(words[i] === 'stash' && /^(?:list|show)$/.test(words[i + 1]))) found.push(folder);
  }
  return found;
}

let raw = '';
process.stdin.on('data', d => (raw += d)).on('end', () => {
  let input; try { input = JSON.parse(raw); } catch { return; }
  const open = touched(String(input.tool_input?.command || ''), input.cwd || process.cwd()).map(heldByUnity).find(Boolean);
  if (!open) return;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason:
    `${open}을(를) 유니티가 열어 두고 있습니다. 파일을 바꾸면 열린 씬이 어긋납니다. 유니티가 닫힌 뒤에 하고, 지금은 못 한 이유를 사용자에게 한 줄로 알리세요. 다른 방법으로 돌아가지 마세요.` } }));
});
