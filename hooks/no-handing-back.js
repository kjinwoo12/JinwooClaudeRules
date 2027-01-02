// 알아챈 문제를 고치지 않고 "말씀해 주시면 바꾸겠습니다"처럼 말로 떠넘기거나, 추천을 말해 놓고 고르게 하며 끝내는 것을 한 번 막는다. 카드와 버튼은 no-recommend-cards.js가 막는다.
// 시험: node hooks/no-handing-back.test.js. 쓰려면 settings의 Stop에 이 파일을 건다.
const fs = require('fs');
const DO = '(?:바꾸|바꿔|고치|고쳐|수정|옮기|옮겨|지우|지워|만들|추가|진행|맞추|맞춰|정리|합치|돌리|적용|하겠|해 ?드리|할게)';
const OFFER = [
  new RegExp(`(?:말씀(?:만)? ?(?:해 ?)?주시면|말씀하시면|알려 ?주시면|원하시면|원하신다면|필요하시면|괜찮으시면)[^.?!\\n]{0,50}${DO}`),
  new RegExp(`(?:말씀(?:만)? ?(?:해 ?)?주세요|말씀하세요|알려 ?주세요)[.!]?\\s*[^.?!\\n]{0,40}${DO}[^.?!\\n]{0,12}(?:겠습니다|게요)`),
  // 물음표가 떨어져 있어도(「바꿀까요, 아니면 없앨까요?」), 어떤 동사여도 잡는다
  /[가-힣]+까요(?=[^.!\n]{0,80}\?)/,
];

// 추천을 말해 놓고 답을 기다리는 것
const PICK = /[^.?!\n]{0,30}(?:권합니다|권해 ?드립니다|권장합니다|추천합니다|추천드립니다|추천은|제 추천|저라면)/;
const WAIT = /\?|(?:골라|정해|선택해|말씀해|알려) ?주(?:세요|시면)|답(?:을|변을)? ?(?:기다|주시면|주세요)/;

function lastWords(input) {
  if (typeof input.last_assistant_message === 'string') return input.last_assistant_message;
  let text = '';
  try {
    for (const line of fs.readFileSync(input.transcript_path, 'utf8').split('\n')) {
      let x; try { x = JSON.parse(line); } catch { continue; }
      if (x.isSidechain || x.type !== 'assistant') continue;
      const said = (x.message?.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
      if (said) text = said;
    }
  } catch { }
  return text;
}

let raw = '';
process.stdin.on('data', d => (raw += d)).on('end', () => {
  let input; try { input = JSON.parse(raw); } catch { return; }
  if (input.stop_hook_active) return; // 한 번만 묻는다
  // 코드, 인용, 큰따옴표 안의 말은 내 제안이 아니다
  const text = lastWords(input).replace(/```[\s\S]*?```/g, '').replace(/^>.*$/gm, '').replace(/`[^`\n]*`|"[^"\n]*"|“[^”\n]*”|「[^」\n]*」/g, '');
  const end = text.trim().split(/\n\s*\n/).pop();
  const hit = OFFER.map(r => text.match(r)).find(Boolean) || (WAIT.test(end) && text.match(PICK));
  if (!hit) return;
  process.stdout.write(JSON.stringify({ decision: 'block', reason:
    `"${hit[0].trim()}"라고 떠넘기며 끝내려 했습니다. 문제를 이미 알고 있고 맡은 일의 범위 안이면 지금 직접 고치고 결과를 알리세요. ` +
    '추천할 것이 있으면 고르게 하지 말고 그대로 끝까지 하세요. 일이 크거나 길이 여럿인 것은 물을 이유가 아닙니다. ' +
    '허락이 필요하거나 되돌리기 어려운 일이면 하지 말고, 무엇을 허락받아야 하는지 물으세요.' }));
});
