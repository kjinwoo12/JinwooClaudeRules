const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const cases = [
  ['block', '다른 이름이 좋으시면 말씀해 주세요. 네 곳을 함께 바꾸겠습니다.'],
  ['block', '원하시면 문서도 고쳐 드리겠습니다.'], ['block', '필요하시면 테스트를 추가하겠습니다.'], ['block', '이름도 바꿀까요?'], ['block', '말씀해 주시면 진행할게요.'],
  ['block', '1번처럼 기능은 두고 새로 만들어 바꿀까요, 2번처럼 가방과 퀵슬롯은 아예 없앨까요?'], ['block', '가방을 지울까요?'],
  ['block', '저는 1번을 권합니다. 다만 일이 큽니다.\n\n어느 쪽으로 하시겠습니까?'], ['block', '1번을 추천합니다.\n\n둘 중에 골라 주세요.'],
  ['ok', '둘 중에서는 1번을 권합니다. 저장이 더 안전합니다.'], ['ok', '왜 느렸을까요. 표를 두 번 읽어서였습니다.'],
  ['ok', '이름을 바꾸고 합쳤습니다. 테스트가 모두 통과했습니다.'], ['ok', '유니티를 닫으시면 메인 폴더를 최신화합니다.'],
  ['ok', '막힌 곳은 로그인입니다. 끝나면 알려 주세요.'], ['ok', '저는 "말씀해 주시면 바꾸겠습니다"라고 떠넘겼습니다.'],
  ['ok', '> 원하시면 바꾸겠습니다\n위 문장이 문제였습니다.'], ['ok', '소리가 작으면 사운드 담당에게 확인해 보세요.'], ['ok', ''],
];
const run = input => execFileSync('node', [path.join(__dirname, 'no-handing-back.js')], { input: JSON.stringify(input) }).toString().includes('"block"') ? 'block' : 'ok';
let wrong = 0, total = 0;
const check = (want, input, name) => { total++; const got = run(input); if (got !== want) { wrong++; console.log(`WRONG want ${want} got ${got}: ${name}`); } };
for (const [want, text] of cases) check(want, { last_assistant_message: text }, text);
check('ok', { last_assistant_message: cases[0][1], stop_hook_active: true }, '두 번째에는 막지 않는다');
const file = path.join(os.tmpdir(), `no-handing-back-${process.pid}.jsonl`);
const line = (text, more) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] }, ...more });
fs.writeFileSync(file, [line('시작합니다.'), line('이름도 바꿀까요?'), line('끝났습니다.', { isSidechain: true })].join('\n'));
check('block', { transcript_path: file }, '대화 기록에서 읽는다');
fs.unlinkSync(file);
console.log(`${total - wrong}/${total}`);
process.exitCode = wrong ? 1 : 0;
