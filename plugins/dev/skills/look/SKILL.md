---
name: "look"
description: "How it looks and sounds: find or make sounds, textures, VFX, animation; build VFX; film in the real scene and judge blind; fix generated clips"
---

# look

Sections, in the order the work runs. A section keeps its old skill name, so a mention like (pc-worktree) or dev:ship (pr-review) means that section here.

- [asset-sourcing](#asset-sourcing): Before making or adding any sound, texture, VFX, model, animation, or shader look: find an existing licensed asset first and report candidates with links
- [vfx-work](#vfx-work): Making or changing any game VFX in Unity (ground cracks, impact rings, dust, smoke, sparks, flashes, range marks): plan layers sized from the hit shape, AI textures with the local image models, mesh particles draped on uneven ground, floor-keeping normal shading, erosion smoke, tests, and captures. Use whenever a skill, attack, hit, or landing needs an effect, even if the ask only says it looks wrong.
- [vfx-review](#vfx-review): Score and raise a game VFX in Unity until it reads and looks right: a spec checklist before building, stepped-clock captures from the gameplay and close cameras in the real scene, anonymised strips judged by two blind subagents (lower score kept), draw-call and particle-cap measurements, and the faults judges always mark down. Use when an effect looks cheap, off, or '짜친다', when asked to compare, score, or polish an effect, or after vfx-work builds one.
- [anim-fix](#anim-fix): A locally generated animation clip (Kimodo key poses, GEM-X video capture) looks awkward, floaty, or does the wrong thing in one stretch: decide between regenerating and hand-editing the motion yourself, then edit it with the IK and curve tools in scripts/ and check it on the game character. Use whenever a generated clip is judged, before another generation round, and whenever the user says a clip looks unnatural.
- [audio-gen](#audio-gen): Making sound effects with AI on the PC (Meta AudioGen) when the user asks: setup, English prompts, one batch run, level check, where the output may go

## asset-sourcing

(user 11/27 「너가 직접 만드는 것보다 쓸만한거 가져다 쓰는 것부터 고려해」, 「에셋 후보 찾을 때 링크 꼭 넣게」)

### Find first
- Any sound, texture, VFX, model, animation, or shader look: search existing assets before making one (Asset Store, Fab, Kenney, OpenGameArt, freesound, other sites). Make your own only when nothing fits, at shipping quality, never a test pattern.
- License: only what may sit in the team repo and ship (CC0, or a license that allows team use). No paid or redistribution-restricted originals, no video-site rips, no AI generators except the local image models in project info.
- VFX textures: the local image models in project info make only noise and mask sources (vfx-work 「Textures」, user 12/18); particles, trails, and motion stay in code (user 12/6 「우리 프로젝트에 이 방식 적용해보자」).
- Several sounds or effects needed: list them first (one row each in the art sheet, project info), then find candidates per row.

### Report candidates
- Per candidate: what it is for, name, source, license, and a link checked to open this turn (the asset page; a file inside a bundle: the bundle page and its file list, with the file name). A candidate without a link is not reported.
- Say which rows have no fitting candidate and what was searched.

### Bring it in
- Download per general.md A 「Blocked」 (downloads) (CLI; login-only sites: the download button in the user's Chrome).
- Add each asset to the team repo's `THIRD_PARTY_NOTICES.md`; repo lint fails new sound files missing there.
- Final report and PR: per asset brought in, what it is for, name, license, its source link checked to open this turn, and its repo path. An asset without its link is not reported as done.
- Never synthesize sound in code or a script: you cannot hear it (repo lint blocks `AudioClip.Create` outside tests). For a sourced sound check only length, peak, and loudness (ffmpeg `loudnorm` measure) for clipping and level; tone stays unchecked: the art sheet row gets 「임시」, the PR's open-design-values section says it needs a listen.
- Visual assets: unity-work 「Look and sound」 for references and the visual check.

## vfx-work

Files for this section: `plugins/dev/skills/vfx-work/scripts/` (paths below named scripts/ are there).

(user 12/6 「vfx 만들었던 경험을 다른 vfx 만들 때 활용할 수 있도록 스킬로 만들자」)

Where textures come from: asset-sourcing. References, start/middle/end captures, and who writes shaders: unity-work 「Look and sound」. Scene or prefab changed: play-check. Scoring and polishing a built effect (blind judges, checklist, draw calls): vfx-review. This skill is how to build the effect itself.

### Plan
- Split the effect into layers (ground mark, dust, sparks, flash) and give each its own particle system, material, and test.
- Before building, decide per layer whether it is 2D (a billboard or a texture on a flat quad) or 3D (a mesh with real shape: swept trail, draped ground mesh, mesh chips, rings lying on the ground), and show the user that table first (user 12/15 「이펙트 만들 땐 2D로 해야하는지 3D로 해야하는지 먼저 검토부터 하고 만들자」). Anything with a direction or plane in the world (weapon and kick trails, ground marks, shock rings, beams) is 3D so it reads from any camera angle; point bursts with no orientation (sparks, embers, dust puffs) are many small 2D billboard particles. Never one camera-facing picture card (flash, impact burst, comic hit star): it reads as a cartoon sticker (user 12/18 「병신 유아 만화 톰과제리 그림」); a flash is a short HDR core of small particles, a light, and bloom.
- Quality bar: the user's reference https://youtu.be/TMajNO4CqG0 (realtime VFX showreel: thin hot mesh slashes with eroding edges, dense stretched sparks, fire and smoke from simulations baked to texture sheets with motion vectors). Judge against its frames, not only against our previous version.
- Size every layer from the gameplay hit shape (radius, arc), never by eye: the player reads the effect as the range. The judgment may stay an exact circle while the visible edge is irregular.
- Visuals listen to the logic's cues and never change logic state (unity-work 「Code」).
- Never change the global render pipeline (renderer features, depth texture, decal feature) for one effect; it changes every scene. If an effect truly needs one, ask with a decision card. The default URP renderer here has no depth texture, so no depth decals or soft particles.

### Textures (local image models, project info)
- AI images are only noise and mask sources a shader scrolls, erodes, or multiplies (user 12/18 choice 「AI는 노이즈 소스만」); never the picture the player sees as the effect.
- One texture per image. Grid flipbooks from the model fail (cells don't line up or animate); animate in the particle system or shader instead.
- klein for exact shapes (rings, arcs, cracks) and for editing from a reference image; with the user's reference image it came out closest. Z-Image for painterly fire, smoke, flash; its cracks came out too deep, like funnels.
- Prompt for the shape on a plain black (or flat floor-colored) background, then convert. The scripts live in this skill's `scripts/`, one usage line at each file's top: `gen.py` (generate), `fx.py` (add: additive color; alpha: alpha from the min channel so colored glow doesn't turn opaque; diff: decal alpha from the difference to the corner floor color), `noise.py` (tiling erosion noise), `normal.py` (normal map from a drawing on a flat floor), `spark.py` (streak), `atlas.py` (2x2 sheet). Run them with the image models folder's python; `gen.py` loads `model/` next to itself, so run the copy in that folder. Change a script there: copy it back here and push.
- Measure where the texture's visible edge or line sits (`fx.py` prints the ring peak radius; otherwise measure the alpha or relief edge as a fraction of the half width) and keep it as a serialized field (e.g. `edgeRadius`). Size = hit radius × 2 / edgeRadius, so the drawn edge lands on the hit edge.
- Send the user a contact sheet of candidates before wiring (PIL, English labels only: no Korean font).

### Ground effects
- Mesh render mode particles (Quad or a built mesh), flat on the ground. Billboards are capped by Max Particle Size on screen and shrink when the camera is close.
- A flat quad clips into ramps and floats over steps. Build a grid mesh and drape each vertex with a downward raycast from a little above: ignore triggers, CharacterControllers, and the caster's own colliders (it snapped onto the player's capsule), keep the nearest hit, lift a few cm along the normal. With rotation 0 and size 1 a mesh particle's world vertex = particle position + mesh vertex, so build vertices relative to the effect center.
- Randomize the look by spinning the UVs around the center, not the mesh, so the footprint size test stays simple.
- A shared draped mesh is rebuilt per hit: clear the old particle first, or it jumps to the new ground. Destroy the built mesh in OnDestroy.
- Set tangents on the built mesh when a normal map is used, and add the Tangent vertex stream.

### Keep the floor (normal shading)
- A colored decal replaces the floor and shows a hard edge. To make cracks rise out of the existing floor, shade it: a normal map drawn from the crack image, a multiply blend (`Blend DstColor SrcColor`, output shade × 0.5, so 0.5 leaves the floor as is), lit by the main light, with cavity darkening from how far the normal tilts from up. Vertex alpha scales the strength so the effect fades out over its lifetime.
- A hard disc edge comes from a tone step in the source image, not from the shader: keep only fine detail (high-pass), erase drawn outer ring lines, and fade the relief out toward a noise-wobbled radius (`normal.py`).
- Multiply shading cannot show on near-black floors. Check in a scene with a bright, textured floor (project info).

### Smoke and dust (erosion)
- Fade puffs by eating them away, not by lowering alpha: `alpha = smoothstep(e, e + soft, smoke.a × lerp(1, noise, strength)) × smoke.a`, with `e = 1 - vertex alpha`. Color over lifetime alpha then drives the erosion, start color alpha stays 1, and the material color carries the opacity.
- Offset the noise per particle with the StableRandomXY custom vertex stream; streams pack in list order, so after UV it lands in `TEXCOORD0.zw`.
- The project's working particle shaders: project info.

### Tests (TDD, before the implementation)
- Footprint: rendered size (mesh bounds × start size) lies within [hit diameter, 1.3 × hit diameter].
- Wiring: each layer's material shader name, the custom vertex streams it needs, start alpha 1 for erosion layers.
- Ground: in a real scene with a ramp, every draped vertex lies within a few cm above the nearest ground below it (ignoring CharacterControllers).
- Re-trigger: a second hit doesn't move the first mark.

### Look check
- Capture with a temporary PlayMode test that loads the gameplay scene, teleports the player (`Physics.SyncTransforms` after), starts the action directly, and writes PNGs at the start, middle, and end to a folder from an env var. No `WaitForEndOfFrame` in batchmode; render the camera to a RenderTexture.
- Capture on a slope and on flat ground, with the bright floor. Zoom crops for edges.
- Open the captures yourself before reporting or planning the next change, also when a subagent built or filmed the effect (vfx-review 「Judge blind」).
- Delete the temporary capture tests and editor wiring scripts before commit; the code-rule tests flag their literals.
- PR: candidates sheet, before/after captures, measured edge radius, and every tuning value left open (strength, reach, edge wobble) under the open-design-values heading.

## vfx-review

Files for this section: `plugins/dev/skills/vfx-review/scripts/` (paths below named scripts/ are there).

(user 12/18 「create-game-vfx 의 체크리스트가 우리에게 도움이 되면 쓰고 싶기는 한데」, 「프로젝트 스킬로 등록」)

Adapted from MengTo/Skills (MIT): `create-game-vfx`, `game-dev-combat-skill-polish`, and the engine-agnostic rules of `fire-smoke-skill-vfx`, `lightning-energy-skill-vfx`. Their Three.js harness and ray-marched shaders do not carry over; prototyping in Three.js first and porting was judged not worth it (the look comes from shaders and compositing that Shuriken loses).

vfx-work builds the effect (layers, textures from the local image models, ground meshes, tests). This skill decides whether it is good enough and what to change next. Project facts (color language, scenes, effect locations): project info.

### 1. Spec before building
- One line each: trigger, owner, duration, gameplay meaning.
- Silhouette at the gameplay camera distance. An effect that does not read from the top-down camera fails, whatever it looks like up close.
- Color language from project info. Never use the enemy-danger color for a player success.
- Separate looks for telegraph, contact, success, failure, lingering status.
- Particle caps: `maxParticles` about 2 × the bursts. Never leave the default 1000.
- Cleanup: reset, death, pause, and a re-trigger leave nothing behind.

### 2. Build rules
- Painted textures on black (vfx-work, local image models). Procedurally drawn rings and streaks plateau around art 5/10.
- Judges always mark down: flat white placeholder flashes, symmetric star glints, perfect geometric rings, evenly radial streaks, white dashes, dark smoke discs hanging in the air, flat cards, anything too small to read at gameplay distance.
- Directional sparks: a cone aimed by the hit (away from the blade, toward the attacker). Uneven lengths and sizes, gravity, world collision.
- ACES clips per channel: bright orange turns yellow, bright red turns orange. Keep colors saturated and HDR around 1.5 to 3. Check the tint in a capture, not in the material color.
- Smoke is alpha blended, never additive. If it reads as a dark disc against the floor, cut it or make it a warm afterglow.
- Lights: on the contact point, fast in, slow out. A light inside the body lights nothing.
- Ease every value; nothing pops. Feather every quad's alpha to zero before its edge.
- `useUnscaledTime` off on every layer, so hit-stop freezes them together. At most 3 screen-wide flashes per second.

### 3. Film the real thing
- Real gameplay scene, real lighting and Volume. A dark test box hides color and readability problems (a capsule in front of the contact hid the effect).
- Attach the candidate where the game spawns it: same parent and local pose as the shipped effect.
- Two temp cameras copied from `Camera.main` (URP data: `renderPostProcessing`, the volume mask): the gameplay camera's offset and angle, and a closer one on the same axis.
- Stepped clock: enter play mode and pause, then per call render both cameras to a RenderTexture, save PNGs, and `EditorApplication.Step()`. It runs about 0.02 s per step, and works while the editor is unfocused (a running player loop does not tick then). Run the calls with `scripts/run_cs.sh`.
- `scripts/film.sh <scene> <out dir> <frames> <go.cs>` does all of it, muted (user 12/18 「촬영 스크립트 계속 쓸 것 같으면 temp 말고 정식으로 승격시켜」). Only `go.cs` is per effect: place the subject, start the action (e.g. `player.TrySkillTwo(aim)`), set EditorPrefs `film.focus` to where the follow target stands, keep it out of the skill (it names project types). Film a combo in one run (about 150 frames for 3 s) and pick a few frames per hit with `strips.py --frames=`.
- Editor busy (another session uses it): copy `scripts/FilmTest.cs.txt` into a worktree's PlayMode test folder, fill `Go()`, run it hidden in batchmode (its header says how), delete it before commit. Same output layout as `film.sh`.
- Restart play mode for every film: a script recompile during play mode (another session saving a file) leaves components half reset and the action throws. Wait on `Application.isPlaying`, not `EditorApplication.isPlaying`, which turns true before play mode starts. Pass Windows paths to Unity (`pwd -W`); a Git Bash `/f/...` path lands under `F:\f\`.
- Never edit an asset while a film runs. Re-creating a material with `AssetDatabase.CreateAsset` over the same path breaks every reference to it: update colors in place.

### 4. Judge blind
- `scripts/strips.py` builds one strip per candidate (top row gameplay camera, bottom row close, 8 frames) under neutral letter ids, and writes the key next to it.
- Two fresh general-purpose subagents per round, in parallel. Each gets the strip paths, the game context (camera, where the attacker is, the color language), and the rubric: readability /10 (reads at gameplay distance, punchy timing, doesn't hide characters, right color meaning) and art /10 (painted vs procedural, light, spark motion, impact shape, color), plus the mark-down list above. Tell them to open no other files and to reply only in JSON: per-candidate scores, the biggest fault, the next change.
- Open every strip yourself (Read the PNG) and write down what you see, its faults, and the change you would make; when the judges have answered, open it again with their faults in hand before you decide or report. The judges are a second read that is not anchored on yours; a score or a worker's report is not a look, and the next step is your call (user 12/18 「너가 시키고 끝내지 말고, 결과물을 네가 좀 본 다음에 어떻게 할지 판단 좀 해봐」; `hooks/vfx-seen-stop.js`).
- Keep the lower judge's score. Judges drift ±1, so put the previous best in each round as a calibration strip.
- The next round's work list is the faults both judges name that you can also see in the strip, plus the ones you saw and they missed; drop a fault you cannot find in the frames and say so. Stop when a round gains nothing, and say what it would take, usually painted textures or a modelled hero element.

### 5. Measure
- Draw calls: `UnityEditor.UnityStats.drawCalls` and `setPassCalls` (Unity 6 has no `batches`). Manual `cam.Render()` is not counted, and ProfilerRecorder read 0 in a stepped, paused editor. Move `Camera.main` onto the shot and set the effect state, then `EditorApplication.QueuePlayerLoopUpdate()` and `InternalEditorUtility.RepaintAllViews()`. Wait about 1.5 s and read the stats in a second call. Diff with and without the effect.
- Particle counts per stepped frame, and a re-trigger at about 0.06 s. Code that replays with `Stop(StopEmittingAndClear)` + `Play` makes the previous sparks vanish in one frame.
- Static checks: system count, burst total, `maxParticles` sum, materials, realtime lights, `useUnscaledTime`.

### Report
Lead with the score table (version, both judges, lower kept, rubric named) and your own read of the strip in one or two lines, then the before/after strip sent inline, the measurements, the open faults in the judges' words, and what is not wired or committed.

## anim-fix

Files for this section: `plugins/dev/skills/anim-fix/scripts/` (paths below named scripts/ are there).

(user 12/17 「다음부터는 로컬로 뽑은 애니메이션이 어색할 때 너가 직접 수정하는걸 고려하도록 기반 마련해놔」, after 「너가 클립 직접 수정해서 좀 자연스럽게 못만드냐?」 on the skill 2 landing)

Where clips come from: asset-sourcing. This skill is what to do once a generated clip is on the table and something in it is wrong.

### Decide first: regenerate or hand-edit

Before another generation round, name what is wrong and pick per problem. Say the pick in one line before starting.

| Problem | Do |
| --- | --- |
| The whole motion is the wrong idea, or the wrong body part leads from the start | Regenerate (new key poses or a new source video) |
| One stretch does the wrong thing (a landing that is only a landing, a leg that tucks when it should stay up, a hand that should not touch the floor) | Hand-edit that stretch; leave the rest untouched |
| Jump height or fall is floaty or jittery | Hand-edit: redraw hips height as one curve (parabola up, accelerating fall, sink, rise) |
| Feet slide, sink, or pop while planted | Hand-edit: pin the foot with leg IK |
| A hit lands on the wrong time | Hand-edit: time warp, or move the contact frame |
| Arms or spine stop dead on impact | Hand-edit: let them lag (slerp from the pose before the impact into the next pose over several frames) |

Generation rounds cost minutes each and rarely fix one stretch without breaking another. Two rounds without the stretch improving means hand-edit.

### How

The motion is an npz from Kimodo: `local_rot_mats` (frames, 77 joints, 3, 3) and `root_positions` (hips). Axes: x = character's left, y = up, z = forward. 30 fps.

1. Work folder: `temp/kimodo/<job>` under the work root, with the source npz. Never edit a clip inside a repo by hand; rebuild it from the script so the fix can be rerun.
2. Write one fix script from `scripts/example_axe_landing.py` (the skill 2 landing: leg held up through the jump, axe kick down, lunge landing, step back to stance). Its shape:
   - frames before the edited stretch are copied as they are;
   - hips height and hips rotation come from a few keys (`PchipInterpolator`, slerp);
   - upper body: existing local rotations, or a slerp between two poses for lag;
   - limbs: `lib.ik_frame` to a world target per frame; a swinging leg is an angle-from-straight-down curve plus an extension curve, with the knee hint perpendicular on the bending side; planted feet get `lib.set_foot` and a fixed target (`lib.ank`, `lib.ank_ball`);
   - last stretch walks both feet back into `lib.stance()` so the clip ends in the idle pose;
   - it prints ankle slide over planted frames and writes a stick sheet (`lib.sheet`) to look at before any Unity run.
3. Bake and look on the game character (hidden Unity, a spare worktree, never the folder another job is using):
   ```
   export ANIM_WORK=F:/.../temp/kimodo/<job> ANIM_UNITY=F:/.../ProjectGilRpgClient-wt1
   export ANIM_HITS=0.25,0.65,1.25 ANIM_PINS="L:2-16,38-48;R:14-18,38-48" ANIM_GITCONFIG=<gitconfig with the gh helper>
   bash scripts/loop.sh <fix script> <source npz> <tag>
   python scripts/usheet.py <tag>_p2 <out png> [first sample] [last sample]
   ```
   `loop.sh` runs three passes: fix, `bake.sh` (BVH to FBX in Blender, humanoid bake, side and game-view captures at 60 Hz, `measure.txt`), `feedback.py` (cancels the humanoid root drift so an in-place clip stays in place, lifts feet that sink into the floor). The fix script must take `--fb <npz>` and apply `com_x`, `com_z`, `lift`, `liftL`, `liftR` as the example does. `ANIM_PINS` lists the frames where each foot is pinned.
4. Read the contact sheet yourself around every hit and every edited frame (half-frame steps). Check: the hit frame shows the contact, no single-frame pose jumps, planted feet do not slide (under 2 cm), lowest mesh point not under the floor (about -1 cm is the sole), root drift near 0, arm twist per frame under 50 degrees.
5. Install: copy `anim/<tag>_p2.anim` over the clip in the repo and set `m_Name` back to the clip's name. Run the clip's tests, then send the user the contact sheet of the edited stretch.

### Limits

- Hits already tuned in data (windup, clip impact time) stay where they are unless the user asks; shape the motion around them.
- Do not touch a clip another session owns.
- `S2cTool.cs` and `bake.sh` assume the project-gil player prefab and SOMA77 skeleton; another character needs its own bone map and prefab path there.
- Say in the report which stretch was hand-edited and which was left as generated.

## audio-gen

Files for this section: `plugins/dev/skills/audio-gen/scripts/` (paths below named scripts/ are there).

(user 11/27 「이걸로 오디오 생성하는 스킬 만들어」, 「효과음 만들어야하는거 이걸로 만들어보자」)

### When
- The user asks to make sound with AI or AudioGen. Any other sound need: asset-sourcing first.
- Weights are CC-BY-NC 4.0 (non-commercial). Output is a draft to listen to; it goes into the team repo only when the user says so for that sound, since asset-sourcing bars AI generators there.

### Setup
- AudioGen folder: project info PC. It holds `.venv` (Python 3.10), `weights/` (6.4 GB, fetched on the first run), output in `samples/`; all three are in its `.git/info/exclude`.
- Rebuilding it: clone facebookresearch/audiocraft; `uv venv .venv --python 3.10`; torch 2.1.0, torchaudio 2.1.0, torchvision 0.16.0 from the PyTorch cu121 index; `requirements.txt` with `av` unpinned (11.0.0 has no Windows wheel) and without `pesq`, `gradio`; then `transformers==4.44.2` (5.x needs torch 2.6); then `pip install --no-deps -e .`.
- Needs a 16 GB GPU (medium model).

### Run
- Write the sounds as a JSON list: `name` (sheet row number and short English), `seconds`, `prompt`. For the project's needed sounds, take the art sheet rows (project info) whose 상태 is 「없음」.
- Prompt: plain English naming the event, source, and material ("a heavy body falling and hitting a concrete floor"). No Korean, no game terms; one event per clip.
- Run in the background with the folder's python: `<folder>\.venv\Scripts\python.exe scripts/gen_sfx.py <list.json> <out dir> [variants, default 2]`. The model loads once; each file is peak-normalized to -1 dB.

### Check and report
- You cannot hear it. Check each file's length, peak, and loudness (ffmpeg, as in asset-sourcing); tone stays unchecked.
- Send the files to the user with a table (row, file, prompt) and say they need a listen; the user picks the variant or asks for a new prompt.
- Leave the art sheet 상태 as is while a draft stays out of the repo.
