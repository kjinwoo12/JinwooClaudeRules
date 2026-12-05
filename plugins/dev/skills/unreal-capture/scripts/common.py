import unreal
ues = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)

def cam(x, y, z, pitch, yaw):
    ues.set_level_viewport_camera_info(unreal.Vector(x, y, z), unreal.Rotator(roll=0, pitch=pitch, yaw=yaw))

def spawn(cls, x=0, y=0, z=0, pitch=0, yaw=0, roll=0, label=None):
    a = eas.spawn_actor_from_class(cls, unreal.Vector(x, y, z), unreal.Rotator(roll=roll, pitch=pitch, yaw=yaw))
    if label: a.set_actor_label(label)
    return a

def mesh(path, x=0, y=0, z=0, yaw=0, sx=1, sy=1, sz=1, label=None):
    a = eas.spawn_actor_from_object(unreal.load_asset(path), unreal.Vector(x, y, z), unreal.Rotator(roll=0, pitch=0, yaw=yaw))
    a.set_actor_scale3d(unreal.Vector(sx, sy, sz))
    if label: a.set_actor_label(label)
    return a

def by_label(label):
    for a in eas.get_all_level_actors():
        if a.get_actor_label() == label: return a

def select(*actors):
    eas.set_selected_level_actors(list(actors))
