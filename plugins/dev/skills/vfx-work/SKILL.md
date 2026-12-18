---
name: "vfx-work"
description: "Making or changing any game VFX in Unity (ground cracks, impact rings, dust, smoke, sparks, flashes, range marks): plan layers sized from the hit shape, AI textures with the local image models, mesh particles draped on uneven ground, floor-keeping normal shading, erosion smoke, tests, and captures. Use whenever a skill, attack, hit, or landing needs an effect, even if the ask only says it looks wrong."
---

# VFX work

(user 12/6 「vfx 만들었던 경험을 다른 vfx 만들 때 활용할 수 있도록 스킬로 만들자」)

Where textures come from: asset-sourcing. References, start/middle/end captures, and who writes shaders: unity-work 「Look and sound」. Scene or prefab changed: play-check. Scoring and polishing a built effect (blind judges, checklist, draw calls): vfx-review. This skill is how to build the effect itself.

## Plan
- Split the effect into layers (ground mark, dust, sparks, flash) and give each its own particle system, material, and test.
- Before building, decide per layer whether it is 2D (a billboard or a texture on a flat quad) or 3D (a mesh with real shape: swept trail, draped ground mesh, mesh chips, rings lying on the ground), and show the user that table first (user 12/15 「이펙트 만들 땐 2D로 해야하는지 3D로 해야하는지 먼저 검토부터 하고 만들자」). Anything with a direction or plane in the world (weapon and kick trails, ground marks, shock rings, beams) is 3D so it reads from any camera angle; point bursts with no orientation (sparks, embers, dust puffs) are many small 2D billboard particles. Never one camera-facing picture card (flash, impact burst, comic hit star): it reads as a cartoon sticker (user 12/18 「병신 유아 만화 톰과제리 그림」); a flash is a short HDR core of small particles, a light, and bloom.
- Quality bar: the user's reference https://youtu.be/TMajNO4CqG0 (realtime VFX showreel: thin hot mesh slashes with eroding edges, dense stretched sparks, fire and smoke from simulations baked to texture sheets with motion vectors). Judge against its frames, not only against our previous version.
- Size every layer from the gameplay hit shape (radius, arc), never by eye: the player reads the effect as the range. The judgment may stay an exact circle while the visible edge is irregular.
- Visuals listen to the logic's cues and never change logic state (unity-work 「Code」).
- Never change the global render pipeline (renderer features, depth texture, decal feature) for one effect; it changes every scene. If an effect truly needs one, ask with a decision card. The default URP renderer here has no depth texture, so no depth decals or soft particles.

## Textures (local image models, project info)
- AI images are only noise and mask sources a shader scrolls, erodes, or multiplies (user 12/18 choice 「AI는 노이즈 소스만」); never the picture the player sees as the effect.
- One texture per image. Grid flipbooks from the model fail (cells don't line up or animate); animate in the particle system or shader instead.
- klein for exact shapes (rings, arcs, cracks) and for editing from a reference image; with the user's reference image it came out closest. Z-Image for painterly fire, smoke, flash; its cracks came out too deep, like funnels.
- Prompt for the shape on a plain black (or flat floor-colored) background, then convert. The scripts live in this skill's `scripts/`, one usage line at each file's top: `gen.py` (generate), `fx.py` (add: additive color; alpha: alpha from the min channel so colored glow doesn't turn opaque; diff: decal alpha from the difference to the corner floor color), `noise.py` (tiling erosion noise), `normal.py` (normal map from a drawing on a flat floor), `spark.py` (streak), `atlas.py` (2x2 sheet). Run them with the image models folder's python; `gen.py` loads `model/` next to itself, so run the copy in that folder. Change a script there: copy it back here and push.
- Measure where the texture's visible edge or line sits (`fx.py` prints the ring peak radius; otherwise measure the alpha or relief edge as a fraction of the half width) and keep it as a serialized field (e.g. `edgeRadius`). Size = hit radius × 2 / edgeRadius, so the drawn edge lands on the hit edge.
- Send the user a contact sheet of candidates before wiring (PIL, English labels only: no Korean font).

## Ground effects
- Mesh render mode particles (Quad or a built mesh), flat on the ground. Billboards are capped by Max Particle Size on screen and shrink when the camera is close.
- A flat quad clips into ramps and floats over steps. Build a grid mesh and drape each vertex with a downward raycast from a little above: ignore triggers, CharacterControllers, and the caster's own colliders (it snapped onto the player's capsule), keep the nearest hit, lift a few cm along the normal. With rotation 0 and size 1 a mesh particle's world vertex = particle position + mesh vertex, so build vertices relative to the effect center.
- Randomize the look by spinning the UVs around the center, not the mesh, so the footprint size test stays simple.
- A shared draped mesh is rebuilt per hit: clear the old particle first, or it jumps to the new ground. Destroy the built mesh in OnDestroy.
- Set tangents on the built mesh when a normal map is used, and add the Tangent vertex stream.

## Keep the floor (normal shading)
- A colored decal replaces the floor and shows a hard edge. To make cracks rise out of the existing floor, shade it: a normal map drawn from the crack image, a multiply blend (`Blend DstColor SrcColor`, output shade × 0.5, so 0.5 leaves the floor as is), lit by the main light, with cavity darkening from how far the normal tilts from up. Vertex alpha scales the strength so the effect fades out over its lifetime.
- A hard disc edge comes from a tone step in the source image, not from the shader: keep only fine detail (high-pass), erase drawn outer ring lines, and fade the relief out toward a noise-wobbled radius (`normal.py`).
- Multiply shading cannot show on near-black floors. Check in a scene with a bright, textured floor (project info).

## Smoke and dust (erosion)
- Fade puffs by eating them away, not by lowering alpha: `alpha = smoothstep(e, e + soft, smoke.a × lerp(1, noise, strength)) × smoke.a`, with `e = 1 - vertex alpha`. Color over lifetime alpha then drives the erosion, start color alpha stays 1, and the material color carries the opacity.
- Offset the noise per particle with the StableRandomXY custom vertex stream; streams pack in list order, so after UV it lands in `TEXCOORD0.zw`.
- The project's working particle shaders: project info.

## Tests (TDD, before the implementation)
- Footprint: rendered size (mesh bounds × start size) lies within [hit diameter, 1.3 × hit diameter].
- Wiring: each layer's material shader name, the custom vertex streams it needs, start alpha 1 for erosion layers.
- Ground: in a real scene with a ramp, every draped vertex lies within a few cm above the nearest ground below it (ignoring CharacterControllers).
- Re-trigger: a second hit doesn't move the first mark.

## Look check
- Capture with a temporary PlayMode test that loads the gameplay scene, teleports the player (`Physics.SyncTransforms` after), starts the action directly, and writes PNGs at the start, middle, and end to a folder from an env var. No `WaitForEndOfFrame` in batchmode; render the camera to a RenderTexture.
- Capture on a slope and on flat ground, with the bright floor. Zoom crops for edges.
- Open the captures yourself before reporting or planning the next change, also when a subagent built or filmed the effect (vfx-review 「Judge blind」).
- Delete the temporary capture tests and editor wiring scripts before commit; the code-rule tests flag their literals.
- PR: candidates sheet, before/after captures, measured edge radius, and every tuning value left open (strength, reach, edge wobble) under the open-design-values heading.
