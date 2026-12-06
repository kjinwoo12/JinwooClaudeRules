# Pack 4 same-size textures into a 2x2 atlas (Unity texture sheet order: top-left, top-right, bottom-left, bottom-right)
# atlas.py <out.png> <a.png> <b.png> <c.png> <d.png>
import sys
from PIL import Image

tiles = [Image.open(p) for p in sys.argv[2:6]]
w, h = tiles[0].size
sheet = Image.new(tiles[0].mode, (w * 2, h * 2))
for i, tile in enumerate(tiles):
    sheet.paste(tile, ((i % 2) * w, (i // 2) * h))
sheet.save(sys.argv[1])
