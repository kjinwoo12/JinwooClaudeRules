// PR을 만들거나 머지하기 직전에 막고, 만들지 않은 에이전트의 점검을 받게 한다. 같은 변경은 한 번만 점검한다.
// 시험: node hooks/review-before-pr.test.js. 쓰려면 settings의 PreToolUse에 Bash|PowerShell matcher로 이 파일을 건다.
// 점검 자료는 <임시 폴더>/claude-review/<변경>/ 에 생기고, 점검한 에이전트가 거기에 verdict.md를 쓰면 통과한다.
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const GH = /(?:^|[\s;&|(])["']?(?:[^\s;&|]*\bgh(?:\.(?:exe|sh))?|\$\{?\w+\}?)["'})]*(?:\s+-R\s+\S+|\s+--repo[ =]\S+)*\s+pr\s+(create|merge)\b(?![^\n;&|]*--help)/i;
// 따옴표와 heredoc 안의 글은 명령이 아니다. 따옴표로 감싼 gh 경로는 남긴다.
const bare = c => c.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\s|$)/g, '$3').replace(/@(['"])\r?\n[\s\S]*?\n\1@/g, '').replace(/"(?:[^"\\]|\\[\s\S])*"|'[^']*'/g, q => /\bgh(\.exe|\.sh)?\)?["']$|^["']\$\{?\w+\}?["']$/i.test(q) && !/\n/.test(q) ? q : "''");
const wants = command => bare(command).match(GH)?.[1]?.toLowerCase();
const run = (exe, args, cwd, input) => { const r = spawnSync(exe, args, { cwd, input, encoding: 'utf8', maxBuffer: 1 << 29 }); return r.status === 0 ? r.stdout.trim() : ''; };
const win = p => p.replace(/^["']|["']$/g, '').replace(/^\/([a-z])\//i, '$1:/');
const lines = file => fs.readFileSync(file, 'utf8').split('\n').flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });

// 사용자가 직접 쓴 말만 고른다. 도구 결과, 다른 세션의 말, 시스템 알림은 뺀다.
function said(x) {
  if (x.isSidechain || x.isCompactSummary || x.isMeta) return '';
  const queued = x.type === 'attachment' && x.attachment?.type === 'queued_command', from = queued ? x.attachment.origin : x.origin;
  if ((!queued && x.type !== 'user') || (from && from.kind !== 'human')) return '';
  let c = queued ? x.attachment.prompt : x.message?.content;
  if (Array.isArray(c)) c = c.some(b => b.type === 'tool_result') ? '' : c.filter(b => b.type === 'text').map(b => b.text).join('\n');
  const t = String(c || '').replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
  if (t.startsWith('<wake')) return [...t.matchAll(/<message trigger="true" from="human"[^>]*>([\s\S]*?)<\/message>/g)].map(m => m[1].trim()).join('\n');
  return t.startsWith('<') || t.startsWith('[Request interrupted') ? '' : t;
}

// 대화 기록에서 사용자의 말과, 실제로 돌린 도구와 그 결과를 뽑는다.
function story(transcript, until = Infinity) {
  const words = [], log = [], names = {}, done = {}; // 기록에는 같은 도구 호출이 두 번 들어 있기도 하다
  for (const x of transcript && fs.existsSync(transcript) ? lines(transcript) : []) {
    if (Date.parse(x.timestamp) > until) break;
    const at = String(x.timestamp || '').slice(5, 16), mine = said(x);
    if (mine) words.push(`- (${at}) ${mine}`);
    for (const b of Array.isArray(x.message?.content) ? x.message.content : []) {
      if (b.type === 'tool_use' && !names[b.id]) { const i = b.input || {}; names[b.id] = b.name; log.push(`[${at}] ${b.name}: ${String(i.command || i.code || i.file_path || i.prompt || JSON.stringify(i)).slice(0, 600)}`); }
      if (b.type === 'tool_result' && !done[b.tool_use_id]) { done[b.tool_use_id] = 1; const t = typeof b.content === 'string' ? b.content : (b.content || []).map(c => c.text || `(${c.type})`).join('\n'); log.push(`    -> ${names[b.tool_use_id] || ''}${b.is_error ? ' 실패' : ''}: ${t.slice(-500).replace(/\n/g, '\n       ')}`); }
    }
  }
  return { words: words.join('\n'), log: log.join('\n') };
}

const BRIEF = `당신은 이 작업을 하지 않은 점검자다. 이 폴더의 자료와 저장소를 직접 읽고, 사용자가 받아 보면 돌려보낼 문제만 찾는다. 저장소는 고치지 않는다.

- user.md: 사용자가 한 말 전부. 이것이 통과 기준이다. 뒤의 말이 앞의 말을 바꾼다. 이 변경과 상관없는 다른 일의 말도 섞여 있다.
- change.diff: 이번 변경.  body.md: PR 제목과 본문(비어 있으면 본문은 command.txt 안에 있다).  command.txt: 막은 명령.  log.txt: 실제로 돌린 도구와 결과.

볼 것
1. 이 변경이 맡은 일 가운데 사용자가 말했는데 빠졌거나 다르게 된 것이 있는가. 사용자가 하지 말라고 한 것을 했는가.
2. PR 본문이 했다고, 통과했다고, 확인했다고 적은 것이 사실인가. log.txt와 change.diff에서 근거를 찾는다. log.txt는 결과를 줄인 것이니 잘린 곳은 transcript.txt에 적힌 원본에서 찾는다. 사실과 다르면 문제로, 찾아봐도 근거가 없으면 "근거를 못 찾은 말"로 적는다. 그럴 수도 있다고 넘기지 않는다.
3. 원인을 고치지 않고 증상만 가렸는가. 근거 없는 숫자로 막았는가. 실제로 깨지는 경우가 있는가.

문제로 적으려면 근거(사용자의 말, 파일과 줄, 로그의 줄)를 그대로 옮길 수 있어야 하고, 반대 증거를 찾아본 뒤에도 남아야 한다. 취향, 이름, 더 하면 좋은 것, 사용자가 이미 받아들인 것은 적지 않는다. 문제가 없는 것이 보통이니 억지로 찾지 않는다. 그림이나 느낌처럼 읽어서 알 수 없는 것은 문제로 적지 말고 "눈으로 볼 것"에 적는다.

다 보면 이 폴더에 verdict.md를 쓴다. 첫 줄은 "통과" 또는 "문제 N개, 근거를 못 찾은 말 N개". 그 아래에 문제마다 무엇이, 근거, 어떻게 고칠지를 적고, 근거를 못 찾은 말은 본문의 문장과 어디를 찾아봤는지를 적고, 있으면 끝에 "눈으로 볼 것"을 적는다. 답으로도 같은 내용을 돌려준다.
`;

function packet(dir, { command, body, diff, transcript, until }) {
  const { words, log } = story(transcript, until);
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries({ 'brief.md': BRIEF, 'user.md': words, 'change.diff': diff, 'body.md': body || '', 'command.txt': command, 'log.txt': log, 'transcript.txt': transcript || '' })) fs.writeFileSync(path.join(dir, name), text);
}

const WHOLE = /^(develop$|release\/)/;
// 이 명령이 올리거나 합칠 변경. 릴리즈처럼 여럿을 모아 옮기는 것은 이미 점검한 것의 모음이라 보지 않는다.
function change(raw, kind, cwd) {
  const vars = Object.fromEntries([...raw.matchAll(/(?:^|[\s;&|])\$?(\w+)\s?=\s?("[^"\n]*"|'[^'\n]*'|[^\s;&|]+)/g)].map(m => [m[1], m[2].replace(/^["']|["']$/g, '')]));
  const command = raw.replace(/\$\{?(\w+)\}?/g, (all, name) => vars[name] ?? all), call = command.slice(command.search(new RegExp(`pr\\s+${kind}`)));
  const cd = [...command.matchAll(/(?:^|[\s;&|(])(?:cd|Set-Location|git\s+-C)\s+("[^"]+"|'[^']+'|[^\s;&|]+)/g)].map(m => win(m[1])).filter(p => fs.existsSync(path.resolve(cwd, p)));
  const at = cd.length ? path.resolve(cwd, cd.at(-1)) : cwd;
  const flag = names => command.match(new RegExp(`\\s(?:${names})[ =]["']?([^\\s"']+)`))?.[1], repo = flag('-R|--repo');
  const known = path.join(os.homedir(), 'AppData/Local/Programs/GitHub CLI/bin/gh.exe'), gh = (...a) => run(fs.existsSync(known) ? known : 'gh', a, at);
  if (kind === 'merge') {
    const which = [call.match(/^pr\s+merge\s+["']?([^\s"'-][^\s"']*)/)?.[1], ...(repo ? ['-R', repo] : [])].filter(Boolean);
    if (gh('pr', 'view', ...which, '--json', 'headRefName', '-q', '.headRefName').match(WHOLE)) return { skip: true };
    return { at, body: gh('pr', 'view', ...which, '--json', 'title,body', '-q', '"# " + .title + "\n\n" + .body'), diff: gh('pr', 'diff', ...which) };
  }
  const git = (...a) => run('git', a, at), head = flag('--head|-H'), name = head?.split(':').pop();
  if ((name || git('branch', '--show-current')).match(WHOLE)) return { skip: true };
  const remote = git('remote').split('\n').includes('upstream') ? 'upstream' : 'origin';
  const into = flag('--base|-B') || git('rev-parse', '--abbrev-ref', `${remote}/HEAD`).split('/').pop() || 'main';
  const tip = name && git('rev-parse', '--verify', '-q', `refs/heads/${name}`) ? name : 'HEAD', from = git('merge-base', `${remote}/${into}`, tip);
  const file = call.match(/\s(?:--body-file|-F)[ =]("[^"]+"|'[^']+'|[^\s;&|]+)/)?.[1], full = file && path.resolve(at, win(file)), body = full && fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
  const here = from && git('diff', from, tip);
  // 저장소 폴더 밖에서 부르면 올려 둔 브랜치끼리 견준다
  return { at, body, diff: here || (repo && head && gh('api', '-H', 'Accept: application/vnd.github.diff', `repos/${repo}/compare/${into}...${head}`)) };
}

function main(input) {
  const command = input.tool_input?.command || '', kind = wants(command);
  if (!kind) return;
  const deny = permissionDecisionReason => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason } });
  // 아직 없는 커밋은 읽을 수 없다
  if (kind === 'create' && /\bgit\b[^\n;&|]*\scommit\b/.test(bare(command))) return deny('커밋과 PR을 한 명령에 섞으면 무엇이 올라가는지 점검할 수 없습니다. 커밋과 push를 먼저 하고, PR은 따로 만드세요.');
  const { at, body, diff, skip } = change(command, kind, input.cwd || process.cwd());
  if (skip) return;
  if (!diff) return { systemMessage: 'PR 점검: 변경 내용을 읽지 못해 점검 없이 지나갔습니다.' };
  // GitHub과 로컬은 index 줄의 해시 길이가 다르고, 바이너리는 그 해시가 지문에 들어간다
  const same = diff.replace(/^index ([0-9a-f]{7})[0-9a-f]*\.\.([0-9a-f]{7})[0-9a-f]*/gm, 'index $1..$2');
  // 줄 번호나 기본 브랜치를 합친 것만 달라졌으면 같은 변경이다
  const key = run('git', ['patch-id', '--stable'], at, same + '\n').split(' ')[0].slice(0, 12), dir = path.join(os.tmpdir(), 'claude-review', key);
  if (fs.existsSync(path.join(dir, 'verdict.md'))) return;
  packet(dir, { command, body, diff, transcript: input.transcript_path });
  return deny(`이 변경은 아직 점검받지 않았습니다. Agent 도구로 새 에이전트(general-purpose, fork 아님)를 띄워 "${dir.replace(/\\/g, '/')}/brief.md 를 읽고 그대로 한다. 저장소는 ${at.replace(/\\/g, '/')}" 라고만 맡기세요. 당신의 결론이나 설명을 붙이지 마세요. ` +
    '끝나면 verdict.md의 문제마다 원본을 직접 열어 맞는지 보고, 맞으면 고치고, 틀렸으면 그대로 두고 왜 틀렸는지 결과에 한 줄 적습니다. 근거를 못 찾은 말은 근거를 대거나, 지금 확인하거나, 본문에서 지웁니다. 그런 뒤 같은 명령을 다시 하세요. 고쳐서 변경이 달라지면 다시 점검합니다. verdict.md를 직접 쓰지 마세요.');
}

module.exports = { wants, packet, change, story, said, lines };
if (require.main === module) {
  let raw = '';
  process.stdin.on('data', d => (raw += d)).on('end', () => {
    let input; try { input = JSON.parse(raw); } catch { return; }
    const out = main(input);
    if (out) process.stdout.write(JSON.stringify(out));
  });
}
