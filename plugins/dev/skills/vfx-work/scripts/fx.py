# Turn a generated image on black into a VFX texture: fx.py <add|alpha> <in.png> <out.png> [size] [r,g,b]
# add: keeps color (or recolors white parts to r,g,b), fades the border to black (additive blending).
# alpha: alpha from brightness, color fixed to r,g,b if given (alpha blending).
# diff: for a drawing on a flat floor color, alpha from the difference to the corner color, color kept (alpha-blended decal).
# Prints the ring radius (brightest radius / half width) for ring textures.
import sys
import numpy as np
from PIL import Image

mode, src, dst = sys.argv[1:4]
size = int(sys.argv[4]) if len(sys.argv) > 4 else 512
tint = [float(v) / 255 for v in sys.argv[5].split(",")] if len(sys.argv) > 5 else None

img = np.asarray(Image.open(src).convert("RGB").resize((size, size), Image.LANCZOS), dtype=np.float32) / 255
y, x = np.mgrid[0:size, 0:size]
r = np.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2)
fade = np.clip((1 - r) / 0.12, 0, 1) ** 2
luma = img.max(axis=2)

if mode == "add":
    color = img.min(axis=2, keepdims=True) * np.array(tint) if tint else img
    out = np.dstack([color * fade[..., None], np.ones_like(luma)])
elif mode == "diff":
    floor = np.median(np.concatenate([img[:size // 10, :size // 10].reshape(-1, 3), img[-(size // 10):, -(size // 10):].reshape(-1, 3)]), axis=0)
    luma = np.clip(np.abs(img - floor).max(axis=2) / 0.25, 0, 1) * fade
    out = np.dstack([img, luma])
else:
    luma = img.min(axis=2)
    alpha = np.clip((luma - 0.04) / 0.96, 0, 1) * fade
    color = np.broadcast_to(np.array(tint), img.shape) if tint else np.clip(img / np.maximum(img.max(axis=2, keepdims=True), 1e-3), 0, 1)
    out = np.dstack([color, alpha])

Image.fromarray((out * 255).astype(np.uint8), "RGBA").save(dst)
bins = np.bincount((r * 100).astype(int).ravel(), weights=(luma * fade).ravel()) / np.maximum(np.bincount((r * 100).astype(int).ravel()), 1)
print(f"peak radius {np.argmax(bins[:100]) / 100:.2f}")
