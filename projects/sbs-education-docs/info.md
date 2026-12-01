# SBS Game Academy education docs: project info

## GitHub
- Repo: kjinwoo1234/SBSGameAcademy_EducationDocs (lecture material). Default branch master.
- Merge policy: no branches, no PRs. Commit on master and push straight to origin master (user 12/1 「이 레포는 브랜치 따로 안파고, PR 도 안하고 master에서 바로 하기」). So github-newbranch, pr-review, pr-issue-sync and branch-cleanup do not apply; github-pr applies only to its commit and push steps.
- Writing rules for `docs/`: the repo's own `.cursor/rules/` (start with `project-domain.mdc`) and `.cursor/skills/docs-review/SKILL.md`.
- Before every commit that touches `docs/`, `README.md` or `curriculum.md`: `powershell -NoProfile -ExecutionPolicy Bypass -File .cursor/skills/docs-review/scripts/check-strikethrough.ps1` must pass (no strikethrough in learning material, user 12/1; `-Fix` escapes range `~` as `\~`).

## PC
- Academy PC clone: the workspace folder's `SBSGameAcademy_EducationDocs/` (workspace CLAUDE.md 「This PC」).
