"""Checks for SOMA77 motions: feet under the floor, upper-arm twist flips.
usage: check_motion.py <npz> [<npz> ...]   prints PASS/FAIL per file
"""
import sys
import numpy as np
from scipy.spatial.transform import Rotation as R

FEET = ["LeftFoot", "LeftToeBase", "LeftToeEnd", "RightFoot", "RightToeBase", "RightToeEnd"]
ARMS = {"LeftArm": (1, 0, 0), "RightArm": (-1, 0, 0)}  # bone axis in the joint's local frame (rest pose)
FLOOR = -0.03     # m, lowest foot joint allowed
FRAME_TWIST = 50  # deg per frame; normal fast moves stay under ~42, a roll flip jumps to ~70
KEY_TWIST = 120   # deg between neighbouring keys; a wrong-way elbow bend flips the arm ~180


def arm_twists(global_rots, labels, names, limit):
    """(a, b, arm, deg) where an upper arm rolls about its own axis more than limit degrees between neighbours."""
    out = []
    for arm, axis in ARMS.items():
        g = R.from_matrix(np.asarray(global_rots)[:, names.index(arm)])
        for i in range(len(labels) - 1):
            q = (g[i].inv() * g[i + 1]).as_quat()  # x, y, z, w in the arm's own frame
            twist = np.degrees(2 * np.arctan2(abs(np.dot(q[:3], axis)), abs(q[3])))
            if twist > limit:
                out.append((labels[i], labels[i + 1], arm, twist))
    return out


def low_feet(posed, names):
    y = np.asarray(posed)[:, [names.index(n) for n in FEET], 1].min(1)
    return [(i, v) for i, v in enumerate(y) if v < FLOOR]


if __name__ == "__main__":
    from kimodo.skeleton import SOMASkeleton77
    names = list(SOMASkeleton77().bone_order_names)
    bad = 0
    for f in sys.argv[1:]:
        d = np.load(f)
        under = low_feet(d["posed_joints"], names)
        twists = arm_twists(d["global_rot_mats"], list(range(len(d["global_rot_mats"]))), names, FRAME_TWIST)
        msg = []
        if under:
            msg.append(f"feet under floor at {len(under)} frames, lowest {min(v for _, v in under) * 100:.0f} cm")
        if twists:
            a, b, arm, deg = max(twists, key=lambda t: t[3])
            msg.append(f"{arm} rolls {deg:.0f} deg between frames {a} and {b}")
        bad += bool(msg)
        print(f, "FAIL " + "; ".join(msg) if msg else "PASS")
    sys.exit(1 if bad else 0)
