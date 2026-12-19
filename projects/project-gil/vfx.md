# Project Gil: VFX facts

Read from vfx-work and vfx-review; not loaded every session.

- VFX references in the team repo (vfx-work): particle shaders `Assets/Gil/Art/CombatFlow/Effects/ParticleErosion.shader` and `ParticleNormalShade.shader`; a draped ground mark with its tests: `LeapSlamEffects.cs` with `LeapSlamEffectsSceneTests` and `LeapSlamEffectsWiringTests`. Look checks: BossHall_Gameplay (bright concrete floor, object "Ramp"); ActionGallery's floor is near-black and hides multiply shading.
- VFX color language (vfx-review): red = boss and enemy danger (`BossBeamAdditive` HDR 4, 0.35, 0.25), cool white = ordinary block (`GuardBlockEffect`), gold = player success (parry), sky blue = telegraphs (`FistWarning`); there is no purple attack: a roll-only attack has a red floor. BossHall_Volume: ACES, Bloom 0.6 threshold 1. Guard and parry effects are children of the Player at local (0, 0.3, 0.6) facing the attacker, replayed by `GuardImpactEffects` with `Stop(StopEmittingAndClear)` + `Play`. The gold parry effect (#640, 11/20 blind vs 5 before): its layers and materials live in `ParryEffect.prefab` and `Assets/Gil/Art/CombatFlow/Effects/Parry/`.
