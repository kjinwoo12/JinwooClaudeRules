const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const talk = path.join(os.tmpdir(), `check-while-working-${process.pid}.jsonl`);
let id = 0, wrong = 0, all = 0;
const user = text => [{ type: 'user', origin: { kind: 'human' }, message: { content: text } }];
const tool = (name, input, failed) => [{ type: 'assistant', message: { content: [{ type: 'tool_use', id: String(++id), name, input }] } }, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: String(id), is_error: failed, content: 'x' }] } }];
const edit = f => tool('Edit', { file_path: f }), run = (command, failed) => tool('Bash', { command }, failed);
const ask = (history, input) => { fs.writeFileSync(talk, history.flat().map(x => JSON.stringify(x)).join('\n')); return execFileSync('node', [path.join(__dirname, 'check-while-working.js')], { input: JSON.stringify({ transcript_path: talk, ...input }) }).toString(); };
const check = (name, out, ...want) => { all++; const ok = want.length ? want.every(w => out.includes(w)) : out === ''; if (!ok) { wrong++; console.log(`WRONG ${name}: ${out}`); } };
const batch = (...names) => ({ hook_event_name: 'PostToolBatch', tool_calls: names.map(tool_name => ({ tool_name })) });
const fail = error => ({ hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', error }), WRAP = 'mcp__ccd_turn__wrap_up';
try {
  check('고치면 사용자의 말을 보여 준다', ask([user('점프가 너무 낮아'), edit('a.cs')], batch('Edit')), '점프가 너무 낮아');
  check('짧은 말이 이어지면 목표까지 보여 준다', ask([user('점프가 너무 낮아'), user('응'), user('ㄱㄱ'), user('왜'), user('해봐'), edit('a.cs')], batch('Edit')), '점프가 너무 낮아', '해봐');
  check('읽기만 하면 조용하다', ask([user('점프가 너무 낮아')], batch('Read', 'Bash')));
  const by = (tool_name, tool_input) => ({ hook_event_name: 'PostToolBatch', tool_calls: [{ tool_name, tool_input }] });
  check('명령으로 고친 것도 본다', ask([user('점프가 낮아')], by('Bash', { command: "sed -i 's/1/2/' a.cs" })), '점프가 낮아');
  check('잠깐 쓰는 파일은 조용하다', ask([user('점프가 낮아')], by('Write', { file_path: 'C:\\Temp\\scratchpad\\a.js' })));
  check('맡긴 일에서는 조용하다', ask([user('가'), edit('a.cs')], { ...batch('Edit'), agent_id: 'a' }));
  check('답하기 전에 기록을 보여 준다', ask([user('고쳐'), run('npm test'), edit('src/a.cs'), run('deploy', true)], batch(WRAP)), '고쳐', '마지막 테스트 뒤에 또 고친 것: a.cs', 'deploy');
  check('문서와 잠깐 쓰는 파일은 테스트를 묻지 않는다', String(!ask([user('고쳐'), run('npm test'), edit('a.md'), edit('src/TmpShot.cs')], batch(WRAP)).includes('또 고친 것')), 'true');
  check('다시 돌려 된 실패는 뺀다', String(!ask([user('고쳐'), run('build', true), run('build')], batch(WRAP)).includes('실패한 뒤')), 'true');
  check('지난번 일의 실패는 뺀다', String(!ask([user('가'), run('build', true), user('나')], batch(WRAP)).includes('실패한 뒤')), 'true');
  check('첫 실패에는 조용하다', ask([user('가'), run('a', true)], fail('Exit code 1\nboom')));
  check('풀리지 않은 실패가 쌓이면 원인을 묻는다', ask([user('가'), run('a', true), run('b', true)], fail('Exit code 1\nboom')), '원인을 먼저');
  check('찾는 말이 없었을 뿐인 것은 조용하다', ask([user('가'), run('a', true), run('b', true)], fail('Exit code 1')));
} finally { fs.rmSync(talk, { force: true }); }
console.log(`${all - wrong}/${all}`);
process.exitCode = wrong ? 1 : 0;
