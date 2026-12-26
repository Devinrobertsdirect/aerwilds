# python retarget.py <hero.bin> <out.bin> <sheet folder or -> <pack.glb>...
# Moves animation from a Quaternius (CC0) or Mixamo (.fbx) skeleton onto the hero's, as quaternions.
# For every bone: turn since the source's bind pose, applied to the hero's own resting direction.
import sys, struct, json, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
FPS = 30
MAP = dict(hips='pelvis', torso='spine_01', chest='spine_03', head='Head', armR='upperarm_r', foreR='lowerarm_r', handR='hand_r', armL='upperarm_l', foreL='lowerarm_l', handL='hand_l', legR='thigh_r', shinR='calf_r', footR='foot_r', legL='thigh_l', shinL='calf_l', footL='foot_l')
TIP = dict(armR='lowerarm_r', foreR='hand_r', handR='middle_01_r', armL='lowerarm_l', foreL='hand_l', handL='middle_01_l', legR='calf_r', shinR='foot_r', legL='calf_l', shinL='foot_l')
UP = dict(hips=None, torso='hips', chest='torso', head='chest', armR='chest', foreR='armR', handR='foreR', armL='chest', foreL='armL', handL='foreL', legR='hips', shinR='legR', footR='shinR', legL='hips', shinL='legL', footL='shinL')
BONES = list(MAP)
def mul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz], -1)
inv = lambda q: q * np.array([-1, -1, -1, 1.])
def turn(q, v): return mul(mul(q, np.concatenate([np.broadcast_to(v, q.shape[:-1]+(3,)), np.zeros(q.shape[:-1]+(1,))], -1)), inv(q))[..., :3]
def between(a, b):
    a = a/np.linalg.norm(a); b = b/np.linalg.norm(b); q = np.append(np.cross(a, b), 1+a@b); return q/np.linalg.norm(q)
def slerp(a, b, t):
    d = (a*b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); d = np.abs(d).clip(0, 1); th = np.arccos(d); s = np.sin(th); near = s < 1e-4
    q = np.where(near, a*(1-t)+b*t, (np.sin((1-t)*th)*a+np.sin(t*th)*b)/np.where(near, 1, s)); return q/np.linalg.norm(q, axis=-1, keepdims=True)
class Pack:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.j = json.loads(b[20:20+n]); s.b = b[28+n:]; s.nodes = s.j['nodes']; s.up = {}
        for i, x in enumerate(s.nodes):
            for c in x.get('children', []): s.up[c] = i
        s.id = {x.get('name'): i for i, x in enumerate(s.nodes)}; s.anims = {a['name']: a for a in s.j['animations']}
    def acc(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; c = dict(SCALAR=1, VEC3=3, VEC4=4)[a['type']]; assert a['componentType'] == 5126 and v.get('byteStride', 4*c) == 4*c
        return np.frombuffer(s.b, '<f4', a['count']*c, v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, c).astype(float)
    def world(s, name=None):
        """World turn and place of every node at each frame (or the bind pose)."""
        ch = {}; end = 0
        if name:
            a = s.anims[name]
            for c in a['channels']:
                sm = a['samplers'][c['sampler']]; t = s.acc(sm['input'])[:, 0]; end = max(end, t[-1]); ch[c['target']['node'], c['target']['path']] = (t, s.acc(sm['output']), sm.get('interpolation', 'LINEAR'))
        T = np.arange(int(round(end*FPS))+1)/FPS; F = len(T); R, P = {}, {}
        def get(i, path, d):
            if (i, path) not in ch: return np.broadcast_to(np.array(s.nodes[i].get(path, d), float), (F, len(d)))
            t, v, how = ch[i, path]; v = v[1::3] if how == 'CUBICSPLINE' else v
            if len(t) == 1: return np.broadcast_to(v[0], (F, len(d)))
            k = (np.searchsorted(t, T, 'right')-1).clip(0, len(t)-2); u = ((T-t[k])/(t[k+1]-t[k])).clip(0, 1)[:, None]; u = np.floor(u) if how == 'STEP' else u
            return slerp(v[k], v[k+1], u) if path == 'rotation' else v[k]*(1-u)+v[k+1]*u
        def go(i):
            if i in R: return
            r, p = get(i, 'rotation', (0, 0, 0, 1)), get(i, 'translation', (0, 0, 0))
            if i in s.up: u = s.up[i]; go(u); R[i], P[i] = mul(R[u], r), P[u]+turn(R[u], p)
            else: R[i], P[i] = r, p
        for i in range(len(s.nodes)): go(i)
        return R, P, F
def convert(k, name, bind):
    R0, P0, _ = bind; R, P, F = k.world(name); W, out = {}, {}
    for b in BONES:
        i = k.id[MAP[b]]; d = mul(R[i], inv(R0[i]))
        if b in TIP and TIP[b] in k.id: d = mul(d, np.broadcast_to(between(np.array([0, -1., 0]), (P0[k.id[TIP[b]]]-P0[i])[0]), d.shape))
        W[b] = d
    for b in BONES:
        q = W[b] if UP[b] is None else mul(inv(W[UP[b]]), W[b]); q = q.copy()
        for f in range(1, F):
            if q[f]@q[f-1] < 0: q[f] *= -1
        out[b] = q
    pel = k.id['pelvis']; s = .92/P0[pel][0, 1]; hip = P[pel]*s; hip[:, 1] -= .92
    return out, hip, F
def figure(hero, out, hip, F):
    Q, X = {}, {}
    for b in BONES:
        u = UP[b]; off = np.array(hero[b]); Q[b] = out[b] if u is None else mul(Q[u], out[b]); X[b] = hip+[0, .92, 0] if u is None else X[u]+turn(Q[u], off)
    X['tip'] = X['handR']+turn(Q['handR'], np.array([0, -.1, .9])); X['toeR'] = X['footR']+turn(Q['footR'], np.array([0, -.05, .14])); X['toeL'] = X['footL']+turn(Q['footL'], np.array([0, -.05, .14])); return X
if __name__ == '__main__':
    heroP, outP, sheet, *packs = sys.argv[1:]; b = open(heroP, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4+n]); hero = dict(zip(h['bones'], h['offset'])); head, blob = {}, b''
    want = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clips.json')))
    for p in packs:
        if p.endswith('.fbx'): from fbx import Fbx
        k = Fbx(p) if p.endswith('.fbx') else Pack(p); bind = k.world()
        for name in (list(k.anims) if os.environ.get('ALL') else want):
            if name not in k.anims or name in head: continue
            out, hip, F = convert(k, name, bind); X = figure(hero, out, hip, F); fast = np.linalg.norm(np.diff(X['handR']-X['hips'], axis=0), axis=1)*FPS
            low = np.minimum(X['toeL'][:, 1], X['toeR'][:, 1]); print(f"{name:22} {F:4}f {F/FPS:.2f}s  hand {fast.max():.1f} m/s at {fast.argmax()/FPS:.2f}s  drift {np.abs(hip[:, [0, 2]]).max():.2f}  toes {low.min():.2f}..{low.max():.2f}")
            head[name] = [len(blob), F]; data = np.concatenate([out[x] for x in BONES], 1); blob += np.round(data*32767).astype('<i2').tobytes()+np.round(hip*8000).clip(-32767, 32767).astype('<i2').tobytes()
            if sheet != '-':
                from PIL import Image, ImageDraw
                im = Image.new('RGB', (12*110, 300), 'white'); d = ImageDraw.Draw(im)
                for row, ax in enumerate((2, 0)):
                    for c in range(12):
                        f = round(c*(F-1)/11); q = lambda a: (c*110+55+(X[a][f][ax]-(hip[f][ax]))*48*(1 if ax == 2 else -1), row*150+125-X[a][f][1]*55)
                        for a, u in [(a, u) for a, u in UP.items() if u]+[('toeR', 'footR'), ('toeL', 'footL')]: d.line([q(u), q(a)], fill='#c22' if a[-1] == 'R' else '#22c' if a[-1] == 'L' else '#222', width=3)
                        d.line([q('handR'), q('tip')], fill='#e90', width=2); d.text((c*110+4, row*150+2), f'{f/FPS:.2f}', fill='#000')
                d.text((4, 285), name, fill='#080'); im.save(os.path.join(sheet, name+'.png'))
    j = json.dumps(dict(fps=FPS, bones=BONES, clips=head), separators=(',', ':')).encode(); j += b' '*(-(4+len(j)) % 4); open(outP, 'wb').write(struct.pack('<I', len(j))+j+blob); print(len(head), 'clips', (len(blob)+len(j))//1024, 'KB; missing', [w for w in want if w not in head])
