# SBS Game Academy education docs: project info

## GitHub
- Repo: kjinwoo1234/SBSGameAcademy_EducationDocs (lecture material). Default branch master.
- Merge policy: no branches, no PRs. Commit on master and push straight to origin master (user 12/1 「이 레포는 브랜치 따로 안파고, PR 도 안하고 master에서 바로 하기」). So github-newbranch, pr-review, pr-issue-sync and branch-cleanup do not apply; github-pr applies only to its commit and push steps.
- Writing rules for `docs/`: dev:lecture-docs. The repo has no agent rules or skills of its own (removed 12/1, user 「학습 자료 레포 내 있는 지침 및 스킬들 다 없애」).
- Commit checks: `.githooks/pre-commit` runs `.githooks/check-strikethrough.ps1` (no strikethrough in learning material, user 12/1; `-Fix` escapes range `~` as `~`) and `.githooks/check-lecture.ps1` (rewritten chapters: 0-5 problems with answers, older 25/10 splits still pass, no meta text, images exist). Every clone needs `git config core.hooksPath .githooks`; check it at session start.

## PC
- Work files: everything made for a task (capture projects, practice projects, downloads, scratch) goes in `temp\` inside the repo folder (git-excluded via `.git/info/exclude`), never a drive-root folder (user 12/5 「다음에 뭐 만들면 여기경로에다 만들어 상위폴더 말고」, 「temp 폴더를 만들던 해라」; `hooks/check-work-path.js`).
- Academy PC clone: the workspace folder's `SBSGameAcademy_EducationDocs/` (workspace CLAUDE.md 「This PC」).
- Home PC (`F:\git\SBSGameAcademy_EducationDocs`): the rules repo is cloned inside it as `JinwooClaudeRules/` (git-excluded via `.git/info/exclude`), like ProjectGilOrganization, because `CLAUDE.local.md` imports from outside the folder were skipped (user 12/3 「여기 안으로 가져와 그럼」). `CLAUDE.local.md` imports `@JinwooClaudeRules/...`; `.claude/settings.local.json` wires that clone's `hooks/` and pulls it at SessionStart.

## Unreal chapters: open items (from the 12-05 capture notes)
- 22, 23, 28: body still says `콘텐츠/ThirdPerson/Input/Actions` and `ThirdPersonMap`; 5.8 template uses `/Game/Input` and `Lvl_ThirdPerson`.
- 20, 26: 「모든 클래스를 펼쳐」 wording; in 5.8 the class wizard has a 「모든 클래스」 tab.
- Untracked `docs/unrealEngine/img/23-show-collision.png`, `30-checker-pattern-graph.png`, `30-vertical-band-graph.png` came from an aborted parallel capture: check at full size in that chapter before using.
- Capture method: dev:unreal-capture. Remaining figures: `grep -c '그림 필요' docs/unrealEngine/*.md`.

