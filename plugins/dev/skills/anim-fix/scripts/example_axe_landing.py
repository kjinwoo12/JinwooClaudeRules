"""Worked example (skill 2, 2026-12-17). Copy and rewrite the middle for a new clip.
Hand-authored back half of the triple kick: the kicking (left) leg stays up through the jump and comes down as an axe kick.
usage: polish.py <fixed npz> <out stem> [--fb <feedback npz>]
Frames 0-19 are untouched. From f20: smooth jump arc for the hips, left leg held high then swung down onto its heel at f38,
right foot lands behind on its ball, body sinks to f40, both feet step back into the stance by f47.
"""
import sys, math, numpy as np, torch
import os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from lib import *
from scipy.spatial.transform import Rotation as R
from scipy.interpolate import PchipInterpolator
from kimodo.exports.bvh import save_motion_bvh
from check_motion import arm_twists

args = sys.argv[1:]
d = np.load(args[0]); out = args[1]
L = d["local_rot_mats"].astype(float); root = d["root_positions"].astype(float)
N = len(L); G0, p0 = fk(L, root)
Ls, rs = stance(); Gs, ps = fk(Ls[None], rs[None]); Gs, ps = Gs[0], ps[0]
fb = np.load(args[args.index("--fb") + 1]) if "--fb" in args else None
zero = np.zeros(N)
LIFT, LIFTL, LIFTR = (fb["lift"], fb["liftL"], fb["liftR"]) if fb is not None else (zero, zero, zero)

T0, APEX, LAND, DEEP, UP = 20, 28, 38, 40, 47          # frames: first edited, top of the jump, heel strike, deepest, back in stance
LEFT_PLANT = np.array(ank(0.19, 0.55))                 # left heel comes down in front
RIGHT_PITCH, RIGHT_HEAD = 35.0, -30.0
RIGHT_PLANT = np.array(ank_ball(-0.22, -0.17, RIGHT_PITCH, RIGHT_HEAD))
LEFT_HEAD = 12.0
LEGS = set(subtree(I["LeftLeg"]) + subtree(I["RightLeg"]))
UPPER = [j for j in range(len(NAMES)) if j and j not in LEGS]


def smooth(a, b, f):
    s = min(1.0, max(0.0, (f - a) / (b - a)))
    return s * s * (3 - 2 * s)


def sl(A, B, w):
    ra = R.from_matrix(A)
    return (ra * R.from_rotvec((ra.inv() * R.from_matrix(B)).as_rotvec() * w)).as_matrix()


# hips height: parabola up to the apex, accelerating fall onto the heel, sink, rise
y_apex = 2.12
tail = PchipInterpolator([LAND, 39, DEEP, 41, 44, UP, N - 1], [0.66, 0.54, 0.48, 0.48, 0.78, rs[1], rs[1]])
def hips_y(f):
    if f <= APEX:
        return y_apex - (y_apex - root[T0, 1]) * ((APEX - f) / (APEX - T0)) ** 2
    if f <= LAND:
        return y_apex - (y_apex - 0.66) * ((f - APEX) / (LAND - APEX)) ** 2.2
    return float(tail(f))


# hips rotation: existing frames made more upright in the air, forward lean into the landing, stance at the end
def upright(f):
    return sl(G0[f, 0], yaw_mat(heading_of(G0[f, 0])), 0.5 * smooth(T0, 24, f))
Yimp = yaw_mat(heading_of(Gs[0]))
HK = [(34, upright(34)), (LAND, Yimp @ rx(18)), (DEEP, Yimp @ rx(30)), (41, Yimp @ rx(30)), (UP, Gs[0]), (N - 1, Gs[0])]
def hips_rot(f):
    if f <= 34:
        return upright(f)
    for (a, A), (b, B) in zip(HK, HK[1:]):
        if f <= b:
            return sl(A, B, (f - a) / (b - a) if b == LAND else smooth(a, b, f))


# left leg angle from straight down (deg, in the vertical plane of the kick) while it is in the air
hipL, footL = p0[T0, I["LeftLeg"]], p0[T0, I["LeftFoot"]]
v = footL - hipL; hd = unit(np.array([v[0], 0, v[2]]))
th0 = math.degrees(math.atan2(np.hypot(v[0], v[2]), -v[1])); leglen = np.linalg.norm(p0[T0, I["LeftShin"]] - hipL) + np.linalg.norm(footL - p0[T0, I["LeftShin"]])
theta = PchipInterpolator([T0, 25, 32, 34, 35, 36, 37, LAND], [th0, 150, 152, 148, 138, 116, 84, 56])
ext = PchipInterpolator([T0, 25, LAND], [np.linalg.norm(v) / leglen, 0.985, 0.985])
print("left leg at f%d: %.0f deg, heading of stance hips %.0f, kick dir %s" % (T0, th0, heading_of(Gs[0]), np.round(hd, 2)))

G = G0.copy(); root2 = root.copy()
for f in range(T0, N):
    src = min(f, 36)
    Lf = L[src].copy()
    for j in UPPER:
        if f >= 35:
            Lf[j] = sl(L[35, j], Ls[j], smooth(35, 42, f))
    Lf[0] = hips_rot(f)
    root2[f, 1] = hips_y(f)
    Gf, pf = fk(Lf[None], root2[f][None]); Gf, pf = Gf[0], pf[0]

    # left leg
    s = smooth(41, UP, f)
    if f < LAND:
        a = math.radians(float(theta(min(f, LAND))))
        air = pf[I["LeftLeg"]] + leglen * float(ext(f)) * (math.sin(a) * hd + np.array([0, -math.cos(a), 0]))
        w = smooth(36, LAND, f)
        tgt = air * (1 - w) + LEFT_PLANT * w
        hint = math.cos(a) * hd + np.array([0, math.sin(a), 0])
        ik_frame(Gf, pf, "LeftLeg", tgt, hint=hint, keep_end=False)
        shin, foot = I["LeftShin"], I["LeftFoot"]
        Gf[foot] = Gf[shin] @ L[T0, foot]
        for j in subtree(foot)[1:]:
            Gf[j] = Gf[PAR[j]] @ L[T0, j]
        flat = Gf.copy(); set_foot(flat, "LeftLeg", 0.0, LEFT_HEAD)
        for j in subtree(foot):
            Gf[j] = sl(Gf[j], flat[j], smooth(36, LAND, f))
    else:
        tgt = LEFT_PLANT * (1 - s) + ps[I["LeftFoot"]] * s + np.array([0, 0.06 * math.sin(math.pi * s) + LIFTL[f], 0])
        ik_frame(Gf, pf, "LeftLeg", tgt, hint=np.array([0.2, 1.0, 0.4]))
        flat = Gf.copy(); set_foot(flat, "LeftLeg", 0.0, LEFT_HEAD)
        for j in subtree(I["LeftFoot"]):
            Gf[j] = sl(flat[j], Gs[j], s)

    # right leg: tucked as generated, reaches down behind for the landing
    if f >= 31:
        rel = p0[src, I["RightFoot"]] - root[src]
        w = smooth(30, LAND, f)
        plant = RIGHT_PLANT * (1 - s) + ps[I["RightFoot"]] * s + np.array([0, 0.025 * math.sin(math.pi * s) + (LIFTR[f] if f >= LAND else 0), 0])
        ik_frame(Gf, pf, "RightLeg", (root2[f] + rel) * (1 - w) + plant * w, hint=np.array([-0.4, 0.2, 1.0]) if f >= 36 else None)
        ball = Gf.copy(); set_foot(ball, "RightLeg", RIGHT_PITCH, RIGHT_HEAD)
        for j in subtree(I["RightFoot"]):
            Gf[j] = sl(sl(Gf[j], ball[j], w), Gs[j], s)
    G[f] = Gf

L2 = locals_from_globals(G)
G, pj = fk(L2, root2)
low = pj[:, [I[n] for n in FEETJ], 1].min(1)
need = np.maximum(0.0, 0.015 - low); need[:T0] = 0
if need.max() > 0:
    print("floor lift max %.3f at f%d" % (need.max(), need.argmax()))
if fb is not None:
    root2[T0:, 0] -= fb["com_x"][T0:] * np.array([smooth(T0, T0 + 3, f) for f in range(T0, N)])
    root2[T0:, 2] -= fb["com_z"][T0:] * np.array([smooth(T0, T0 + 3, f) for f in range(T0, N)])
root2[:, 1] += need + LIFT
G, pj = fk(L2, root2)

np.savez(out + ".npz", local_rot_mats=L2.astype(np.float32), global_rot_mats=G.astype(np.float32),
         posed_joints=pj.astype(np.float32), root_positions=root2.astype(np.float32))
save_motion_bvh(out + ".bvh", torch.tensor(L2, dtype=torch.float32), torch.tensor(root2, dtype=torch.float32), skeleton=SK, fps=30.0, standard_tpose=True)
tw = arm_twists(G, list(range(N)), NAMES, 0); worst = max(tw, key=lambda t: t[3])
print("lowest foot joint %.3f | max arm twist/frame %.0f (%s f%d)" % (pj[:, [I[n] for n in FEETJ], 1].min(), worst[3], worst[2], worst[0]))
print("hips y", " ".join("%.2f" % v for v in root2[18:, 1]))
print("L foot y", " ".join("%.2f" % v for v in pj[18:, I["LeftFoot"], 1]))
print("L foot z", " ".join("%.2f" % v for v in pj[18:, I["LeftFoot"], 2]))
for leg, a, b in (("LeftLeg", LAND, 41), ("RightLeg", LAND, 41)):
    p = pj[a:b + 1, I[CHAIN[leg][1]]]
    print("  %s ankle slide f%d-%d: %.3f m" % (leg, a, b, np.linalg.norm(p.max(0) - p.min(0))))
sheet(pj[18:], list(range(18, N)), out + "_sticks.png", cols=11, cell=170, marks=(19, 20, 37, 38))
