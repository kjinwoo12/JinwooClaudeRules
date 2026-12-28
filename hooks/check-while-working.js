// 일하는 동안 스스로 점검하게 한다. 막지 않고, 사용자의 말 원문과 기록에서 뽑은 사실을 바로 앞에 놓는다.
//   사용자가 말할 때마다(UserPromptSubmit): 답을 쓰기 전에 볼 것
//   고친 직후(PostToolBatch): 사용자의 말과 맞는지   실패한 직후(PostToolUseFailure): 원인을 보는지
//   답하기 직전(PostToolBatch의 wrap_up): 답에 적을 것마다 근거가 있는지
// 시험: node hooks/check-while-working.test.js. 쓰려면 세 이벤트에 matcher 없이 이 파일을 건다. review-before-pr.js와 같은 폴더에 둔다.
const { said, lines } = require('./review-before-pr.js');
const EDIT = /^(Edit|Write|NotebookEdit)$|__(apply_text_edits|script_apply_edits|create_script|manage_script)$/, RUN = /^(Bash|PowerShell)$|__ctx_execute$/;
const WRITE = /\bsed\s+-i|\bcat\s*>|\btee\s|writeFileSync|write_text|\.write\(|open\([^)\n]*,\s*['"][wa]['"]|Set-Content|Out-File|\bgit\s+(?:mv|rm|apply)\b/; // 명령으로 고치는 것
const TEMP = /\/(memory|scratchpad|_?scratch[^/]*|te?mp\w*)\/|\/(te?mp|zz)[^/]*$|te?mp\.\w+$/i; // 잠깐 쓰고 지우는 것은 세지 않는다
const TEST = /unity\.ps1|run-?_?tests?\b|\b(?:EditMode|PlayMode)\b|\btests\b|테스트[^\n]{0,12}(?:돌|실행)|-runTests|\brun_tests\b|\.test\.[jt]s\b|\b(?:npm|yarn|pnpm)\s+(?:run\s+)?test\b|\b(?:pytest|jest|vitest)\b|\bdotnet\s+test\b/i;
const short = (s, n) => { s = String(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

// 기록을 순서대로 읽어 사용자의 말, 고친 파일, 돌린 명령과 그 결과를 모은다. 말은 전부, 나머지는 마지막 말 뒤의 것을 본다.
function facts(list, failing) {
  const words = [], edits = [], runs = [], calls = {};
  let turn = 0;
  list.forEach((x, i) => {
    const mine = said(x);
    if (mine) { words.push(mine); turn = i; }
    if (x.isSidechain || !Array.isArray(x.message?.content)) return;
    for (const b of x.message.content) {
      if (b.type === 'tool_use' && !calls[b.id]) {
        const input = b.input || {}, command = input.command || input.code || '';
        if (EDIT.test(b.name)) edits.push(calls[b.id] = { i, file: String(input.file_path || input.path || input.uri || '').replace(/\\/g, '/') });
        else if (RUN.test(b.name) || TEST.test(b.name)) runs.push(calls[b.id] = { i, command, what: input.description || command || b.name, test: !/\bpr\s+(create|edit)\b|\scommit\s|\bissue\s+(create|comment|edit)\b/.test(command) && TEST.test(`${command} ${input.description || ''} ${b.name}`) });
      }
      if (b.type === 'tool_result' && calls[b.tool_use_id]) calls[b.tool_use_id].failed = Boolean(b.is_error);
    }
  });
  if (failing) (calls[failing] || (runs[runs.length] = { i: Infinity, what: '' })).failed = true; // 방금 난 실패는 결과가 아직 기록에 없다
  const test = runs.filter(r => r.test).at(-1), good = edits.filter(e => !e.failed && !TEMP.test(e.file));
  return {
    words, turn, test,
    edited: [...new Set(good.filter(e => e.i > turn).map(e => e.file))],
    // 같은 설명이나 명령으로 다시 돌려 된 것은 뺀다
    failed: runs.filter(r => r.failed && r.i > turn && !runs.some(s => s.i > r.i && !s.failed && (s.what === r.what || s.command === r.command))),
    untested: test ? [...new Set(good.filter(e => e.i > test.i && /\.(cs|js|ts|tsx|py|ps1|shader|hlsl)$/i.test(e.file)).map(e => e.file))] : [],
  };
}
// 「ㄱㄱ」 같은 짧은 말만 이어지면 목표를 말한 앞의 말까지 거슬러 올라간다
function quote(words) {
  const out = [];
  for (let i = words.length - 1, size = 0; i >= 0 && size < 400; i--) { out.unshift(`「${short(words[i], 300)}」`); size += out[0].length; }
  return out.join(' ');
}
const names = files => files.slice(0, 6).map(f => f.split('/').pop()).join(', ') + (files.length > 6 ? ` 외 ${files.length - 6}개` : '');

function check(input, list) {
  const event = input.hook_event_name, say = additionalContext => ({ hookSpecificOutput: { hookEventName: event, additionalContext } });
  if (input.agent_id) return; // 맡긴 일은 맡은 말이 기준이다
  if (event === 'UserPromptSubmit') {
    if (/^\s*[</]/.test(input.prompt || '<')) return; // 알림과 슬래시 명령
    return say('답을 쓰기 전에 점검한다. 물은 것에 답하는가. 확인한 것과 짐작을 나눠 적는가. 앞에서 한 말과 달라지면 새 근거가 있어서인가, 맞춰 주려는 것인가. 사용자의 말이 사실과 다르면 그렇다고 말하는가. 내 마음대로 좁히거나 바꾼 것을 밝히는가. 이 점검 자체는 답에 적지 않는다.');
  }
  if (event === 'PostToolBatch') {
    const used = input.tool_calls || [], closing = used.some(c => /__wrap_up$/.test(c.tool_name)), t = c => c.tool_input || {};
    const wrote = c => EDIT.test(c.tool_name) ? !TEMP.test(String(t(c).file_path || '').replace(/\\/g, '/')) : RUN.test(c.tool_name) && WRITE.test(t(c).command || t(c).code || '');
    if (!closing && !used.some(wrote)) return;
    const f = facts(list());
    if (!f.words.length) return;
    if (!closing) return say(`점검. 사용자의 최근 말: ${quote(f.words)} 방금 고친 것이 이 말의 어느 부분을 이루는지, 말하지 않은 것을 더하거나 내 계획으로 바꾸지 않았는지, 증상이 아니라 원인을 고쳤는지 본다. 어긋나면 다음 일을 하기 전에 바로잡는다. 맞으면 이 점검은 언급하지 말고 계속한다.`);
    const seen = [
      f.edited.length && `고친 파일: ${names(f.edited)}`,
      f.failed.length && `실패한 뒤 다시 돌려 확인하지 않은 것: ${f.failed.slice(-4).map(r => short(r.what, 80)).join(' / ')}`,
      f.untested.length && `마지막 테스트 뒤에 또 고친 것: ${names(f.untested)}`,
      f.test?.failed && `마지막 테스트는 실패했다: ${short(f.test.what, 80)}`,
    ].filter(Boolean).join('. ');
    return say(`답하기 전 점검. 사용자의 최근 말: ${quote(f.words)} ${seen ? `기록: ${seen}. ` : ''}답에 적을 것마다 근거가 된 도구 결과를 떠올려, 없으면 지금 확인하거나 확인하지 않았다고 적는다. 물은 것에 답했는지, 내 마음대로 좁히거나 바꾼 것을 밝혔는지 본다. 고칠 것이 있으면 고치고 wrap_up을 다시 부른다. 이 점검 자체는 답에 적지 않는다.`);
  }
  if (event === 'PostToolUseFailure') {
    if (input.is_interrupt || !RUN.test(input.tool_name) || !String(input.error || '').replace(/^Exit code \d+/, '').trim()) return;
    const again = facts(list(), input.tool_use_id).failed.length;
    return again > 1 ? say(`이번 일에서 풀리지 않은 실패가 ${again}개다. 같은 방법을 조금씩 바꿔 되풀이하고 있지 않은지 보고, 오류 원문에서 원인을 먼저 정한 뒤 고친다. 실패를 가리거나 건너뛰는 것은 고친 것이 아니다.`) : undefined;
  }
}

module.exports = { facts, check };
if (require.main === module) {
  let raw = '';
  process.stdin.on('data', d => (raw += d)).on('end', () => {
    let input; try { input = JSON.parse(raw); } catch { return; }
    const out = check(input, () => { try { return lines(input.transcript_path); } catch { return []; } });
    if (out) process.stdout.write(JSON.stringify(out));
  });
}
