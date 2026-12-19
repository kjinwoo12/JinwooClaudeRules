// PreToolUse hook (GitHub write tools, Bash, PowerShell for gh pr/issue): no claude.ai link, no middle dot, and no tilde strikethrough in text teammates read; a feature PR links its spec.
const { MIDDLE_DOT, MIDDLE_DOT_MSG } = require('./lib/shared');
const fs = require('fs');

const GH_TEXT = /(?:^|[;&|(\n])\s*gh\s+(pr|issue)\s+(create|edit|comment|review)\b/;
const BODY = /\s(?:--body|-b)\s+("(?:[^"\\]|\\.)*"|'[^']*')/;
const BODY_FILE = /\s(?:--body-file|-F)\s+("[^"]*"|'[^']*'|\S+)/;

function deny(reason) {
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }));
  process.exit(0);
}

// Two unescaped ~ in one paragraph or table cell render as strikethrough on GitHub.
function strikes(text) {
  const plain = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  return plain.split(/\n\s*\n/)
    .flatMap(block => (/^\s*\|/m.test(block) ? block.split(/\n|\|/) : [block]))
    .some(block => (block.match(/(?<!\\)~/g) ?? []).length >= 2);
}

// Items under the team PR template's not-fixed line that carry neither a user decision nor a false-positive note.
function skippedFindings(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex(line => /^- 고치지 않은 것과 이유/.test(line));
  if (start < 0) return [];
  const end = lines.findIndex((line, i) => i > start && !/^\s+-/.test(line));
  return lines.slice(start + 1, end < 0 ? undefined : end)
    .map(line => line.replace(/^\s+-\s*/, '').trim())
    .filter(item => item && item !== '없음' && !/^(사용자 결정|오탐):/.test(item));
}

// A feature PR (closes or refers to an issue) must link its approved spec doc, or say it is a small change and why.
function missingSpec(text) {
  if (!/\b(Closes|Refs) #\d+/.test(text)) return false;
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex(line => /^##\s*기획서\s*$/.test(line));
  if (start < 0) return true;
  const end = lines.findIndex((line, i) => i > start && /^##\s/.test(line));
  const section = lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
  return !/https:\/\/docs\.google\.com\/|작은 수정:\s*\S|스레드 기획:\s*\S/.test(section);
}

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const { tool_name: tool, tool_input: args } = JSON.parse(input);
  let all = [args.title, args.body].filter(Boolean).join('\n');
  let body = all;
  let prCreate = /create_pull_request/.test(tool);
  if (/^(Bash|PowerShell)$/.test(tool)) {
    const command = args.command ?? '';
    if (!GH_TEXT.test(command)) return;
    prCreate = /gh\s+pr\s+create\b/.test(command);
    const file = command.match(BODY_FILE)?.[1]?.replace(/^["']|["']$/g, '');
    body = (file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '') + '\n\n' + (command.match(BODY)?.[1] ?? '');
    all = command + '\n' + body;
  }
  if (/claude\.ai\//i.test(all)) deny('팀이 보는 글에는 claude.ai 링크를 넣지 않는다(Requested by, project thread 줄 포함). 빼고 다시 보낸다.');
  // The team PR template's checklist lines carry middle dots; only Claude's own text is checked.
  if (MIDDLE_DOT.test(body.replace(/^\s*- \[[ x]\].*$/gm, ''))) deny(MIDDLE_DOT_MSG);
  const skipped = skippedFindings(body);
  if (skipped.length) deny(`리뷰 지적을 고치지 않고 넘기지 않는다(${skipped.length}건). 고친 뒤 「고친 것」에 적는다. 기획 값이나 보이는 모양이 바뀌는 지적만 결정 카드로 묻고 「사용자 결정:」으로, 틀린 지적은 「오탐:」과 근거로 적는다.`);
  if (prCreate && missingSpec(body)) deny('기능 PR 본문에 「## 기획서」 칸을 두고 승인받은 기획서 Google Docs 링크를 넣는다(dev:feature (feature-flow) 2단계). 기획서가 필요 없는 작은 수정이면 그 칸에 「작은 수정: <이유>」를, 스레드에서 승인받은 시스템 기능이면 「스레드 기획: <한 줄 요약>」을 적는다.');
  if (strikes(body)) deny('한 문단이나 표 칸에 ~가 두 개면 취소선이 된다. 범위 물결은 \\~로 쓴다.');
});
