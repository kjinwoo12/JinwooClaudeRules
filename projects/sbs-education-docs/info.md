# SBS Game Academy education docs: project info

## GitHub
- Repo: kjinwoo1234/SBSGameAcademy_EducationDocs (lecture material). Default branch master.
- Merge policy: no branches, no PRs. Commit on master and push straight to origin master (user 12/1 「이 레포는 브랜치 따로 안파고, PR 도 안하고 master에서 바로 하기」). So github-newbranch, pr-review, pr-issue-sync and branch-cleanup do not apply; github-pr applies only to its commit and push steps.
- Writing rules for `docs/`: dev:lecture (lecture-docs). The repo has no agent rules or skills of its own (removed 12/1, user 「학습 자료 레포 내 있는 지침 및 스킬들 다 없애」).
- Commit checks: `.githooks/pre-commit` runs `.githooks/check-strikethrough.ps1` (no strikethrough in learning material, user 12/1; `-Fix` escapes range `~` as `~`), `.githooks/check-lecture.ps1` (rewritten chapters: 0-5 problems with answers, older 25/10 splits still pass, no meta text, images exist) and `.githooks/check-links.ps1` (lychee `--offline --include-fragments` on in-repo links and anchors; fetches a pinned, hash-checked lychee into `temp/tools/lychee` if missing; exclusions in `.lycheeignore`; web links unchecked and no Actions run, user 12/15 「push 할 때 pre-hook 으로만 하자」 then commit hook). Every clone needs `git config core.hooksPath .githooks`; check it at session start.
- Course practice projects (the project a course builds, used for captures): one public repo per course under kjinwoo1234, named `SBSGameAcademy_Sample_<Project>` (e.g. `SBSGameAcademy_Sample_NetArena`), with a tag `chNN` on the commit that finishes each chapter; clone it into `temp\` and check out the chapter's tag instead of rebuilding the project (user 12/8 「매번 새로 만드는건 좀 그러니까 kjinwoo1234에다가 public으로 레포 만들자」, 「각 챕터별로 태그 달아두는거 잊지말고」).
- GitHub CLI: if `gh` is missing, install it (user 12/8 「gh 없으면 깔어」); on the home PC it is at `temp\tools\gh\bin\gh.exe`, authenticated with `GH_TOKEN` from `git credential fill`.

## PC
- Work files: everything made for a task (capture projects, practice projects, downloads, scratch) goes in `temp\` inside the repo folder (git-excluded via `.git/info/exclude`), never a drive-root folder (user 12/5 「다음에 뭐 만들면 여기경로에다 만들어 상위폴더 말고」, 「temp 폴더를 만들던 해라」; `hooks/check-work-path.js`).
- Academy PC clone: the workspace folder's `SBSGameAcademy_EducationDocs/` (workspace CLAUDE.md 「This PC」).
- Home PC (`F:\git\SBSGameAcademy_EducationDocs`): the rules repo is cloned inside it as `JinwooClaudeRules/` (git-excluded via `.git/info/exclude`), like ProjectGilOrganization, because `CLAUDE.local.md` imports from outside the folder were skipped (user 12/3 「여기 안으로 가져와 그럼」). `CLAUDE.local.md` imports `@JinwooClaudeRules/...`; `.claude/settings.local.json` wires that clone's `hooks/` and pulls it at SessionStart.

## Unreal chapters
- Capture method: dev:lecture (unreal-capture). Remaining figures: `grep -c '!\[[^]]*\]()' docs/*/*.md`.


## Course timetable sheet
- Tab 일일시간표 is the original as handed to the user, before their edits. The working tabs are 일일시간표(세부) and 날짜별 강의 계획. Do not edit 일일시간표, and do not check or report on it when changing the timetable (user 12/14 「원본인 "일일시간표"는 왠만하면 건들거나 신경쓰지마」).
- What 일일시간표 fixes: only the frame, i.e. which dates and periods the user teaches and the holidays (whether its evaluation dates are also fixed is not confirmed by the user). It was made by someone who does not teach the class, so its unit names and unit boundaries (e.g. 「알고리즘 응용」 ending 3/16) do not limit which subject or chapter is taught when; the user re-plans the content inside the frame (user 12/14 「수업도 안하는 사람이 마음대로 시간표 짜서 일정만 맞추고 시간 다시 짜려고」). When the user says the official schedule changed, read the new frame from 일일시간표 (user 12/14 「일일시간표 탭에 있음」) and rebuild both working tabs from it; still never edit that tab.
- The course ends 2027-09-13 with the graduation ceremony (user 12/14 「수료식이 9/13인데」, confirmed in the academy's file 「2026국_유니티게임프로그래머A_시간표_1230개강.xls」). The first timetable handed over on 11/28 ended 10-20 with 공강(장비점검일) days; any 10-20 end date, 공강 day, or portfolio period of 9/24 to 10/20 seen in a sheet or file is a leftover of that version (the academy file's own 개요 still says 10-20), not a newer schedule.
- Lines in `.internal/chapter-order.html` `X` are prerequisites only. A line that only encodes subject order is wrong and gets removed (user 12/14 「선은 선수지식인데 빼야지」, removed `so1<al26`).
- Tab 일일시간표(세부): each period cell holds the subject name only (C# is 「프로그래밍 기초」, markdown is 「Git」), plus an existing `*` note line if one is there; never a chapter number or title (user 12/12 「내가 씨발 챕터이름 넣지말랬지 일일시간표 세부에」). Chapters go only in 날짜별 강의 계획 as `n교시 : 과목이름-chNN 제목`, and each such segment must carry a rich-text link (textFormatRuns `link.uri`) to the chapter file on GitHub master; plain text without the link is wrong (user 12/12 「내가 시발 링크 달랬잖아」). After writing either tab, read it back: no `ch` line in 일일시간표(세부), and every chapter segment in 날짜별 강의 계획 has a link run.
