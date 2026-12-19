# Project Gil: GitHub Actions and workflow PRs

Read when CI fails to start or a PR changes `.github/workflows/`; not loaded every session.

- Actions: the org is on GitHub Free, $12 of included usage a month (6,000 minutes on the 1-core `ubuntu-slim` runner every workflow uses; each job is billed rounded up to a whole minute, a skipped job is free), every product budget $0 with usage stopped (no charge). Minutes used up: every workflow fails to start until the 1st of next month (usage: `gh api orgs/ProjectGil-RPG/settings/billing/usage`). What to do by hand meanwhile: docs/REVIEW.md 「Actions가 멈췄을 때」.
- Workflow PRs: the PC gh token has no `workflow` scope, so `gh pr merge` refuses a PR that changes `.github/workflows/` and a direct push to develop is blocked; merge it yourself on the PR page in the user's logged-in Chrome (javascript_tool: Merge pull request, then Confirm merge), never ask the user (user 12/5 「머지와 브랜치 정리는 왜 자꾸 나한테 되묻는거지」; `hooks/check-question.js`).
