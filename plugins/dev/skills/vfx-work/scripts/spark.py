# Soft glowing streak for stretched-billboard sparks, long axis horizontal: spark.py <out.png> [width] [height]
import sys
import numpy as np
from PIL import Image

w = int(sys.argv[2]) if len(sys.argv) > 2 else 128
h = int(sys.argv[3]) if len(sys.argv) > 3 else 32
y, x = np.mgrid[0:h, 0:w]
u = (x + 0.5) / w * 2 - 1
v = (y + 0.5) / h * 2 - 1
d = np.sqrt(u ** 2 + v ** 2)
core = np.clip(1 - np.hypot(u, v * 3), 0, 1) ** 2
glow = np.clip(1 - d, 0, 1) ** 3 * 0.5
a = np.clip(core + glow, 0, 1)
Image.fromarray((np.dstack([a, a, a, np.ones_like(a)]) * 255).astype(np.uint8), "RGBA").save(sys.argv[1])
