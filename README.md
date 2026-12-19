# JinwooClaudeRules

Claude 지침과 스킬을 git으로 관리하는 저장소입니다. 스킬은 플러그인으로 설치하지 않고, `instructions/general.md`의 트리거 링크로 이 저장소의 파일을 바로 읽습니다.

- 범용(개발 방법): `instructions/general.md` 지침, `plugins/dev/skills/<스킬>/SKILL.md` 스킬.
- 전용(프로젝트 정보): `projects/<프로젝트>/info.md`. 저장소, 조직, 보드, 경로, 링크, 마일스톤 같은 사실만 둡니다.
- 코디네이터 전용: `instructions/coordinator.md`. 스레드는 불러오지 않습니다.
- Claude Code hook: 범용은 `hooks/`, 프로젝트 전용은 `projects/<프로젝트>/hooks/`. 규칙을 말 대신 검사로 강제합니다. PC는 설정 파일이(위치는 `projects/<프로젝트>/info.md`), 클라우드는 환경 설정 스크립트가 `~/.claude/settings.json`에 이 스크립트를 연결합니다.
- 루트 `CLAUDE.md`가 지침과 프로젝트 정보를 `@` import로 불러옵니다. 이 저장소를 Claude 프로젝트 레포에 넣으면 모든 스레드가 시작할 때 읽습니다.
- main에 push하면 클라우드 스레드는 다음 시작부터, PC 세션은 시작할 때 로컬 클론을 pull해서 바로 씁니다. claude.ai 동기화는 거치지 않습니다.
- 새 스킬은 `plugins/dev/skills/<스킬>/SKILL.md`에 만들고 `instructions/general.md` 트리거에 링크를 답니다.
- 외부 스킬 사본은 `plugins/<원본 이름>/`에 원본 LICENSE와 함께 두고, 고친 점을 SKILL.md 첫머리에 적습니다(caveman, ponytail, kent-beck-style, claude-code-setup, ecc).
- 기본으로 켜는 스킬은 caveman, ponytail, kent-beck-style, claude-code-setup입니다(`hooks/default-skills.js`가 세션 시작 때 알림). ecc 스킬 328개는 기본으로 꺼 두고, 다른 스킬이 다루지 않는 주제가 나오면 `plugins/ecc/INDEX.md`를 검색해 맞는 스킬 하나만 읽습니다.

## 규칙과 막는 검사

사용자가 잘못을 지적하거나 같은 규칙이 또 어겨지면 줄을 늘리지 않고 이 표에 검사를 더합니다.

| 규칙 | 검사 | 어디서 |
|---|---|---|
| context-mode `ctx_execute`·`ctx_batch`로 돌리는 명령도 Bash 검사를 모두 거친다 | `hooks/ctx-as-bash.js` (Bash 검사 hook을 감싸 실행, 테스트 `node hooks/ctx-as-bash.js --test`) | PC |
| 문서와 코드 파일은 통째로 읽는다(context-mode가 4KB 넘는 출력을 자르지 않게 Read에 줄 범위를 붙인다. 이미지, PDF, 노트북은 그대로). `~/.claude` 밖 16KB 넘는 파일은 context-mode가 먼저 거부해 hook이 못 막으므로 `general.md` 「Files whole」대로 처음부터 범위를 붙여 읽는다 | `hooks/read-md-whole.js` (테스트 `node hooks/read-md-whole.js --test`) | PC |
| 4KB 넘게 나올 파일을 `cat`, `Get-Content`, `head`, `tail`, `sed -n`으로 출력하지 않고 범위 붙인 Read로 읽는다. 4KB 넘는 `git diff`, `log`, `show`는 `--stat`, 경로 하나, `ctx_execute`로 줄인다(셸 출력은 context-mode가 잘라 검색 안내만 남긴다) | `hooks/block-shell-dump.js` (Bash, PowerShell, 테스트 `node hooks/block-shell-dump.js --test`) | PC |
| Google 문서·시트·슬라이드 읽기 결과는 context-mode가 자르지 않는다 | `hooks/ctx-mode-keep-docs.js` (SessionStart에 플러그인 matcher 수정, 테스트 `node hooks/ctx-mode-keep-docs.js --test`) | PC |
| 보드 카드를 총괄 확인으로 옮기지 않는다 | `projects/project-gil/hooks/block-signoff-status.js` | PC |
| 사용자 화면에 창을 띄우지 않는다(Unity, Blender, Chrome, Start-Process). 화면 밖 촬영 모드(`LANTERN_SHOT_OFFSCREEN=1`) Unity 에디터는 허용. Unity 실행은 `Unity.exe`, `Unity Hub.exe`, `-projectPath`로만 판단(경로의 `Unity` 폴더는 아님) | `hooks/block-visible-windows.js` (테스트 `node --test hooks/tests/block-visible-windows.test.js`) | PC |
| 크래시 리포트 창(UnityBugReporter, Unreal CrashReportClient)이 뜨면 바로 닫는다 | `hooks/close-crash-reports.js` (명령 실행 뒤와 Stop에서 종료, 테스트 `node --test hooks/tests/close-crash-reports.test.js`) | PC |
| 데스크톱 앱은 agent-desktop으로 다루고, computer use는 사용자가 허락할 때만 쓴다 | `hooks/block-computer-use.js` (묻기, 테스트 `node hooks/block-computer-use.js --test`) | PC |
| 장 문서 여러 개를 스레드가 하나씩 고치지 않고 장마다 서브에이전트를 띄운다(dev:doc-fanout) | `projects/sbs-education-docs/hooks/block-serial-chapter-edits.js` (막기, 테스트 `node projects/sbs-education-docs/hooks/block-serial-chapter-edits.js --test`) | PC |
| Slides에 ┌─┐ 같은 글자로 그림을 그리지 않고 도형과 선으로 그린다 | `hooks/block-slides-box-art.js` (막기, 테스트 `node hooks/block-slides-box-art.js --test`) | PC |
| Chrome은 탭 하나만, 새 창 없이 쓴다. Drive 파일은 double_click(새 탭) 대신 같은 탭 navigate로 연다 | `hooks/block-extra-chrome-tabs.js` (테스트 `node --test hooks/tests/block-extra-chrome-tabs.test.js`) | PC, 클라우드 |
| 작업 폴더 안 파일 삭제는 허용 버튼 없이 한다 | `hooks/allow-workfolder-deletes.js` | PC |
| 워크트리가 거부되면 묻지 않고 메인 폴더 새 브랜치로 계속한다 | `hooks/worktree-fallback.js` | PC |
| 워크트리는 고정 풀만 쓰고 지우지 않는다(이슈마다 새로 만들지 않는다) | `hooks/block-worktree-churn.js` | PC |
| 메인 폴더가 기본 브랜치에 있으면 풀 워크트리에서 브랜치를 만들지 않고 메인 폴더를 쓴다 | `hooks/block-worktree-churn.js` | PC |
| 서브에이전트나 검사를 `sleep`으로 60초 넘게 기다리며 멈춰 있지 않는다 | `hooks/block-idle-wait.js` | PC |
| 사용자에게 스레드에 한 줄을 적어 달라고 하지 않는다 | `hooks/block-asking.js` | 클라우드 |
| 시킨 일, 머지, 찾은 버그 수정을 되묻지 않는다 | `hooks/block-asking.js` | 클라우드 |
| 추천안이 있는 질문이나 결정 카드를 보내지 않는다 | `hooks/block-asking.js` | 클라우드 |
| 했다고 말할 때 근거(링크, 경로, 인용)를 붙인다 | `hooks/block-asking.js` | 클라우드 |
| 작업 중 진행 상황 메시지를 따로 보내지 않는다 | `hooks/block-asking.js` | 클라우드 |
| Unity 코드에 숨은 참조, 로직 속 비주얼 타입을 넣지 않는다 | 팀 저장소 repo-lint.js 「저장소 규칙 검사」 (#310) | 팀 저장소 PR |
| 새 소리 파일은 출처를 적고, 코드로 소리를 합성하지 않는다 | 팀 저장소 repo-lint.js 「저장소 규칙 검사」 (#416) | 팀 저장소 PR |
| 한 클래스가 필드 값으로 다른 동작을 갈라 쓰지 않는다(하드 플래그) | 팀 저장소 docs/REVIEW.md AI 리뷰 항목 (#310) | 팀 저장소 PR |
| 현재 계획이나 요청보다 나은 설계, 방법, 값, 도구가 보이면 사용자가 말하기 전에 먼저 이유와 함께 꺼낸다. 사용자가 말한 뒤에야 동의하지 않는다. 지적받으면 사과를 늘어놓지 않고 바로 반영한다 | `hooks/propose-first.js` (UserPromptSubmit, 매 턴 짧게 알림, 테스트 `node hooks/propose-first.js --test`) | 클라우드, PC |
| 세션 안에서 Claude Code CLI(`claude`, `claude -p`)를 띄워 확인하거나 일을 맡기지 않는다. 새 세션이 필요하면 멈추고 보고에 「새 세션 필요」를 적어 앱이 만들게 한다 | `hooks/block-nested-claude.js` (PreToolUse Bash, PowerShell, 막기, 테스트 `node hooks/block-nested-claude.js --test`) | 클라우드, PC |
| 세션을 시작할 때마다 caveman, ponytail, kent-beck-style, claude-code-setup을 켠다 | `hooks/default-skills.js` (SessionStart) | 클라우드, PC |
| 프로젝트 밖 CLAUDE.md import(규칙 junction)가 승인되지 않아 `general.md`, `info.md` 없이 도는 세션을 만들지 않는다(앱은 승인 창을 띄우지 않는다). 미승인이면 `~/.claude.json`에 승인을 쓰고 이번 세션에 규칙을 직접 읽으라고 알린다 | `hooks/import-approval.js` (SessionStart, 테스트 `node hooks/import-approval.js --test`) | PC |
| rebase, `git clean`, `git stash`를 쓰지 않는다 | `hooks/check-git.js` | 클라우드, PC |
| 팀 저장소 브랜치 이름은 `feature/<번호>-<kebab>`, release, hotfix, 배포 동기화 충돌용 `sync/main-to-develop`만 쓴다 | `hooks/check-git.js` | 클라우드, PC |
| develop PR과 main → develop 동기화는 merge commit, main PR은 squash로 머지한다 | `hooks/check-git.js` | 클라우드, PC |
| 팀 저장소 develop, main이 체크아웃된 채 커밋하거나 upstream으로 push하지 않는다(같은 폴더를 다른 스레드가 바꿔 체크아웃한 경우) | `hooks/check-git.js` (테스트 `node --test hooks/tests/check-git.test.js`) | 클라우드, PC |
| 개편한 챕터는 연습문제 25개(15/7/3)와 정답을 갖추고 메타 문구를 쓰지 않으며, 못 찍은 그림은 주석이 아니라 `![설명]()`으로 둔다, 가입이나 로그인 절차를 그림으로 설명하지 않는다 | 교육 자료 저장소 `.githooks/check-lecture.ps1` (pre-commit) | 교육 자료 저장소 |
| 이 세션이 체크아웃한 브랜치를 다른 작업이 바꿔 놓은 폴더에서는 커밋, push, 브랜치 전환을 하지 않고 빈 풀 워크트리로 옮긴다 | `hooks/check-git.js` (테스트 `node --test hooks/tests/check-git.test.js`) | 클라우드, PC |
| git과 gh는 저장소 주인 계정으로 실행한다(다른 계정 저장소면 git 자격 증명 사용자명을 정하고 gh 계정을 바꾼다) | `hooks/switch-git-account.js` (연결: `~/.claude/settings.json`, 테스트 `node hooks/switch-git-account.js --test`) | PC |
| 에디터 노이즈와 오디오 끄기(`m_DisableAudio: 1`)를 커밋하지 않는다 | `hooks/check-git.js` | PC |
| 팀이 보는 GitHub 글에 claude.ai 링크, 물결 취소선을 넣지 않는다 | `hooks/check-github-text.js` | 클라우드, PC |
| 교육 자료 학습 문서에 취소선을 넣지 않는다(범위 `~`는 `\~`) | 교육 자료 저장소 `.githooks/pre-commit` → `.githooks/check-strikethrough.ps1` | 교육 자료 커밋 |
| AI 리뷰 지적을 고치지 않고 PR을 열지 않는다(사용자 결정, 오탐만 예외) | `hooks/check-github-text.js` | 클라우드, PC |
| 기능 PR은 승인받은 기획서 링크(작은 수정이면 그 사유) 없이 열지 않는다(9단계 순서) | `hooks/check-github-text.js` | 클라우드, PC |
| 가운뎃점을 쓰지 않는다(답장, 커밋, GitHub 글) | `hooks/block-asking.js`, `hooks/check-git.js`, `hooks/check-github-text.js` | 클라우드, PC |
| 답장에 커밋 해시, 링크 없는 이슈 번호, 4줄 넘는 목록을 쓰지 않는다 | `hooks/block-asking.js` | 클라우드 |
| PR을 만들면 담당자, 마일스톤, 라벨, pr-issue-sync, 머지하면 branch-cleanup, pr-issue-sync를 한다 | `hooks/after-pr.js` (PostToolUse) | 클라우드, PC |
| 머지한 PR의 마무리(이슈 닫힘과 Done, Refs 코멘트, 워크트리 반납, 로컬과 fork 브랜치 삭제, 메인 폴더 갱신)를 끝내기 전에는 세션을 멈추지 않는다(최대 3번 막음) | `hooks/merge-done-stop.js` (Stop, 테스트 `node --test hooks/tests/merge-done-stop.test.js`) | PC |
| 교육 문서 레포에서 이 세션(서브에이전트 포함)이 고친 장 문서의 덱(`temp/pedagogy-audit/jobs.tsv`)을 update_presentation으로 고치지 않았고 최종 답에 「덱에 해당 내용 없음」도 없으면 세션을 멈추지 않는다(최대 3번 막음) | `projects/sbs-education-docs/hooks/deck-sync-stop.js` (Stop, 테스트 `node projects/sbs-education-docs/hooks/deck-sync-stop.js --test`) | PC |
| PC 작업을 끝내기 전에 작업 폴더 최상위 임시 파일과 저장소의 `Assets/Screenshots`(MCP 캡처)를 정리한다(요청받은 문서는 남긴다) | `hooks/pc-scratch-stop.js` (Stop) | PC |
| Unity MCP 스크린샷은 저장소에 두지 않고 `temp/screenshots/<저장소>`로 옮긴다 | `hooks/move-unity-screenshots.js` (PostToolUse) | PC |
| 소리 파일은 다운로드 카드가 아니라 바로 들을 수 있게 보낸다 | `hooks/block-attach-audio.js` (SendUserFile) | PC |
| 열린 에디터의 Unity 테스트는 테스트 메서드 이름을 하나씩 대서 돌린다. 스위트, 네임스페이스, 픽스처 통째 실행은 릴리스(`--release`)가 아니면 거부한다 | `plugins/dev/skills/unity-work/scripts/tests.sh` (스크립트가 스스로 거부) | PC |
| 작업 브랜치에서 이미 통과한 Unity 테스트는 다시 돌리지 않는다(user 12/19). 그 뒤 수정이 검사 내용을 바꿨을 때만 `--again`으로 돌린다 | `plugins/dev/skills/unity-work/scripts/tests.sh` (통과 기록은 저장소 git 폴더의 `unity-tests-passed`, 스크립트가 스스로 거부) | PC |
| Unity PlayMode 테스트 실행은 소리를 끄고 한다. 실행 명령이나 그 스크립트에 소리 끄기 단계가 없으면 막는다 | `hooks/unity-playmode-silent.js` (Bash, PowerShell의 PlayMode 실행, 테스트 `node hooks/unity-playmode-silent.js --test`) | PC |
| 빌드와 배포 zip은 `F:\git\ProjectGilOrganization\Builds`에 둔다(`F:\Builds` 금지) | `projects/project-gil/hooks/check-build-path.js` | PC |
| 작업 파일과 프로젝트는 작업 폴더의 `temp\`에 만든다(드라이브 루트 `_` 폴더, AppData의 temp와 scratchpad 금지. 읽기는 허용) | `hooks/check-work-path.js` (Bash, PowerShell, Write, 테스트 `node hooks/check-work-path.js --test`) | PC |
| 실패한 테스트는 제품을 고쳐 통과시킨다. 이미 있는 Assert, 테스트 값, 테스트 이름을 바꾸거나 지우려면 먼저 작업 폴더 `temp/test-change-reason.txt`에 「테스트 변경 근거:」로 시작해 테스트 파일 이름과 근거를 쓴다(30분 유효). 테스트 파일은 셸로 고치지 않는다 | `hooks/test-weaken-guard.js` (Edit, Write, Bash, PowerShell, 테스트 `node hooks/test-weaken-guard.js --test`) | PC |
| 메뉴, 설정, 도구 같은 시스템 기능의 기획은 Drive 문서 없이 스레드에서 한다(새 Google 문서를 만들기 전에 묻는다) | `hooks/check-spec-doc.js` (브라우저 도구) | PC |
| 기능 작업의 할 일 목록은 1단계 인터뷰를 빼지 않는다(feature-flow를 읽은 세션) | `hooks/check-feature-flow-plan.js` (update_plan, 테스트 `node hooks/check-feature-flow-plan.js --test`) | PC |
| 완료 기준이 승인된 뒤에는 구현 계획 승인을 묻지 않고 결과 확인까지 진행한다. 추천안을 붙인 질문으로 멈추지 않는다 | `hooks/plan-approval-stop.js` (Stop, 테스트 `node hooks/plan-approval-stop.js --test`) | PC |
| 로그인이 필요한 사이트는 사용자에게 맡기지 않고 Chrome에서 Google 계정으로 직접 로그인한다 | `hooks/login-ask-stop.js` (Stop, 테스트 `node hooks/login-ask-stop.js --test`) | PC |
| 어렵다, 안 된다고 끝내지 않고 방법을 찾아 해 본다. 막히면 해 본 방법과 결과를 적는다 | `hooks/hard-claim-stop.js` (Stop, 테스트 `node hooks/hard-claim-stop.js --test`) | PC |
| 흔하다, 일반적이다, 양호하다 같은 판단에는 이번 턴에 연 자료를 근거로 붙인다. 근거가 없으면 「확인 못 함」과 찾아본 것을 적는다 | `hooks/unbacked-judgment-stop.js` (Stop, 테스트 `node hooks/unbacked-judgment-stop.js --test`) | PC |
| 코드 파일이 무엇을 하거나 막는다고 말하기 전에 그 파일을 연다. 세션에서 열지 않은 파일이면 멈춘다 | `hooks/unbacked-judgment-stop.js` (Stop, 같은 테스트) | PC |
| 기억에 기댄 내용이나 검증하지 않은 내용을 최종 답에 두지 않는다. 실행하거나 원본을 열어 검증한 뒤 보고하고, 확인할 수 없으면 「확인 못 함」과 해 본 것을 적는다. 「확인 안 한 것」 목록, 「안 봄」, 「안 돌림」 같은 짧은 말과 해 본 것 없는 「확인 못 함」도 막는다 | `hooks/unverified-claim-stop.js` (Stop, 테스트 `node hooks/unverified-claim-stop.js --test`) | PC |
| 사실처럼 단정한 문장마다 이번 턴의 도구 호출이나 답에 적힌 구체적 출처가 있는지 대조한다. 없으면 검증하고 다시 보고한다 | Stop 에이전트 훅(`.claude/settings.local.json`의 `type: agent`)이 `hooks/turn-evidence.js`로 턴 기록을 읽어 판정 (테스트 `node hooks/turn-evidence.js --test`) | PC |
| 최종 답에 남은 일, 확인 요청, 「원하시면」, 「추후」, 「보내 주시면」 같은 다음 메시지 요청을 남기지 않고 지금 끝까지 처리한다. 사용자만 정할 결정은 결정 카드로 묻는다 | `hooks/no-leftover-stop.js` (Stop과 SubagentStop, 서브에이전트 보고도 검사, 테스트 `node hooks/no-leftover-stop.js --test`) | PC |
| 가짜 강사, 가짜 로그인, 가짜 서버 응답(fetch 바꿔치기, Response 만들기)으로 기능을 확인하지 않는다. 실제 서버와 데이터로 확인하고, 로그인 화면은 사용자가 직접 로그인한 상태에서 본다 | `hooks/block-fake-login.js` (브라우저 javascript_tool, browser_batch, 테스트 `node hooks/block-fake-login.js --test`) | PC |
| 끝난 작업은 묻지 않고 커밋하고, 커밋하면 같은 턴에 바로 푸시한다. 커밋하지 않은 변경이나 원격에 없는 커밋이 남아 있으면 세션을 멈추지 않는다(한 번 막음) | `hooks/unpushed-stop.js` (Stop, 테스트 `node hooks/unpushed-stop.js --test`) | PC |
| 교육 자료 저장소에서 「과목 문서 사진 찍기」는 장의 빈 그림 자리 `![설명]()`를 캡처로 채우라는 뜻이다. 문서 자체를 찍지 않는다 | `projects/sbs-education-docs/hooks/figure-ask-context.js` (UserPromptSubmit, 과목별 빈 그림 수를 붙임, 테스트 `node projects/sbs-education-docs/hooks/figure-ask-context.js --test`) | PC |
| 강의 덱은 이미 있으면 `update_presentation`으로 그 덱을 고치고, 새 파일로 다시 빌드해 올리지 않는다. 새 덱은 `search_files`로 찾아 없을 때만 올린다 | `projects/sbs-education-docs/hooks/block-new-deck.js` (Drive create_file, 테스트 `node projects/sbs-education-docs/hooks/block-new-deck.js --test`) | PC |
| 참고 영상이나 이미지와 닮았다고 보고할 때는 같은 구도의 나란히 비교 이미지를 붙인다 | `hooks/reference-match-stop.js` (Stop, 테스트 `node hooks/reference-match-stop.js --test`) | PC |
| VFX 캡처를 넘긴 서브에이전트(심사, 작업)의 결과가 돌아오면 스레드가 캡처를 직접 열어 본 뒤 다음 단계를 정한다. 점수와 보고만 받고 끝내지 않는다 | `hooks/vfx-seen-stop.js` (Stop, 테스트 `node hooks/vfx-seen-stop.js --test`) | PC |
| 추천안이 있는 질문은 하지 않고 추천안대로 끝까지 만든 뒤 보고한다(feature-flow 1단계 인터뷰 카드, `metadata.source` `interview`는 예외). 질문 카드에 가운뎃점을 쓰지 않는다. 머지, 브랜치 정리, 커밋, push, PR은 묻지 않는다(찾은 문제의 수정은 팀 저장소여도 바로 PR). 앱 창의 버튼(허용, 재개)을 눌러 달라고 묻지 않고 agent-desktop으로 직접 누른다. 인터뷰를 마친 기능은 기획 승인 카드를 띄우지 않고 끝까지 만든다 | `hooks/check-question.js` (AskUserQuestion, wrap_up, 테스트 `node hooks/check-question.js --test`) | PC |
| Chrome으로 Google 문서에 HTML을 붙여 넣은 뒤에는 문서 전체(`export?format=txt`)를 읽어 마크업 조각이 남았는지 검사한다. 앞부분과 끝부분만 보지 않는다 | `hooks/doc-paste-scan-stop.js` (Stop, 테스트 `node hooks/doc-paste-scan-stop.js --test`) | PC |
