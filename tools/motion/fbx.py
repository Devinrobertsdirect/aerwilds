# Reads a Mixamo animation (binary FBX) with nothing but numpy, and hands it to retarget.py looking like a Quaternius pack.
import struct, zlib, os
import numpy as np
from retarget import mul, turn, FPS
NAMES = dict(pelvis='Hips', spine_01='Spine', spine_03='Spine2', Head='Head', **{f'{a}_{s}': S+b for s, S in (('r', 'Right'), ('l', 'Left')) for a, b in dict(upperarm='Arm', lowerarm='ForeArm', hand='Hand', middle_01='HandMiddle1', thigh='UpLeg', calf='Leg', foot='Foot').items()})
ALT = dict(Spine2='UpperChest', **{S+a: S+'_'+c for S in ('Right', 'Left') for a, c in dict(Arm='UpperArm', ForeArm='LowerArm', Hand='Hand', HandMiddle1='MiddleProximal', UpLeg='UpperLeg', Leg='LowerLeg', Foot='Foot').items()})
def props(b, p, n):
    out = []
    for _ in range(n):
        t = chr(b[p]); p += 1
        if t in 'YCIFDL': f = dict(Y='<h', C='<?', I='<i', F='<f', D='<d', L='<q')[t]; out.append(struct.unpack_from(f, b, p)[0]); p += struct.calcsize(f)
        elif t in 'SR': l = struct.unpack_from('<I', b, p)[0]; out.append(b[p+4:p+4+l]); p += 4+l
        else:
            l, z, c = struct.unpack_from('<III', b, p); p += 12; d = b[p:p+c]; p += c; out.append(np.frombuffer(zlib.decompress(d) if z else d, dict(f='<f4', d='<f8', l='<i8', i='<i4', b='i1')[t]))
    return out
def tree(b, p, end, big):
    out = []; f, h = ('<QQQ', 24) if big else ('<III', 12)
    while p < end:
        e, n, l = struct.unpack_from(f, b, p); k = b[p+h]
        if not e: break
        name = b[p+h+1:p+h+1+k].decode(); q = p+h+1+k; out.append((name, props(b, q, n), tree(b, q+l, e, big) if q+l < e else [])); p = e
    return out
def quat(v):  # degrees, turned about x, then y, then z
    h = np.radians(np.asarray(v, float))/2; c, s = np.cos(h), np.sin(h); z0 = np.zeros(h.shape[:-1]); q = lambda i: np.stack([s[..., i] if j == i else z0 for j in range(3)]+[c[..., i]], -1)
    return mul(q(2), mul(q(1), q(0)))
class Fbx:
    def __init__(s, path):
        b = open(path, 'rb').read(); T = tree(b, 27, len(b), struct.unpack_from('<I', b, 23)[0] >= 7500); O = [c for n, _, c in T if n == 'Objects'][0]; L = [p for _, p, _ in [c for n, _, c in T if n == 'Connections'][0]]
        s.m, s.up, curves, nodes, on = {}, {}, {}, {}, {}
        for n, p, c in O:
            if n == 'Model':
                q = {x[1][0].decode(): x[1][4:] for k, _, l in c if k == 'Properties70' for x in l}; s.m[p[0]] = dict(name=p[1].split(b'\0')[0].decode().split(':')[-1], t=q.get('Lcl Translation', [0, 0, 0]), r=q.get('Lcl Rotation', [0, 0, 0]), pre=q.get('PreRotation', [0, 0, 0]), post=q.get('PostRotation', [0, 0, 0]))
            if n == 'AnimationCurve': d = {k: v[0] for k, v, _ in c if v}; curves[p[0]] = (d['KeyTime']/46186158000., d['KeyValueFloat'].astype(float))
        for l in L:
            a, to = l[1], l[2]
            if l[0] == b'OO' and a in s.m and to in s.m: s.up[a] = to
            if l[0] == b'OP' and to in s.m: nodes[a] = (to, l[3].decode()[4:])
            if l[0] == b'OP' and a in curves: on.setdefault(to, {})['XYZ'.index(l[3].decode()[-1])] = curves[a]
        s.ch = {nodes[k]: v for k, v in on.items() if k in nodes}; by = {m['name']: i for i, m in s.m.items()}; alt = dict(Spine2=('Spine1', 'Spine'), RightHandMiddle1=('RightHandIndex1', 'RightHandThumb1', 'RightHand_End'), LeftHandMiddle1=('LeftHandIndex1', 'LeftHandThumb1', 'LeftHand_End')); by.update({a: by[c] for a, c in ALT.items() if c in by and a not in by}); s.id = {k: by[w] for k, v in NAMES.items() for w in [next((w for w in (v, *alt.get(v, ())) if w in by), None)] if w}; s.anims = {os.path.splitext(os.path.basename(path))[0]: 1}
    def world(s, name=None):
        t0 = min(t[0] for c in s.ch.values() for t, _ in c.values()); end = max(t[-1] for c in s.ch.values() for t, _ in c.values())-t0; T = np.arange(int(round(end*FPS))+1 if name else 1)/FPS; F = len(T); R, P = {}, {}
        def get(i, k, d):
            v = np.tile(np.array(d, float), (F, 1))
            if name:
                for a, (t, y) in s.ch.get((i, k), {}).items(): v[:, a] = np.interp(T, t-t0, np.unwrap(y, period=360) if k == 'Rotation' else y)
            return v
        def go(i):
            if i in R: return
            m = s.m[i]; r = mul(np.broadcast_to(quat(m['pre']), (F, 4)), quat(get(i, 'Rotation', m['r'] if name else [0, 0, 0]))); p = get(i, 'Translation', m['t'])
            if i in s.up: u = s.up[i]; go(u); R[i], P[i] = mul(R[u], r), P[u]+turn(R[u], p)
            else: R[i], P[i] = r, p
        for i in s.m: go(i)
        if name: h = P[s.id['pelvis']]; h0 = h[0, [0, 2]].copy(); go_ = np.linspace(0, 1, F)[:, None]*(h[-1, [0, 2]]-h0); s.travel = float(np.linalg.norm(h[-1, [0, 2]]-h0)); h[:, [0, 2]] -= h0+go_   # the rules decide where he goes, not the clip
        return R, P, F
