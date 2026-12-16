"""Stick-figure key poses -> Kimodo SOMA77 fullbody constraints + preview BVH.

Body frame: x = character's left, y = up, z = forward. yaw (deg) turns the body about +Y.
Directions are body-frame vectors; they need not be unit length.
"""
import json, math, sys
import numpy as np, torch
from kimodo.skeleton import SOMASkeleton77
from kimodo.geometry import matrix_to_axis_angle
from kimodo.exports.bvh import save_motion_bvh

SK = SOMASkeleton77()
IDX = SK.bone_index
PAR = SK.joint_parents.tolist()
NAMES = SK.bone_order_names


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def yaw_mat(deg):
    a = math.radians(deg)
    return np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])


def frame(up, fwd):
    y = unit(up)
    z = unit(np.asarray(fwd, float) - np.dot(fwd, y) * y)
    x = np.cross(y, z)
    return np.stack([x, y, z], axis=1)


def slerp(a, b, t):
    from scipy.spatial.transform import Rotation as R, Slerp
    return Slerp([0, 1], R.from_matrix([a, b]))(t).as_matrix()


def basis(d, n):
    d = unit(d); n = unit(n - np.dot(n, d) * d)
    return np.stack([d, n, np.cross(d, n)], axis=1)


# rest direction of the upper segment and the natural bend axis, body frame
LIMBS = {
    "LeftArm": ("LeftForeArm", "LeftHand", (1, 0, 0), (0, -1, 0)),
    "RightArm": ("RightForeArm", "RightHand", (-1, 0, 0), (0, 1, 0)),
    "LeftLeg": ("LeftShin", "LeftFoot", (0, -1, 0), (1, 0, 0)),
    "RightLeg": ("RightShin", "RightFoot", (0, -1, 0), (1, 0, 0)),
}


def pose(p):
    """p: root, yaw, pelvis (up, fwd), chest (up, fwd), head_pitch, limbs {name: (upper, lower[, hint])}, feet {name: pitch}."""
    Y = yaw_mat(p.get("yaw", 0))
    G = [None] * len(NAMES)
    pel = p.get("pelvis", ((0, 1, 0), (0, 0, 1)))
    ch = p.get("chest", pel)
    Rh, Rc = Y @ frame(*pel), Y @ frame(*ch)
    hp = math.radians(p.get("head_pitch", 0))
    Rhead = Rc @ yaw_mat(p.get("head_yaw", 0)) @ np.array([[1, 0, 0], [0, math.cos(hp), -math.sin(hp)], [0, math.sin(hp), math.cos(hp)]])
    fixed = {"Hips": Rh, "Spine1": slerp(Rh, Rc, 1 / 3), "Spine2": slerp(Rh, Rc, 2 / 3), "Chest": Rc,
             "Neck1": Rc, "Neck2": Rhead, "Head": Rhead}
    for root, (mid, end, u0, n0) in LIMBS.items():
        spec = p["limbs"].get(root)
        if spec is None:
            continue
        u, l = Y @ unit(spec[0]), Y @ unit(spec[1])
        n = np.cross(u, l)
        if np.linalg.norm(n) < 0.05:
            n = Y @ np.asarray(spec[2] if len(spec) > 2 else n0, float)
        B0 = basis(u0, np.asarray(n0, float))
        fixed[root] = basis(u, n) @ B0.T
        fixed[mid] = basis(l, n) @ B0.T
        foot = end if root.endswith("Leg") else None
        if foot:
            a = math.radians(p.get("feet", {}).get(root, 0))
            ax = unit(n)
            K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
            fixed[foot] = (np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K) @ fixed[mid]
    for j, name in enumerate(NAMES):
        G[j] = fixed.get(name, G[PAR[j]] if PAR[j] >= 0 else np.eye(3))
    L = np.stack([G[j] if PAR[j] < 0 else G[PAR[j]].T @ G[j] for j in range(len(NAMES))])
    return torch.tensor(L, dtype=torch.float32), torch.tensor(p["root"], dtype=torch.float32)


def build(keys, root_path, out_json, out_bvh, hold=6):
    rots, roots = zip(*(pose(k) for k in keys))
    rots, roots = torch.stack(rots), torch.stack(roots)
    cons = [{"type": "fullbody", "frame_indices": [k["frame"] for k in keys],
             "local_joints_rot": matrix_to_axis_angle(rots).tolist(), "root_positions": roots.tolist()},
            {"type": "root2d", "frame_indices": [f for f, _ in root_path], "smooth_root_2d": [xz for _, xz in root_path]}]
    json.dump(cons, open(out_json, "w"))
    save_motion_bvh(out_bvh, rots.repeat_interleave(hold, 0), roots.repeat_interleave(hold, 0), skeleton=SK, fps=30.0,
                    standard_tpose=False)
    g, pj, _ = SK.fk(rots, roots)
    return pj
