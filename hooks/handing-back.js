// 사용자에게 정하라고 넘기는 말인지 본다. no-handing-back.js(말)와 no-recommend-cards.js(카드)가 함께 쓴다.
// 시험: node hooks/no-handing-back.test.js, node hooks/no-recommend-cards.test.js
const DO = '(?:바꾸|바꿀|바꿔|고치|고칠|고쳐|수정|옮기|옮길|옮겨|지우|지울|지워|없애|없앨|삭제|제거|숨기|숨길|빼|뺄|만들|추가|진행|시작|계속|머지|맞추|맞출|맞춰|정리|합치|합칠|돌리|돌릴|적용|올리|올릴|보내|보낼|갈|하|할|해 ?드리|해 ?드릴)';
const WISH = '(?:말씀(?:만)? ?(?:해 ?)?주시면|말씀하시면|알려 ?주시면|원하시면|원하신다면|필요하시면|괜찮으시면|확인해 ?주시면|승인해 ?주시면|라고 하시면)';
const GIVE = '(?:말씀(?:만)? ?(?:해 ?)?주세요|말씀하세요|알려 ?(?:주세요|줘요))';
const WILL = '(?:겠습니다|게요|드립니다|드려요|합니다|할 수 있습니다)';
const Q = '(?:까요|습니까|십니까|세요|셔요|시겠어요|나요|가요)\\s*\\?';
// 고르게 하는 말. 이유가 있어도 막는다
const CHOOSE = [
  new RegExp(`(?:어느 (?:쪽|것|방법|방향)|어떤 (?:쪽|것|방법|방향)|어떻게 (?:하|할|진행)|무엇을 원하|뭘 원하|[0-9]번)[^.?!\\n]{0,40}${Q}`),
  new RegExp(`(?:어느 (?:쪽|것|방법|방향)|어떤 (?:쪽|것|방법|방향)|원하시는 (?:쪽|것|방법|방향)|어떻게 할지|할지)[^.?!\\n]{0,30}${GIVE}`),
  /[가-힣]까요[,.?]? [^.?!\n]{0,40}까요/,
  /(?:정해|골라|선택해) ?(?:주세요|줘요|주십시오|주시면)/,
  /답(?:을|변을)? ?(?:기다립니다|기다리겠습니다)/,
];
// 해도 되는지 묻는 말. 사용자만 할 수 있거나 허락이 꼭 필요한 일이면 물어도 된다
const ASK = [
  new RegExp(`${WISH}[^.?!\\n]{0,50}${DO}[^.?!\\n]{0,12}${WILL}`),
  new RegExp(`${GIVE}[.!]?\\s*[^.?!\\n]{0,40}${DO}[^.?!\\n]{0,12}${WILL}`),
  new RegExp(`${DO}(?![가-힣 ]{0,4}[었았였]을)[가-힣 ]{0,6}까요`),
  /(?:해도|이대로)[^.?!\n]{0,10}까요/,
  /(?:괜찮|좋)으(?:세요|신가요|시겠어요|십니까|실까요)\s*\?/,
];
const ONLY_USER = /로그인|비밀번호|인증 ?번호|결제|송금|영구 ?삭제|되돌릴 수 없|허락이 필요|끝나면|직접 하셔야/;
// 코드, 인용, 따옴표 안의 말, 표, 링크는 내가 묻는 말이 아니다
const plain = text => text.replace(/```[\s\S]*?```/g, '').replace(/^\s*[>|].*$/gm, '').replace(/https?:\/\/\S+/g, '')
  .replace(/`[^`\n]*`|"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’|'[^'\n]*'|「[^」\n]*」/g, '');
// 걸린 말이 든 문장과 바로 앞뒤 문장
function around(said, { index, 0: hit }) {
  const before = said.slice(0, index).split(/(?<=[.?!])\s+|\n+/).slice(-2).join(' ');
  const after = said.slice(index + hit.length).split(/(?<=[.?!])\s+|\n+/).filter(Boolean).slice(0, 2).join(' ');
  return before + hit + after;
}
exports.handsBack = text => {
  const said = plain(text || '');
  const hit = CHOOSE.map(r => said.match(r)).find(Boolean) || ASK.map(r => said.match(r)).find(m => m && !ONLY_USER.test(around(said, m)));
  return hit ? hit[0].trim() : '';
};
