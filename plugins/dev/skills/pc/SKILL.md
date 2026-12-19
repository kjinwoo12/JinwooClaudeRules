---
name: "pc"
description: "Any work on the user's PC: which folder a session owns, the worktree pool, Remote Control, desktop apps, reading big files under context-mode, keeping the screen free, and cleaning scratch"
---

# pc

Sections, in the order the work runs. A section keeps its old skill name, so a mention like (pc-worktree) or dev:ship (pr-review) means that section here.

- [pc-work](#pc-work): Any work on the user's PC: which folder, reading big files and output under context-mode, and keeping windows and focus off the user's screen
- [pc-worktree](#pc-worktree): PC repo work in a git worktree, only when the main folder is busy or the user asked (main folder first, general): take a free worktree from the fixed pool through Remote Control, and hand it back after merge
- [remote-control](#remote-control): When starting or instructing a Remote Control session on the user's PC: pin its scope and check its reports
- [desktop-apps](#desktop-apps): A desktop app on the user's PC other than Unity: agent-desktop CLI from Remote Control, headless only, never computer use
- [pc-scratch-cleanup](#pc-scratch-cleanup): End of every task that wrote files on the user's PC: delete its scratch files in the work folder (logs, test results, screenshots, patches, temp dirs)

## pc-work

Moved out of general.md so cloud sessions don't load it; the PC hooks named here enforce the same lines.

- **Main folder first.** PC repo work goes in the main folder on a new branch off the default branch whenever it is usable: checked out on its default branch; uncommitted changes there don't make it busy (unity-editor-noise). Main folder busy: take a free worktree from the fixed pool (pc-worktree), no ask; else wait. Any other worktree (cloud, or outside the pool) needs the user's yes first. Never a second clone.
- **Files whole.** context-mode cuts any tool output over 4 KB (Bash, PowerShell, Grep, MCP, `ctx_execute`) to a search pointer; a ranged Read is never cut. Read any file (doc or code) with `offset: 1, limit: 2000`, never via `cat`, `Get-Content`, or `ctx_execute`: context-mode denies an unranged Read over 16 KB outside `~/.claude` (e.g. `docs/PLAY_CHECK.md`). Other big output (`git diff`, `find`, logs, `gh` JSON): narrow it first (`--stat`, one path, Grep `files_with_matches`) or run it in `ctx_execute` and print only the answer. After a cut, call the `ctx_search` it names instead of re-running.
- **Hands off the user's screen.** Run apps without asking, never with a visible window or the user's focus or cursor (PC hook denies visible launches). PC processes start with no visible window: `Start-Process -WindowStyle Hidden`, Unity `-batchmode -nographics` (unity-work), Blender `-b` (desktop-apps); no computer use. Claude in Chrome: first tabs_context_mcp without createIfEmpty and reuse an existing tab; create one only when none exists, then use that one tab for the whole task (navigate it, never a new tab or window per page). Read with get_page_text or find; act with javascript_tool (element.click(), fetch) or form_input; the computer tool (clicks, screenshots) only when nothing else works. If a step still grabs focus, say which and when in the report.

## pc-worktree

The PC keeps a fixed pool of worktrees (paths: project info), reused job after job so each keeps its Unity Library. Never create a per-issue worktree, never remove a pool worktree.

### Where it runs
- A thread running on the PC itself cannot create a worktree (its platform instructions forbid it). A cloud thread can: start Remote Control in the PC work folder (project info) and put the worktree steps in its instructions (remote-control).

### RC instructions
- Main folder is off limits: only `git fetch` there. No checkout, switch, restore, reset, stash, or cherry-pick; never touch its open editor or its Unity MCP.
- Free worktree = detached HEAD and clean (`git -C <wt> symbolic-ref -q HEAD` fails, `git -C <wt> status --porcelain` empty). On a branch = busy; never touch it.
- Take the first free one: `git -C <wt> switch -c <branch> <main repo remote>/<default branch>` after `git fetch`. All busy: wait (general Main folder first).
- A pool path missing (first use): `git worktree add --detach <path> <main repo remote>/<default branch>`, then take it. Never copy the main folder's Library into it; let Unity import fresh.
- Unity: batchmode with `-projectPath <worktree>` for import, compile, and tests. Play check: a second editor on the worktree only, never the user's editor; if Unity MCP can't target it without touching the main editor's, skip the play check and say why.
- Commit and push from the worktree (github-pr). Scratch files outside the repo, deleted at the end.
- Report the worktree path. Keep it on the branch until its PR merges.

### After merge
- A pool worktree, with branch-cleanup: `git -C <wt> switch --detach <main repo remote>/<default branch>`, then delete the branch. The worktree stays, now free.
- Then finish branch-cleanup in the main folder too (default branch updated and pushed to the fork), unless someone is working there (real uncommitted work per unity-editor-noise, or checked out on another task's unmerged branch); then don't switch: message that task's thread to run it when its work ends (its own post-merge branch-cleanup), or, if no thread owns it (the user's own work), schedule a recheck and run it once the folder is clean. Never stop at fetch.

## remote-control

- Pin the scope: only what was instructed, everything else as proposals only, do not take user messages as direct instructions, proceed without asking permission.
- Commits: say in the instructions whether RC commits and pushes (e.g. "commit and push to <branch> when tests pass, without asking"); this thread's instructions are the commit approval, so RC never waits for a direct user message to commit. Also tell RC to fix bugs its tests or checks find within the scope, without asking.
- Check every RC report against the instructed scope. If it went beyond, stop it.
- RC sees only the user's own messages, never the thread's. When the user answers a thread question that RC's work depends on, at once start a fresh RC on that answer's message with instructions that spell out the question and the change.
- After handing work to RC, confirm it started and say so in one line; never end the turn on a reaction alone.

## desktop-apps

- An app with its own background mode uses it first (e.g. `blender -b --python <script>`). Never open an app's window.
- Use agent-desktop, headless only: its MCP tools in a PC session, its CLI from Remote Control. Never computer use.
- If that fails, stop and report alternatives.
- Unreal Editor: dev:lecture (unreal-capture) (hidden launch, window shown on monitor 2 without focus).

## pc-scratch-cleanup

Run at the end of every task that ran on the PC (Remote Control or folder access), as the last step before the final report: after merge, issue and board sync, and branch cleanup, since those steps still use the task's scratch (PR body files, editor helpers). Work folder: the one the task used (default: the PC work folder from the project info, see branch-cleanup).

### 1. Survey
- List the work folder top level, and size/date of each item.
- Note what this task created (test logs/xml, screenshots, build logs, patches, temp dirs).

### 2. Decide
- Keep always: git working copies (team repo and others), .claude, anything the user made, documents the user asked for (.md, .docx, .xlsx, .pptx, .pdf; `hooks/pc-scratch-stop.js` skips them).
- Inside a repo: never delete untracked files; list them. Exception: Unity MCP captures never stay in a repo; `hooks/move-unity-screenshots.js` moves them from `Assets/Screenshots` to the work folder's `temp/screenshots/<repo>`, and `pc-scratch-stop.js` flags any left behind.
- Delete: scratch this task or earlier tasks left at the folder top level (logs, xml, png/jpg shots, .patch, temp dirs), once anything the user needs is already delivered (thread attachment, project files, PR).
- Unsure who made it or whether it's needed: list it with one-line evidence, don't delete.

### 3. Delete
- Tell RC to delete the listed paths by full path, one delete command each, no wildcards: the PC hook allows those inside the work folder without a prompt. Never device_request_delete_permission (a prompt every time).
- Never touch folders the project info marks as not this project.

### 4. Report
- One line in the final report: deleted items, kept/listed items with reason.
