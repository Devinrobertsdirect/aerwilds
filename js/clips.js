// Moves drawn by animators: Quaternius' Universal Animation Libraries (CC0) and Mixamo (Adobe, free to use inside a game; never hand out the raw files), turned onto the hero's skeleton by tools/motion/retarget.py.
// Each joint is a quaternion, eased from whatever the body was already doing (motion.js) into the clip and back out again.
import * as T from 'three';
import { ENDS, RELICS } from '../shared/relics.mjs';
import { relicProp } from './relics.js';
import { MOVES3 } from './trio.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
let M = null, D = null, at = 0; const q0 = new T.Quaternion(), q1 = new T.Quaternion(), e = new T.Euler();
const JOINTS = { hips: o => o.hips, torso: o => o.torso, chest: o => o.chest, head: o => o.head }; for (const n of ['arm', 'fore', 'hand', 'leg', 'shin', 'foot']) { JOINTS[n + 'R'] = o => o[n][0]; JOINTS[n + 'L'] = o => o[n][1]; }
const LEGS = /^(leg|shin|foot)/;
export async function loadClips(url = 'assets/moves.bin') { const r = await fetch(url); if (!r.ok) throw new Error(r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true); M = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); at = 4 + n; D = new Int16Array(b, at); return M; }
export const ready = () => !!M;
/* time: [seconds since it began, clip, moment in that clip]. Between two marks of one clip it plays through; a new clip or an earlier moment is a cut. The blow is the mark that falls when the rules say it does.
   near: how much of the clip's own travel to keep. two: how firmly the left hand joins the right. fly: where a thrown scythe goes, [u, x, y, z, turn, how far out of the hand], u in T. */
const A = 'Sword_Regular_A', C = 'Sword_Regular_C', RC = 'Sword_Regular_Combo', HC = 'Sword_Heavy_Combo', ARC = 'Knight-ironarc', SLAM = 'Knight-2', N = (...t) => t;
export const PLAYS = [
  { 20: { time: [N(0, 'Sword_Dash', .03), N(.24, 'Sword_Dash', .30), N(.36, 'Sword_Dash', .5), N(.8, 'Sword_Dash', 1.1), N(1.05, 'Sword_Dash', 1.5)] }, 21: { time: [N(0, C, .1), N(.36, C, .72), N(.5, C, .84), N(.95, C, 1.15), N(1.35, C, 1.85)] } },
  { 20: { two: 1, time: [N(0, ARC, .2), N(.3, ARC, .67), N(.44, ARC, .8), N(.7, ARC, .98), N(1.05, ARC, 1.27)] }, 21: { two: .8, body: 1, near: .25, time: [N(0, SLAM, .3), N(.32, SLAM, .95), N(.5, SLAM, 1.25), N(1.0, SLAM, 1.34), N(1.32, SLAM, 1.95), N(1.6, SLAM, 2.33)] } },
  { 20: { T: .28, fly: [[0, -.3, 1.3, .4, 0, 0], [.35, -.3, 1.4, .8, 0, .2], [1, 0, 1.25, 7.8, 0, 1], [1.5, .1, 1.1, 6.6, .3, 1], [2.3, -.3, 1.3, 1.2, 0, .5], [2.7, -.3, 1.3, .4, 0, 0]], time: [N(0, 'Punch_Cross', .02), N(.28, 'Punch_Cross', .24), N(.5, 'Punch_Cross', .5), N(.95, 'Punch_Cross', 1)] },
    21: { T: .58, ring: 4.4, fly: [[0, 0, 1.4, 0, 0, 0], [.12, 0, 1.2, 0, 0, 1], [.95, 0, .9, 0, 0, 1], [1.25, 0, 1.2, 0, 0, 0]], time: [N(0, HC, 1.28), N(.36, HC, 1.83), N(.6, HC, 2.02), N(1.2, HC, 2.24)] } },
  { 20: { time: [N(0, 'Punch_Jab', 0), N(.18, 'Punch_Jab', .2), N(.42, 'Punch_Jab', .42), N(.8, 'Punch_Jab', .87)] }, 21: { time: [N(0, 'Zombie_Scratch', .12), N(.38, 'Zombie_Scratch', .64), N(.7, 'Zombie_Scratch', .92), N(1.25, 'Zombie_Scratch', 1.5)] } },
  { 20: { time: [N(0, 'Melee_Hook', .04), N(.18, 'Melee_Hook', .24), N(.36, 'Melee_Hook', .47), N(.361, 'Melee_Hook_Rec', 0), N(.72, 'Melee_Hook_Rec', .5)] }, 21: { time: [N(0, RC, .06), N(.16, RC, .23), N(.36, RC, .7), N(.62, RC, 1.53), N(.8, RC, 1.75), N(1.3, RC, 2.5)] } },
];
/** The strikes the skill trees open. */
const ART = [
  { 22: { near: .3, time: [N(0, 'Ranger-wildhunt', .7), N(.3, 'Ranger-wildhunt', 1.0), N(.66, 'Ranger-wildhunt', 1.7), N(1.0, 'Ranger-wildhunt', 2.1), N(1.4, 'Ranger-wildhunt', 2.7)] }, 23: { body: 1, near: .3, time: [N(0, 'Ranger-divingsmash', .45), N(.5, 'Ranger-divingsmash', 1.1), N(.75, 'Ranger-divingsmash', 1.37), N(1.35, 'Ranger-divingsmash', 2.1)] } },
  { 22: { two: .8, near: .3, time: [N(0, 'Knight-1', .4), N(.4, 'Knight-1', .87), N(.95, 'Knight-1', 1.77), N(1.5, 'Knight-1', 2.4), N(1.8, 'Knight-1', 2.8), N(2.35, 'Knight-1', 3.5)] }, 23: { two: .6, body: 1, near: .3, time: [N(0, 'Knight-shieldbreak_dash', .2), N(.28, 'Knight-shieldbreak_dash', .55), N(.42, 'Knight-shieldbreak_dash', .7), N(1, 'Knight-shieldbreak_dash', 1.45)] } },
  { 22: { near: .3, time: [N(0, 'Ranger-lowsweep', .4), N(.4, 'Ranger-lowsweep', .92), N(.6, 'Ranger-lowsweep', 1.1), N(1.25, 'Ranger-lowsweep', 2)] }, 23: { near: .3, time: [N(0, 'Ranger-spinningsweep', .4), N(.28, 'Ranger-spinningsweep', .73), N(.58, 'Ranger-spinningsweep', 1.17), N(1.3, 'Ranger-spinningsweep', 2.2)] } },
  { 22: { body: 1, near: .3, time: [N(0, 'Mage-meteor', .5), N(.6, 'Mage-meteor', 1.27), N(.85, 'Mage-meteor', 1.6), N(1.5, 'Mage-meteor', 2.6)] }, 23: { near: .3, time: [N(0, 'Mage-arcanebolt_air', .43), N(.36, 'Mage-arcanebolt_air', 1.0), N(.6, 'Mage-arcanebolt_air', 1.27), N(1.2, 'Mage-arcanebolt_air', 2)] } },
  { 22: { near: .3, time: [N(0, 'Rogue-execute_dash', .25), N(.22, 'Rogue-execute_dash', .5), N(.4, 'Rogue-execute_dash', .8), N(1.05, 'Rogue-execute_dash', 1.75)] }, 23: { body: 1, near: .3, time: [N(0, 'Rogue-twinfangs_air', .4), N(.42, 'Rogue-twinfangs_air', 1.1), N(.55, 'Rogue-twinfangs_air', 1.25), N(1.15, 'Rogue-twinfangs_air', 1.85)] } },
];
ART.forEach((a, i) => Object.assign(PLAYS[i], a)); PLAYS.push(...MOVES3);
export const RELICPLAY = [
  { two: 1, prop: 0, time: [N(0, HC, .04), N(.42, HC, .44), N(.6, HC, .62), N(1.0, HC, .78), N(1.4, HC, .84)] },
  { prop: 1, cast: [.28, 1.04, 15], time: [N(0, 'OverhandThrow', 0), N(.3, 'OverhandThrow', .36), N(.5, 'OverhandThrow', .6), N(1.1, 'OverhandThrow', 1.12), N(1.3, 'OverhandThrow', 1.33)] },
  { prop: 2, time: [N(0, 'Shield_Dash', .02), N(.14, 'Shield_Dash', .14), N(.42, 'Shield_Dash', .46), N(.9, 'Shield_Dash', 1.05)] },
  { two: 1, prop: 3, time: [N(0, HC, 2.0), N(.45, HC, 2.37), N(.74, HC, 2.6), N(1.2, HC, 3.1), N(1.7, HC, 3.9)] },
  { prop: 4, time: [N(0, 'Consume', 0), N(.42, 'Consume', .45), N(.95, 'Consume', .85), N(1.3, 'Consume', 1.33)] },
  { prop: 5, time: [N(0, 'Slide_Start', .05), N(.15, 'Slide_Start', .31), N(.42, 'Slide_Start', .83), N(.421, 'Slide_Exit', 0), N(.8, 'Slide_Exit', .5)] },
];
/** What the body does when it is hit hard enough to stop choosing. */
export const HURTS = {
  floor: { body: 1, quick: .05, time: [N(0, 'Hit_Knockback', .02), N(.4, 'Hit_Knockback', .4), N(.55, 'Hit_Knockback', .8), N(.551, 'LayToIdle', .05), N(1.2, 'LayToIdle', 1.35), N(1.4, 'LayToIdle', 1.53)] },
  break: { body: 1, quick: .05, time: [N(0, 'Idle_Shield_Break', .03), N(.35, 'Idle_Shield_Break', .3), N(1.05, 'Idle_Shield_Break', .95)] },
};
export const playOf = (style, k) => !M ? null : k >= 30 ? RELICPLAY[k - 30] : PLAYS[style | 0]?.[k];
/** Begin one. It takes the place of whatever strike was playing. */
export function begin(o, d, k = -1) { if (!d || !M) return false; drop(o); o.clip = { d, k, t: 0, w: 0, off: 0, end: d.time.at(-1)[0] }; if (d.prop != null) { o.prop = relicProp(d.prop); const side = d.prop === 2 || d.prop === 4; if (d.prop === 5) { o.prop.userData.pair.forEach((g, i) => o.shin[i].add(g)); } else (d.prop === 2 ? o.fore[1] : o.hand[side ? 1 : 0]).add(o.prop); } return true; }
/** Something interrupted it: let go quickly. */
export function cancel(o) { if (o.clip) o.clip.off = Math.max(o.clip.off, .001); }
function drop(o) { if (o.prop) { o.prop.removeFromParent(); o.prop.userData.pair?.forEach(g => g.removeFromParent()); o.prop = null; if (o.sword) o.sword.visible = true; if (o.off) o.off.visible = true; } o.clip = null; }
function moment(d, t) { const L = d.time; let i = 0; while (i < L.length - 2 && t >= L[i + 1][0]) i++; const [a, n, x] = L[i], [b, m, y] = L[i + 1]; return [n, m === n && y >= x ? x + (y - x) * clamp((t - a) / (b - a), 0, 1) : x]; }
const joint = (i, o, out) => out.set(D[i + o], D[i + o + 1], D[i + o + 2], D[i + o + 3]).normalize();
/** Lay the clip over a body that has already been posed this frame. moving: 0 standing, 1 running. */
export function play(o, dt, moving) {
  const c = o.clip; if (!c) return 0; if (o.freeze > 0 && c.d.body) o.freeze = Math.min(o.freeze, .12); c.t += dt; if (c.off) c.off += dt; const { d } = c; c.legs = c.legs == null ? 1 - moving * .8 : c.legs + ((d.body ? 1 : 1 - moving * .8) - c.legs) * (1 - Math.exp(-12 * dt));
  const w = c.w = ease(0, d.quick || .075, c.t) * (1 - ease(c.end - .3, c.end, c.t)) * (1 - ease(0, .12, c.off)); if (c.t >= c.end || c.off > .12) { drop(o); return 0; }
  const [name, s] = moment(d, c.t), [start, F] = M.clips[name], f = clamp(s * M.fps, 0, F - 1.001), i = Math.floor(f), u = f - i, B = M.bones, W = B.length * 4, base = start / 2, r0 = base + i * W, r1 = base + Math.min(F - 1, i + 1) * W, h0 = base + F * W + i * 3, h1 = base + F * W + Math.min(F - 1, i + 1) * 3;
  B.forEach((b, n) => { const g = JOINTS[b](o), k = LEGS.test(b) ? w * c.legs : b === 'hips' ? w * (.45 + .55 * c.legs) : w; joint(r0, n * 4, q0); joint(r1, n * 4, q1); q0.slerp(q1, u); g.quaternion.slerp(q0, k); });
  const at3 = n => (D[h0 + n] * (1 - u) + D[h1 + n] * u) / 8000, p = o.hips.position, k = w * c.legs, near = d.near ?? 1; p.x += (at3(0) * near - p.x) * k; p.y += (at3(1) + .92 - p.y) * k; p.z += (at3(2) * near - p.z) * k;
  if (o.prop) { if (o.sword) o.sword.visible = d.prop > 1 && d.prop !== 3 && o.style !== 3; if (o.off) o.off.visible = false; if (d.cast) thrown(o, c); }
  return w;
}
/** The glaive leaves the hand, turns at the end of its reach, and comes back to it. */
function thrown(o, c) { const [a, b, far] = c.d.cast, g = o.prop, u = (c.t - a) / (b - a); if (u <= 0 || u >= 1) { if (g.parent !== o.hand[0] && c.t >= b) { o.hand[0].add(g); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); } return; } if (g.parent !== o.root) o.root.add(g); const z = Math.sin(u * Math.PI) ** .8 * far; g.position.set(Math.sin(u * Math.PI * 2) * 1.3, 1.25, .6 + z); g.rotation.set(Math.PI / 2, 0, c.t * 32); g.scale.setScalar(1 + Math.sin(u * Math.PI) * .7); }
