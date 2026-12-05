"""usage: crop.py src out x0 y0 x1 y1 [marks "x,y;x,y;..."] [grid]
src: temp/ue_shots/raw/<src>.png, out: output path (.png optional), e.g. docs/unrealEngine/img/19-x. marks are in cropped coords (numbered in order).
grid: write temp/ue_shots/raw/<name>_grid.png with 100px grid for locating marks."""
import sys
from PIL import Image, ImageDraw, ImageFont
import os
RAW = os.path.join(os.getcwd(), 'temp', 'ue_shots', 'raw') + '/'
src, out = sys.argv[1], sys.argv[2]
box = tuple(int(v) for v in sys.argv[3:7])
rest = sys.argv[7:]
im = Image.open(RAW + src + '.png').convert('RGB').crop(box)
if 'grid' in rest:
    g = im.copy(); d = ImageDraw.Draw(g)
    for x in range(0, g.width, 100): d.line([(x, 0), (x, g.height)], fill=(255, 0, 255)); d.text((x + 2, 2), str(x), fill=(255, 0, 255))
    for y in range(0, g.height, 100): d.line([(0, y), (g.width, y)], fill=(0, 255, 255)); d.text((2, y + 2), str(y), fill=(0, 255, 255))
    g.save(RAW + os.path.basename(out) + '_grid.png'); print('grid'); sys.exit()
if 'marks' in rest:
    font = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 18)
    d = ImageDraw.Draw(im); r = 14
    for i, m in enumerate(rest[rest.index('marks') + 1].split(';'), 1):
        x, y = (int(v) for v in m.split(','))
        d.ellipse([x - r - 2, y - r - 2, x + r + 2, y + r + 2], fill=(255, 255, 255)); d.ellipse([x - r, y - r, x + r, y + r], fill=(245, 124, 0))
        t = str(i); bb = d.textbbox((0, 0), t, font=font)
        d.text((x - (bb[2] - bb[0]) / 2 - bb[0], y - (bb[3] - bb[1]) / 2 - bb[1]), t, fill=(255, 255, 255), font=font)
out = out if out.endswith('.png') else out + '.png'
im.save(out); print(out, im.size)
