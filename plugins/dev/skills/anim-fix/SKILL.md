---
name: "anim-fix"
description: "A locally generated animation clip (Kimodo key poses, GEM-X video capture) looks awkward, floaty, or does the wrong thing in one stretch: decide between regenerating and hand-editing the motion yourself, then edit it with the IK and curve tools in scripts/ and check it on the game character. Use whenever a generated clip is judged, before another generation round, and whenever the user says a clip looks unnatural."
---

# Fixing a generated clip by hand

(user 12/17 「다음부터는 로컬로 뽑은 애니메이션이 어색할 때 너가 직접 수정하는걸 고려하도록 기반 마련해놔」, after 「너가 클립 직접 수정해서 좀 자연스럽게 못만드냐?」 on the skill 2 landing)

Where clips come from: asset-sourcing. This skill is what to do once a generated clip is on the table and something in it is wrong.

## Decide first: regenerate or hand-edit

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

## How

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

## Limits

- Hits already tuned in data (windup, clip impact time) stay where they are unless the user asks; shape the motion around them.
- Do not touch a clip another session owns.
- `S2cTool.cs` and `bake.sh` assume the project-gil player prefab and SOMA77 skeleton; another character needs its own bone map and prefab path there.
- Say in the report which stretch was hand-edited and which was left as generated.
