# Seamless (tiling) cloudy noise for erosion masks: noise.py <out.png> [size] [falloff] [seed]
# White noise filtered by 1/f^falloff in frequency space, so it wraps at the edges.
import sys
import numpy as np
from PIL import Image

size = int(sys.argv[2]) if len(sys.argv) > 2 else 256
falloff = float(sys.argv[3]) if len(sys.argv) > 3 else 1.6
rng = np.random.default_rng(int(sys.argv[4]) if len(sys.argv) > 4 else 0)
f = np.hypot(*np.meshgrid(np.fft.fftfreq(size), np.fft.fftfreq(size)))
f[0, 0] = 1
n = np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((size, size))) / f ** falloff))
n = (n - n.min()) / (n.max() - n.min())
Image.fromarray((n * 255).astype(np.uint8), "L").save(sys.argv[1])
