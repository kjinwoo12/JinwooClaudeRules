---
name: "unity"
description: "Unity code, scenes, prefabs, SO, tests and design numbers: which tests to run (tests.sh), play checks, and editor noise"
---

# unity

Sections, in the order the work runs. A section keeps its old skill name, so a mention like (pc-worktree) or dev:ship (pr-review) means that section here.

- [unity-work](#unity-work): Unity code, scenes, prefabs, SO, tests, design work (Unity MCP, batchmode, test timing, no hardcoding)
- [play-check](#play-check): When a change touches a Unity scene, prefab, or test scene controls: run the play check and record it in the PR
- [unity-editor-noise](#unity-editor-noise): Before checkout, new branch, or commit in a Unity repo with uncommitted changes: discard editor noise, leave unrelated real work alone

## unity-work

Files for this section: `plugins/dev/skills/unity-work/scripts/` (paths below named scripts/ are there).

### Where and how
- Write client code on the PC local repo through Remote Control (RC) from the start (remote-control).
- No PC access yet (e.g. waiting for the user's line in this thread): read and plan only. Never write client code in the cloud to carry over.
- Use Unity MCP on the open editor (when the stdio tools see no editor, its HTTP bridge may still answer). MCP off: say once it needs turning on, never ask again. Editor closed (no `Temp/UnityLockfile`): `scripts/batch.ps1` (hidden, silent; `edit` and `play` run the named tests, `method` a static method). Editor open on that folder (batchmode exits on the lock): do the non-Unity steps, keep checking the bridge yourself, and continue when it answers.
- Open editor: drive it with this skill's `scripts/` (usage line at each file's top), never rewrite such helpers in temp: `mcp.sh` (any bridge tool, or `--cs <file.cs>` to run C#), `compile.sh` (refresh, wait, print compile errors), `tests.sh` (named test methods, muted, prints summary and failures only, refuses one that already passed on the branch).
- A scene or prefab file changed outside the editor (git checkout, restore, apply, a script) while the editor has it open pops a modal dialog and the bridge stops answering: first move the editor to a scene the change does not touch, then change the file.
- `batch.ps1` `play` renders (no `-nographics`). It launches through `Start-Process -WindowStyle Hidden -Wait`; never call the exe directly: a rendering batchmode run takes the user's focus otherwise (user 11/30 「포커스 가져가지말고 백그라운드로 돌려」; `hooks/block-visible-windows.js`). Few launches: one run per test platform per feature.
- Never launch the GUI editor (a PC hook denies it). A step neither batchmode nor MCP on the open editor can do: report it.

### Checks and tests
- Per edit: compile and console only.
- While working: run only the tests related to the change (`-testFilter`), before commit.
- Every Unity test run on the PC, EditMode and PlayMode, is silent, and the runner does it: closed folder `scripts/batch.ps1`, open editor `scripts/tests.sh` (`audioMasterMute`, which FMOD obeys in the editor). Never a runner of your own in temp: FMOD ignores `m_DisableAudio`, so a copy that mutes only Unity is audible (user 12/19). A change of sound engine: update both runners in the same task.
- Before commit and merge: related EditMode and PlayMode tests only, plus the EditMode CodeRules tests (project info) when code changed; every test run must pass. One final run, after the review findings (pr-review) are fixed: a run before them is thrown away by the fixes. After that run, rerun only a test that failed or whose asserted behavior a later edit changed (`tests.sh --again`), never one that passed (user 12/19 「한 번 통과한거 반복해서 돌리는 문제가 지속적으로 나오는데」).
- Related tests: only the test methods that assert the changed behavior, plus tests added or edited in this PR, named one by one in `-testFilter`, one run per test platform. Never a whole fixture or a "related area" (boss, combat). A tuning-value change: only tests that assert that value's effect. The PR's test line lists the method names.
- EditMode first: rules, steps and state changes live in `Gil.Logic` and are tested in EditMode before any PlayMode test is written or run. A PlayMode test only checks what needs the running engine (frames, physics, animation, input, scene wiring), and never repeats an EditMode check. A loop in any test or helper ends on a condition that fails as soon as an iteration makes no progress. `batch.ps1` kills Unity past `-Minutes` (default 5; the full split ran 121 s): a timeout is a hang to fix, never a reason to raise the limit (user 12/22 「구조적인 문제는 코드로 잡을 수 있잖아」, 「타임아웃 걸어 놓으라고」).
- Full EditMode and PlayMode suites: only before a release (a release branch per git flow, project info), never per PR, and never to answer a question: a number no earlier result holds is reported as unmeasured, not filled by a new run (user 12/22 「테스트 관련 물어보기만 하면 전체 테스트 계속 돌리네」; gate: `unity-playmode-silent.js`). Full PlayMode: `scripts/split.ps1` splits it by class over the free pool worktrees (pc-worktree) on one commit (12/20: 512 tests, 3 folders, 121 s). Never merge past a failure called "known" or "pre-existing": fix it, or stop and report.
- Change touches no code, scene, prefab, SO, or other asset (docs, rules, workflows only): no Unity tests.
- Checking play behavior: first a PlayMode test that feeds real input (`InputTestFixture`) and asserts the result. An input bot or play driver only for a flow no test can assert: one run, built after the tests pass, and its temp code deleted before any test run (a bot left in `Assets` ticks during tests and fails them). Captures come from that same run.
- Never ask the user to run tests.

### Code
- No hardcoding: tunable values in SerializeField or SO, other fixed values as named constants. No magic numbers.
- No runtime bootstrap.
- Structure (team repo CONTRIBUTING 「코드 구조」): no hard flags: a field must not switch one class between behaviors (e.g. player vs boss); split by subclass or composition, SOLID. Data traits and option bools are fine. Logic and visual fully apart: new or cleaned logic goes into the logic assembly (state and rules only), which tells visuals what happened by GameplayTag cues; visuals listen and never change logic state. Fixed dependencies via VContainer injection or inspector, never Find or another object's GetComponent; runtime targets (hit, collision) via TryGetComponent. A refactor PR passes the existing PlayMode tests unedited.
- Code-rule tests that enforce these (project info): fix the code, never loosen the test.
- No comments; repo lint blocks all but its allowed exceptions. When code seems to need an explanation, rename, extract, or add a test instead. Never use the `외부(...)` form for our own code's behavior.

### Planning and design
- Design runs through feature-flow steps 1 to 4: settle scope, numbers, and boundaries from the issue, the spec, the code, and common sense first; ask only what none of them answer.
- Other games as references: check the Korean edition; name the edition when they differ.
- Do not decide game rules or design numbers. Do not propose game rules or safety guards inside a framework.
- Missing design number or detail: do not ask. Put a temporary value in an SO, list each one under the PR body's open-design-values section (project info), and keep going.

### Look and sound
- Sounds, textures, VFX, models, shader looks: find and bring in an existing asset first (asset-sourcing).
- Before visual work: take the art direction from the art sheet's direction tab (project info) and pick 2 to 3 reference images (store previews, captures of similar games); they go in the PR.
- Shader code, material values, VFX parameters: written by the thread's model (Fable or Opus), never a subagent. Sonnet only wires them in code.
- Visual check: game camera at play distance, captures at the start, middle, and end of the effect, next to the references. The thread's model judges: no debug or test pattern, color and saturation match the art direction, size and readability. Fails: fix and capture again.

### Finishing
- When coding is done, commit with your own message (github-pr) and report what was made and what was changed.
- Scene or prefab changed: play-check.

## play-check

- Follow the project's play check doc (project info): open the scene, Play, do what its feature map says, take a `manage_scene` `screenshot` with `include_image` and look at it. A change to how something looks or sounds: also unity-work 「Look and sound」.
- Update the feature map when a test scene's controls change.
- PR body: the changed scene/prefab paths and the play check result (what you pressed, what you saw).

## unity-editor-noise

Run whenever a Unity repo has changes this task did not make, before switching branches, branching, or committing. Also after this task's own Play check or build. Decide by reading the diff; never ask the user which kind it is.

### 1. Sort each changed file
`git status --short`, then `git diff` per file. Noise signatures:
- TMP font asset (`*SDF.asset`): only glyph, character, or atlas tables changed. Dynamic atlas filled during Play.
- URP asset: only `m_Prefilter*` values; URP global settings: only serialized lists or `rid` entries. Recomputed on a player build.
- `ProjectSettings/ProjectSettings.asset` player fields (splash, fullscreen, window, runInBackground, preloaded assets, managedCodeVariant) and new `Assets/Settings/Build Profiles/`. Made by a build from the Build window.
- Reserialization only: field order, version numbers, default values written out, no content change.
- Scene or prefab no task touched, with only transform/selection/expanded-state or reserialization changes: saved by the open editor.

Anything else (code, new assets, scenes or prefabs with content changes) is real work. A diff that fits no signature and isn't clearly content: treat as real.

### 2. Act
- Noise: never carry it into a feature branch. The editor makes it again, so discard it: `git restore -- <tracked noise paths>`, and delete untracked noise files the same signatures cover. Then work in the main folder as usual.
- Real work this task did not make: leave it where it is and never stage it; it does not make the folder busy (pc-work Main folder first). Never mix it into the task's commits. Also when told to discard all changes: discard noise only; name the real files and ask with a decision card before discarding them.
- This task's own files: keep.

### 3. Report
One line: files discarded as noise with cause; real changes left in place.
