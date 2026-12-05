---
name: "unreal-capture"
description: "Driving and capturing the Unreal Editor in the background for lecture screenshots: launch, Python file channel, PostMessage input, PrintWindow capture, crop with number marks, graphs by T3D paste, 5.8 UI quirks"
---

# Unreal editor capture

Scripts: `scripts/` here. Run them from the work folder; they keep state in `temp\ue_shots\` under it (`proj.txt` = project folder, `raw\` = raw captures, `lock`, `prev_fg.txt`). Coordinates are monitor-2 local (0..1919, 1920x1080 at x 1920).

## Setup
- Make a real project (project browser template, or a C++ project per the chapter). Put the capture project in the work folder's `temp\` (the project's info file names it); delete it when the chapter set is done.
- Copy `scripts/init_unreal.py` to `<Project>/Content/Python/`. Write the project folder into `temp\ue_shots\proj.txt`.
- Launch hidden, Korean UI, private layout (never touches the user's global layout):
  `Start-Process -WindowStyle Hidden <UE>\Engine\Binaries\Win64\UnrealEditor.exe "<uproject> -culture=ko -nosplash -EditorLayoutIni=<Project>\Saved\ShotsLayout.ini"`.
  Then `win.ps1 <pid>` (or `ShowWindow(hwnd,4)` + `SetWindowPos(1920,0,1920,1040,NOACTIVATE)`) to show it on monitor 2 without focus. `allwin.ps1` lists every window of the pid, with visibility.
- Background rendering: run once per editor start via the channel:
  `unreal.get_default_object(unreal.load_class(None,'/Script/UnrealEd.EditorPerformanceSettings')).set_editor_property('bThrottleCPUWhenNotForeground', False)`.
- A hidden main window stops Slate ticking, so the channel never answers: show it first.

## Drive: Python channel
- `ue.ps1 "<python>"` or `ue.ps1 file.py`: runs in the editor, prints stdout. Safe with several editors open (file based, no ports). Helpers: `common.py` (cam, spawn, mesh, by_label, select).
- Python has no K2 node API. Assets, actors, components, BP variables (`BlueprintEditorLibrary.add_member_variable`, default values on the CDO after compile), materials (`MaterialEditingLibrary`), PIE (`LevelEditorSubsystem.editor_request_begin_play/end_play`; read `Saved\Logs\<Project>.log`).
- C++: close the editor (`quit_editor`), build with `<UE>\Engine\Build\BatchFiles\Build.bat <Module>Editor Win64 Development -Project=<uproject> -WaitMutex`, relaunch. Write class files directly; open the new C++ class wizard only to capture it, then cancel (it can spawn VS).

## Input without the user's mouse or keyboard
- `msg.ps1 <pid> "<cmd>;..."` PostMessages to the topmost visible window of the pid: `click`, `rclick`, `dclick`, `drag`, `wheel x y n`, `key ctrl+v`, `text abc`, `paste <t3d> x y`, `cap name`. No focus needed.
- SButton-type controls (toolbar, menu items, dialog buttons, `+` buttons) check hover from the real cursor: use `hclick` (lock, SetCursorPos, message click, restore cursor). Hover-only state (tooltips, menu checkboxes): `inp.ps1 "move x y"` then `msg click`. Drags that need the real cursor (pins, splitters, node moves): `stroke.ps1 <hwnd> "x,y;...;x,y"`.
- Last resort `fgclick.ps1` / `fg.ps1`: brief foreground then restore. It takes the user's focus: ask first, and report it.
- Gotchas: key combos also send the letter as WM_CHAR (after ctrl+a in a text box use `key home;key del`). Korean WM_CHAR breaks in search boxes: search the English property name. While a UAC prompt is up, hclick fails. A user window over the editor on monitor 2 blocks hclick and wheel. If an asset editor is as big as the main window, keys go to the main one: shrink the main with `place.ps1`. `msg.ps1` targets the z-order first window: push the main window down with `place.ps1` when input lands in the wrong editor. Content drawer closes on focus loss: dock the content browser instead.

## Capture and crop
- `cap.ps1 <name> <pid>` composes every visible window of the pid (main, asset editors, menus, notifications) with PrintWindow into `raw\<name>.png`; DX12 Slate is not black and overlapping windows don't matter. `-screen` copies the monitor area instead. Other processes' windows (e.g. LiveCodingConsole): move with `place.ps1`, cap with their pid.
- `crop.py <raw name> <out path> x0 y0 x1 y1 [marks "x,y;..."] [grid]`: marks are numbered orange circles in cropped coordinates; `grid` writes a 100px grid copy to locate them. Check every image at full size before use.
- Menus stay open while the app is inactive. Open them with msg click and capture without hovering (hover adds a tooltip box); point at items with numbers.

## Blueprint and anim graphs: T3D paste
- Build node text, `msg.ps1 <pid> "paste <file> x y"`, then `BlueprintEditorLibrary.compile_blueprint`. Template: `scripts/ch16_speeds.t3d`. Get a format by copying real nodes (ctrl+c, `clipsave.ps1`).
- Pins need only PinId (exactly 32 hex digits; 33 silently drops that link), PinName, Direction, PinCategory, SubCategoryObject, LinkedTo. Self functions: `FunctionReference=(MemberName=...,bSelfContext=True)`. Nested subobjects: declarations first, then definitions.
- Delete the ghost nodes of a new BP first (click empty graph, `key ctrl+a;key del`). Click far from pins before pasting, or the action menu eats ctrl+v. Paste custom events before the calls to them. The pasted group's center lands near the click point; off screen: delete and paste again.
- Can't be pasted: component bound events (become custom events) → select the component, `hclick` the details panel event `+`, wire with stroke. State machine to Output Pose: wire with stroke.
- Data-only BPs open without a graph: hclick 「풀 블루프린트 에디터 열기」 in the notice bar.

## UI names and 5.8 facts
- Korean UI strings: `python -I scripts/locres.py "<word>"` with env `UE_ROOT` = engine folder. Enum values and some menus stay English in 5.8 (blend methods, `Disabled`, Consume Input, "Create a Reference to ...", Axis Settings).
- Write the chapter text from what the capture shows, not from memory; past captures found many renames (e.g. 3rd-person template level `Lvl_ThirdPerson`, input under `/Game/Input`, JumpZVelocity 500, output log filter segments).
- 5.8 has no starter content pack in the engine: copy it from an older engine's `Samples\StarterContent`.
- Crash recovery: on relaunch a hidden 「패키지 복원」 window or a "reopen asset editors" notice appears; skip restore (or move `Saved\Autosaves` aside). Never `duplicate_asset` the open level then `load_level` (World Memory Leaks crash); save as with `EditorLoadingAndSavingUtils.save_map`. Don't delete or recreate an in-use material under the same name (modal dialog): use a new name.
- Landscape paint and Ctrl+click spline points don't work in the background; fill weights from a render target (`Landscape.landscape_import_weightmap_from_render_target`) instead of brushing.
