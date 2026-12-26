# python dress.py shape.npz front.png back.png out.npz
# Stands a generated shape in metres, lines it up with its two paintings, and records where every point sits in them, so the paintings themselves become its skin.
import sys, numpy as np, cv2
from scipy import sparse as S, ndimage as ndi
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
shape, front, back, out = sys.argv[1:]; K = 1.80 / 960; LONG = '-f-fit' in out; MID = 519.5; soft = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
d = np.load(shape); v, F, c = d['v'].astype(np.float64), d['f'], np.clip(d['c'], 0, 1).astype(np.float64)
def adj(n, F): e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = S.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A = A + A.T; A.data[:] = 1; return A
n, l = connected_components(adj(len(v), F), False); s = np.bincount(l); m = np.isin(l, np.where(s > .004 * s.max())[0]); i = np.cumsum(m) - 1; F = i[F[m[F].all(1)]]; v, c = v[m], c[m]
P = [cv2.imread(f, -1).astype(np.float32) for f in (front, back)]; al = [p[..., 3] / 255 for p in P]; box = lambda a: (lambda y, x: (x.min(), x.max(), y.min(), y.max()))(*np.where(a > .5))
x0, x1, y0, y1 = box(al[0]); lo, hi = v.min(0), v.max(0); px = x0 + (v[:, 0] - lo[0]) / (hi[0] - lo[0]) * (x1 - x0); py = y1 - (v[:, 2] - lo[2]) / (hi[2] - lo[2]) * (y1 - y0); print('width/height scale', round(((x1 - x0) / (hi[0] - lo[0])) / ((y1 - y0) / (hi[2] - lo[2])), 3))
v = np.c_[(px - MID) * K, (v[:, 1] - np.median(v[:, 1])) * (y1 - y0) / (hi[2] - lo[2]) * K, (y1 - py) * K]
t = v[F]; fn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); N = np.zeros_like(v); [np.add.at(N, F[:, k], fn) for k in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
# drop what can never be seen: inner walls and pockets
seen = np.zeros(len(v), bool); g = np.arange(120) + .5; ph = np.arccos(1 - 2 * g / 120); th = np.pi * (1 + 5 ** .5) * g
for q in np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]:
    a = np.cross(q, [0, 0, 1.]); a /= np.linalg.norm(a); b = np.cross(q, a); w = v - [0, 0, .9]; e = ((w @ a + 1.3) / .005).astype(int) * 520 + ((w @ b + 1.3) / .005).astype(int); z = w @ q; near = np.full(520 * 520, -9.); np.maximum.at(near, e, z); near = ndi.maximum_filter(near.reshape(520, 520), 3).ravel(); seen |= z > near[e] - .012
m = seen[F].any(1); u = np.zeros(len(v), bool); u[F[m]] = 1; i = np.cumsum(u) - 1; F = i[F[m]]; v, c, N = v[u], c[u], N[u]; A = adj(len(v), F); print('points', len(v), 'faces', len(F))
R = 512; uv, wt = [], []; LOW = 1.15 if 'fist-f-fit' in out else 1.43  # loose bunches hang lower on one of them
def tidy(q, side, y1):  # q: BGR picture. Ink lines are thinned (a line drawn on a round edge lands in the wrong place on a body), and backdrop showing between locks of hair becomes hair
    if side == 0 and 'spear-m' in out: q = q.copy(); m = cv2.GaussianBlur(np.pad(np.ones((15, 44), np.float32), ((82, 1024 - 97), (498, 1024 - 542))), (0, 0), 2)[..., None]; q = q * (1 - m) + q[104:108, 510:528].reshape(-1, 3).mean(0) * m  # a stray lock that lands on his brow
    f = q.astype(np.float32); yy, xx = np.mgrid[:1024, :1024]; z = (y1 - yy) * K; x = np.abs(xx - MID) * K; face = (side == 0) * soft(.082, .068, x) * soft(1.545, 1.56, z) * soft(1.72, 1.70, z); close = lambda k: cv2.morphologyEx(f, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))); neck = (soft(1.42, 1.45, z) * soft(.14, .11, x) * soft(1.60, 1.57, z))[..., None]; shut = close(7) * (1 - neck) + close(13) * neck; raw = f.copy(); f = f + (shut - f) * (.8 * (1 - face))[..., None]
    n = f / 255; crown = (z > 1.72) & (z < 1.77) & (x < .06); key = np.median(n[crown], 0); hu = lambda c: c / (c.sum(-1, keepdims=True) + .06); like = (np.abs(hu(n) - hu(key)).max(-1) < .075) & (np.abs(n.mean(-1) - key.mean()) < .30) & (z > LOW - .1); w = raw / 255; flat = (np.ptp(w, -1) < .085) & (w.mean(-1) > .55) & (z > max(LOW, 1.39)) & (z < 1.70) & ((z > 1.43) | (x > .11)) & (x > .060); flat = ndi.binary_opening(flat, iterations=2); flat = ndi.binary_dilation(flat, iterations=5) & (np.ptp(w, -1) < .22) & (x > .058)
    d, idx = ndi.distance_transform_edt(~ndi.binary_opening(like, iterations=2), return_indices=True); bad = LONG & flat & (d < 46) & ~like & ((x < .13) | (z > 1.52) | (LOW < 1.2)); g = f[tuple(idx)]; m = cv2.GaussianBlur(bad.astype(np.float32), (0, 0), 1.2)[..., None]; return f * (1 - m) + cv2.GaussianBlur(g, (0, 0), 2) * m
for side, (p, a) in enumerate(zip(P, al)):  # 0 front, 1 back (mirrored)
    sgn = 1 if side == 0 else -1; X = MID + sgn * v[:, 0] / K; b = box(a)
    if side: X = b[0] + (X - X.min()) / (X.max() - X.min()) * (b[1] - b[0])
    Y = b[3] - (v[:, 2] - v[:, 2].min()) / np.ptp(v[:, 2]) * (b[3] - b[2]); depth = -v[:, 1] * sgn; ix, iy = np.clip(X / 2, 0, R - 1).astype(int), np.clip(Y / 2, 0, R - 1).astype(int); e = iy * R + ix
    zb = np.full(R * R, -9.); np.maximum.at(zb, e, depth); zm = ndi.maximum_filter(zb.reshape(R, R), 3); vis = depth > zm.ravel()[e] - .016
    o = np.argsort(depth); img = np.zeros((R * R, 3), np.float32); img[e[o]] = c[o][:, ::-1] * 255; full = zb > -8; idx = ndi.distance_transform_edt(~full.reshape(R, R), return_distances=False, return_indices=True); img = img.reshape(R, R, 3)[tuple(idx)]; sil = ndi.binary_closing(full.reshape(R, R), iterations=2)
    # paint without its edge: colours run outwards so nothing of the backdrop or the outline is picked up
    inside = cv2.erode((a > .9).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2) > 0; idx = ndi.distance_transform_edt(~inside, return_distances=False, return_indices=True); clean = tidy(p[..., :3][tuple(idx)], side, b[3]); cv2.imwrite(out[:-4] + ('-front' if side == 0 else '-back') + '-skin.png', clean)
    small = cv2.resize(p[..., :3], (R, R), interpolation=cv2.INTER_AREA); sa = cv2.resize(a, (R, R), interpolation=cv2.INTER_AREA) > .5; gray = lambda q, k: cv2.GaussianBlur(np.where(k[..., None], q, 128).astype(np.uint8), (0, 0), 1.2)
    D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); fl = D.calc(cv2.cvtColor(gray(img, sil), cv2.COLOR_BGR2GRAY), cv2.cvtColor(gray(small, sa), cv2.COLOR_BGR2GRAY), None); k = (sil & sa).astype(np.float32); fl = np.clip(fl, -9, 9); sm = cv2.GaussianBlur(k, (0, 0), 5) + 1e-3; fl = np.dstack([cv2.GaussianBlur(fl[..., q] * k, (0, 0), 5) / sm for q in (0, 1)]); FM = soft(.105, .085, np.abs(v[:, 0])) * soft(1.50, 1.53, v[:, 2]) * soft(1.765, 1.74, v[:, 2]) * soft(-.02, .12, -N[:, 1]) if side == 0 else FM; bf = fl[iy, ix]
    if side == 0: m_ = (FM > .8) & vis; one = np.median(bf[m_], 0) if m_.any() else np.zeros(2); bf = bf * (1 - FM[:, None]) + one * FM[:, None]; print('face shift', one.round(2))  # a face goes on straight: bending it moves the eyes
    X2, Y2 = X + 2 * bf[:, 0], Y + 2 * bf[:, 1]; print(['front', 'back'][side], 'moved by', np.abs(fl[k > 0]).mean().round(2) * 2, 'px')
    dist = ndi.distance_transform_edt(a > .5); w = vis * soft(.22, .55, -N[:, 1] * sgn) * soft(2, 7, ndi.map_coordinates(dist, [Y2, X2], order=1))
    if side == 0: TM = soft(.17, .13, np.abs(v[:, 0])) * soft(.98, 1.02, v[:, 2]) * soft(1.56, 1.52, v[:, 2]); near_ = depth > zm.ravel()[e] - .05; w = np.maximum(w, TM * near_ * soft(.05, .28, -N[:, 1])); w = np.maximum(w, FM * near_)  # face and bare skin: the painting decides, not the shape's own colour
    w = np.asarray((A @ w + w * 3) / (np.asarray(A.sum(1)).ravel() + 3)).ravel(); w = np.minimum(w, np.maximum(vis, (np.maximum(FM, TM) > .02) & near_) * 1.) if side == 0 else np.minimum(w, vis * (1 - FM)); uv.append(np.c_[X2 / 1024, 1 - Y2 / 1024]); wt.append(w)
# where neither painting reaches, keep the shape's own colour but pull it to the painted tone nearby
lin = lambda q: np.where(q < .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4); pic = [cv2.imread(out[:-4] + k + '-skin.png').astype(np.float32)[..., ::-1] / 255 for k in ('-front', '-back')]
got = [np.stack([ndi.map_coordinates(q[..., k], [(1 - e[:, 1]) * 1024, e[:, 0] * 1024], order=1, mode='nearest') for k in range(3)], 1) for q, e in zip(pic, uv)]; tot = wt[0] + wt[1]; paint = (got[0] * wt[0][:, None] + got[1] * wt[1][:, None]) / np.maximum(tot, 1e-6)[:, None]; ok = tot > .75; delta = np.where(ok[:, None], paint - c, 0); W = ok.astype(float); T = S.diags(1 / np.maximum(1, np.asarray(A.sum(1)).ravel())) @ A
dl, Wl = delta.copy(), W.copy()
for _ in range(140): dl = np.where(ok[:, None], delta, T @ dl); Wl = np.where(ok, 1, T @ Wl)
c0 = c.copy(); c = np.clip(c + dl / np.maximum(Wl, .15)[:, None] * np.minimum(1, Wl / .15)[:, None], 0, 1); share = np.clip(tot, 0, 1)
pd, Wp = np.where(ok[:, None], paint, 0), ok.astype(float)  # a side nobody painted must not come out as a black stripe
for _ in range(140): pd = np.where(ok[:, None], paint, T @ pd); Wp = np.where(ok, 1, T @ Wp)
pd = pd / np.maximum(Wp, 1e-3)[:, None]; dim = soft(.75, .45, c.mean(1) / np.maximum(pd.mean(1), .02)) * (Wp > .02) * (1 - share); c = c * (1 - dim[:, None]) + pd * .85 * dim[:, None]
if False:  # a cape that touches the arms: where the arm's skin was painted onto it, it takes the cape's own colour
    def J(x, z): m = np.hypot(np.abs(v[:, 0]) - x, v[:, 2] - z) < .03; return np.array([x, np.percentile(v[m, 1], 8) + .042, z])
    a3 = np.c_[np.abs(v[:, 0]), v[:, 1], v[:, 2]]; sg = lambda a, b: np.linalg.norm(a3 - a - np.clip(((a3 - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a), axis=1); j = [J(.20, 1.38), J(.367, 1.185), J(.532, 1.045), J(.612, .985)]; q = np.minimum(np.minimum(sg(j[0], j[1]), sg(j[1], j[2])), sg(j[2], j[2] + (j[3] - j[2]) * 2)); cape = (a3[:, 0] > .17) & (a3[:, 2] > .75) & (q > .064) & (a3[:, 1] > j[1][1] - .02)
    now = c * (1 - share[:, None]) + paint * share[:, None]; h_ = now / (now.sum(1, keepdims=True) + .06); warm = (h_[:, 0] > .40) ; good = cape & ~warm
    if good.any(): t_ = cKDTree(v[good]); bad = cape & warm; c[bad] = now[good][t_.query(v[bad], 6)[1]].mean(1); wt[0][bad] = 0; wt[1][bad] = 0; share[bad] = 0; print('cape', int(cape.sum()), 'recoloured', int(bad.sum()))
# at the hairline the painting and the shape disagree by a few millimetres; the shape decides which is hair and which is skin
hu = lambda q: q / (q.sum(-1, keepdims=True) + .06); sh_ = c * (1 - share[:, None]) + paint * share[:, None]; mid = lambda m, q: np.median(q[m], 0); fr = v[:, 1] < -.03; Hm = (v[:, 2] > 1.72) & (np.abs(v[:, 0]) < .1); Sm = (v[:, 2] > 1.57) & (v[:, 2] < 1.60) & (np.abs(v[:, 0]) < .05) & fr & (share > .5); HK, SK, H0, S0 = mid(Hm, sh_), mid(Sm, sh_), mid(Hm, c0), mid(Sm, c0)
side_ = lambda q, h, k: np.linalg.norm(np.c_[hu(q), q.mean(1) * .5] - np.r_[hu(h), h.mean() * .5], axis=1) - np.linalg.norm(np.c_[hu(q), q.mean(1) * .5] - np.r_[hu(k), k.mean() * .5], axis=1)
BROW = LONG or 'spear-m' in out; zone = (FM < .5) & BROW & (v[:, 2] > 1.655) & (np.abs(v[:, 0]) < .13) & fr; gap_ = np.linalg.norm(np.r_[hu(HK), HK.mean() * .5] - np.r_[hu(SK), SK.mean() * .5]) * .25; own_, pt_ = side_(c0, H0, S0), side_(sh_, HK, SK); toS, toH = zone & (own_ > gap_ * np.where((np.abs(v[:, 0]) < .06) & (v[:, 2] < 1.715), .1, 1)) & (pt_ < gap_), zone & LONG & (own_ < -gap_) & (pt_ > gap_)
for m, k, k0 in ((toS, SK, S0), (toH, HK, H0)):
    w = m.astype(float)
    for _ in range(2): w = np.maximum(w, .85 * (T @ w)) * zone
    c = c * (1 - w[:, None]) + np.clip(k * np.clip(c0.mean(1) / max(k0.mean(), .02), .6, 1.25)[:, None], 0, 1) * w[:, None]; share = share * (1 - w); wt[0] *= 1 - w; wt[1] *= 1 - w
print('hairline', int(toS.sum()), int(toH.sum()))
# hair: what is hair-coloured and joined to the crown, but not an arm
crown = (v[:, 2] > 1.70) & (np.abs(v[:, 0]) < .12); shown = c * (1 - share[:, None]) + paint * share[:, None]; hue = lambda q: q / (q.sum(1, keepdims=True) + .06); key = np.median(shown[crown & (v[:, 1] > -.02)], 0); like = (np.abs(hue(shown) - hue(key[None])).max(1) < .075) & (np.abs(shown.mean(1) - key.mean()) < .34)
seg = lambda a, b: np.linalg.norm(w3 - a - np.clip(((w3 - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a), axis=1); w3 = np.c_[np.abs(v[:, 0]), v[:, 2]]; arm = np.minimum(seg(np.array([.20, 1.38]), np.array([.367, 1.19])), seg(np.array([.367, 1.19]), np.array([.53, 1.04]))) < .062
hair = like & (v[:, 2] > .95) & ~(arm & (v[:, 2] < 1.40)) | (v[:, 2] > 1.74); i = np.where(hair)[0]; n, l = connected_components(A[i][:, i], False); top = np.unique(l[v[i, 2] > 1.72]); hair[i] = np.isin(l, top); print('hair key', key.round(2), 'hair share', hair.mean().round(3), 'lowest hair', v[hair, 2].min().round(2) if hair.any() else None)
lum = c.mean(1); skinlike = (c[:, 0] > c[:, 1] * 1.12) & (c[:, 1] > c[:, 2] * 1.02) & (key[0] < key[2] * 2); near = cKDTree(v[hair]).query(v)[0] if hair.any() else np.full(len(v), 9.); gap = (np.ptp(c, axis=1) < .16) & (np.abs(lum - key.mean()) > .14) & (near < .05) & ((np.abs(v[:, 0]) < .13) | (v[:, 2] > 1.52) | (LOW < 1.2)) & (v[:, 2] > LOW) & ((v[:, 2] > 1.43) | (np.abs(v[:, 0]) > .11)) & ~((np.abs(v[:, 0]) < .062) & (v[:, 1] < -.03) & (v[:, 2] < 1.70)) & ~skinlike & LONG & (FM < .3)
fix = gap.astype(float)
for _ in range(3): fix = np.maximum(fix * gap, T @ fix)
c = c * (1 - fix[:, None]) + key * np.clip(.72 + .5 * (lum - lum[gap].mean() if gap.any() else 0), .55, 1)[..., None] * fix[:, None] if gap.any() else c; hair = hair | (gap & (near < .03)); print('gaps closed', int(gap.sum()))
part = (v[:, 2] > 1.495).astype(np.uint8); np.savez(out, v=v.astype(np.float32), f=F.astype(np.int32), c=c.astype(np.float32), part=part, hair=hair, fuv=np.c_[uv[0], wt[0]].astype(np.float32), buv=np.c_[uv[1], wt[1]].astype(np.float32), face=np.array([-.085, .085, 1.525, 1.70], np.float32), key=key)
