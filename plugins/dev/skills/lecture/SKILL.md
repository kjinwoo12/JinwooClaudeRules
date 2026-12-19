---
name: "lecture"
description: "Lecture chapters for the education docs repo: writing chapters, one subagent per chapter, deck sync, Unreal captures"
---

# lecture

Sections, in the order the work runs. A section keeps its old skill name, so a mention like (pc-worktree) or dev:ship (pr-review) means that section here.

- [lecture-docs](#lecture-docs): Writing or revising lecture chapters for beginners (SBS education docs repo `docs/<course>/NN-*.md`, or any step-by-step programming course): concept order, depth of explanation, screenshots, 0-5 practice problems per chapter, no meta text. Use for any chapter rewrite, new chapter, course reorder, or review of teaching material, even when the ask only says 학습 자료/교육 자료 개선.
- [doc-fanout](#doc-fanout): Work that touches two or more documents or chapters (review, fix, rewrite, format conversion, deck per chapter, any per-document job in the education docs repo or elsewhere): one subagent per document, launched together in the background, never the thread doing them one by one. Use as soon as the ask covers more than one chapter, even when it doesn't say subagent.
- [unreal-capture](#unreal-capture): Driving and capturing the Unreal Editor in the background for lecture screenshots: launch, Python file channel, PostMessage input, PrintWindow capture, crop with number marks, graphs by T3D paste, 5.8 UI quirks

## lecture-docs

Readers have almost no programming background and learn the chapters in order. Every rule below exists because a learner gets lost when it is broken (user feedback 12/1 on the C course).

### Concept order
- Never use a word, symbol, or code construct before the chapter that teaches it. Before writing, list what the chapter needs and check each item against the earlier chapters.
- When an example cannot avoid something not yet taught, say only what the learner needs now in one sentence and where it is taught: "`#include <stdio.h>`는 `printf`를 쓰기 위해 맨 위에 적는 줄입니다. 자세한 뜻은 Chapter 26에서 다룹니다."
- Put each topic where it is first needed, together with what it belongs to: escape characters with the first `printf` and the newline; format specifiers with the variables they print; type casting with integer division; `%s` with strings; strings right after characters, with the array syntax they need; logical operators with conditionals; `&` after variables, memory, and addresses are explained; type sizes (`sizeof`) right after the types themselves.
- Keep a chapter to what it can teach well. Advanced detail (memory addresses in an intro chapter) waits for its chapter.

### Depth
- Explain a concept fully: what it is, why it exists, how it behaves, one runnable example, the output, and what the output shows. Never a memo-level line that names a concept and moves on.
- Introduce one feature at a time with its own example: one example per operator, per format specifier, per statement form. Show the list first, then each item.
- Show surprising behavior instead of describing it: print the garbage value of an uninitialized variable, then fix it with initialization; print `7 / 2`, then fix it with a cast.
- When behavior depends on the implementation or the platform (signed right shift, type sizes), first show the defined case (`unsigned`) with a bit-by-bit picture, then explain what differs and why.
- Use pictures for structure: bit diagrams, memory boxes, call flow, tables. A Markdown table or a code-block diagram is fine when there is no image.
- Tie new ideas to what learners know (a math function `f(x)` for C functions; text = 문자/문자열).

### Tools and screenshots
- Every operation in a tool the course teaches (install, new project, add file, project settings, run) gets numbered steps with the exact menu path and a screenshot per step in `docs/<course>/img/` (`![설명](./img/NN-what.png)`). Reuse screenshots from the course's legacy slides when they exist.
- Everyday web services and apps the course does not teach (blogs, Notion, recorders, office apps, GitHub web settings once the Git course has covered GitHub): no click-by-click steps, no figures, no sign-up or login; one or two sentences with the menu name and the values that matter. Learners are capable adults; cut anything they already know or would find on the screen (user 12/14 「얘들이 지능장애가 아니잖아 쓸때없는거 다 빼」).
- A screenshot not captured yet goes in as `![what the figure shows]()` with an empty path, never an HTML comment that GitHub hides (user 12/8 「주석만 달지말고 ![어떤그림인지설명]() 이미지 달아놔」).
- Cover the errors and warnings the tool will actually show at that point (for example Visual Studio C4996 for `scanf`, C4700 for an uninitialized variable) with both the cause and every fix the learner may need (project setting and code).

### Practice problems
- Each chapter ends with 0-5 problems (user 12/3), numbered `### 1. 제목`, no difficulty headings, easiest first. Grammar chapters give input/output examples; concept-only chapters (intro, setup) use quiz-style problems (빈칸, OX, 순서 맞추기, 짧은 서술). With 0 problems, leave out `## 연습문제`. Chapters rewritten before 12/3 keep their 25 (15/7/3) or 10 (5/3/2) until rewritten again.
- Each problem has its answer right below in `<details><summary>정답</summary> ... </details>`, with code that uses only what the course has taught so far.

### Writing
- No meta text: no "이 장에서는 ~을 배웁니다", "앞에서 본 것처럼", "다음 장에서 자세히" (except the one-line forward pointer above), notes to the instructor, or remarks about the document itself.
- 합니다체, short sentences, terms in bold at first use with a one-line definition.
- Chapter skeleton: `# Chapter NN 제목`, `## 학습 목표`, `## 본문` with `### NN-1 ...` sections, `## 연습문제` (`### 1. ...`), then `---`, a nav line in README order (`[<< 이전 문서](./prev.md) / [다음 문서 >>](./next.md)`, `...` for a missing side), a blank line, and `[상위 문서로 돌아가기](./README.md)` (user 12/7; `.githooks/check-lecture.ps1` checks it).
- Every change to a chapter that has a Google Slides deck goes into that deck in the same task: the same fix, added step, or rewritten answer, edited in place with the Slides connector (user 12/8 「수정하면 그대로 구글 슬라이드에도 반영」). The deck id is in the course's deck list (education docs: `temp/pedagogy-audit/jobs.tsv`). Report each chapter's changed slides, or 「덱에 해당 내용 없음」 after searching the deck text.
- After writing, run the repo checks (strikethrough check and `.githooks/check-lecture.ps1` on the changed chapters) and fix every failure.

## doc-fanout

The user wants per-document work run in parallel, not the thread working through chapters in a row (user 12/7 「문서 수정할 때 자꾸 서브 에이전트 안쓰고 하나씩 처리하니까 스킬로 만들어」, 「서브세션으로 해야지 뭐해」). This skill is the standing request for subagents that repo rules like 「서브에이전트는 사용자가 요청했을 때만」 wait for.

### When
- The job is the same kind of work on two or more documents (chapters, decks per chapter, format fixes per file).
- Not for: one document; editor captures (one editor, one figure at a time, memory 「캡처는 에디터 하나로 한 장씩」); a plain substitution across files (one script, then `git diff --stat`).

### Steps
1. Settle the shared part in the thread first: write one brief file in the repo's work folder (`temp/...`) with the steps, tools, the target (Drive folder, title pattern) and the user's request verbatim. If a format decision applies to every document, do the first document in the thread as the example and point the brief at it.
2. Launch one Agent per document in one message, all `run_in_background: true`. Each prompt: working directory, the one file it owns, the brief path, the files it may touch (its chapter, its own `temp/<job>/NN/`, its own spec and output names), commit only its own files, final reply in Korean with result id and fixes. Model: the thread's model for review or writing; `sonnet` only for purely mechanical jobs.
3. Use `start_session` instead only when the user asks for sessions in words; the auto-mode classifier refuses it otherwise. A refusal there means: launch subagents, never fall back to doing documents in the thread.
4. Gather: when each agent reports, check its commit and output (open the deck, run the check script) before counting it done. Rerun a failed or stopped document with a new agent that continues from what is on disk.
5. Report once at the end: links per document, fixes per document, what is left.

### Checks
`projects/sbs-education-docs/hooks/block-serial-chapter-edits.js` denies a second chapter file edited by the thread itself in one session.

## unreal-capture

Files for this section: `plugins/dev/skills/unreal-capture/scripts/` (paths below named scripts/ are there).

Scripts: `scripts/` here. Run them from the work folder; they keep state in `temp\ue_shots\` under it (`proj.txt` = project folder, `raw\` = raw captures, `lock`, `prev_fg.txt`). Coordinates are monitor-2 local (0..1919, 1920x1080 at x 1920).

### Setup
- Make a real project (project browser template, or a C++ project per the chapter). Put the capture project in the work folder's `temp\` (the project's info file names it); delete it when the chapter set is done.
- Copy `scripts/init_unreal.py` to `<Project>/Content/Python/`. Write the project folder into `temp\ue_shots\proj.txt`.
- Launch hidden, Korean UI, private layout (never touches the user's global layout):
  `Start-Process -WindowStyle Hidden <UE>\Engine\Binaries\Win64\UnrealEditor.exe "<uproject> -culture=ko -nosplash -EditorLayoutIni=<Project>\Saved\ShotsLayout.ini"`.
  Then `win.ps1 <pid>` (or `ShowWindow(hwnd,4)` + `SetWindowPos(1920,0,1920,1040,NOACTIVATE)`) to show it on monitor 2 without focus. `allwin.ps1` lists every window of the pid, with visibility.
- Background rendering: run once per editor start via the channel:
  `unreal.get_default_object(unreal.load_class(None,'/Script/UnrealEd.EditorPerformanceSettings')).set_editor_property('bThrottleCPUWhenNotForeground', False)`.
- A hidden main window stops Slate ticking, so the channel never answers: show it first.

### Drive: Python channel
- `ue.ps1 "<python>"` or `ue.ps1 file.py`: runs in the editor, prints stdout. Safe with several editors open (file based, no ports). Helpers: `common.py` (cam, spawn, mesh, by_label, select).
- Python has no K2 node API. Assets, actors, components, BP variables (`BlueprintEditorLibrary.add_member_variable`, default values on the CDO after compile), materials (`MaterialEditingLibrary`), PIE (`LevelEditorSubsystem.editor_request_begin_play/end_play`; read `Saved\Logs\<Project>.log`).
- C++: close the editor (`quit_editor`), build with `<UE>\Engine\Build\BatchFiles\Build.bat <Module>Editor Win64 Development -Project=<uproject> -WaitMutex`, relaunch. Write class files directly; open the new C++ class wizard only to capture it, then cancel (it can spawn VS).

### Input without the user's mouse or keyboard
- `msg.ps1 <pid> "<cmd>;..."` PostMessages to the topmost visible window of the pid: `click`, `rclick`, `dclick`, `drag`, `wheel x y n`, `key ctrl+v`, `text abc`, `paste <t3d> x y`, `cap name`. No focus needed.
- SButton-type controls (toolbar, menu items, dialog buttons, `+` buttons) check hover from the real cursor: use `hclick` (lock, SetCursorPos, message click, restore cursor). Hover-only state (tooltips, menu checkboxes): `inp.ps1 "move x y"` then `msg click`. Drags that need the real cursor (pins, splitters, node moves): `stroke.ps1 <hwnd> "x,y;...;x,y"`.
- Last resort `fgclick.ps1` / `fg.ps1`: brief foreground then restore. It takes the user's focus: ask first, and report it.
- Gotchas: key combos also send the letter as WM_CHAR (after ctrl+a in a text box use `key home;key del`). Korean WM_CHAR breaks in search boxes: search the English property name. While a UAC prompt is up, hclick fails. A user window over the editor on monitor 2 blocks hclick and wheel. If an asset editor is as big as the main window, keys go to the main one: shrink the main with `place.ps1`. `msg.ps1` targets the z-order first window: push the main window down with `place.ps1` when input lands in the wrong editor. Content drawer closes on focus loss: dock the content browser instead.

### Capture and crop
- `cap.ps1 <name> <pid>` composes every visible window of the pid (main, asset editors, menus, notifications) with PrintWindow into `raw\<name>.png`; DX12 Slate is not black and overlapping windows don't matter. `-screen` copies the monitor area instead. Other processes' windows (e.g. LiveCodingConsole): move with `place.ps1`, cap with their pid.
- `crop.py <raw name> <out path> x0 y0 x1 y1 [marks "x,y;..."] [grid]`: marks are numbered orange circles in cropped coordinates; `grid` writes a 100px grid copy to locate them. Check every image at full size before use.
- Menus stay open while the app is inactive. Open them with msg click and capture without hovering (hover adds a tooltip box); point at items with numbers.

### Blueprint and anim graphs: T3D paste
- Build node text, `msg.ps1 <pid> "paste <file> x y"`, then `BlueprintEditorLibrary.compile_blueprint`. Template: `scripts/ch16_speeds.t3d`. Get a format by copying real nodes (ctrl+c, `clipsave.ps1`).
- Pins need only PinId (exactly 32 hex digits; 33 silently drops that link), PinName, Direction, PinCategory, SubCategoryObject, LinkedTo. Self functions: `FunctionReference=(MemberName=...,bSelfContext=True)`. Nested subobjects: declarations first, then definitions.
- Delete the ghost nodes of a new BP first (click empty graph, `key ctrl+a;key del`). Click far from pins before pasting, or the action menu eats ctrl+v. Paste custom events before the calls to them. The pasted group's center lands near the click point; off screen: delete and paste again.
- Can't be pasted: component bound events (become custom events) → select the component, `hclick` the details panel event `+`, wire with stroke. State machine to Output Pose: wire with stroke.
- Data-only BPs open without a graph: hclick 「풀 블루프린트 에디터 열기」 in the notice bar.

### UI names and 5.8 facts
- Korean UI strings: `python -I scripts/locres.py "<word>"` with env `UE_ROOT` = engine folder. Enum values and some menus stay English in 5.8 (blend methods, `Disabled`, Consume Input, "Create a Reference to ...", Axis Settings).
- Write the chapter text from what the capture shows, not from memory; past captures found many renames (e.g. 3rd-person template level `Lvl_ThirdPerson`, input under `/Game/Input`, JumpZVelocity 500, output log filter segments).
- 5.8 has no starter content pack in the engine: copy it from an older engine's `Samples\StarterContent`.
- Crash recovery: on relaunch a hidden 「패키지 복원」 window or a "reopen asset editors" notice appears; skip restore (or move `Saved\Autosaves` aside). Never `duplicate_asset` the open level then `load_level` (World Memory Leaks crash); save as with `EditorLoadingAndSavingUtils.save_map`. Don't delete or recreate an in-use material under the same name (modal dialog): use a new name.
- Landscape paint and Ctrl+click spline points don't work in the background; fill weights from a render target (`Landscape.landscape_import_weightmap_from_render_target`) instead of brushing.
