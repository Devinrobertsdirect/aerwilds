# python crisp.py <in.webp> <out.webp>: hardens the blurry paint where the red scarf meets the green shirt. Run once on a freshly packed colour sheet.
# Only muddy red-green points change; each becomes the scarf or the shirt beside it. Cream trim, skin and leather are left alone.
import sys, numpy as np, cv2
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); W = a.shape[1]; c = a[:, :W // 2].copy(); r, g, b = c[..., 0], c[..., 1], c[..., 2]; lit = c.max(2) > 14
red = (lit & (r > 70) & (r > 2.6 * g) & (r > 2.2 * b)).astype(np.float32); green = (lit & (g > 1.12 * r)).astype(np.float32); G = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)
R, V = [G(c * m[..., None], 9) / np.maximum(G(m, 9), 1e-4)[..., None] for m in (red, green)]; both = (G(red, 9) > .04) & (G(green, 9) > .04)
mud = lit & both & (red < 1) & (green < 1) & (c.max(2) < 135) & (b < .75 * np.maximum(r, g) + 12)
f = G(np.where(lit, r / np.maximum(r + g, 1), .5).astype(np.float32), 1.6); k = np.clip((f - .60) / .05 + .5, 0, 1)[..., None]; w = G(mud.astype(np.float32), 1.0)[..., None]
a[:, :W // 2] = c * (1 - w) + (V * (1 - k) + R * k) * w
Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(sys.argv[2], quality=92, method=6); print('points changed', int(mud.sum()))
