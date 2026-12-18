---
name: "vfx-review"
description: "Score and raise a game VFX in Unity until it reads and looks right: a spec checklist before building, stepped-clock captures from the gameplay and close cameras in the real scene, anonymised strips judged by two blind subagents (lower score kept), draw-call and particle-cap measurements, and the faults judges always mark down. Use when an effect looks cheap, off, or '짜친다', when asked to compare, score, or polish an effect, or after vfx-work builds one."
---

# VFX review

(user 12/18 「create-game-vfx 의 체크리스트가 우리에게 도움이 되면 쓰고 싶기는 한데」, 「프로젝트 스킬로 등록」)

Adapted from MengTo/Skills (MIT): `create-game-vfx`, `game-dev-combat-skill-polish`, and the engine-agnostic rules of `fire-smoke-skill-vfx`, `lightning-energy-skill-vfx`. Their Three.js harness and ray-marched shaders do not carry over; prototyping in Three.js first and porting was judged not worth it (the look comes from shaders and compositing that Shuriken loses).

vfx-work builds the effect (layers, textures from the local image models, ground meshes, tests). This skill decides whether it is good enough and what to change next. Project facts (color language, scenes, effect locations): project info.

## 1. Spec before building
- One line each: trigger, owner, duration, gameplay meaning.
- Silhouette at the gameplay camera distance. An effect that does not read from the top-down camera fails, whatever it looks like up close.
- Color language from project info. Never use the enemy-danger color for a player success.
- Separate looks for telegraph, contact, success, failure, lingering status.
- Particle caps: `maxParticles` about 2 × the bursts. Never leave the default 1000.
- Cleanup: reset, death, pause, and a re-trigger leave nothing behind.

## 2. Build rules
- Painted textures on black (vfx-work, local image models). Procedurally drawn rings and streaks plateau around art 5/10.
- Judges always mark down: flat white placeholder flashes, symmetric star glints, perfect geometric rings, evenly radial streaks, white dashes, dark smoke discs hanging in the air, flat cards, anything too small to read at gameplay distance.
- Directional sparks: a cone aimed by the hit (away from the blade, toward the attacker). Uneven lengths and sizes, gravity, world collision.
- ACES clips per channel: bright orange turns yellow, bright red turns orange. Keep colors saturated and HDR around 1.5 to 3. Check the tint in a capture, not in the material color.
- Smoke is alpha blended, never additive. If it reads as a dark disc against the floor, cut it or make it a warm afterglow.
- Lights: on the contact point, fast in, slow out. A light inside the body lights nothing.
- Ease every value; nothing pops. Feather every quad's alpha to zero before its edge.
- `useUnscaledTime` off on every layer, so hit-stop freezes them together. At most 3 screen-wide flashes per second.

## 3. Film the real thing
- Real gameplay scene, real lighting and Volume. A dark test box hides color and readability problems (a capsule in front of the contact hid the effect).
- Attach the candidate where the game spawns it: same parent and local pose as the shipped effect.
- Two temp cameras copied from `Camera.main` (URP data: `renderPostProcessing`, the volume mask): the gameplay camera's offset and angle, and a closer one on the same axis.
- Stepped clock: enter play mode and pause, then per call render both cameras to a RenderTexture, save PNGs, and `EditorApplication.Step()`. It runs about 0.02 s per step, and works while the editor is unfocused (a running player loop does not tick then). Run the calls with `scripts/run_cs.sh`.
- `scripts/film.sh <scene> <out dir> <frames> <go.cs>` does all of it (user 12/18 「촬영 스크립트 계속 쓸 것 같으면 temp 말고 정식으로 승격시켜」). Only `go.cs` is per effect: place the subject, start the action (e.g. `player.TrySkillTwo(aim)`), set EditorPrefs `film.focus` to where the follow target stands, keep it out of the skill (it names project types). Film a combo in one run (about 150 frames for 3 s) and pick a few frames per hit with `strips.py --frames=`.
- Editor busy (another session uses it): copy `scripts/FilmTest.cs.txt` into a worktree's PlayMode test folder, fill `Go()`, run it hidden in batchmode (its header says how), delete it before commit. Same output layout as `film.sh`.
- Restart play mode for every film: a script recompile during play mode (another session saving a file) leaves components half reset and the action throws. Wait on `Application.isPlaying`, not `EditorApplication.isPlaying`, which turns true before play mode starts. Pass Windows paths to Unity (`pwd -W`); a Git Bash `/f/...` path lands under `F:\f\`.
- Never edit an asset while a film runs. Re-creating a material with `AssetDatabase.CreateAsset` over the same path breaks every reference to it: update colors in place.

## 4. Judge blind
- `scripts/strips.py` builds one strip per candidate (top row gameplay camera, bottom row close, 8 frames) under neutral letter ids, and writes the key next to it.
- Two fresh general-purpose subagents per round, in parallel. Each gets the strip paths, the game context (camera, where the attacker is, the color language), and the rubric: readability /10 (reads at gameplay distance, punchy timing, doesn't hide characters, right color meaning) and art /10 (painted vs procedural, light, spark motion, impact shape, color), plus the mark-down list above. Tell them to open no other files and to reply only in JSON: per-candidate scores, the biggest fault, the next change.
- Open every strip yourself (Read the PNG) and write down what you see, its faults, and the change you would make; when the judges have answered, open it again with their faults in hand before you decide or report. The judges are a second read that is not anchored on yours; a score or a worker's report is not a look, and the next step is your call (user 12/18 「너가 시키고 끝내지 말고, 결과물을 네가 좀 본 다음에 어떻게 할지 판단 좀 해봐」; `hooks/vfx-seen-stop.js`).
- Keep the lower judge's score. Judges drift ±1, so put the previous best in each round as a calibration strip.
- The next round's work list is the faults both judges name that you can also see in the strip, plus the ones you saw and they missed; drop a fault you cannot find in the frames and say so. Stop when a round gains nothing, and say what it would take, usually painted textures or a modelled hero element.

## 5. Measure
- Draw calls: `UnityEditor.UnityStats.drawCalls` and `setPassCalls` (Unity 6 has no `batches`). Manual `cam.Render()` is not counted, and ProfilerRecorder read 0 in a stepped, paused editor. Move `Camera.main` onto the shot and set the effect state, then `EditorApplication.QueuePlayerLoopUpdate()` and `InternalEditorUtility.RepaintAllViews()`. Wait about 1.5 s and read the stats in a second call. Diff with and without the effect.
- Particle counts per stepped frame, and a re-trigger at about 0.06 s. Code that replays with `Stop(StopEmittingAndClear)` + `Play` makes the previous sparks vanish in one frame.
- Static checks: system count, burst total, `maxParticles` sum, materials, realtime lights, `useUnscaledTime`.

## Report
Lead with the score table (version, both judges, lower kept, rubric named) and your own read of the strip in one or two lines, then the before/after strip sent inline, the measurements, the open faults in the judges' words, and what is not wired or committed.
