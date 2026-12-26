# python rig.py <joined base> [dyes.json] : fits the skeleton, weighs every point, and writes <base>.raw/.json for pack-painted.mjs. Works in the game's axes: y up, facing +z.
import sys, json, numpy as np
from scipy.spatial import cKDTree as KD
base = sys.argv[1]; low = np.load(base + '-low.npz'); hi = np.load(base + '.npz'); turn = lambda v: np.c_[v[:, 0], v[:, 2], -v[:, 1]].astype(np.float64); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); un = lambda a: a / np.linalg.norm(a)
drawn = 'hair' in hi.files; CAPE = False; hv = turn(hi['v'])
HEAD = np.array([0, 1.50, -.035]); SH, EL, WR, KN = (np.array(p) for p in ((.21, 1.365, -.045), (.375, 1.15, -.05), (.60, 1.02, -.035), (.685, .985, -.04)))
if drawn:  # the cast all stand in one pose; only how deep each joint sits is measured
    def deep(x, y, r=.03): m = np.hypot(np.abs(hv[:, 0]) - x, hv[:, 1] - y) < r; return float((np.percentile(hv[m, 2], 8) + np.percentile(hv[m, 2], 92)) / 2) if m.sum() > 20 else -.03
    HEAD = np.array([0, 1.505, deep(0, 1.50, .05) - .01]);
    if CAPE:
        wide = deep
        def deep(x, y, r=.03): m = np.hypot(np.abs(hv[:, 0]) - x, hv[:, 1] - y) < r; return float(np.percentile(hv[m, 2], 92) - .042) if m.sum() > 20 and x > .15 and y > .9 else wide(x, y, r)
    SH, EL, WR, KN = (np.array([x, y, deep(x, y)]) for x, y in ((.180, 1.400), (.367, 1.185), (.532, 1.045), (.612, .985)))
HP, KE, AN = (np.array(p) for p in ((.10, .93, -.005), (.153, .55, -.015), (.19, .09, -.05)))
if drawn: HP, KE, AN = (np.array([x, y, np.clip(deep(x, max(y, .13)), z - .02, z + .02)]) for x, y, z in ((.10, .93, -.005), (.153, .55, -.015), (.19, .09, -.05)))
CHEST = np.array([0, 1.17, -.01]); TAIL = np.array([.075, 1.41, .10]) if not drawn else np.array([0, 1.50, HEAD[2] - .05]); NAMES = ['hips', 'torso', 'head', 'chest', 'tail'] + [b + s for s in 'RL' for b in ('arm', 'fore', 'hand', 'fing')] + [b + s for s in 'RL' for b in ('leg', 'shin', 'foot')]; ID = {n: i for i, n in enumerate(NAMES)}
def aim(d, tw=0):  # rotation taking the bone's own "down" to d, with a turn about its length
    d = un(np.array(d, float)); a = np.array([0, -1., 0]); c = a @ d; x = np.cross(a, d); K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]]); R = np.eye(3) + K + K @ K / (1 + c); C, S = np.cos(tw), np.sin(tw); return R @ np.array([[C, 0, S], [0, 1, 0], [-S, 0, C]])
bind = {'hips': (np.eye(3), [0, .92, 0]), 'torso': (np.eye(3), [0, .94, 0]), 'head': (np.eye(3), HEAD), 'chest': (np.eye(3), CHEST), 'tail': (np.eye(3), TAIL)}; off = {'hips': [0, .92, 0], 'torso': [0, .02, 0], 'chest': (CHEST - [0, .94, 0]).tolist(), 'head': (HEAD - CHEST).tolist(), 'tail': (TAIL - CHEST).tolist()}; L = lambda a, b: float(np.linalg.norm(b - a))
for s, k in ((-1, 'R'), (1, 'L')):
    m = np.array([s, 1, 1]); q = -np.pi / 2 * -s  # palms turn from facing forward to facing the thigh
    for n, p, d, t in (('arm', SH, EL - SH, 0), ('fore', EL, WR - EL, .5), ('hand', WR, KN - WR, 1), ('fing', KN, KN - WR, 1)): bind[n + k] = (aim(d * m, q * t), p * m)
    for n, p, d in (('leg', HP, KE - HP), ('shin', KE, AN - KE)): bind[n + k] = (aim(d * m), p * m)
    bind['foot' + k] = (np.eye(3), AN * m); off.update({'arm' + k: (SH * m - CHEST).tolist(), 'fore' + k: [0, -L(SH, EL), 0], 'hand' + k: [0, -L(EL, WR), 0], 'fing' + k: [0, -L(WR, KN), 0], 'leg' + k: (HP * m - [0, .92, 0]).tolist(), 'shin' + k: [0, -L(HP, KE), 0], 'foot' + k: [0, -L(KE, AN), 0]})
def label(v, part, red):
    if drawn: return label2(v, red)
    W = np.zeros((len(v), len(NAMES))); x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; a = np.c_[x, y, z]
    t = step(1.04, 1.18, y); W[:, 1] = t; W[:, 0] = 1 - t
    for s, k in ((-1, 'R'), (1, 'L')):
        side = v[:, 0] * s > 0; half = step(-.06, .06, v[:, 0] * s)
        g = half * np.where(y < .84, 1, .85 * step(1.10, .84, y)) * ((x < .30) | (y < .7)); W[:, ID['leg' + k]] = g  # skirts follow the legs a little less than trousers do
        for u in (0, 1): W[:, u] *= 1 - g * (1 - half) - g * half
    legs = W[:, ID['legR']] + W[:, ID['legL']]; W[:, 0] = (1 - t) * (1 - np.clip(legs, 0, 1)); W[:, 1] = t
    for s, k in ((-1, 'R'), (1, 'L')):
        side = v[:, 0] * s > 0; lk, sk, fk = (ID[n + k] for n in ('leg', 'shin', 'foot')); kn = step(.60, .50, y); ft = step(.13, .07, y); g = W[:, lk].copy(); W[:, lk] = g * (1 - kn); W[:, sk] = g * kn * (1 - ft); W[:, fk] = g * kn * ft
        d1, d2 = un(EL - SH), un(WR - EL); arm = side * np.maximum(step(.185, .235, x) * step(1.10, 1.20, y), ((x > .31) & (y > .7)) * 1.); mid = un(d1 + d2); e = step(-.045, .045, (a - EL) @ mid); h = step(-.02, .05, (a - WR) @ d2); c = step(-.012, .022, (a - KN) @ un(KN - WR)); up = np.array([-d2[1], d2[0], 0]); thumb = ((a - WR) @ up > .042) & ((a - WR) @ d2 < .15); c = np.where(thumb, 0, c)
        W *= (1 - arm)[:, None]; W[:, ID['arm' + k]] = arm * (1 - e); W[:, ID['fore' + k]] = arm * e * (1 - h); W[:, ID['hand' + k]] = arm * e * h * (1 - c); W[:, ID['fing' + k]] = arm * e * h * c
    H = part == 1; n = step(1.475, 1.54, y[H]); W[H] = 0; W[H, 2] = n; W[H, 1] = 1 - n; c = step(1.06, 1.28, y); W[:, 3] = W[:, 1] * c; W[:, 1] *= 1 - c; q = red * (z > .02) * step(1.42, 1.30, y) * (part == 0); W *= (1 - q)[:, None]; W[:, 4] = q; return W / W.sum(1, keepdims=True)
def label2(v, hair):
    # The cast: one body, so nothing splits at the neck. Skirts and coats hang from the hips and only half follow the legs; long hair swings by itself.
    W = np.zeros((len(v), len(NAMES))); s = np.sign(v[:, 0]) + (v[:, 0] == 0); x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; a = np.c_[x, y, z]
    def seg(p, q): t = np.clip(((a - p) @ (q - p)) / ((q - p) @ (q - p)), 0, 1); return np.linalg.norm(a - p - t[:, None] * (q - p), axis=1)
    top = step(1.04, 1.18, y); far_ = np.minimum(seg(HP, KE), seg(KE, AN)); loose = step(.105, .150, far_) * step(.20, .30, y)
    for k, sg in (('R', -1), ('L', 1)):
        half = step(-.05, .05, v[:, 0] * sg); g = half * np.where(y < .84, 1, .85 * step(1.06, .84, y)); g = g * (1 - loose * .5); kn = step(.63, .49, y) * (1 - loose); ft = step(.16, .08, y); lk, sk, fk = (ID[n + k] for n in ('leg', 'shin', 'foot')); W[:, lk] = g * (1 - kn); W[:, sk] = g * kn * (1 - ft); W[:, fk] = g * kn * ft
    low_ = W.sum(1); W *= ((1 - top) / np.maximum(low_, 1))[:, None]; W[:, 0] = np.clip(1 - top - W.sum(1), 0, 1); W[:, 1] = top
    d1, d2 = un(EL - SH), un(WR - EL); out = np.minimum(np.minimum(seg(SH, EL), seg(EL, WR)), seg(WR, KN + (KN - WR) * .9)); arm = np.maximum(step(.150, .215, x) * step(1.13, 1.23, y), (step(.175, .140, out) if '-m-fit' in base else step(.140, .108, out)) * step(.225, .275, x) * (y > .80)); arm = np.maximum(arm, (x > .40) * (y > .85)) * step(1.50, 1.45, y)
    if CAPE: arm = arm * np.where((x > .17) & (z < EL[2] + .02), step(.072, .058, out), 1)
    e = step(-.045, .045, (a - EL) @ un(d1 + d2)); h = step(-.02, .045, (a - WR) @ d2); c = step(-.012, .022, (a - KN) @ un(KN - WR)); up = np.array([-d2[1], d2[0], 0]); thumb = ((a - WR) @ up > .040) & ((a - WR) @ d2 < .13); c = np.where(thumb, 0, c)
    arm = arm * (1 - hair); W *= (1 - arm)[:, None]
    for k, sg in (('R', -1), ('L', 1)): q = arm * (s == sg); W[:, ID['arm' + k]] = q * (1 - e); W[:, ID['fore' + k]] = q * e * (1 - h); W[:, ID['hand' + k]] = q * e * h * (1 - c); W[:, ID['fing' + k]] = q * e * h * c
    n = step(1.455, 1.535, y) * np.maximum(step(.17, .12, x), hair); W *= (1 - n)[:, None]; W[:, 2] = n; c = step(1.06, 1.28, y); W[:, 3] = W[:, 1] * c; W[:, 1] *= 1 - c
    q = hair * step(1.52, 1.34, y); W *= (1 - q)[:, None]; W[:, 4] = q; rest = hair * step(1.34, 1.52, y); W *= (1 - rest)[:, None]; W[:, 2] += rest; return W / W.sum(1, keepdims=True)
ARMS = [i for i, n in enumerate(NAMES) if n[:-1] in ('arm', 'fore', 'hand', 'fing')]; tree = KD(hv); is_red = lambda c: ((c[:, 0] > .28) & (c[:, 0] > 2 * c[:, 1]) & (c[:, 0] > 2 * c[:, 2])).astype(float); reds = hi['hair'].astype(float) if drawn else is_red(hi['c']); cloud = np.random.default_rng(1).choice(len(hv), 60000, False); cw = label(hv[cloud], hi['part'][cloud], reds[cloud]); near = {p: KD(hv[cloud][(hi['part'][cloud] == p) | drawn]) for p in (0, 1)}
def weigh(v, part):  # each point takes the average of its neighbourhood, so joints bend softly
    red = reds[tree.query(v)[1]]; W = label(v, part, red)
    for p in (0, 1): m = part == p; d, i = near[p].query(v[m], 24); g = np.exp(-(d / .016) ** 2) + 1e-9; on = lambda w: w[..., ARMS].sum(-1); g = g * (np.abs(on(cw[(hi['part'][cloud] == p) | drawn][i]) - on(W[m])[:, None]) < .4) + 1e-12 if CAPE else g; hand = np.abs(v[m][:, 0]) > WR[0] - .04; A = (cw[(hi['part'][cloud] == p) | drawn][i] * g[..., None]).sum(1) / g.sum(1)[:, None]; A[hand] = W[m][hand]; W[m] = A
    loose = W[:, 4] * (1 - red) * (not drawn); W[:, 3] += loose; W[:, 4] -= loose
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); return o.astype(np.uint8), np.round(w * 255).astype(np.uint8)
# a figure is centred over its feet, whatever its hair or coat does
P, N, U, C, I, B, Q, K, lods = [], [], [], [], [], [], [], [], []; b = 0
for l in (0, 1, 2):
    v = turn(low['v' if l == 0 else f'v{l}']); part = low['part' if l == 0 else f'part{l}'].astype(int); f = low['f' if l == 0 else f'f{l}']
    if l == 0: n = turn(low['n']); uv = low['uv'].astype(np.float64); col = np.ones((len(v), 3))
    else: t = v[f]; fn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n = np.zeros_like(v); [np.add.at(n, f[:, a], fn) for a in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; uv = np.zeros((len(v), 2)); d, i = tree.query(v, 8); col = hi['c'][i].mean(1)
    w0, w1 = weigh(v, part); P.append(v); N.append(n); U.append(uv); C.append(np.c_[np.clip(col, 0, 1) * 255, (reds[tree.query(v, 6)[1]].mean(1) if drawn else part) * 255]); torn = np.ptp((w1 / 255. * np.isin(w0, ARMS)).sum(1)[f], axis=1) > .45; f = f[~torn] if CAPE else f; print('let go', int(torn.sum()) if CAPE else 0); I.append(f + b); B.append(w0); Q.append(w1); lods.append(len(f)); b += len(v)
open(base + '.raw', 'wb').write(b''.join(a.tobytes() for a in (np.vstack(P).astype(np.float32), np.vstack(N).astype(np.float32), np.vstack(U).astype(np.float32), np.round(np.vstack(C)).astype(np.uint8), np.vstack(B), np.vstack(Q), np.vstack(I).astype(np.uint32))))
def dyes():  # the colours the player may change: the hair, and one main colour of the outfit, read off the painting at a marked spot
    import cv2, os; name = os.path.basename(base).replace('-fit', ''); lin = lambda q: np.where(q < .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4); spot = json.load(open(sys.argv[2]))[name]; im = cv2.imread(base + '-front-skin.png')[..., ::-1] / 255.; at = lambda x, y: lin(np.median(im[y - 6:y + 7, x - 6:x + 7].reshape(-1, 3), 0)).round(4).tolist(); return {'hair': lin(np.median(hi['c'][(hi['hair']) & (hi['v'][:, 2] > 1.68)], 0)).round(4).tolist(), 'cloth': at(*spot[:2]), 'reach': spot[2] if len(spot) > 2 else .09}
def m4(r): R, p = r; M = np.eye(4); M[:3, :3] = R; M[:3, 3] = p; return np.linalg.inv(M).T.ravel().round(6).tolist()
json.dump({'verts': b, 'lods': lods, 'bones': NAMES, 'inverse': [m4(bind[n]) for n in NAMES], 'offset': [[round(x, 5) for x in off[n]] for n in NAMES], **({'drawn': True, 'dye': dyes()} if drawn else {})}, open(base + '.json', 'w')); print(b, 'points', lods)
