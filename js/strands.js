// Long hair that swings: a few locks around the head, each a chain of points with weight, drag and spring, kept out of the head, neck and shoulders.
import * as T from 'three';
const LOCKS = [-2.05, -1.05, 0, 1.05, 2.05], LINKS = 4, TOP = 1.52, STEP = 1 / 90; // angles around the head, 0 is straight behind
/** When a model loads: find its long hair, hang bones through it, and hand each hair point to the nearest two locks. Returns null for short hair. */
export function comb(h, pos, si, sw, off) {
  const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const ti = h.bones.indexOf('tail'), hi = h.bones.indexOf('head'), H = [0, 0, 0]; if (ti < 0) return null; { let i = hi; const up = { head: 'chest', chest: 'torso', torso: 'hips' }; while (i >= 0) { for (let k = 0; k < 3; k++) H[k] += h.offset[i][k]; i = h.bones.indexOf(up[h.bones[i]]); } }
  const list = []; let low = 9; for (let v = 0; v < h.verts; v++) { let t = 0; for (let k = 0; k < 4; k++) if (si[v * 4 + k] === ti) t += sw[v * 4 + k]; if (t > 12) { list.push(v); if (t > 60) low = Math.min(low, pos[v * 3 + 1]); } }
  const body = h.bones.indexOf('torso'), chest = h.bones.indexOf('chest'), real = v => { const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; return y > 1.46 ? 1 : (1 - smooth(.13, .22, off[v])) * smooth(1.02, 1.16, y) * (Math.abs(x) < .15 && z > H[2] + .07 ? 0 : 1); };
  if (list.length < 400 || TOP - low < .16) return null;
  const gap = (TOP - low) / LINKS, ang = v => Math.atan2(pos[v * 3], -(pos[v * 3 + 2] - H[2])), sum = LOCKS.map(() => Array.from({ length: LINKS + 1 }, () => [0, 0, 0, 0]));
  const near = a => LOCKS.map((l, i) => [Math.abs(a - l), i]).sort((p, q) => p[0] - q[0]);
  for (const v of list) { const i = near(ang(v))[0][1], y = pos[v * 3 + 1], k = Math.max(0, Math.min(LINKS, Math.round((TOP - y) / gap))), s = sum[i][k]; for (let c = 0; c < 3; c++) s[c] += pos[v * 3 + c]; s[3]++; }
  const locks = []; sum.forEach((s, i) => { if (s.reduce((a, k) => a + k[3], 0) < 120) return; const p = []; for (let k = 0; k <= LINKS; k++) { const q = s[k][3] > 8 ? [s[k][0] / s[k][3], TOP - k * gap, s[k][2] / s[k][3]] : k ? [p[k - 1][0], TOP - k * gap, p[k - 1][2]] : [Math.sin(LOCKS[i]) * .09, TOP, H[2] - Math.cos(LOCKS[i]) * .09]; p.push(q); } locks.push({ a: LOCKS[i], p: p.map(q => q.map((x, c) => x - H[c])), at: h.bones.length + locks.length * LINKS }); });
  if (!locks.length) return null;
  const idx = new Uint8Array(si), wt = new Uint8Array(sw);
  for (const v of list) {
    const w = new Map(), add = (b, x) => x > 0 && w.set(b, (w.get(b) || 0) + x); let mine = 0; for (let k = 0; k < 4; k++) { const b = si[v * 4 + k], x = sw[v * 4 + k]; if (b === ti || b === hi) mine += x; else add(b, x); } { const t = real(v), y = pos[v * 3 + 1], c = smooth(1.06, 1.28, y); add(chest, mine * (1 - t) * c); add(body, mine * (1 - t) * (1 - c)); mine *= t; }
    const a = ang(v), o = locks.map(l => [Math.abs(a - l.a), l]).sort((p, q) => p[0] - q[0]), d0 = o[0][0], d1 = o[1]?.[0] ?? 9, side = Math.max(0, .5 - (d1 - d0) * .9), f = (TOP - pos[v * 3 + 1]) / gap - .5, j = Math.floor(f), u = f - j;
    for (const [l, share] of [[o[0][1], 1 - side], [o[1]?.[1], side]]) if (l && share > 0) for (const [k, x] of [[j, 1 - u], [j + 1, u]]) add(k < 0 ? hi : l.at + Math.min(k, LINKS - 1), mine * share * x);
    const best = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), all = best.reduce((s, b) => s + b[1], 0); let left = 255; for (let k = 0; k < 4; k++) { const b = best[k], x = b ? k === best.length - 1 ? left : Math.min(left, Math.round(b[1] / all * 255)) : 0; idx[v * 4 + k] = b ? b[0] : 0; wt[v * 4 + k] = x; left -= x; }
  }
  const bones = [], offset = [], inverse = []; for (const l of locks) for (let k = 0; k < LINKS; k++) { bones.push('lock' + bones.length); offset.push(l.p[k]); inverse.push([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...l.p[k].map((x, c) => -(x + H[c])), 1]); }
  return { locks, gap, bones, offset, inverse, idx, wt };
}
const M = new T.Matrix4(), I = new T.Matrix4(), v = new T.Vector3(), w = new T.Vector3(), g = new T.Vector3(), r0 = new T.Vector3(), r1 = new T.Vector3();
/** One person's hair. B holds the bones by name, head and chest are the bones it hangs from and rests on. */
export class Strands {
  constructor(hair, B) { this.h = hair; this.head = B.head; this.chest = B.chest; this.arms = [B.armR, B.armL]; this.t = 0; this.locks = hair.locks.map((l, i) => ({ rest: l.p.map(p => new T.Vector3(...p)), now: l.p.map(() => new T.Vector3()), old: l.p.map(() => new T.Vector3()), b: Array.from({ length: LINKS }, (_, k) => B['lock' + (i * LINKS + k)]) })); this.fresh = true; this.balls = [[new T.Vector3(), .112], [new T.Vector3(), .070], [new T.Vector3(), .128], [new T.Vector3(), .095], [new T.Vector3(), .095]]; }
  step(dt, wind = 0) {
    this.head.updateWorldMatrix(true, false); for (const a of this.arms) a.updateWorldMatrix(true, false); M.copy(this.head.matrixWorld); const B = this.balls;
    B[0][0].set(0, .125, .005).applyMatrix4(M); B[1][0].set(0, .0, .01).applyMatrix4(M); B[2][0].set(0, .13, -.005).applyMatrix4(this.chest.matrixWorld); this.arms.forEach((a, i) => B[3 + i][0].setFromMatrixPosition(a.matrixWorld));
    if (this.fresh || this.locks[0].now[0].distanceToSquared(v.copy(this.locks[0].rest[0]).applyMatrix4(M)) > 2.2) { for (const l of this.locks) l.rest.forEach((p, k) => { l.now[k].copy(p).applyMatrix4(M); l.old[k].copy(l.now[k]); }); this.fresh = false; }
    this.t = Math.min(this.t + dt, .06); const n = Math.floor(this.t / STEP); this.t -= n * STEP; this.clock = (this.clock || 0) + dt; const from = n ? this.locks.map(l => l.now[0].clone()) : null;
    for (let s = 1; s <= n; s++) this.locks.forEach((l, li) => {
      const root = v.copy(l.rest[0]).applyMatrix4(M); l.now[0].lerpVectors(from[li], root, s / n);
      for (let k = 1; k <= LINKS; k++) {
        const p = l.now[k], o = l.old[k], len = r0.copy(l.rest[k]).distanceTo(l.rest[k - 1]); w.copy(p).sub(o).multiplyScalar(.972); if (w.lengthSq() > .0225) w.setLength(.15); o.copy(p); p.add(w); p.y -= 9.8 * STEP * STEP * .85; if (wind) p.x += Math.sin(this.clock * 2.1 + li + k * .6) * wind * STEP * STEP;
        g.copy(l.rest[k]).applyMatrix4(M).sub(p); p.addScaledVector(g, [0, .10, .038, .018, .010][k]); // hair remembers how it was cut, less toward the tips
        for (let b = 0; b < B.length; b++) { const [c, R] = B[b], d = w.copy(p).sub(c), q = d.length(), keep = Math.min(R, this.rest(l, k, b)); if (q < keep && q > 1e-4) p.copy(c).addScaledVector(d, keep / q); }
        g.copy(l.rest[k]).applyMatrix4(M); w.copy(p).sub(g); const far = .05 + k * .05; if (w.lengthSq() > far * far) p.copy(g).add(w.setLength(far + (w.length() - far) * .25));
        w.copy(p).sub(l.now[k - 1]); const q = w.length() || 1; p.copy(l.now[k - 1]).addScaledVector(w, len / q);
      }
    });
    I.copy(M).invert(); for (const l of this.locks) for (let k = 0; k < LINKS; k++) { r0.copy(l.now[k]).applyMatrix4(I); r1.copy(l.now[k + 1]).applyMatrix4(I).sub(r0).normalize(); if (k) l.b[k].position.copy(r0); w.copy(l.rest[k + 1]).sub(l.rest[k]).normalize(); l.b[k].quaternion.setFromUnitVectors(w, r1); }
  }
  /** Locks that lie close to the body in the painting may stay that close: nothing is pushed out farther than it was drawn. */
  rest(l, k, b) { const c = l.keep ||= []; const id = k * 8 + b; if (c[id] === undefined) { const at = [[0, .125, .005], [0, 0, .01], [0, -.205, .0], [-.18, -.105, 0], [.18, -.105, 0]][b]; c[id] = l.rest[k].distanceTo(r1.set(...at)) * .97; } return c[id]; }
}
