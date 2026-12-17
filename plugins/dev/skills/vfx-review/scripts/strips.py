"""Usage: python -I strips.py [--frames=1,2,4] <film_dir> <out_dir> <name>=<id> [<name>=<id> ...]
Reads <film_dir>/<name>/<Cam>_<NN>.png (Cam = FilmCamGame, FilmCamClose), writes <out_dir>/strip_<id>.png
(top row gameplay camera, bottom row close camera, 8 frames; --frames picks others, e.g. a few per hit of a combo) and <out_dir>/key.json."""
import json, os, sys
from PIL import Image

FRAMES = [1, 2, 4, 6, 9, 13, 19, 28]          # stepped frames, about 0.02 s each
CAMS = [("FilmCamGame", 560, 350), ("FilmCamClose", 1000, 625)]  # center crop per camera
SW, SH, GAP = 320, 200, 4

args = sys.argv[1:]
if args[0].startswith("--frames="):
    FRAMES = [int(f) for f in args.pop(0).split("=")[1].split(",")]
film, out, pairs = args[0], args[1], dict(a.split("=") for a in args[2:])
os.makedirs(out, exist_ok=True)
for name, jid in pairs.items():
    rows = []
    for cam, cw, ch in CAMS:
        row = Image.new("RGB", (SW * len(FRAMES) + GAP * (len(FRAMES) - 1), SH), (60, 60, 60))
        for k, f in enumerate(FRAMES):
            im = Image.open(os.path.join(film, name, f"{cam}_{f:02d}.png"))
            x0, y0 = (im.width - cw) // 2, (im.height - ch) // 2
            row.paste(im.crop((x0, y0, x0 + cw, y0 + ch)).resize((SW, SH), Image.LANCZOS), (k * (SW + GAP), 0))
        rows.append(row)
    strip = Image.new("RGB", (rows[0].width, SH * 2 + 8), (60, 60, 60))
    strip.paste(rows[0], (0, 0)); strip.paste(rows[1], (0, SH + 8))
    strip.save(os.path.join(out, f"strip_{jid}.png"))
json.dump(pairs, open(os.path.join(out, "key.json"), "w"))
print("strips:", ", ".join(f"strip_{j}.png" for j in pairs.values()))
