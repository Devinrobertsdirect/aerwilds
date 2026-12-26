// How creatures move: how each stands, walks and watches you, and a film for every attack in shared/beasts.mjs.
import * as T from 'three';
import { creature } from './actors.js';
import { MOVES } from '../shared/beasts.mjs';
import { clamp, lerp } from '../shared/world.mjs';
const PI = Math.PI, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ease = u => (u = clamp(u, 0, 1), u * u * (3 - 2 * u)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* A pose, all optional. Lengths are in body widths, angles in radians.
   y up, z forward, p pitch (+ nose down), t twist, r roll, q squash (+ low and wide); hx hy hz head; L R arms (- is up and forward), a arms apart; w wings (- thrown back, + swept forward), c how much they stop beating;
   k front legs (- lifts them), j back legs, tl limbs of the tidecaller (- curled up, + flung out), o the rings and shards: + spread, s how fast they spin.
   Films: for each blow [the pose it draws back to, the pose it strikes to]. A leap has a third, in the air between; a dash a third, the skid. */
const CH = ['y', 'z', 'p', 't', 'r', 'q', 'hx', 'hy', 'hz', 'L', 'R', 'a', 'w', 'c', 'k', 'j', 'tl', 'o', 's'];
const FILM = {
  mossling: { butt: [[{ p: -.42, z: -.4, q: .16 }, { p: .62, z: .5, q: -.12, y: .1 }]], twice: [[{ r: .42, t: .5, z: -.2 }, { r: -.3, t: -.7, z: .35, p: .25 }], [{ r: -.42, t: -.6, z: -.1, q: .1 }, { r: .35, t: .8, z: .45, p: .35 }]], hop: [[{ q: .42, p: .12 }, { q: .5, p: .2 }, { q: -.3, p: -.5, k: -.9, j: .7 }]], puff: [[{ q: -.3, y: .12, p: -.2 }, { q: .46, p: .1 }]] },
  thornback: { gore: [[{ hx: .62, p: .14, z: -.3, k: .2 }, { hx: -.8, p: -.3, z: .45, y: .08 }]], tusks: [[{ hy: .7, hz: .3, t: .28, z: -.15 }, { hy: -.75, hz: -.4, t: -.35, z: .3, hx: .2 }], [{ hy: -.8, hz: -.3, t: -.4 }, { hy: .85, hz: .45, t: .45, z: .4, hx: -.2 }]], wait: [[{ hx: .72, p: .2, z: -.5, k: .3, r: .08 }, { hx: -.95, p: -.42, z: .7, y: .14 }]], charge: [[{ hx: .55, p: .16, z: -.45, k: .5 }, { hx: .75, p: .18, z: .2 }, { hx: -.3, p: -.2, z: -.1, k: -.5, r: .1 }]], bristle: [[{ q: .3, hx: .5, y: -.1 }, { q: -.24, hx: -.2, y: .12, t: 1.1 }]] },
  moth: { dust: [[{ p: -.5, y: .2, w: -.5 }, { p: .42, z: .3, w: .7 }]], fan: [[{ p: -.65, y: .35, w: -.8, c: .6, r: .2 }, { p: .5, z: .2, w: .9, r: -.2 }]], swoop: [[{ p: -.5, y: .7, z: -.4, w: -.7, c: .5 }, { p: .75, y: -1.1, w: -.9, c: 1 }, { p: -.2, y: -1, q: .1, w: .3, r: .25 }]], beat: [[{ p: -.3, w: -1, c: 1, y: .2 }, { p: .15, w: 1.1, c: 1, y: -.2, t: .6 }]] },
  stalker: { spit: [[{ hx: -.75, z: -.2, p: -.12 }, { hx: .5, z: .25, p: .12 }]], peck: [[{ hx: -.95, z: -.35, p: -.2, y: .05 }, { hx: 1.1, z: .55, p: .34, y: -.12 }]], pecks: [[{ hx: -.6, hy: .3, p: -.1 }, { hx: .95, hy: .2, z: .35, p: .25 }], [{ hx: -.5, hy: -.35, p: -.05 }, { hx: .95, hy: -.25, z: .45, p: .28 }], [{ hx: -1.15, z: -.45, p: -.3, y: .1 }, { hx: 1.25, z: .8, p: .45, y: -.2 }]], stab: [[{ q: .3, hx: -.7, y: -.15 }, { hx: 1.3, p: .55, q: .16, y: -.1 }, { hx: .6, p: .35, k: .9, j: 1, q: -.12 }]] },
  wisp: { shard: [[{ o: -.35, s: 5, z: -.3 }, { o: .35, z: .35, s: 1 }]], three: [[{ o: -.35, s: 6, r: .3 }, { o: .25, z: .25, r: -.2 }], [{ o: -.3, s: 6, r: -.3 }, { o: .25, z: .25, r: .2 }], [{ o: -.5, s: 10, z: -.4, y: .2 }, { o: .5, z: .5 }]], burst: [[{ o: -.65, s: 14, y: .35, q: .15 }, { o: 1.5, s: 2, y: -.4 }]] },
  sentinel: { hook: [[{ t: -.75, R: .6, L: -.5, a: .5, z: -.2 }, { t: .85, R: -1.7, L: .3, a: .15, z: .4, p: .2 }]], onetwo: [[{ t: .6, L: .5, R: -.4, a: .35 }, { t: -.6, L: -1.65, R: .3, z: .3, p: .15 }], [{ t: -.8, R: .8, L: -.6, a: .45, z: -.1 }, { t: .8, R: -1.75, L: .4, z: .45, p: .22 }]], hammer: [[{ t: .5, L: .6, R: -.3, a: .3 }, { t: -.5, L: -1.6, z: .3, p: .15 }], [{ p: -.4, L: -2.9, R: -2.9, y: .55, hx: -.4 }, { p: .55, L: -1.1, R: -1.1, y: -.55, z: .5, hx: .4 }]], spin: [[{ t: -1, a: .3, L: -.3, R: -.3 }, { t: 5.2, a: 1.45, y: -.1 }]], drop: [[{ q: .2, y: -.4, L: .5, R: .5, a: .4 }, { L: -1, R: -1, p: .5, y: -.7, q: .14 }, { L: -2.8, R: -2.8, p: -.35, a: .3 }]] },
  briarhorn: { antler: [[{ hy: -.75, hz: -.35, t: -.24, z: -.2, r: .06 }, { hy: .8, hz: .4, hx: .3, t: .34, z: .35, r: -.08 }]], rake: [[{ hx: .5, hy: .6, t: .2 }, { hx: .1, hy: -.7, hz: -.4, t: -.28, z: .2 }], [{ hx: .6, hy: -.7, t: -.25, z: -.1 }, { hx: -.55, hy: .5, hz: .4, t: .3, z: .35, p: -.1 }]], rear: [[{ p: -.62, z: -.55, y: .1, hx: .45, k: -1 }, { p: .16, z: .25, y: -.12, hx: .4, k: .1 }]], charge: [[{ hx: .7, p: .1, z: -.35, k: .55, y: -.08 }, { hx: .6, p: .12, z: .1 }, { hx: -.25, p: -.16, k: -.4, r: .08 }]], kick: [[{ p: -.12, z: .2, hy: .9, j: -.5 }, { p: .4, z: -.2, j: 1.5, hy: .5, y: .12 }]], stomp: [[{ p: -.4, k: -1.2, hx: .3, z: -.2 }, { p: .12, k: 0, y: -.14, hx: .25 }]] },
  tidecaller: { volley: [[{ p: -.3, tl: -.4, y: .15 }, { p: .3, tl: .3, z: .2 }]], surge: [[{ y: .8, tl: -.8, q: -.1 }, { y: -.7, tl: .9, q: .14 }]], lash: [[{ t: -.9, tl: -.6, r: .14 }, { t: 1.1, tl: 1.15, r: -.14, z: .3 }]], lashes: [[{ t: .8, tl: -.5 }, { t: -.8, tl: 1, z: .2 }], [{ t: -.9, tl: -.4 }, { t: .8, tl: 1, z: .25 }], [{ p: -.45, tl: -1.1, y: .6, z: -.3 }, { p: .4, tl: 1.2, y: -.4, z: .5 }]], whirl: [[{ t: -1.1, tl: -.9, y: -.3, q: .1 }, { t: 6.1, tl: 1.45, y: .2 }]], rain: [[{ y: .9, p: -.35, tl: -1.2 }, { y: 0, p: .1, tl: .3 }]] },
  glasswing: { fan: [[{ p: -.4, w: -.8, c: .8, y: .2 }, { p: .3, w: .8, c: .5, z: .2 }]], strafe: [[{ r: .5, p: -.1 }, { r: .35, p: .2 }], [{ r: -.1 }, { r: -.1, p: .25 }], [{ r: -.55 }, { r: -.4, p: .3, z: .2 }]], dive: [[{ p: -.55, y: .8, z: -.5, w: -.6 }, { p: .55, y: -1.05, w: -1, c: 1 }, { p: -.25, y: -.9, w: .3, r: .2 }]], sting: [[{ p: -.6, z: -.4, y: .2, hx: .3 }, { p: -1.05, z: .55, y: -.5, hx: .7 }]], gust: [[{ p: -.45, w: -1.1, c: 1, y: .25 }, { p: .1, w: 1.2, c: 1, y: -.2, z: -.15 }]] },
  basalt: { hook: [[{ t: -.7, R: .7, a: .4, r: .08, z: -.1 }, { t: .75, R: -1.6, L: .35, z: .3, p: .16, r: -.06 }]], onetwo: [[{ t: .6, L: .6, a: .3 }, { t: -.6, L: -1.6, z: .25, p: .14 }], [{ t: -.8, R: .85, a: .4, z: -.05 }, { t: .8, R: -1.7, z: .35, p: .18 }]], hammer: [[{ p: -.24, L: -2.9, R: -2.9, y: .1, hx: -.3 }, { p: .42, L: -1.05, R: -1.05, y: -.2, z: .3, hx: .35 }]], late: [[{ t: .6, L: .6 }, { t: -.55, L: -1.5, z: .2 }], [{ t: -.7, R: .7 }, { t: .6, R: -1.5, z: .25 }], [{ p: -.3, L: -3, R: -3, y: .14, a: .2, hx: -.4 }, { p: .5, L: -1, R: -1, y: -.24, z: .35, hx: .4 }]], lob: [[{ p: -.28, R: 1.1, t: -.6, L: -.8 }, { p: .25, R: -2.3, t: .5, L: .4, z: .15 }]], quake: [[{ r: .2, k: -.9, a: .55, y: .1 }, { r: -.06, k: 0, y: -.18, a: .2, q: .06 }]], drop: [[{ q: .16, y: -.16, L: .8, R: .8, p: .15 }, { L: -.9, R: -.9, q: .16, y: -.22, p: .3 }, { L: -2.8, R: -2.8, p: -.2, a: .3, k: .5 }]] },
  sovereign: { cut: [[{ t: -.8, R: -2.4, L: .3, a: .3, z: -.15 }, { t: .85, R: -.5, L: .5, z: .4, p: .18 }]], three: [[{ t: -.7, R: -2.2 }, { t: .7, R: -.4, z: .3 }], [{ t: .8, L: -2.2, R: .3 }, { t: -.7, L: -.4, z: .35 }], [{ p: -.24, L: -2.7, R: -2.7, y: .3, z: -.3, hx: -.3 }, { p: .4, L: -.8, R: -.8, z: .7, y: -.15 }]], lunge: [[{ t: -.7, R: .9, z: -.5, p: -.15, L: -1.2 }, { t: .3, R: -1.6, p: .45, L: .8 }, { t: .1, R: -.9, p: -.1, a: .5 }]], volley: [[{ a: .5, L: -.9, R: -.9, s: 5, y: .2, o: -.15 }, { a: 1.2, L: -1.5, R: -1.5, z: .2, o: .2 }]], rain: [[{ L: -2.9, R: -2.9, a: .35, y: .5, hx: -.5, s: 6 }, { L: -.4, R: -.4, a: .8, y: 0, hx: .3 }]], knell: [[{ a: .1, L: -2.6, R: -2.6, y: .55, o: -.25 }, { a: .5, L: -.3, R: -.3, y: -.35, p: .2, o: .4 }]], halo: [[{ a: .1, o: -.3, s: 14, q: .06 }, { a: 1.5, o: .8, s: 9, t: 1.2 }]], judge: [[{ q: .1, y: -.3, a: .4, L: .5, R: .5, s: 8 }, { p: .4, L: -.7, R: -.7, y: -.4, q: .08, o: .5 }, { p: -.25, L: -3, R: -3, a: .2, o: -.2, s: 12 }]], five: [[{ t: -.7, R: -2.2 }, { t: .7, R: -.4, z: .25 }], [{ t: .7, L: -2.2 }, { t: -.7, L: -.4, z: .3 }], [{ t: -.8, R: -1.4, a: .8 }, { t: .9, R: -1.4, a: .2, z: .35 }], [{ t: 1, L: -1.5, R: .6, a: .7, z: -.2 }, { t: -.9, L: -1.4, z: .5, p: .2 }], [{ p: -.3, L: -3, R: -3, y: .7, hx: -.4, s: 12 }, { p: .45, L: -.8, R: -.8, y: -.3, z: .4, o: .5 }]] },
};
for (const [k, a, b] of [['briarhorn', 'twocharge', 'charge'], ['glasswing', 'twodive', 'dive']]) FILM[k][a] = [FILM[k][b][0], FILM[k][b][0]];
export const films = FILM;
const none = {}, mix = (a, b, u, out) => { for (const c of CH) out[c] = (a[c] || 0) * (1 - u) + (b[c] || 0) * u; return out; };
/** The pose u seconds into a move. Slow to draw back, a held breath, then the blow all at once. */
export function posed(kind, m, u, out = {}) {
  const F = FILM[kind][m.n]; let from = none, t0 = 0;
  for (let i = 0; i < m.hits.length; i++) {
    const h = m.hits[i], [O, S, A] = F[i], air = h.leap || 0, snap = h.dash ? .1 : air ? .07 : .11, hit = h.at, off = hit - Math.max(air, snap), open = t0 + (off - t0) * .62;
    if (u < open) return mix(from, O, ease((u - t0) / (open - t0)), out);
    if (u < off) { mix(O, O, 0, out); const e = (u - open) / (off - open); for (const c of CH) out[c] *= 1 + .1 * e; return out; }
    if (air && u < hit - snap) return mix(O, A, ease((u - off) / (air * .4)), out);
    if (u < hit) { const e = clamp((u - (hit - snap)) / snap, 0, 1); return mix(air ? A : O, S, e * e, out); }
    if (h.dash && u < hit + h.for) return mix(S, S, 0, out);
    const end = hit + (h.for || 0), next = m.hits[i + 1], P = h.dash ? A : S;
    if (h.dash && u < end + .3) return mix(S, A, ease((u - end) / .3), out);
    if (!next) { const back = end + (h.dash ? .3 : 0), hold = back + (m.end - back) * .42; if (u < hold) { const e = u - hit; mix(P, P, 0, out); for (const c of CH) out[c] *= 1 + Math.exp(-e * 9) * Math.sin(e * 26) * .16; return out; } return mix(P, none, ease((u - hold) / (m.end - hold)), out); }
    from = P; t0 = end + (h.dash ? .3 : .08); if (u < t0) return mix(P, P, 0, out);
  }
  return mix(none, none, 0, out);
}
const spring = (o, k, to, f, z, dt) => { const s = o[k] ||= [to, 0], w = f * 6.283; s[1] += (w * w * (to - s[0]) - 2 * z * w * s[1]) * dt; s[0] += s[1] * dt; return s[0]; };
const RIDE = { mossling: .42, thornback: .72, stalker: 1.45, briarhorn: 2.4, basalt: 1.9 };

export class Creature {
  constructor(kind) {
    this.kind = kind; Object.assign(this, creature(kind)); this.t = Math.random() * 9; this.flash = this.die = this.walk = this.dz = this.rec = this.recV = this.v = 0; this.big = ['briarhorn', 'tidecaller', 'glasswing', 'basalt', 'sovereign'].includes(kind); this.base = this.glow?.emissiveIntensity || 2; this.size = this.big ? 3 : 1;
    this.sp = {}; this.P = {}; this.out = Object.fromEntries(CH.map(c => [c, 0])); this.legs.forEach(l => { l.userData.y = l.position.y; l.userData.z = l.position.z; }); this.spin.forEach(g => g.userData.k = g.scale.x); this.fallTo = Math.random() < .5 ? -1 : 1;
  }
  /** name is one of its MOVES; late: how far in it already is. */
  tell(name, late = 0) { this.mv = MOVES[this.kind].find(m => m.n === name) || null; this.u = late; this.cue = 0; }
  hit(k = 1, side = 0) { this.flash = 1; this.popT = 0; this.popK = Math.min(1.6, k); this.recV += 7 * k; this.reel = side; }
  stun(d) { this.dazeT = d; this.mv = null; } broken(d) { this.dazeT = d; this.kneel = 1; this.mv = null; } flinch() { this.mv = null; this.recV += 6; }
  stop(d, jar = 0) { this.freeze = Math.max(this.freeze || 0, d); this.jar = jar; }
  /** look: which way you are from its nose. onCue(red): the instant before a blow, when it is too late for it to turn. */
  update(dt, speed, state, dead, look = 0, onCue) {
    if (this.freeze > 0) { this.freeze -= dt; dt *= .05; }
    this.t += dt; const t = this.t, b = this.body, S = this.size, R = this.root, heft = this.big ? .3 : 1; this.dazeT = Math.max(0, (this.dazeT || 0) - dt); if (!this.dazeT) this.kneel = 0; this.dz = damp(this.dz, this.dazeT > 0 ? 1 : 0, this.dazeT > 0 ? 12 : 5, dt); this.kn = damp(this.kn || 0, this.kneel ? 1 : 0, this.kneel ? 9 : 4, dt);
    this.recV += (-190 * this.rec - 13 * this.recV) * dt; this.rec = clamp(this.rec + this.recV * dt, -.6, .6); this.flash = Math.max(0, this.flash - dt * 6); this.die = dead ? Math.min(1, this.die + dt * (this.big ? .55 : 1.3)) : 0;
    // the attack, if there is one
    const o = this.out; if (this.mv) {
      this.u += dt; posed(this.kind, this.mv, this.u, this.P); const h = this.mv.hits[this.cue]; if (h && this.u > h.at - .32) { this.cue++; onCue?.(!!(h.red || h.dash || h.ring || h.marks), this.cue - 1); } if (this.u > this.mv.end) this.mv = null;
    } else mix(none, none, 0, this.P); for (const c of CH) { const full = c === 't' && Math.abs(this.P.t) > 3; o[c] = damp(o[c], this.P[c], full ? 60 : 42, dt); } if (Math.abs(o.t) > PI && !(Math.abs(this.P.t) > 3)) o.t = wrap(o.t); const busy = this.mv ? 1 : 0; this.act = damp(this.act || 0, busy, 10, dt); const calm = 1 - this.act;
    // what the body feels: speeding up, turning
    const turn = clamp(wrap(R.rotation.y - (this.h ?? R.rotation.y)) / Math.max(dt, .001), -6, 6); this.h = R.rotation.y; const was = this.v; this.v = damp(this.v, speed, 9, dt); const n = Math.max(1, Math.ceil(dt / .012)); let lean = 0, bank = 0; for (let i = 0; i < n; i++) { lean = spring(this.sp, 'l', clamp((this.v - was) / Math.max(dt, .001) * .012, -.22, .22), 1.6, .5, dt / n); bank = spring(this.sp, 'b', clamp(-turn * .07, -.22, .22), 1.5, .55, dt / n); }
    // legs: diagonal pairs whose stride matches the ground, lifted on the way forward
    const L = RIDE[this.kind], v = this.v, hover = !L; let bob = 0, sway = 0, nod = 0;
    if (L) {
      const go = clamp(v / (this.big ? 2 : 1.5), 0, 1), A = lerp(.2, this.big ? .42 : .58, clamp(v / (this.big ? 7 : 6), 0, 1)); this.walk = (this.walk + v * dt * PI / (2 * L * Math.sin(A))) % (PI * 2 * 100); const two = this.legs.length === 2;
      this.legs.forEach((l, i) => { const front = two ? 0 : i % 2, ph = this.walk + (two ? i * PI : (i === 0 || i === 3 ? 0 : PI) + (this.big ? front * .5 : 0)), sw = Math.sin(ph), up = Math.max(0, Math.cos(ph)), ch = two ? o.k * (i ? 1 : 0) : front ? o.k : o.j; l.rotation.x = -sw * A * go + ch * (two ? .8 : 1) - (this.kn * .5) + (dead ? this.die * (i % 2 ? 1 : -1) * .5 : 0); l.position.y = l.userData.y + up * L * .16 * go + (ch < 0 ? -ch * L * .12 : 0); l.rotation.z = (i < this.legs.length / 2 ? -1 : 1) * (Math.max(0, o.q) * .4 + this.kn * .25); });
      bob = Math.abs(Math.sin(this.walk)) * L * .07 * go; sway = Math.sin(this.walk) * .05 * go; nod = Math.sin(this.walk * 2) * .06 * go;
    } else bob = Math.sin(t * (this.big ? 1.3 : 2)) * (this.big ? .22 : .14) * (1 - this.act * .6);
    const breath = Math.sin(t * (this.big ? 1.3 : 2.3)) * (this.big ? .012 : .022);
    // wings beat harder when it hurries or draws back; a held pose stops them
    const fl = this.kind === 'glasswing' ? 21 : 12; this.beat = (this.beat || 0) + dt * fl * (1 + clamp(v / 8, 0, .5)); for (const [w, sd, k] of this.wings) { const f = Math.sin(this.beat + (k < 0 ? .9 : 0)) * .55 * (1 - clamp(o.c, 0, 1)); w.rotation.z = sd * (f + .3 + o.y * .1 + Math.max(0, -o.w) * .55 - Math.max(0, o.w) * .35) * (1 - this.dz * .7); w.rotation.y = (k < 0 ? sd * .42 : 0) + sd * -o.w * .55; w.rotation.x = -.6 - o.w * .25; }
    for (const g of this.spin) { g.rotation.y += dt * g.userData.w * (1 + o.s + v * .2) * (1 - this.dz * .8); g.scale.setScalar(Math.max(.2, 1 + o.o + (dead ? this.die * 1.5 : 0))); }
    this.tail.forEach((seg, i) => { const a = i / this.tail.length * PI * 2, front = Math.cos(a) * .5 + .5; seg.forEach((m, k) => { const wave = Math.sin(t * 1.6 - k * .7 + i * 1.3) * (.13 + k * .015) * (1 - this.act * .7); m.rotation.x = -.16 + wave - v * .03 + (k ? -o.tl * .12 : -o.tl * .95 * (.35 + front * .65)) + Math.max(0, -o.tl) * (k ? .42 : -.7) * (.4 + front * .6) - this.dz * .1; m.rotation.z = Math.sin(t * 1.1 + i - k * .5) * .06 - bank * .6; }); });
    if (this.arms) this.arms.forEach((arm, i) => { const sd = i ? 1 : -1, my = i ? o.R : o.L, sw = L ? Math.sin(this.walk) * .32 * sd * clamp(v / 2, 0, 1) : Math.sin(t * 1.4 + i * 2) * .07; arm.rotation.x = my + sw * calm - lean * 1.2 + this.dz * .15; arm.rotation.z = sd * (.1 + o.a + breath * 2 + this.dz * .1); });
    // the head finds you
    this.gaze = damp(this.gaze || 0, state === 0 && !this.mv ? Math.sin(t * .5) * .4 : clamp(look, -.85, .85) * calm, 5, dt); if (this.head) { const hd = this.head.rotation; hd.x = o.hx + nod * .8 + breath * 2 - lean * .5 + this.dz * .5 - this.rec * .5 + this.die * .5; hd.y = o.hy + this.gaze - sway + Math.sin(t * 7) * .12 * this.dz; hd.z = o.hz + this.dz * Math.sin(t * 5.1) * .22 + bank * .4; }
    const D = ease(this.die), q = clamp(o.q + breath + this.flash * .05 + this.kn * .08, -.45, .6), side = this.fallTo; this.popT = (this.popT ?? 9) + dt; const pop = this.popT < .5 ? this.popK * (this.big ? .07 : .2) * Math.exp(-8 * this.popT) * Math.cos(this.popT * 27) : 0, jar = this.freeze > 0 && this.jar ? Math.sin(performance.now() * .11) * this.jar * (this.big ? .07 : .05) : 0;
    b.position.set(sway * S * .4 + jar, (o.y * S + bob - this.dz * .08 * S - this.kn * (hover ? .8 : .16) * S) * (1 - D) - D * (hover ? (this.root.position.y > 0 ? S * .9 : 0) : 0), o.z * S - this.rec * heft * .9);
    b.rotation.set(o.p + lean + nod * .3 - this.rec * heft * .75 + this.kn * (this.big ? .2 : .32) + (hover ? v * .025 : 0) + D * (hover ? .9 : .15), o.t + (L ? 0 : this.gaze * .35), o.r + bank + sway + this.dz * heft * Math.sin(t * 4) * .13 + (this.reel || 0) * this.rec * heft + D * side * (hover ? .5 : 1.35));
    const thin = dead && this.die > .7 ? 1 - (this.die - .7) / .3 : 1; R.scale.set((1 + q * .5 + pop * .6) * thin, (1 - q * .7 + pop * .35) * thin, (1 + q * .5 - pop) * thin);
    const near = this.mv?.hits[this.cue], heat = this.mv ? clamp(1 - ((near?.at ?? 9) - this.u) / .9, 0, 1) : 0; this.heat = damp(this.heat || 0, heat, 14, dt); if (this.glow) this.glow.emissiveIntensity = this.base * (1 + this.heat * 2.4 + this.flash * 3) * (1 - this.dz * .65) * (1 - D * .9);
  }
}
