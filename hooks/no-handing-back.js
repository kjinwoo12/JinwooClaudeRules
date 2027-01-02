// 알아챈 문제를 고치지 않고 "말씀해 주시면 바꾸겠습니다"처럼 말로 떠넘기거나, 추천을 말해 놓고 고르게 하며 끝내는 것을 한 번 막는다. 카드와 버튼은 no-recommend-cards.js가 막는다.
// 시험: node hooks/no-handing-back.test.js. 쓰려면 settings의 Stop에 이 파일을 건다.
const fs = require('fs');
const { handsBack } = require('./handing-back.js');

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
  const hit = handsBack(lastWords(input));
  if (!hit) return;
  process.stdout.write(JSON.stringify({ decision: 'block', reason:
    `"${hit}"라고 떠넘기며 끝내려 했습니다. 문제를 이미 알고 있고 맡은 일의 범위 안이면 지금 직접 고치고 결과를 알리세요. ` +
    '추천할 것이 있으면 고르게 하지 말고 그대로 끝까지 하세요. 일이 크거나 길이 여럿인 것은 물을 이유가 아닙니다. ' +
    '로그인처럼 사용자만 할 수 있거나 영구 삭제처럼 허락이 꼭 필요한 일이면, 그 이유를 함께 적고 그것만 물으세요.' }));
});
