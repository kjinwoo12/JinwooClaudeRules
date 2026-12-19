---
name: "pc-work"
description: "Any work on the user's PC: which folder, reading big files and output under context-mode, and keeping windows and focus off the user's screen"
---

# PC work

Moved out of general.md so cloud sessions don't load it; the PC hooks named here enforce the same lines.

- **Main folder first.** PC repo work goes in the main folder on a new branch off the default branch whenever it is usable: checked out on its default branch; uncommitted changes there don't make it busy (unity-editor-noise). Main folder busy: take a free worktree from the fixed pool (pc-worktree), no ask; else wait. Any other worktree (cloud, or outside the pool) needs the user's yes first. Never a second clone.
- **Files whole.** context-mode cuts any tool output over 4 KB (Bash, PowerShell, Grep, MCP, `ctx_execute`) to a search pointer; a ranged Read is never cut. Read any file (doc or code) with `offset: 1, limit: 2000`, never via `cat`, `Get-Content`, or `ctx_execute`: context-mode denies an unranged Read over 16 KB outside `~/.claude` (e.g. `docs/PLAY_CHECK.md`). Other big output (`git diff`, `find`, logs, `gh` JSON): narrow it first (`--stat`, one path, Grep `files_with_matches`) or run it in `ctx_execute` and print only the answer. After a cut, call the `ctx_search` it names instead of re-running.
- **Hands off the user's screen.** Run apps without asking, never with a visible window or the user's focus or cursor (PC hook denies visible launches). PC processes start with no visible window: `Start-Process -WindowStyle Hidden`, Unity `-batchmode -nographics` (unity-work), Blender `-b` (desktop-apps); no computer use. Claude in Chrome: first tabs_context_mcp without createIfEmpty and reuse an existing tab; create one only when none exists, then use that one tab for the whole task (navigate it, never a new tab or window per page). Read with get_page_text or find; act with javascript_tool (element.click(), fetch) or form_input; the computer tool (clicks, screenshots) only when nothing else works. If a step still grabs focus, say which and when in the report.
