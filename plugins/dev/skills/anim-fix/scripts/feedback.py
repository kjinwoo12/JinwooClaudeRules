"""Unity capture -> corrections for the next fix pass. usage: feedback.py <unity name> <prev fb npz | none> <out fb npz>
com_x/com_z: humanoid root drift to cancel; liftL/liftR: raise a pinned foot's ankle target; lift: raise the whole body."""
import sys, numpy as np
import os

def _ranges(s):
    return [tuple(map(int, r.split("-"))) for r in s.split(",") if r]
PINS = {k: _ranges(v) for k, v in (p.split(":") for p in os.environ.get("ANIM_PINS", "L:;R:").split(";"))}
def pinned(leg, f):
    """Frames where the hand fix pins this foot with IK. ANIM_PINS example: L:2-16,38-48;R:14-18,38-48"""
    return any(a <= f <= b for a, b in PINS[leg[0]])
from scipy.ndimage import maximum_filter1d, uniform_filter1d
D = os.path.join(os.environ["ANIM_WORK"], "unity", sys.argv[1])
rows = [l.split() for l in open(os.path.join(D, "measure.txt")) if l.strip()]
rp = np.array([list(map(float, r[3].split(","))) for r in rows])
ft = np.array([list(map(float, l.split()[1:])) for l in open(os.path.join(D, "feet.txt")) if l.strip()])   # minL minR minOther at 60 Hz
def per30(m):  # each 30 fps frame also covers the half frames around it
    return np.minimum.reduce([m[::2], np.r_[m[1::2], 9], np.r_[9, m[1::2]]])
def soft(need):
    return np.maximum(need, uniform_filter1d(maximum_filter1d(need, 3), 3))
n = len(rows) // 2 + 1
need = [np.maximum(0.0, -0.004 - per30(ft[:, i])) / 1.05 for i in range(3)]
pl = np.array([pinned("LeftLeg", f) for f in range(n)]); pr = np.array([pinned("RightLeg", f) for f in range(n)])
liftL, liftR = soft(need[0] * pl), soft(need[1] * pr)
lift = soft(np.maximum.reduce([need[2], need[0] * ~pl, need[1] * ~pr]))
com_x, com_z = -rp[::2, 0] / 1.05, rp[::2, 2] / 1.05       # Unity x = -kimodo x
if sys.argv[2] != "none":
    p = np.load(sys.argv[2]); lift += p["lift"]; liftL += p["liftL"]; liftR += p["liftR"]; com_x += p["com_x"]; com_z += p["com_z"]
np.savez(sys.argv[3], lift=lift, liftL=liftL, liftR=liftR, com_x=com_x, com_z=com_z)
print("feedback: body lift max %.3f (f%d), left foot %.3f (f%d), right foot %.3f (f%d), com max %.3f" % (lift.max(), lift.argmax(), liftL.max(), liftL.argmax(), liftR.max(), liftR.argmax(), np.hypot(com_x, com_z).max()))
