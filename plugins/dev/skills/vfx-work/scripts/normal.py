# Normal map from a drawing on a flat floor (brightness = height, dark cracks = grooves):
# normal.py <in.png> <out.png> [size] [strength] [blur px]
# Flattens toward an uneven border (radius 0.70 to 0.92 wobbled by soft noise, all gone by 0.88) so the edge is no clean circle and has no seam.
# Erases the thin outer ring line drawn near r 0.9 and keeps only fine detail (no broad tone steps). [ragged] = how far the border wobbles (default 0.12).
import sys
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1:3]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 512
strength = float(sys.argv[4]) if len(sys.argv) > 4 else 6.0
blur = float(sys.argv[5]) if len(sys.argv) > 5 else 1.5
ragged = float(sys.argv[6]) if len(sys.argv) > 6 else 0.12
gray = Image.open(src).convert("L").resize((size, size), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
h = np.asarray(gray, dtype=np.float32) / 255
y, x = np.mgrid[0:size, 0:size]
r = np.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2)
closed = np.asarray(gray.filter(ImageFilter.MedianFilter(15)), dtype=np.float32) / 255
band = np.clip(1 - np.abs(r - 0.905) / 0.08, 0, 1) ** 0.5
h = h + (closed - h) * band
broad = np.asarray(Image.fromarray((h * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(size / 40)), dtype=np.float32) / 255
h = h - broad + h.mean()
floor = np.median(np.concatenate([h[:size // 10, :size // 10].ravel(), h[-(size // 10):, -(size // 10):].ravel()]))
f = np.hypot(*np.meshgrid(np.fft.fftfreq(size), np.fft.fftfreq(size)))
f[0, 0] = 1
wobble = np.real(np.fft.ifft2(np.fft.fft2(np.random.default_rng(7).standard_normal((size, size))) / f ** 2.2))
wobble = (wobble - wobble.mean()) / wobble.std()
keep = np.minimum(np.clip((0.92 - (r + wobble * ragged)) / 0.22, 0, 1), np.clip((0.88 - r) / 0.08, 0, 1))
keep = keep * keep * (3 - 2 * keep)
h = floor + (h - floor) * keep
dx = np.gradient(h, axis=1) * strength
drow = np.gradient(h, axis=0) * strength
n = np.dstack([-dx, drow, np.ones_like(h)])
n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8), "RGB").save(dst)
