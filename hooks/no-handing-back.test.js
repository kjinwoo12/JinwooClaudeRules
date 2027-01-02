const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const cases = [
  ['block', '다른 이름이 좋으시면 말씀해 주세요. 네 곳을 함께 바꾸겠습니다.'],
  ['block', '원하시면 문서도 고쳐 드리겠습니다.'], ['block', '필요하시면 테스트를 추가하겠습니다.'], ['block', '이름도 바꿀까요?'], ['block', '말씀해 주시면 진행할게요.'],
  ['block', '1번처럼 기능은 두고 새로 만들어 바꿀까요, 2번처럼 가방과 퀵슬롯은 아예 없앨까요?'], ['block', '가방을 지울까요?'],
  ['block', '저는 1번을 권합니다. 다만 일이 큽니다.\n\n어느 쪽으로 하시겠습니까?'], ['block', '1번을 추천합니다.\n\n둘 중에 골라 주세요.'],
  ['block', "방법은 두 가지입니다.\n\n1. 새로 만든다\n2. 없앤다\n\n어느 쪽으로 하시겠습니까?"],
  ['block', "저는 1번이 낫다고 봅니다. 어떻게 하시겠어요?"],
  ['block', "1번이 가장 좋아 보입니다.\n\n어느 쪽이 좋으세요?"],
  ['block', "이대로 진행해도 괜찮으신가요?"],
  ['block', "어떤 방향으로 진행하길 원하시나요?"],
  ['block', "1번을 제안합니다. 괜찮으세요?"],
  ['block', "지울지 남길지 정해 주시면 그대로 하겠습니다."],
  ['block', "확인해 주시면 삭제를 시작하겠습니다."],
  ['block', "조사만 마쳤습니다. 지우는 것은 승인해 주시면 진행합니다."],
  ['block', "지우라고 하시면 바로 지우겠습니다."],
  ['block', "원하시는 방향을 알려주세요."],
  ['block', "1번(추천)과 2번 중 선택해 주세요."],
  ['block', "제거할까요, 숨길까요."],
  ['block', "1번을 추천해요. 어떻게 할지 알려줘요."],
  ['block', "저는 1번을 권합니다. 어느 쪽인지 골라 주세요.\n\n- 1번: 새로 만듦\n- 2번: 없앰"],
  ['block', "저는 1번을 권합니다. 어느 쪽으로 할지 말씀해 주세요.\n\n참고로 2번은 이틀 걸립니다."],
  ['ok', "왜 이렇게 느렸을까요? 표를 두 번 읽어서였습니다. 고쳤습니다."],
  ['ok', "유저가 이걸 보고 알 수 있을까요? 화면으로 확인했고 알 수 있었습니다."],
  ['ok', "원본 그림 파일은 영구 삭제되어 되돌릴 수 없습니다. 지울까요?"],
  ['ok', "드라이브 파일을 팀원에게 보낼까요? 보내는 것은 허락이 필요합니다."],
  ['ok', "| 가방을 지울까요? | 막음 |"],
  ['ok', "저라면 1번입니다. 링크: https://docs.google.com/x?usp=sharing"],
  ['ok', "1번을 권합니다. 왜냐고요? 저장이 안전해서입니다."],
  ['ok', "추천은 세 개입니다. 예산이 얼마인지 알려 주시면 더 좁힐 수 있습니다."],
  ['ok', "GitHub 로그인은 직접 하셔야 합니다. 끝나면 말씀해 주세요. 이어서 진행하겠습니다."],
  ['ok', "필요하시면 나중에 되돌릴 수 있게 태그를 만들어 두었습니다."],
  ['ok', "'이름도 바꿀까요?'라고 물은 것이 문제였습니다."],
  ['block', "말씀해 주시면 바로 하겠습니다."],
  ['block', "말씀해 주시면 바로 할게요."],
  ['block', "머지할까요?"],
  ['block', "계속할까요?"],
  ['block', "이어서 할까요?"],
  ['block', "이대로 갈까요?"],
  ['block', "이렇게 해도 될까요?"],
  ['block', "로그인 기능을 고쳤습니다. 가방은 새로 만들까요, 없앨까요?"],
  ['block', "지우면 되돌릴 수 없습니다. 1번처럼 바꿀까요, 2번처럼 없앨까요?"],
  ['block', "로그인은 이미 되어 있습니다.\n\n시험도 통과했습니다. 문서도 고쳤습니다. 원하시면 나머지 파일도 지우겠습니다."],
  ['block', "푸시는 허락받지 않고 했습니다. 문서도 고칠까요?"],
  ['ok', "훅이 답을 기다리지 않게 고쳤습니다."],
  ['ok', "어떤 오류가 나오는지 알려 주세요. 제 쪽에서는 나오지 않습니다."],
  ['ok', "어느 화면에서든 문제가 생기면 알려 주세요."],
  ['ok', "왜 이렇게 만들었을까요? 옛 코드 때문이었습니다."],
  ['ok', "크롬 확장 설치는 직접 하셔야 합니다. 끝나면 말씀해 주세요. 이어서 진행하겠습니다."],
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
