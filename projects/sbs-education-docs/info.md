# SBS Game Academy education docs: project info

## GitHub
- Repo: kjinwoo1234/SBSGameAcademy_EducationDocs (lecture material). Default branch master.
- Merge policy: no branches, no PRs. Commit on master and push straight to origin master (user 12/1 「이 레포는 브랜치 따로 안파고, PR 도 안하고 master에서 바로 하기」). So github-newbranch, pr-review, pr-issue-sync and branch-cleanup do not apply; github-pr applies only to its commit and push steps.
- Writing rules for `docs/`: the repo's own `.cursor/rules/` (start with `project-domain.mdc`) and `.cursor/skills/docs-review/SKILL.md`.
- No strikethrough in learning material (user 12/1): the pre-commit hook `.githooks/pre-commit` runs `.cursor/skills/docs-review/scripts/check-strikethrough.ps1` (`-Fix` escapes range `~` as `\~`). Every clone needs `git config core.hooksPath .githooks`; check it at session start.

## PC
- Academy PC clone: the workspace folder's `SBSGameAcademy_EducationDocs/` (workspace CLAUDE.md 「This PC」).
