// Hidden Homes, as you see it: homes that grow with what is banked in them, treasure in the grass, and what the match tells you.
import * as T from 'three';
import { Build, pbr, CYL, SPH, LATHE, mat4, glow } from './gfx.js';
import { terrain, clamp } from '../shared/world.mjs';
import { RAID, POWERS, RIVALS } from '../shared/raid.mjs';
export { RAID, POWERS, RIVALS };
/** What a home is called as its vault fills. */
export const GROWTH = [[0, 'Campsite'], [15, 'Homestead'], [40, 'Stronghold']];
export const stage = v => GROWTH.reduce((a, g, i) => v >= g[0] ? i : a, 0);
const G2 = new Map(), once = (k, f) => { if (!G2.has(k)) G2.set(k, f()); return G2.get(k).clone(); };
function chest(old) {
  return once('chest' + old, () => {
    const g = new T.Group(), b = new Build(), t = new Build(), wd = pbr('wood'), mt = pbr('metal'), W = old ? '#5b4a6a' : '#a5714a', M = old ? '#c9b0ff' : '#d5a34c', k = old ? 1.25 : 1;
    b.box(wd, 0, .4 * k, 0, 1.4 * k, .8 * k, .9 * k, W, .8); for (const x of [-.5, .5]) b.box(mt, x * k, .4 * k, 0, .12, .84 * k, .95 * k, M); const lid = r => new T.CylinderGeometry(r, r, 1, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
    t.add(wd, lid(.45 * k), mat4(0, 0, .45 * k, 0, 0, 0, 1.4 * k, 1, 1), W, .8); for (const x of [-.5, .5]) t.add(mt, lid(.475 * k), mat4(x * k, 0, .45 * k, 0, 0, 0, .12, 1, 1), M); t.box(mt, 0, .02, .93 * k, .28, .32, .08, old ? '#e8dcff' : '#e8b85e');
    if (old) for (const s of [-1, 1]) b.add(glow('#b98cff', 2.4), SPH(.09, 8, 6), mat4(s * .74 * k, .82 * k, .44 * k)); const l = t.mesh(); l.name = 'lid'; l.position.set(0, .8 * k, -.45 * k); g.add(b.mesh(), l); return g; });
}
const sack = () => once('sack', () => { const b = new Build(), c = pbr('hide'); b.add(c, LATHE([[0, 0], [.36, .02], [.46, .24], [.36, .5], [.14, .64], [.2, .78], [0, .76]], 14), mat4(), '#a9824f'); b.add(pbr('metal'), CYL(.17, .17, .07, 12), mat4(0, .64, 0), '#d5a34c'); for (let i = 0; i < 5; i++) b.add(glow('#ffc95a', 1.5), CYL(.09, .09, .03, 10), mat4(Math.sin(i * 2.4) * .55, .03, Math.cos(i * 2.4) * .5, .1 * i)); return b.mesh(); });
/** A tent and a fire; then a hut with a fence; then a small stone keep. All in its owner's colour. */
function house(col, n) {
  const b = new Build(), wd = pbr('wood'), cl = pbr('cloth'), st = pbr('stone'), pl = pbr('plaster'), tl = pbr('tile'), mt = pbr('metal');
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.add(st, SPH(.2, 7, 5), mat4(Math.sin(a) * .62, .08, 1.9 + Math.cos(a) * .62, i, i, 0, 1, .8, 1), '#8d867a'); } for (const r of [0, 1.05, 2.1]) b.add(wd, CYL(.08, .08, .9, 7), mat4(0, .16, 1.9, 0, r, 1.4), '#5b4030'); b.add(glow('#ff9a3c', 3), LATHE([[0, 0], [.22, .05], [.17, .35], [0, .8]], 8), mat4(0, .1, 1.9));
  if (n === 0) { for (const s of [-1, 1]) { b.box(cl, s * .85, 1.05, -1.1, .05, 2.5, 3, col, 2.2, 0, 0, s * .72); b.box(wd, s * .84, 1.08, .42, .09, 2.7, .09, '#7a5a42', .5, 0, 0, s * .72); } b.box(wd, 0, 2.02, -1.1, .1, .1, 3.3, '#7a5a42'); b.box(cl, 0, .06, -1.1, 1.6, .08, 2.6, '#d8c7a4'); }
  if (n === 1) { b.box(st, 0, .2, -1.4, 4.2, .5, 3.4, '#a59d8f'); b.box(pl, 0, 1.5, -1.4, 3.8, 2.3, 3, '#efe4cb'); for (const x of [-1.88, 1.88]) for (const z of [-2.88, .08]) b.box(wd, x, 1.5, z, .2, 2.5, .2, '#5b4030'); b.box(wd, 0, 1.15, .12, 1, 1.9, .1, '#7a5a42'); for (const s of [-1, 1]) { b.box(tl, s * 1.15, 3.25, -1.4, 2.9, .16, 3.9, col, .5, 0, 0, -s * .68); b.box(glow('#ffc26b', 1.7), s * 1.25, 1.7, .12, .55, .6, .06, '#fff'); } }
  if (n === 2) { b.box(st, 0, 1.9, -1.8, 4.6, 3.8, 3.8, '#a59d8f'); for (const x of [-2.2, 2.2]) for (const z of [-3.6, 0]) { b.add(st, CYL(.72, .85, 5, 12), mat4(x, 2.5, z), '#948c7f'); b.add(tl, new T.ConeGeometry(1.02, 1.5, 12), mat4(x, 5.7, z), col); } for (let i = 0; i < 5; i++) b.box(st, -1.4 + i * .7, 4.05, .02, .4, .5, .4, '#948c7f'); b.box(wd, 0, 1.2, .14, 1.4, 2.4, .12, '#5b4030'); for (const y of [.7, 1.7]) b.box(mt, 0, y, .22, 1.42, .1, .04, '#6a5a44'); for (const s of [-1, 1]) b.box(glow('#ffc26b', 1.7), s * 1.35, 2.5, .12, .3, .8, .05, '#fff'); }
  if (n) for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) if (i) b.box(wd, s * (n === 1 ? 3 : 3.9), .5, -1.4 + i * .62, .14, 1.1 + (i & 1) * .16, .1, '#8a6549'); const P = n === 2 ? 3 : 1.7; b.box(wd, P, 1.9, 1.5, .1, 3.8, .1, '#7a5a42'); b.box(cl, P + .48, 3.3, 1.5, .9, .75, .04, col, 2.2); return b.mesh();
}
export class Raidside {
  constructor(view) { this.view = view; this.homes = new Map(); this.boxes = new Map(); this.bags = new Map(); this.sight = []; this.sightT = 0; this.purse = new Map(); this.powers = { l: [], r: [] }; this.left = 0; this.round = 1; this.rob = this.thief = null; this.wards = new Map(); this.gone = []; }
  #put(g, x, z, h = 0) { g.position.set(x, terrain(x, z), z); g.rotation.y = h; this.view.scene.add(g); return g; }
  setBoxes(l) { for (const b of this.boxes.values()) b.g.removeFromParent(); this.boxes.clear(); for (const [id, k, x, z] of l) this.boxes.set(id, { id, k, x, z, g: this.#put(chest(k), x, z, id * 1.7) }); }
  openBox(id) { const b = this.boxes.get(id); if (!b) return null; this.boxes.delete(id); b.t = 1.6; this.gone.push(b); return b; }
  addBag(id, x, z, n) { this.dropBag(id); this.bags.set(id, { id, x, z, n, g: this.#put(sack(), x, z, id) }); }
  dropBag(id) { const b = this.bags.get(id); if (!b) return null; b.g.removeFromParent(); this.bags.delete(id); return b; }
  clearBags() { for (const id of [...this.bags.keys()]) this.dropBag(id); }
  setHome(h, col) { const o = this.homes.get(h.id); o?.g?.removeFromParent(); const q = { ...h, col, n: stage(this.purse.get(h.id)?.[0] || 0) }; q.g = this.#put(house(col, q.n), h.x, h.z, h.h); this.homes.set(h.id, q); return q; }
  dropHome(id) { this.homes.get(id)?.g.removeFromParent(); this.homes.delete(id); }
  /** The purse of everyone: vault, carried, has a home. Returns homes that have just grown. */
  setPurse(l) { this.purse = new Map(l.map(([id, v, c, h]) => [id, [v, c, h]])); const grown = []; for (const h of this.homes.values()) if (stage(this.purse.get(h.id)?.[0] || 0) !== h.n) { const up = stage(this.purse.get(h.id)?.[0] || 0) > h.n; this.setHome(h, h.col); if (up) grown.push(this.homes.get(h.id)); } return grown; }
  near(me, id) { const at = (o, r) => Math.hypot(o.x - me.x, o.z - me.z) < r && Math.abs(me.y - terrain(o.x, o.z)) < 4; if (this.rob) return null; for (const h of this.homes.values()) if (h.id !== id && at(h, RAID.reach)) return { t: 'Rob this home', h }; for (const b of this.boxes.values()) if (at(b, 3)) return { t: b.k ? 'Open the old chest' : 'Open the chest', b }; return null; }
  update(dt, t) {
    this.sightT -= dt; if (this.sightT <= 0) this.sight = []; for (const [id, k] of this.wards) if (k < t) this.wards.delete(id);
    for (const b of this.gone) { b.t -= dt; const l = b.g.getObjectByName('lid'); if (l) l.rotation.x = Math.max(-1.9, l.rotation.x - dt * 7); if (b.t < .4) b.g.scale.setScalar(Math.max(.01, b.t / .4)); if (b.t <= 0) b.g.removeFromParent(); } this.gone = this.gone.filter(b => b.t > 0);
    for (const b of this.bags.values()) b.g.position.y = terrain(b.x, b.z) + .08 + Math.sin(t * 2.4 + b.id) * .07;
    if ((this.glint = (this.glint || 0) - dt) < 0) { this.glint = .16; const c = this.view.camera.position, l = [...this.boxes.values(), ...this.bags.values()].filter(o => Math.hypot(o.x - c.x, o.z - c.z) < 55); const b = l[Math.random() * l.length | 0]; if (b) this.view.bursts.burst({ x: b.x, y: terrain(b.x, b.z) + .9, z: b.z }, 1, { color: b.k ? '#d8b8ff' : '#ffe08a', speed: .5, up: 1.2, life: 1.1, size: .14, grav: -.6, spread: .8 }); for (const h of this.homes.values()) if (Math.hypot(h.x - c.x, h.z - c.z) < 60) { const s = Math.sin(h.h), k = Math.cos(h.h), x = h.x + s * 1.9, z = h.z + k * 1.9; this.view.bursts.burst({ x, y: terrain(x, z) + .8, z }, 1, { color: this.wards.has(h.id) ? '#8fd0ff' : '#ff9a4a', speed: .3, up: 1.6, life: 1.2, size: .12, grav: -1, spread: .3 }); } }
  }
  remove() { for (const m of [this.homes, this.boxes, this.bags]) for (const o of m.values()) o.g.removeFromParent(); for (const b of this.gone) b.g.removeFromParent(); }
}
