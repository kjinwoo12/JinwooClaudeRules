import bpy, sys, glob, os

src_dir, out_dir = sys.argv[sys.argv.index("--") + 1:][:2]
os.makedirs(out_dir, exist_ok=True)
for path in sorted(glob.glob(os.path.join(src_dir, "*.bvh"))):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_anim.bvh(filepath=path, global_scale=0.01, update_scene_fps=True, update_scene_duration=True)
    arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
    arm.name = "Kimodo"
    a, b = arm.animation_data.action.frame_range
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = int(a), int(b)
    out = os.path.join(out_dir, os.path.splitext(os.path.basename(path))[0] + ".fbx")
    bpy.ops.export_scene.fbx(filepath=out, use_selection=False, object_types={"ARMATURE"}, add_leaf_bones=False,
                             bake_anim=True, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False,
                             bake_anim_simplify_factor=0.0, armature_nodetype="NULL", apply_unit_scale=True)
    print("WROTE", out)
