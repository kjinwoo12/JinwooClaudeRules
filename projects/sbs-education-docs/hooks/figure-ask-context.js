// PC UserPromptSubmit hook for the education docs repo: a prompt about 사진/캡처/스크린샷 of a course's documents means
// filling the chapters' empty figures `![설명]()` with real captures, not taking a picture of the document itself
// (user 12/14 「포트폴리오 사진 빠진거 채우라니까 포폴 README 사진을 찍고 있네」). Adds the empty-figure counts per course.
const fs = require('fs');
const path = require('path');

const ASK = /사진|캡처|캡쳐|스크린샷|스샷/;

function emptyFigures(docsDir) {
  const counts = {};
  for (const course of fs.readdirSync(docsDir)) {
    const dir = path.join(docsDir, course);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.md'))) {
      const n = (fs.readFileSync(path.join(dir, f), 'utf8').match(/!\[[^\]]*\]\(\)/g) || []).length;
      if (n) counts[course] = (counts[course] || 0) + n;
    }
  }
  return counts;
}

function context(prompt, docsDir) {
  if (!ASK.test(prompt || '') || !fs.existsSync(docsDir)) return null;
  const counts = Object.entries(emptyFigures(docsDir)).map(([c, n]) => `${c} ${n}`).join(', ');
  return `이 저장소에서 「<과목> 문서 사진 찍기/채우기」는 그 과목 장 문서의 빈 그림 자리 \`![설명]()\`를 실제 화면 캡처로 채우고 경로를 넣으라는 뜻이다. 문서나 README 자체를 이미지로 찍는 것이 아니다(user 12/14). 빈 그림 자리 수: ${counts || '없음'}. 찾기: grep -n '!\\[[^]]*\\]()' docs/<과목>/*.md`;
}

if (process.argv[2] === '--test') {
  const assert = require('assert');
  const os = require('os');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fig-'));
  fs.mkdirSync(path.join(root, 'portfolio'));
  fs.writeFileSync(path.join(root, 'portfolio', '01-a.md'), '![로그인 버튼]()\n![done](./img/a.png)\n![창]()\n');
  assert.match(context('포폴 문서 사진찍기', root), /portfolio 2/);
  assert.equal(context('알고리즘 13장 고쳐', root), null);
  console.log('ok');
  process.exit(0);
}

let raw = '';
process.stdin.on('data', chunk => { raw += chunk; });
process.stdin.on('end', () => {
  const data = JSON.parse(raw);
  const text = context(data.prompt, path.join(process.argv[2] || data.cwd || process.cwd(), 'docs'));
  if (text) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: text } }));
});
