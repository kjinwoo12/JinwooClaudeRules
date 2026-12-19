---
name: "ship"
description: "Ship a change end to end: issue, branch, commit, deslop, review, PR, self-merge, issue and board sync, branch cleanup"
---

# ship

Sections, in the order the work runs. A section keeps its old skill name, so a mention like (pc-worktree) or dev:ship (pr-review) means that section here.

- [github-issue-check](#github-issue-check): Creating or editing a GitHub issue or recording a decision on it: duplicates, milestone, assignee, label, board, relations
- [issue-split](#issue-split): Split an issue too big for one PR into GitHub sub-issues so each PR closes one; when creating such an issue, or when a Refs merge leaves work
- [github-newbranch](#github-newbranch): Creating any new branch on a team repo: cleanup first, issue, name, base
- [deslop](#deslop): Before every code commit or PR: strip AI slop from the diff (needless defensive checks, casts, nesting, patterns foreign to the file) without changing behavior
- [pr-review](#pr-review): Before opening a PR: run local /code-review, put the result in the PR template's AI review section, fix any bug found, then open
- [github-pr](#github-pr): Commits, pushes, and PRs on a team repo
- [pr-issue-sync](#pr-issue-sync): Right after a PR is opened or merged: update its linked issues (comments, board status, relations)
- [issue-board-sync](#issue-board-sync): Sync GitHub issue cards and the project board with meeting minutes or current work (comments, new issues, statuses, relations)
- [branch-cleanup](#branch-cleanup): Delete merged or stale local and remote branches, update the local default branch, return to the working branch; before any new branch and right after every PR merge

## github-issue-check

Tools and footer: github-pr.

When creating or editing a GitHub issue:
1. Search open+closed issues for duplicates; if found, update that one instead.
2. Milestone: pick from the project's milestones (project info) by due date (the current one by default).
3. Assignees: everyone who actually does it.
4. Label: type (dev/planning/art etc.).
5. Board: ensure it's on the project board with correct status. New issues land in Backlog; move current-milestone issues to Ready, and issues with work started to In progress (gh CLI as in issue-board-sync).
6. Relations: set Blocked by for prerequisites AND blocking for dependents. Sub-issues only for splitting one task.
7. Done is judged by what the game does now (behavior, data assets, scenes), not old names or literal checkboxes; covered in substance: close as completed with a one-line evidence comment, no follow-up issue for leftover wording. Closing with real work left: comment the reason and link the follow-up issue that holds it.
8. Report number + values set in one line.

Recording decisions or changes on an issue: add a comment, never edit the issue body. Collect them and post one comment right before the commit that holds the work; no follow-up correction comments. Do not tick checkboxes on your own.

## issue-split

Per-issue fields follow github-issue-check; text follows team-docs.

### When
- Creating an issue whose done criteria need more than one PR, or mix kinds or owners (dev, art, sound, planning check).
- A PR with `Refs #N` merges and #N still has work left (pr-issue-sync).

### Steps
1. List the remaining items from the issue body, its comments, and the merged PRs' remaining-work and open-design-value sections.
2. Dup check (github-issue-check step 1): an item an existing issue already covers goes there as a comment, not a new sub-issue.
3. Each other item: one sub-issue, made with the parent set at creation (`issue_write` create with `parent_issue_number`). Same milestone as the parent, label by kind, assignees who do it. Body: 목표 (which part of the parent), 완료 조건, open design values if any, 관련 links.
4. Parent: add one comment listing the sub-issues and that the parent closes when they all close. Never edit the parent body, never tick its boxes.
5. Board: sub-issues in the current milestone → Ready; parent stays In progress.
6. Later PRs write `Closes #<sub-issue>`, not `Refs #<parent>`. Close the parent when its last sub-issue closes.
7. Report: one line per new sub-issue and comment, as links.

## github-newbranch

Also follow github-pr. Run every step, in order, each time a new branch is made.
Keep working on an existing branch only while its PR is not merged; after a merge, always a new branch.

1. Cleanup: run branch-cleanup, every step. Never skip it, even with few branches.
2. Issue: the branch needs an issue. None yet: create it first (github-issue-check). Exception: a refactor of code not merged yet stays on its current branch and PR, with no issue and no new branch.
3. Name: the project's branch naming rule (project info).
4. Base: branch from the updated default branch of the main repo, in the PC repo branch-cleanup uses (Remote Control).
   - Work needs code that is only in an unmerged PR: before branching, tell the user and let them choose: add the commits to that PR (recommended) or stack a new branch on it. Never stack first and report after.
5. Report: one line, the branch name and its base.

## deslop

Run on the diff against the default branch, before committing code and again before opening the PR.

- Remove abnormal defensive checks or try/catch on trusted paths.
- Remove casts that exist only to get past a type error.
- Flatten deep nesting that early returns would flatten.
- Rewrite patterns inconsistent with the rest of the file.
- Keep behavior; make minimal edits. Comments are left to the repo lint.

## pr-review

- Actually run local /code-review on the branch.
- Put its result in the PR template's AI review section (project info).
- A bug found: fix it without asking (general.md A (fix any bug this task turned up)), re-run /code-review, note each fix in the AI review section, then open the PR.
- Every finding gets fixed before the PR, nits included (user 11/26 「다음부턴 넘어가지마」): "minor", "not visible now", or "out of the issue's scope" is no reason to skip. Leave one unfixed only when its fix changes a design value or what the user sees, or the finding is wrong: ask with a decision card, and write the answer in the template's not-fixed list starting with 「사용자 결정:」, or 「오탐:」 with the evidence. `check-github-text.js` denies a PR body whose not-fixed items start with neither.
- Three or more changed code files: one review subagent per file, all launched in one message, never one agent for the whole diff (user 12/19 「리뷰 그냥 파일별로 서브 에이전트 돌리고」; a single 20-file reviewer ran 15 minutes with no result). Each brief: that file's diff command, the callers it may read, at most 5 findings, plus a separate list of cross-file questions naming the other file. Skip scenes, prefabs, and data assets (tests and a Play check cover them).
- A cross-file question from a finished reviewer goes at once (SendMessage) to the reviewer that owns the other file, running or finished, with the first one's finding attached; merge both answers into one finding. Don't hold it until every reviewer is done.
- Copies across files: a per-file reviewer can't see them, so search the repo yourself for each rule, calculation, or lookup the diff adds. The same one in another file, new or existing: merge both into one shared method, the only case where Scope below allows editing an untouched file.
- Meanwhile do work that needs no review result (PR body, docs, issue sync). A reviewer with no report after 5 minutes: stop it and read that file yourself. Never wait with `sleep` (`hooks/block-idle-wait.js`).
- Scope: only this branch's diff against the default branch. Apply the project review doc's checks (e.g. hard flags, one abstraction level per function and class) and the code smells of [kent-beck-style](../../../kent-beck-style/skills/kent-beck-style/SKILL.md) to the changed code only; never report or fix code the branch didn't touch.

## github-pr

### Tools
- GitHub work via API (MCP, else REST/GraphQL, gh). Chrome only when none of them can do it (an on-screen step: pc-work Hands off the user's screen).
- Anything teammates can see: no claude.ai link, except the auto-added commit lines below. A "Generated with Claude Code" footer is fine.

### Branch and git
- New branch: follow github-newbranch (cleanup first, issue, name, base).
- Files tracked by LFS (project info): push them from the PC (Remote Control).
- Leave auto-added Co-Authored-By and Claude-Session lines as they are.

### Commits
- Write the commit message yourself and commit, code and docs alike. Never ask the user to confirm it.
- Commit messages, PR titles and bodies: Korean, ~다 체. Plain words that say what happens.

### Flow
Requirements (product change: feature-flow steps 1 to 4; other work: settle what's unclear first, skipped when the ask is already clear) → branch (github-newbranch) → develop, commit, push → PR → pr-review and required tests pass → self-merge (project merge policy) → branch-cleanup (PC main folder updated to the default branch).

### PR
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

## pr-issue-sync

Per-issue fields follow github-issue-check; board status via gh CLI as in issue-board-sync; text follows team-docs.
Part of the PR or merge the user asked for: no separate ask or approval. Issues = those named in the PR body's Closes/Refs.
- PR opened: comment on each issue (「M/D 진행 내용입니다 (#PR).」, what the PR changes in plain words, what is left). Status stays In progress: PRs self-merge after AI review, so In review is only for an issue that needs another person's check (user 12/5 「In review 칸은 특별히 다른 사람의 확인이 필요할 때 제한적으로 사용」). If the board's PR-linked workflow moved it, move it back.
- PR merged: Closes issue → check it is closed and Done. Refs issue → comment 「M/D #PR이 <기본 브랜치>에 머지됐습니다. 남은 일은 ...」; status: work left → In progress; only sign-off left → leave the status as is and say in the reply it waits for 총괄 확인 (only the 총괄 moves a card there; `block-signoff-status.js` denies the move). Work left that needs more PRs or other owners: split it with issue-split.
- Relations: update Blocked by and blocking if the PR changed them (github-issue-check step 6).
- Report inside the PR or merge reply: one line per issue, as links. No separate reply.

## issue-board-sync

Use when asked to tidy or update issue cards or the kanban board (e.g. from meeting minutes, or to reflect current work). Per-issue fields follow github-issue-check; team-facing text follows team-docs.

1. Sources: open them this turn. Meeting minutes: the latest file where the project info says minutes live. Current work: other threads, branches, PRs, issue comments.
2. Read all issues (open and closed) and the board's per-milestone view.
3. Map each decision and to-do:
   - Existing issue: add a comment ("YYMMDD 정기회의에서 ..."), never edit its body.
   - New game work (dev, planning, art): create an issue via github-issue-check.
   - Skip non-game admin (contracts, accounts, payments) and items whose milestone has no basis; list them in the report.
   - Owner and wording come from the source; if the user says an item is theirs, fix assignee and text.
4. Status for every open card in the current milestone (github-issue-check step 5): Backlog -> Ready; work started (branch, commits, screenshots, PR) -> In progress. Never tick checkboxes.
5. Relations: Blocked by and blocking (github-issue-check step 6).
6. Verify on the board view that no open current-milestone card is left in Backlog.
7. One reply: new issues, commented issues, status moves, relations, skipped items, all as issue links.

Board status via gh CLI, never Chrome: ids from `gh project view`, `gh project field-list`, `gh project item-list` (`<board number> --owner <org> --format json`, board: project info), then `gh project item-edit --id <item> --project-id <project> --field-id <Status field> --single-select-option-id <option>`. Cloud threads run it on the PC (Remote Control); gh in the cloud is search-only.

## branch-cleanup

Mandatory before creating any new branch (see github-newbranch), and right after every PR merge (see github-pr), not only when asked. Also follow github-pr. Local branches live on the user's PC: use Remote Control in the PC work folder from the project info, unless told otherwise.

### 1. Survey
- `git fetch --all --prune`, then list local and remote branches (fork setup and remote names: project info).
- For each branch, find its PR state via API (MCP list_pull_requests by head). Merged = PR merged, or `git branch --merged <main repo>/<default branch>`.
- Note the current branch and `git stash list` before touching anything.

### 2. Decide
- Delete: branches whose PR is merged or whose commits are all in the default branch.
- Keep without asking: unpushed commits, no PR yet, `backup/*`, the current task branch, open-PR branches. Never drop stashes.
- Unclear which branches go, or which branch to return to: list candidates with one-line evidence and ask once with a decision card.

### 3. Delete
- Local: `git branch -d`; a branch whose PR was squash-merged (release, hotfix) needs `-D` (git can't see squash merges). Never `-D` on unmerged work.
- Remote: delete without asking once the branch is merged or the user said so. Ask at most once per task.
- Route when blocked: GitHub API (DELETE git/refs/heads/<branch>) → Remote Control `git push <remote> --delete <branch>` or `gh api -X DELETE repos/<owner>/<repo>/git/refs/heads/<branch>` on the PC. Never Chrome.
- RC permission blocks `git push --delete`: try the other routes; never hand the user commands to run. Never report "can't delete".
- Cloud proxy 403s git/refs DELETE and push --delete; expect it.

### 4. Return
- First, always: switch to the default branch, pull it from the main repo, push it to the fork.
- Run as the pre-step for a new branch: stay on the updated default branch and create the new branch from it.
- Otherwise: switch back to the branch the user was on before (or the one they name). If it was deleted, stay on the updated default branch and say so.

### 5. Report
- One short message: deleted (local/remote), kept with reason, current branch, stash untouched.
