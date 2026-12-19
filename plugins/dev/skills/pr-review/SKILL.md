---
name: "pr-review"
description: "Before opening a PR: run local /code-review, put the result in the PR template's AI review section, fix any bug found, then open"
---

# Pre-PR review

- Actually run local /code-review on the branch.
- Put its result in the PR template's AI review section (project info).
- A bug found: fix it without asking (general Fix found bugs), re-run /code-review, note each fix in the AI review section, then open the PR.
- Every finding gets fixed before the PR, nits included (user 11/26 「다음부턴 넘어가지마」): "minor", "not visible now", or "out of the issue's scope" is no reason to skip. Leave one unfixed only when its fix changes a design value or what the user sees, or the finding is wrong: ask with a decision card, and write the answer in the template's not-fixed list starting with 「사용자 결정:」, or 「오탐:」 with the evidence. `check-github-text.js` denies a PR body whose not-fixed items start with neither.
- Three or more changed code files: one review subagent per file, all launched in one message, never one agent for the whole diff (user 12/19 「리뷰 그냥 파일별로 서브 에이전트 돌리고」; a single 20-file reviewer ran 15 minutes with no result). Each brief: that file's diff command, the callers it may read, at most 5 findings, plus a separate list of cross-file questions naming the other file. Skip scenes, prefabs, and data assets (tests and a Play check cover them).
- A cross-file question from a finished reviewer goes at once (SendMessage) to the reviewer that owns the other file, running or finished, with the first one's finding attached; merge both answers into one finding. Don't hold it until every reviewer is done.
- Copies across files: a per-file reviewer can't see them, so search the repo yourself for each rule, calculation, or lookup the diff adds. The same one in another file, new or existing: merge both into one shared method, the only case where Scope below allows editing an untouched file.
- Meanwhile do work that needs no review result (PR body, docs, issue sync). A reviewer with no report after 5 minutes: stop it and read that file yourself. Never wait with `sleep` (`hooks/block-idle-wait.js`).
- Scope: only this branch's diff against the default branch. Apply the project review doc's checks (e.g. hard flags, one abstraction level per function and class) and the code smells of [kent-beck-style](../../../kent-beck-style/skills/kent-beck-style/SKILL.md) to the changed code only; never report or fix code the branch didn't touch.
