"""Contact sheet + measurements from a Unity capture. usage: usheet.py <name> [out png | -v] [first sample] [last sample]
env: ANIM_WORK = work folder, ANIM_HITS = hit times in seconds, e.g. 0.25,0.65,1.25 (samples are 60 Hz)"""
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont
name = sys.argv[1]; D = os.path.join(os.environ["ANIM_WORK"], "unity", name)
out = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != "-v" else D + "_sheet.png"
NS = len([f for f in os.listdir(D) if f.startswith("side_")])
HITS = {int(round(float(h) * 60)): "HIT%d %ss" % (i + 1, h) for i, h in enumerate(filter(None, os.environ.get("ANIM_HITS", "").split(",")))}
frames = sorted(set(range(0, NS // 2 + 1)) | {s / 2 for s in HITS})
if len(sys.argv) > 4:
    frames = [s / 2 for s in range(int(sys.argv[3]), int(sys.argv[4]) + 1)]
cols = 8; cw, chh = 275, 325
font = ImageFont.truetype(r"C:\Windows\Fonts\malgunbd.ttf", 17)
rows = (len(frames) + cols - 1) // cols
img = Image.new("RGB", (cols * cw, rows * chh * 2), (255, 255, 255)); d = ImageDraw.Draw(img)
for k, f in enumerate(frames):
    s = int(round(f * 2)); x, y = (k % cols) * cw, (k // cols) * chh * 2
    for v, tag in enumerate(("side", "game")):
        im = Image.open(os.path.join(D, "%s_%03d.png" % (tag, s))).resize((cw, chh), Image.LANCZOS)
        img.paste(im, (x, y + v * chh))
    hit = s in HITS
    label = ("f%g  %.3fs" % (f, f / 30)) + ("  " + HITS[s] if hit else "")
    d.rectangle([x, y, x + cw - 1, y + 2 * chh - 1], outline=(230, 30, 30) if hit else (255, 255, 255), width=5 if hit else 1)
    d.rectangle([x + 5, y + 5, x + 12 + d.textlength(label, font=font), y + 28], fill=(230, 30, 30) if hit else (255, 255, 255))
    d.text((x + 8, y + 5), label, fill=(255, 255, 255) if hit else (0, 0, 0), font=font)
img.save(out)
# measurements (Unity axes: x right, y up, z forward)
rowsm = [l.split() for l in open(os.path.join(D, "measure.txt")) if l.strip()]
miny = np.array([float(r[1]) for r in rowsm]); tw = np.array([float(r[2]) for r in rowsm])
P = np.array([[list(map(float, c.split(","))) for c in r[3:]] for r in rowsm])  # root, Hips, Head, LFoot, LToes, RFoot, RToes, LHand, RHand, ...
root, hips, head, lf, lt, rf, rt_, lh, rh = (P[:, i] for i in range(9))
fmt = lambda v: "fwd %.2f right %.2f up %.2f" % (v[2], v[0], v[1])
print("len samples", len(P), "| lowest mesh %.3f at f%g | max arm twist %.0f deg at f%g" % (miny.min(), miny.argmin() / 2, tw.max(), tw.argmax() / 2))
for s, label in sorted(HITS.items()):
    print(label, "| L foot", fmt(lf[s] - root[s]), "| R foot", fmt(rf[s] - root[s]), "| L hand", fmt(lh[s] - root[s]), "| R hand", fmt(rh[s] - root[s]), "| hips y %.2f head y %.2f" % (hips[s, 1], head[s, 1]))
print("hips y: stand %.2f max %.2f at f%g min %.2f at f%g" % (hips[0, 1], hips[:, 1].max(), hips[:, 1].argmax() / 2, hips[:, 1].min(), hips[:, 1].argmin() / 2))
print("root xz drift: end %.3f max %.3f at f%g" % (np.hypot(root[-1, 0] - root[0, 0], root[-1, 2] - root[0, 2]), np.hypot(root[:, 0], root[:, 2]).max(), np.hypot(root[:, 0], root[:, 2]).argmax() / 2))
if "-v" in sys.argv:
    for s in range(0, len(P), 2):
        print("f%02d miny %.3f tw %4.1f root %.2f %.2f hips y %.2f LF %.2f %.2f %.2f RF %.2f %.2f %.2f" % (s / 2, miny[s], tw[s], root[s, 0], root[s, 2], hips[s, 1], *lf[s], *rf[s]))
