# python join.py body.npz head.npz head-front.png out.npz : cleans both shapes and sets the head on the body, in metres, z up, facing -y
import sys, numpy as np, cv2
from scipy import sparse as S
from scipy.sparse.csgraph import connected_components
from PIL import Image
from scipy import ndimage as ndi
body, head, paint, out = sys.argv[1:]; H = 1.80; SKIN = np.array([.90, .70, .58])
def load(f):
    d = np.load(f); v, F, c = d['v'].astype(np.float64), d['f'], np.clip(d['c'], 0, 1).astype(np.float64); A = adj(len(v), F); n, l = connected_components(A, False); s = np.bincount(l); return keep(v, F, c, np.isin(l, np.where(s > .02 * s.max())[0]))
def adj(n, F): e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = S.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A = A + A.T; A.data[:] = 1; return A
def keep(v, F, c, m): i = np.cumsum(m) - 1; F = F[m[F].all(1)]; return v[m], i[F], c[m]
def normals(v, F): t = v[F]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); o = np.zeros_like(v); [np.add.at(o, F[:, k], n) for k in range(3)]; return o / (np.linalg.norm(o, axis=1, keepdims=True) + 1e-12)
def heal(A, c, bad, rings=2):
    """Repaints `bad` points from the nearest good ones, then softens the patch."""
    for _ in range(rings): bad = bad | (A @ bad.astype(float) > 0)
    c, ok = c.copy(), ~bad; c[bad] = 0
    for _ in range(600):
        if ok.all(): break
        w = A @ ok.astype(float); new = ~ok & (w > 0)
        if not new.any(): break
        c[new] = ((A @ (c * ok[:, None]))[new]) / w[new, None]; ok |= new
    D = S.diags(1 / np.maximum(1, np.asarray(A.sum(1)).ravel())) @ A
    for _ in range(40): c[bad] = (D @ c)[bad]
    return c
# head
v, F, c = load(head); A, n = adj(len(v), F), normals(v, F); face = (n[:, 1] < -.25) & (np.abs(v[:, 0]) < .20) & (v[:, 2] > -.235) & (v[:, 2] < .10)
c = heal(A, c, (c.max(1) < .16) & ~face)
lum = c.mean(1); skin = (lum > .50) & (c[:, 0] > .5); green = (c[:, 1] > c[:, 0] * 1.05); base = np.median(c[skin & ~green & (c[:, 0] > c[:, 2] * 1.12)], 0); pale = skin & ~face | (skin & ~green & (c[:, 0] < c[:, 2] * 1.14) & ~((np.abs(v[:, 2] - .0) < .035) & (np.abs(np.abs(v[:, 0]) - .1) < .07)))
t = c[pale]; c[pale] = t * .35 + .65 * base * (t.mean(1, keepdims=True) / base.mean()) ** .6; 
def tone(c, frm): return np.clip(c * (SKIN / frm), 0, 1)
is_skin = lambda c: (c.mean(1) > .40) & (c[:, 0] > c[:, 2] * 1.10) & (c[:, 1] < c[:, 0]); k = is_skin(c); c[k] = tone(c[k], base)
# line the painting up with the shape, then lay the crisp eyes, brows and mouth back on
P = np.array(Image.open(paint).convert('RGB')).astype(np.float32) / 255; ps = np.median(P[560:640, 430:480].reshape(-1, 3), 0); ys = np.where(P[:870].min(2) < .8)[0]
# (middle x, z on the shape) -> (pixel x, y in the painting), pixels per unit; measured by eye for this head
FIT = {'eyes': (.0135, -.001, 530, 524, 943), 'mouth': (.007, -.198, 531, 713, 880)}
def sample(f, v): x0, z0, u, w, q = f; X_, Y_ = u + (v[:, 0] - x0) * q, w + (z0 - v[:, 2]) * q; return np.clip(np.stack([ndi.map_coordinates(P[..., a], [Y_, X_], order=1, mode='nearest') for a in range(3)], 1) * (SKIN / ps), 0, 1)
old = (n[:, 1] < -.1) & (np.abs(v[:, 0]) < .175) & (v[:, 2] > -.245) & (v[:, 2] < .10) & ~is_skin(c) & ~((c[:, 0] > .15) & (c.mean(1) < .4) & (v[:, 2] > .03) & (np.abs(v[:, 0]) > .13)); c = heal(A, c, old, 3)
def soft(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
for _ in range(2):  # finer points on the face so the painting stays sharp
    ff = ((np.abs(v[F][..., 0]) < .19) & (v[F][..., 2] > -.24) & (v[F][..., 2] < .085)).all(1) & (n[F][..., 1] < -.2).all(1); G = F[ff]; m = [(G[:, a] + 0, G[:, b] + 0) for a, b in ((0, 1), (1, 2), (2, 0))]; e = np.sort(np.vstack([np.c_[p] for p in m]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); b0 = len(v); i = (b0 + inv).reshape(3, -1)
    v, c, n = (np.vstack([q, q[u].mean(1)]) for q in (v, c, n)); F = np.vstack([F[~ff], np.c_[G[:, 0], i[0], i[2]], np.c_[i[0], G[:, 1], i[1]], np.c_[i[2], i[1], G[:, 2]], np.c_[i[0], i[1], i[2]]])
k = is_skin(c); c[k] = .35 * c[k] + .65 * SKIN * (c[k].mean(1, keepdims=True) / SKIN.mean()) ** .7; x, z = np.abs(v[:, 0]), v[:, 2]; front = soft(-.15, -.40, n[:, 1])
for f, w in ((FIT['eyes'], soft(.178, .165, x) * soft(-.06, -.04, z) * soft(.078, .062, z)), (FIT['mouth'], soft(.115, .09, x) * soft(-.25, -.23, z) * soft(-.145, -.165, z))): w = (w * front * ((c.mean(1) > .38) | (z < .02)))[:, None]; q = sample(f, v); q = c * np.minimum(1, q / SKIN) if f is FIT['mouth'] else q; c = c * (1 - w) + q * w
v[:, 2] += .022 * soft(.2, .44, v[:, 2]) * np.exp(-(v[:, 0] ** 2 + (v[:, 1] - .05) ** 2) / .05)  # a rounder crown
hv, hF, hc = v, F, c
# body, without its small head
v, F, c = load(body); A = adj(len(v), F); ys = np.where(P[:870].min(2) < .8)[0]; s = H / (v[:, 2].max() - v[:, 2].min()); fp = np.array(Image.open(paint.replace('head-front', 'front')).convert('RGBA'))[..., 3] > 128; ys, xs = np.where(fp); up = s * (v[:, 2].max() - v[:, 2].min()) / (ys.max() - ys.min()); lo = v[:, 2].min(); mid = (v[:, 0].min() + v[:, 0].max()) / 2; v = (v - [mid, 0, lo]) * s
red = (c[:, 0] > .28) & (c[:, 0] > 2.0 * c[:, 1]) & (c[:, 0] > 2.0 * c[:, 2]); green = (c[:, 1] > c[:, 0] * 1.05) & (c[:, 1] > c[:, 2]); hi = v[:, 2] / H; m = (hi < .80) | red & (hi < .87) | green & (hi < .84) | (hi < .845) & (np.abs(v[:, 0]) > .075); arm = (np.abs(v[:, 0]) > .27) & (c.mean(1) > .42); b = np.median(c[arm], 0); g_ = c[arm] / b; c[arm] = np.clip(SKIN * (.55 * g_ + .45 * g_.mean(1, keepdims=True)), 0, 1); nx = (~m).astype(float); v, F, c = keep(v, F, c, m); A = adj(len(v), F); c = heal(A, c, (c.max(1) < .07) | (c.max(1) < .17) & (v[:, 2] > H * .77), 2); n_, l = connected_components(A, False); sz = np.bincount(l); v, F, c = keep(v, F, c, np.isin(l, np.where(sz > 1500)[0]))
# the head painting is a 210-pixel window of the body painting
hs = 210 / 1024 * up * (870 - 55) / (hv[:, 2].max() - hv[:, 2].min()) * 1.10; top = (ys.max() - ys.min()) * up; hz = top - hv[:, 2].max() * hs + .012; yb = v[(v[:, 2] > H * .76)][:, 1]; neck = hv[hv[:, 2] < hv[:, 2].min() + .1]; nk = v[(v[:, 2] > H * .765) & (np.abs(v[:, 0]) < .1)]; hv = hv * hs + [0 + (512 - 512) * up, (nk[:, 1].min() + nk[:, 1].max()) / 2 - (neck[:, 1].min() + neck[:, 1].max()) / 2 * hs, hz]
print('head scale', round(hs, 3), 'chin-to-neck foot', hv[:, 2].min().round(3), 'top', hv[:, 2].max().round(3), 'scarf top', v[:, 2].max().round(3))
part = np.r_[np.zeros(len(v), np.uint8), np.ones(len(hv), np.uint8)]; V = np.vstack([v, hv]); F = np.vstack([F, hF + len(v)]); C = np.vstack([c, hc])
# throw away the hidden inner layers: keep what can be seen from any of 90 directions
seen = np.zeros(len(V), bool); g = np.arange(90) + .5; ph = np.arccos(1 - 2 * g / 90); th = np.pi * (1 + 5 ** .5) * g; mid = np.array([0, 0, .9])
for d in np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]:
    a = np.cross(d, [0, 0, 1.]) ; a /= np.linalg.norm(a); b = np.cross(d, a); q = V - mid; px = ((q @ a + 1.3) / .005).astype(np.int64) * 520 + ((q @ b + 1.3) / .005).astype(np.int64); z = q @ d; near = np.full(520 * 520, -9.); np.maximum.at(near, px, z); seen |= z > near[px] - .006
m = seen[F].any(1); used = np.zeros(len(V), bool); used[F[m]] = 1; i = np.cumsum(used) - 1; print('visible', round(m.mean(), 3))
np.savez(out, v=V[used].astype(np.float32), f=i[F[m]].astype(np.int32), c=C[used].astype(np.float32), part=part[used], face=np.array([-.07, .07, hz - .245 * hs, hz + .075 * hs], np.float32)); print('joined', used.sum(), 'points')
