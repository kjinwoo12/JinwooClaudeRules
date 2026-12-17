---
name: "github-pr"
description: "Commits, pushes, and PRs on a team repo"
---

# GitHub work rules

## Tools
- GitHub work via API (MCP, else REST/GraphQL, gh). Chrome only when none of them can do it (an on-screen step: general Hands off the user's screen).
- Anything teammates can see: no claude.ai link, except the auto-added commit lines below. A "Generated with Claude Code" footer is fine.

## Branch and git
- New branch: follow github-newbranch (cleanup first, issue, name, base).
- Files tracked by LFS (project info): push them from the PC (Remote Control).
- Leave auto-added Co-Authored-By and Claude-Session lines as they are.

## Commits
- Write the commit message yourself and commit, code and docs alike. Never ask the user to confirm it.
- Commit messages, PR titles and bodies: Korean, ~다 체. Plain words that say what happens.

## Flow
Requirements (product change: feature-flow steps 1 to 4; other work: settle what's unclear first, skipped when the ask is already clear) → branch (github-newbranch) → develop, commit, push → PR → pr-review and required tests pass → self-merge (project merge policy) → branch-cleanup (PC main folder updated to the default branch).

## PR
- Every PR, feature work included: open it without asking and run the flow through merge. The user reviews the result after merge; their fixes come as a new round.
- Exception, look-and-tune work only (VFX, animation: results the user checks by eye and tunes in rounds): commit on the branch and show the result only; open the PR when the user says the improvement is done or orders the PR (user 12/14 「개선 다 끝나면 PR하자 개선 중간에 마음대로 PR 하지말고」). Any other work takes no exception, even when the user says 개선 or 다듬기.
- Once the user orders the PR, in any wording (「PR」, 「PR 올려」, 「ㄱ」 after a PR offer, 「…하고 PR」), open it and run the flow through self-merge and cleanup without asking again (user 12/18 「내가 pr 시키면 알잘딱으로 해야하는데 그게 안됨」).
- Before the PR: check related repo docs are current and fix stale parts in the same PR.
- Before every commit of code and before the PR: deslop.
- Before the PR: pr-review.
- Before the PR: run the repo lint (project info) and fix every violation. Its PR check must pass.
- A check that fails without starting (run log: `The job was not started because recent account payments have failed or your spending limit needs to be increased`) is Actions out of minutes or blocked on billing, not a lint failure: do by hand what the project's Actions-down steps say (project info), note it in the PR, and merge on that. Never raise a budget or spending limit. Tell the user once, as the one line `GitHub Actions : 사용량 만료`, with no reason, steps, or end date, and say nothing else about the outage anywhere in the reply (no manual checks done, no skipped notifications) (user 11/29 「구질구질하게 설명하지말고 한 줄로」, 「Action 소진 관련 이야기 다 안해도 되니까」).
- Issue that still needs sign-off after merge (project info): write `Refs #N` instead of `Closes`.
- Merge: self-merge per the project's merge policy (project info) as soon as its conditions pass, without asking.
- Delete your own merged branch without asking.
- A merge event on a watched PR: at once, without being asked, run branch-cleanup on the PC (merged branch deleted, local default branch updated) and pr-issue-sync.
- PR comments and review replies: team-docs.
