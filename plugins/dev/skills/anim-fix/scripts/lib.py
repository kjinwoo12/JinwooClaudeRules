"""Helpers for hand fixes on a generated SOMA77 motion: planted-limb key poses, 2-bone IK on SOMA77 motions, stick previews.
Coordinates are Kimodo's: x = character's left, y = up, z = forward (Unity x is mirrored).
"""
import json, math, sys
import numpy as np, torch
import os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from keypose import pose, yaw_mat, unit, SK, NAMES, PAR
from kimodo.geometry import axis_angle_to_matrix, matrix_to_axis_angle

NAMES = list(NAMES)
I = {n: i for i, n in enumerate(NAMES)}
CHAIN = {"LeftLeg": ("LeftShin", "LeftFoot"), "RightLeg": ("RightShin", "RightFoot"),
         "LeftArm": ("LeftForeArm", "LeftHand"), "RightArm": ("RightForeArm", "RightHand")}
FEETJ = ["LeftFoot", "LeftToeBase", "LeftToeEnd", "RightFoot", "RightToeBase", "RightToeEnd"]
CHILDREN = [[j for j, p in enumerate(PAR) if p == i] for i in range(len(PAR))]


def fk(L, root):
    g, pj, _ = SK.fk(torch.as_tensor(L, dtype=torch.float32), torch.as_tensor(root, dtype=torch.float32))
    return g.numpy().astype(float), pj.numpy().astype(float)


def locals_from_globals(G):
    L = np.empty_like(G)
    for j, p in enumerate(PAR):
        L[..., j, :, :] = G[..., j, :, :] if p < 0 else np.swapaxes(G[..., p, :, :], -1, -2) @ G[..., j, :, :]
    return L


def stance():
    c = json.load(open(os.path.join(HERE, "stance_k11.json")))[0]
    i = c["frame_indices"].index(47)
    L = axis_angle_to_matrix(torch.tensor(c["local_joints_rot"][i])).numpy().astype(float)
    return L, np.array([0.0, c["root_positions"][i][1], 0.0])


def two_bone(h, t, l1, l2, hint):
    d = t - h
    dist = min(np.linalg.norm(d), (l1 + l2) * 0.999)
    dh = unit(d)
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    hgt = math.sqrt(max(l1 * l1 - a * a, 1e-8))
    perp = unit(hint - np.dot(hint, dh) * dh)
    knee = h + a * dh + hgt * perp
    return knee - h, (h + dist * dh) - knee


def rot_between(a, b):
    a, b = unit(a), unit(b)
    v = np.cross(a, b); s = np.linalg.norm(v); c = float(np.dot(a, b))
    if s < 1e-8:
        return np.eye(3)
    k = v / s
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


def subtree(j):
    out, st = [], [j]
    while st:
        k = st.pop(); out.append(k); st.extend(CHILDREN[k])
    return out


def ik_frame(G, pj, root_name, target, hint=None, keep_end=True):
    """Edit global rotations of one frame (in place) so the limb end joint reaches target. Returns nothing; refk after."""
    mid, end = CHAIN[root_name]
    a, b, c = I[root_name], I[mid], I[end]
    h = pj[a]
    l1, l2 = np.linalg.norm(pj[b] - pj[a]), np.linalg.norm(pj[c] - pj[b])
    if hint is None:
        d = unit(pj[c] - pj[a]); k = pj[b] - pj[a]
        hint = k - np.dot(k, d) * d
        if np.linalg.norm(hint) < 1e-4:
            hint = G[a][:, 2]
    u, l = two_bone(h, np.asarray(target, float), l1, l2, np.asarray(hint, float))
    Ru = rot_between(pj[b] - pj[a], u)
    Rl = rot_between(Ru @ (pj[c] - pj[b]), l)
    end_sub = subtree(c)
    keep = {j: G[j].copy() for j in end_sub}
    for j in subtree(a):
        G[j] = Ru @ G[j]
    for j in subtree(b):
        G[j] = Rl @ G[j]
    if keep_end:
        for j in end_sub:
            G[j] = keep[j]


def key(spec):
    """spec as keypose.pose plus: plant {limb: (world xyz of the end joint)}, hint {limb: world knee/elbow dir},
    ground: lift/drop the root so the lowest foot joint is at this height, flat: [leg names whose foot lies flat]."""
    spec = dict(spec); spec["limbs"] = dict(spec["limbs"]); spec["feet"] = dict(spec.get("feet", {}))
    spec["root"] = list(spec["root"])
    Y = yaw_mat(spec.get("yaw", 0))
    for it in range(3):
        L, root = pose(spec)
        G, pj = fk(L.numpy()[None], root.numpy()[None]); G, pj = G[0], pj[0]
        for limb, tgt in spec.get("plant", {}).items():
            mid, end = CHAIN[limb]
            l1 = np.linalg.norm(pj[I[mid]] - pj[I[limb]]); l2 = np.linalg.norm(pj[I[end]] - pj[I[mid]])
            hint = np.asarray(spec.get("hint", {}).get(limb, Y @ np.array([0, 0, 1.0])), float)
            u, l = two_bone(pj[I[limb]], np.asarray(tgt, float), l1, l2, hint)
            spec["limbs"][limb] = (Y.T @ u, Y.T @ l)
        if "ground" in spec:
            L, root = pose(spec)
            _, pj = fk(L.numpy()[None], root.numpy()[None])
            low = pj[0][[I[n] for n in FEETJ], 1].min()
            spec["root"][1] += spec["ground"] - low
            if "plant" not in spec:
                break
        elif "plant" not in spec:
            break
    L, root = pose(spec)
    L, root = L.numpy().astype(float), root.numpy().astype(float)
    if spec.get("foot"):
        G, pj = fk(L[None], root[None]); G = G[0]
        for leg, (pitch, heading) in spec["foot"].items():
            set_foot(G, leg, pitch, heading)
        L = locals_from_globals(G)
    return L, root


def rx(deg):
    a = math.radians(deg)
    return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])


def heading_of(R):
    z = R[:, 2]
    return math.degrees(math.atan2(z[0], z[2]))


def set_foot(G, leg, pitch, heading=None):
    """Planted foot: heel raised by pitch degrees about the ball, toes flat on the floor."""
    f = I[CHAIN[leg][1]]
    if heading is None:
        heading = heading_of(G[f])
    Y = yaw_mat(heading)
    G[f] = Y @ rx(pitch)
    for j in subtree(f)[1:]:
        G[j] = Y


PAD = 0.0  # the game mesh sole sits about this far under the SOMA foot joints once retargeted


def ank(x, z, pitch=0.0):
    """Ankle position of a planted foot whose toe base rests on the floor (joints 1.5 cm above y = 0)."""
    a = math.radians(pitch)
    return (x, 0.031 + PAD + 0.051 * math.cos(a) + 0.132 * math.sin(a), z)


# ---------- stick previews ----------
SEGS = [("Hips", "Spine1", "C"), ("Spine1", "Spine2", "C"), ("Spine2", "Chest", "C"), ("Chest", "Neck1", "C"), ("Neck1", "Head", "C"), ("Head", "HeadEnd", "C"),
        ("Chest", "LeftArm", "L"), ("LeftArm", "LeftForeArm", "L"), ("LeftForeArm", "LeftHand", "L"),
        ("Chest", "RightArm", "R"), ("RightArm", "RightForeArm", "R"), ("RightForeArm", "RightHand", "R"),
        ("Hips", "LeftLeg", "L"), ("LeftLeg", "LeftShin", "L"), ("LeftShin", "LeftFoot", "L"), ("LeftFoot", "LeftToeEnd", "L"),
        ("Hips", "RightLeg", "R"), ("RightLeg", "RightShin", "R"), ("RightShin", "RightFoot", "R"), ("RightFoot", "RightToeEnd", "R")]
COL = {"C": (60, 60, 60), "L": (215, 70, 60), "R": (50, 100, 220)}


def sheet(pj, labels, path, cols=8, cell=200, ymax=2.9, marks=()):
    """pj (N, J, 3). Each cell: side view (camera at the character's right: +z to the right) on top, front view, top view."""
    from PIL import Image, ImageDraw
    n = len(pj); rows = (n + cols - 1) // cols
    sc = cell / ymax; ch = int(cell * 2.45)
    img = Image.new("RGB", (cols * cell, rows * ch), (235, 238, 242)); d = ImageDraw.Draw(img)
    for k in range(n):
        ox, oy = (k % cols) * cell, (k // cols) * ch
        views = [(lambda p: (ox + cell / 2 + p[2] * sc, oy + cell - 6 - p[1] * sc)),       # side
                 (lambda p: (ox + cell / 2 - p[0] * sc, oy + 2 * cell - 6 - p[1] * sc)),   # front (seen from +z, its left on our left... mirrored)
                 (lambda p: (ox + cell / 2 + p[2] * sc, oy + 2.22 * cell + p[0] * sc))]    # top: z right, x(left) down
        d.line([ox, oy + cell - 6, ox + cell, oy + cell - 6], fill=(150, 150, 150))
        d.line([ox, oy + 2 * cell - 6, ox + cell, oy + 2 * cell - 6], fill=(150, 150, 150))
        d.line([ox + cell / 2, oy + 2.0 * cell, ox + cell / 2, oy + ch], fill=(200, 200, 200))
        d.line([ox, oy + 2.22 * cell, ox + cell, oy + 2.22 * cell], fill=(200, 200, 200))
        for v in views:
            for a, b, s in sorted(SEGS, key=lambda s: s[2] != "C"):
                d.line([v(pj[k][I[a]]), v(pj[k][I[b]])], fill=COL[s], width=3)
            hx, hy = v(pj[k][I["Head"]]); d.ellipse([hx - 4, hy - 4, hx + 4, hy + 4], fill=(60, 60, 60))
        d.rectangle([ox, oy, ox + cell - 1, oy + ch - 1], outline=(255, 60, 60) if labels[k] in marks else (255, 255, 255), width=2 if labels[k] in marks else 1)
        d.text((ox + 4, oy + 3), str(labels[k]), fill=(0, 0, 0))
    img.save(path)


def ank_ball(bx, bz, pitch=0.0, heading=0.0):
    """Ankle position of a foot whose ball (toe base) stays at (bx, bz) on the floor while the heel lifts and pivots."""
    v = yaw_mat(heading) @ rx(pitch) @ np.array([0, -0.051, 0.132])
    return (bx - v[0], 0.031 + PAD - v[1], bz - v[2])
