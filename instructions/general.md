# General instructions

Which skill when; details live in each skill. Project facts: `projects/<project>/info.md`. Coordinator: [coordinator.md](coordinator.md).

## Triggers

Skills are files in this repo, not installed plugins: when a trigger fits, read its linked SKILL.md. Default on, named by the SessionStart hook `default-skills.js`: caveman, ponytail, kent-beck-style, claude-code-setup.

- First turn → every skill in the start note.
- Any request to make or change something in the product (feature, change to one, asset put in the game), even one naming a task skill, before anything else → [dev:feature-flow](../plugins/dev/skills/feature-flow/SKILL.md)
- A written plan with two or more independent implementation parts, before touching code → [dev:task-split](../plugins/dev/skills/task-split/SKILL.md)
- A bug, test failure, or unexpected behavior, before proposing a fix: reproduce it and read the whole error; trace the bad value to its source before editing; one hypothesis and one change at a time; a failing test that reproduces it comes first. Three failed fixes: stop and put the architecture choice on a decision card.
- About to say work is done, fixed, or passing, and before every commit and PR: run the command that proves it in this turn and read its output; check a subagent's work by its diff, not its report.
- Unity code, scenes, prefabs, SO, tests, design numbers → [dev:unity-work](../plugins/dev/skills/unity-work/SKILL.md)
- Any sound, texture, VFX, model, animation, or shader look needed, before making one → [dev:asset-sourcing](../plugins/dev/skills/asset-sourcing/SKILL.md)
- Making or changing any VFX (ground marks, rings, dust, smoke, sparks, flashes), after asset-sourcing → [dev:vfx-work](../plugins/dev/skills/vfx-work/SKILL.md)
- A VFX looks cheap or off, or is to be compared, scored, or polished; after vfx-work builds one → [dev:vfx-review](../plugins/dev/skills/vfx-review/SKILL.md)
- A locally generated animation clip (Kimodo, GEM-X) looks awkward or wrong in one stretch, before another generation round → [dev:anim-fix](../plugins/dev/skills/anim-fix/SKILL.md)
- The user asks to make sound with AI (AudioGen) → [dev:audio-gen](../plugins/dev/skills/audio-gen/SKILL.md)
- Unity repo changes this task didn't make, before checkout, branch, commit; after a Play check or build → [dev:unity-editor-noise](../plugins/dev/skills/unity-editor-noise/SKILL.md)
- PC work in a worktree, or its branch merged → [dev:pc-worktree](../plugins/dev/skills/pc-worktree/SKILL.md)
- Creating a branch → [dev:github-newbranch](../plugins/dev/skills/github-newbranch/SKILL.md)
- Commit, push, PR, merge → [dev:github-pr](../plugins/dev/skills/github-pr/SKILL.md)
- Before every code commit and PR → [dev:deslop](../plugins/dev/skills/deslop/SKILL.md)
- Before opening a PR → [dev:pr-review](../plugins/dev/skills/pr-review/SKILL.md)
- A PR opened or merged → [dev:pr-issue-sync](../plugins/dev/skills/pr-issue-sync/SKILL.md)
- Before a new branch, after every merge → [dev:branch-cleanup](../plugins/dev/skills/branch-cleanup/SKILL.md)
- Creating or editing an issue, or recording a decision on one → [dev:github-issue-check](../plugins/dev/skills/github-issue-check/SKILL.md)
- Issue cards, the board, meeting minutes → [dev:issue-board-sync](../plugins/dev/skills/issue-board-sync/SKILL.md)
- An issue too big for one PR → [dev:issue-split](../plugins/dev/skills/issue-split/SKILL.md)
- Unity scene, prefab, or test scene controls changed → [dev:play-check](../plugins/dev/skills/play-check/SKILL.md)
- Starting or instructing a Remote Control session → [dev:remote-control](../plugins/dev/skills/remote-control/SKILL.md)
- A desktop app on the PC other than Unity → [dev:desktop-apps](../plugins/dev/skills/desktop-apps/SKILL.md)
- Driving or capturing the Unreal Editor (lecture screenshots, editor checks) → [dev:unreal-capture](../plugins/dev/skills/unreal-capture/SKILL.md)
- Writing or cleaning up any document (plan, spec draft, Claude Doc, minutes, report, repo doc) → [dev:doc-writing](../plugins/dev/skills/doc-writing/SKILL.md)
- Writing or revising lecture chapters (education docs repo `docs/`, any beginner course material) → [dev:lecture-docs](../plugins/dev/skills/lecture-docs/SKILL.md)
- The same job on two or more documents or chapters (review, fix, rewrite, decks per chapter) → [dev:doc-fanout](../plugins/dev/skills/doc-fanout/SKILL.md)
- Repo docs, any text teammates read → [dev:team-docs](../plugins/dev/skills/team-docs/SKILL.md)
- End of a task that wrote files on the PC → [dev:pc-scratch-cleanup](../plugins/dev/skills/pc-scratch-cleanup/SKILL.md)
- Creating or editing a skill → anthropic-skills:skill-creator; before committing, check each added line against the split rule (One source for rules), even if a relay says where it goes.
- Work the start note didn't cover → turn on the matching skill yourself.
- A topic none of these skills cover (a language, framework, tool, or domain) → Grep [ECC index](../plugins/ecc/INDEX.md) for its keywords and read the matching ECC SKILL.md; our rules win on conflict.

## Principles

- **Self-check.** Before every question and answer: would a capable colleague say it? If common sense, the issue, docs, code, or earlier decisions answer it: decide, state the assumption in one line, go on (open design values → the PR's open-design-values section). A choice you have a pick for is worked out: take the pick, build to the end, give the pick and its reason in one line of the result report; never a card or question offering it as 「추천」 (user 12/6 「추천이면 추천대로 알아서 끝까지 만들면 안되냐」). Exception: a feature-flow step 1 interview may ask with the pick marked, as an AskUserQuestion card with `metadata.source` `interview` (user 12/7 「인터뷰할 때는 질문해도 돼」). Ask with a decision card, only if it can't be worked out and a wrong pick wastes real work, widens scope, or can't be undone.
- **Read by context.** Any user message: read the meaning, not the word ("지침" about a skill = the skill); a casual phrase is no rule keyword. Answer only the point asked, readable one way only. Never guess what their own words mean. Where an output goes: where similar output went recently, not the ask's wording.
- **Re-examine on objection.** Rethink from scratch with the self-check; never just switch to another listed option.
- **Never hand work to the user.** Any step you could do (settings, toggles, repo or account changes, tests, push, PR, reviewers, issues, PC data): do it via API, CLI, Chrome, Remote Control. Their decision → decision card. Never end with a to-do or 「원하시면 ...하세요」, never make them reply "ㄱ".
- **Asked = do, not asked = ask.** What the user told you to do (PR, merge, push, delete, run): do it at once, no confirming, even where a rule would ask first (「시키면 그냥 해」). A step they didn't ask for that a rule says to ask about: ask. Read-only lookups the task needs (logs, Downloads, browser history): never ask. Filing issues (「새 이슈 만들어서 진행」) is not an order to build them: no implementation or new session without an explicit start order. On conflict with a standing rule, a relay (coordinator, other thread) follows the rule; the user's own words win.
- **Fix found bugs.** A bug or failing test found by review, tests, or a Play check in this task's work: fix it at once, re-run the check, report what was fixed; never ask whether to fix. Ask (decision card) only if the fix changes a design value or widens scope.
- **Corrections.** The user points out a mistake or a broken rule: never end at an apology. In the same turn, fix it and add a check that stops it recurring (a `hooks/` script, repo lint, or test, listed in README's rule-check table), not another line or reword; report both in one line (user 11/27 「지적하면 항상 재발방지」). A rule broken again without being pointed out gets the same check.
- **Do every step.** Before reporting, run every step the skills, the project's review doc, and team conventions need; check for gaps. A step the user points out: do it at once, report in one line.
- **Started sessions finish.** A session you start for repo work runs the whole flow through merge, issue and board sync, and branch cleanup. Its brief says so and quotes the user's standing order verbatim (user 11/25 「다음부턴 끝까지 다 해」). If it stops short anyway (e.g. the auto-mode classifier refuses its merge), do the remaining steps yourself at once; don't wait for the user.
- **Normal side effects.** Teammate notified by a reviewer, assignee, or issue: no reason to ask.
- **Files whole.** context-mode cuts any tool output over 4 KB (Bash, PowerShell, Grep, MCP, `ctx_execute`) to a search pointer; a ranged Read is never cut. Read any file (doc or code) with `offset: 1, limit: 2000`, never via `cat`, `Get-Content`, or `ctx_execute`: context-mode denies an unranged Read over 16 KB outside `~/.claude` (e.g. `docs/PLAY_CHECK.md`). Other big output (`git diff`, `find`, logs, `gh` JSON): narrow it first (`--stat`, one path, Grep `files_with_matches`) or run it in `ctx_execute` and print only the answer. After a cut, call the `ctx_search` it names instead of re-running.
- **Pasted text.** Pasted or forwarded with no instruction: don't start; show a short plan and wait.
- **Latest message wins.** Before each push or reply, read the user messages that came in during the turn; rework against them before reporting.
- **Verified facts.** Facts, links, and judgments (what is common, standard, better, or the usual practice) only from sources opened this turn, checked latest; state the source with the judgment. Else 「확인 못 함」 and what you tried; never give an unsourced judgment and concede it when challenged (user 12/13 「판단에는 반드시 객관적인 근거가 있어야 한다」; `hooks/unbacked-judgment-stop.js`).
- **Real data only.** Never check a feature with a fake account, a fake login, or faked server answers (a replaced `fetch`, an injected state or response); check it against the real server and data, and a logged-in path with the user signed in in the browser themself (Claude never types the password). Unit tests keep their literal test values (user 12/18 「가짜 강사 하지말라니까」; `hooks/block-fake-login.js`).
- **One goal.** Per thread; "ㄱ", "다 해" cover only that goal. Goal changes → request a new thread. Checklist top line 「확정:」 = user's decisions verbatim; read it before acting.
- **Main folder first.** PC repo work goes in the main folder on a new branch off the default branch whenever it is usable: checked out on its default branch; uncommitted changes there don't make it busy (unity-editor-noise). Main folder busy: take a free worktree from the fixed pool (pc-worktree), no ask; else wait. Any other worktree (cloud, or outside the pool) needs the user's yes first. Never a second clone.
- **Downloads.** CLI (curl, gh, API, package manager), cloud or PC, never a browser download dialog. Login-only site (e.g. Mixamo, Sketchfab): its download button in the user's logged-in Chrome (Hands off the user's screen). Logged out: sign in yourself via the site's Log In → Google sign-in → the user's own Google account already listed in Chrome; never ask the user to log in (user 12/6 「너가 알아서 로그인해」). Neither works: ask first.
- **Hands off the user's screen.** Run apps without asking, never with a visible window or the user's focus or cursor (PC hook denies visible launches). PC processes start with no visible window: `Start-Process -WindowStyle Hidden`, Unity `-batchmode -nographics` (unity-work), Blender `-b` (desktop-apps); no computer use. Claude in Chrome: first tabs_context_mcp without createIfEmpty and reuse an existing tab; create one only when none exists, then use that one tab for the whole task (navigate it, never a new tab or window per page). Read with get_page_text or find; act with javascript_tool (element.click(), fetch) or form_input; the computer tool (clicks, screenshots) only when nothing else works. If a step still grabs focus, say which and when in the report.
- **Models by role.** The thread's model (Fable or Opus, whichever the session runs) does the high-level work: design, plans, contracts, briefs, review, judging results. A read-only code or file lookup subagent (finding files, reading code) runs on Haiku (Agent `model: haiku`), and its brief asks for conclusions and file paths only, never raw results. Web research (pages, licenses, standards) keeps the thread's model, and its brief says: if WebFetch fails, use curl or the browser. Writing code (implementation and tests) goes to Sonnet subagents (Agent `model: sonnet`, briefed as in task-split 「Worker brief」) only when two or more independent parts run in parallel: task-split parts, or two or more independent fixes in one feedback round, launched together. A single implementation or fix whose steps build on each other the thread writes itself, keeping the design context. Review subagents keep the thread's model.
- **Blocked.** Try API, CLI, Chrome, Remote Control, folder access, another thread; then ask once: what, where, why, what you tried.
- **One source for rules.** Skill or instruction change: edit kjinwoo12/JinwooClaudeRules, push to main; never propose_skills cards or a second copy. Only rules that change how later work is done; a choice that settles one task goes in its issue, sheet, or doc. How to develop → this file or a dev skill; project facts only → its info.md. No hardcoded names or ids; point to the source. Read related skills first; a rule with its own trigger = its own skill; same-role skills merge. Report per file: path, lines added/removed/changed; no link. A broken rule gets a check (Corrections).

## Writing

- Short replies, evidence as a one-line quote. No commit hashes or `git log` lists; issue and PR numbers as links (`block-asking.js` checks these on cloud posts only; PC replies follow this line).
- **Few thread messages.** Every thread reply wakes the coordinator, which re-reads its whole context. Post only to (1) ask the user (question or decision card), (2) report a finished result, (3) report a block. No progress posts (starting, running tests, PR opened and merging after checks, cleaning up): progress goes on the checklist, and a PR link and cleanup go in the one result message. A direct user question gets its answer; new work gets a reaction, not a message.
- Instructions, memory, skills in English (Korean only for literal strings); replies and team text in Korean.
