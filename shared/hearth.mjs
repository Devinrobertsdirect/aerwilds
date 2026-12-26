// Hold the Hearth: build by day, defend by night, together. A world of its own that borrows the fighting from Sim.
import { points } from './skills.mjs';
import { MOVES, STANCE } from './beasts.mjs';
import { Sim } from './sim.mjs';
import { Raid } from './raid.mjs';
import { BOSSES, BEACONS, layout, terrain, slope, resolve, bar, liveMap, withLive, clamp, dist, cleanProgress } from './world.mjs';

export const HOLD = { x: 108, z: 108, cell: 2, reach: 13, span: 25, hearth: 600, goal: 5, first: 150, day: 80, night: 200, size: 4, most: 240, stock: 999 };
export const PARTS = {
  wall: { name: 'Palisade', wood: 4, stone: 0, hp: 120, solid: true, h: 2.7 }, stone: { name: 'Stone wall', wood: 0, stone: 6, hp: 320, solid: true, h: 2.9 },
  gate: { name: 'Gate', wood: 8, stone: 2, hp: 190, solid: true, h: 3.1 }, spikes: { name: 'Spike trap', wood: 5, stone: 1, hp: 90, h: 0 }, tower: { name: 'Bolt tower', wood: 10, stone: 8, hp: 220, solid: true, h: 4.4 },
};
export const PART_KEYS = Object.keys(PARTS);
const W = HOLD.span * 2 + 1, at = (gx, gz) => (gz + HOLD.span) * W + gx + HOLD.span, inside = (gx, gz) => Math.abs(gx) <= HOLD.span && Math.abs(gz) <= HOLD.span, r2 = n => Math.round(n * 100) / 100;
export const cellOf = (x, z) => [Math.round((x - HOLD.x) / HOLD.cell), Math.round((z - HOLD.z) / HOLD.cell)], cellAt = (gx, gz) => ({ x: HOLD.x + gx * HOLD.cell, z: HOLD.z + gz * HOLD.cell });
const NEAR8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], CORE = { x: HOLD.x, z: HOLD.z, y: terrain(HOLD.x, HOLD.z) };
const OPEN = new Uint8Array(W * W); for (let z = -HOLD.span; z <= HOLD.span; z++) for (let x = -HOLD.span; x <= HOLD.span; x++) { const c = cellAt(x, z), y = terrain(c.x, c.z), q = resolve(c.x, c.z, y, .55); OPEN[at(x, z)] = y > .3 && slope(c.x, c.z) < 1.05 && Math.hypot(q.x - c.x, q.z - c.z) < .05 ? 1 : 0; }
/** For each cell, four numbers per open neighbour: the neighbour, whether it is slanting, and the two cells a slanting step squeezes between. */
const CHUNK = 400, LINKS = Array.from({ length: W * W }, (_, i) => { const gx = i % W - HOLD.span, gz = (i / W | 0) - HOLD.span, out = []; for (const [dx, dz] of NEAR8) { const x = gx + dx, z = gz + dz; if (!inside(x, z) || !OPEN[at(x, z)] || dx && dz && !(OPEN[at(x, gz)] && OPEN[at(gx, z)])) continue; out.push(at(x, z), dx && dz ? 1 : 0, at(x, gz), at(gx, z)); } return Int32Array.from(out); });
/** Trees and rocks close enough to work. */
export const NODES = [...layout.trees.map(t => ({ k: 'wood', x: t.x, z: t.z, r: .5 * t.s })), ...layout.rocks.map(t => ({ k: 'stone', x: t.x, z: t.z, r: 1.1 * t.s }))].filter(n => dist(n, HOLD) < 72);
const CHIPS = { wood: 16, stone: 22 };
export const canStand = (gx, gz) => inside(gx, gz) && Math.hypot(gx, gz) <= HOLD.reach && Math.max(Math.abs(gx), Math.abs(gz)) > 1 && !!OPEN[at(gx, gz)];

/** Which neighbours a wall joins up with: straight ones always, slanting ones only when nothing straight already closes the corner. */
export function links(part, find) {
  const solid = (x, z) => { const q = find(x, z); return q && PARTS[q.k].solid; }, out = [];
  for (const [dx, dz] of NEAR8) if (solid(part.gx + dx, part.gz + dz) && !(dx && dz && (solid(part.gx + dx, part.gz) || solid(part.gx, part.gz + dz)))) out.push([dx, dz]);
  return out;
}
export const gateTurn = (part, find) => { const l = links(part, find); return l.some(([x, z]) => x && !z) || !l.some(([x, z]) => z && !x) ? 0 : 1; }; // 0 spans east to west
/** What people and cameras bump into. Gates let friends through; creatures use the grid instead. */
export function colliders(parts, find) {
  const out = []; for (const p of parts) {
    const P = PARTS[p.k]; if (!P.solid) continue; const c = cellAt(p.gx, p.gz), y = terrain(c.x, c.z), y0 = y - 1, y1 = y + P.h;
    if (p.k === 'gate') { const t = gateTurn(p, find); for (const s of [-.86, .86]) out.push(bar(c.x + (t ? 0 : s), c.z + (t ? s : 0), 0, .16, .16, y0, y1)); continue; }
    if (p.k === 'tower') { out.push(bar(c.x, c.z, 0, .85, .85, y0, y1)); continue; }
    const l = links(p, find), T = p.k === 'stone' ? .36 : .2; out.push(bar(c.x, c.z, 0, l.length ? T + .06 : .9, T + .06, y0, y1));
    for (const [dx, dz] of l) { const n = Math.hypot(dx, dz); out.push(bar(c.x + dx * .5, c.z + dz * .5, Math.atan2(-dz, dx), n / 2, T, y0, y1)); }
  } return out;
}
/** A saved base, with anything odd thrown away. */
export function cleanBase(raw) {
  const n = (v, a, b, d) => Number.isFinite(v) ? clamp(Math.floor(v), a, b) : d, r = raw && typeof raw === 'object' ? raw : {}, seen = new Set(), parts = [];
  if (Array.isArray(r.parts)) for (const q of r.parts.slice(0, HOLD.most)) { if (!Array.isArray(q) || !Object.hasOwn(PARTS, q[0])) continue; const [k, gx, gz, hp] = q; if (!Number.isInteger(gx) || !Number.isInteger(gz) || !canStand(gx, gz) || seen.has(at(gx, gz))) continue; seen.add(at(gx, gz)); parts.push([k, gx, gz, n(hp, 1, PARTS[k].hp, PARTS[k].hp)]); }
  return { v: n(r.v, 0, 1e9, 0), night: n(r.night, 1, 999, 1), best: n(r.best, 0, 999, 0), wood: n(r.wood, 0, HOLD.stock, 60), stone: n(r.stone, 0, HOLD.stock, 20), parts };
}
const GIFTS = cleanProgress({ beacons: BEACONS.map(b => b.id) });
const COMES = [['mossling', 1, 1], ['thornback', 2, 1], ['stalker', 1.5, 2], ['moth', 1.5, 3], ['wisp', 1.5, 4], ['sentinel', 3, 4]], LEADERS = ['basalt', 'briarhorn', 'sovereign'];
const COMPASS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];

export class Hold extends Sim {
  constructor(emit, opts = {}) {
    super('hearth', emit, { ...opts, progress: GIFTS }); this.parts = new Map(); this.grid = new Map(); this.chips = NODES.map(n => CHIPS[n.k]); this.core = CORE; this.flow = new Int32Array(W * W); this.cost = new Float32Array(W * W); this.live = null;
    this.load(cleanBase(opts.base)); this.hearth = HOLD.hearth; this.phase = 'day'; this.phaseEnd = this.t + (this.night === 1 ? HOLD.first : HOLD.day); this.plan = []; this.shape();
  }
  /* ---------- the base ---------- */
  load(b) { this.v = b.v; this.night = b.night; this.best = b.best; this.wood = b.wood; this.stone = b.stone; this.parts.clear(); this.grid.clear(); for (const [k, gx, gz, hp] of b.parts) this.put(k, gx, gz, hp); }
  put(k, gx, gz, hp = PARTS[k].hp) { const p = { id: this.nextId++, k, gx, gz, hp, ...cellAt(gx, gz), cool: 0 }; this.parts.set(p.id, p); this.grid.set(at(gx, gz), p); return p; }
  find = (gx, gz) => inside(gx, gz) ? this.grid.get(at(gx, gz)) : undefined;
  under(x, z) { return this.find(...cellOf(x, z)); }
  wallAt(x, z) { const p = this.under(x, z); return p && PARTS[p.k].solid ? p : null; }
  shape() { this.live = liveMap(colliders(this.parts.values(), this.find)); this.stale = true; }
  /** What to keep. At night that is how things stood at sundown, so a lost night or a closed room costs nothing. */
  base() { return this.phase === 'day' ? this.pack() : this.dusk || this.pack(); }
  pack() { return { v: this.v, night: this.night, best: this.best, wood: this.wood, stone: this.stone, parts: [...this.parts.values()].map(p => [p.k, p.gx, p.gz, Math.ceil(p.hp)]) }; }
  keep() { this.v++; this.dirtyAt = 0; if (this.phase !== 'day' && this.dusk) this.dusk.v = this.v; this.emit(null, { t: 'base', b: this.base() }); }
  touched() { this.dirtyAt ||= this.t + 6; }
  partCard(p) { return [p.id, p.k, p.gx, p.gz, Math.ceil(p.hp)]; }
  build(p, k, gx, gz) {
    const P = Object.hasOwn(PARTS, k) && PARTS[k], no = s => this.emit(p.id, { t: 'nobuild', s }); if (!P || !Number.isInteger(gx) || !Number.isInteger(gz)) return; const c = cellAt(gx, gz);
    if (Math.hypot(c.x - p.x, c.z - p.z) > 8) return no('Too far away'); if (!canStand(gx, gz)) return no(Math.max(Math.abs(gx), Math.abs(gz)) <= 1 ? 'Leave room around the hearth' : 'Nothing can stand there');
    const old = this.find(gx, gz), up = old && old.k === 'wall' && k === 'stone'; if (old && !up) return no('Something stands there already'); if (this.parts.size >= HOLD.most) return no('The hearth can hold no more');
    if (this.wood < P.wood || this.stone < P.stone) return no(this.wood < P.wood ? 'Not enough wood. Strike trees to gather it' : 'Not enough stone. Strike rocks to gather it');
    if (P.solid && this.foes.some(f => !f.dead && !f.fly && Math.hypot(f.x - c.x, f.z - c.z) < 1 + f.r)) return no('A creature is in the way');
    this.wood -= P.wood; this.stone -= P.stone; if (up) { this.parts.delete(old.id); this.emit(null, { t: 'pgone', id: old.id, why: 'swap' }); } const q = this.put(k, gx, gz); this.shape(); this.touched(); this.emit(null, { t: 'part', p: this.partCard(q), by: p.id });
  }
  unbuild(p, id) { const q = this.parts.get(id); if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 8) return; const P = PARTS[q.k], f = q.hp / P.hp * .75; this.wood = Math.min(HOLD.stock, this.wood + Math.floor(P.wood * f)); this.stone = Math.min(HOLD.stock, this.stone + Math.floor(P.stone * f)); this.drop(q, 'taken'); this.touched(); }
  drop(q, why) { this.parts.delete(q.id); this.grid.delete(at(q.gx, q.gz)); this.shape(); this.emit(null, { t: 'pgone', id: q.id, why }); }
  mend(p, id) {
    const q = this.parts.get(id); if (!q || (p.mendT || 0) > this.t || Math.hypot(q.x - p.x, q.z - p.z) > 4.5) return; const P = PARTS[q.k]; if (q.hp >= P.hp) return; const w = P.wood ? 1 : 0, s = P.wood ? 0 : 1;
    if (this.wood < w || this.stone < s) { this.emit(p.id, { t: 'nobuild', s: w ? 'No wood to mend with' : 'No stone to mend with' }); return; }
    p.mendT = this.t + .4; this.wood -= w; this.stone -= s; q.hp = Math.min(P.hp, q.hp + P.hp * .34); this.stale = true; this.touched(); this.emit(null, { t: 'phit', id: q.id, hp: Math.ceil(q.hp), mend: 1 });
  }
  harm(q, d) { if (!this.parts.has(q.id)) return; q.hp -= d; if (q.hp <= 0) this.drop(q, 'broke'); else { this.stale = true; this.emit(null, { t: 'phit', id: q.id, hp: Math.ceil(q.hp) }); } }
  harmCore(d) { if (this.phase !== 'night') return; this.hearth = Math.max(0, this.hearth - d); if ((this.cryT || 0) < this.t) { this.cryT = this.t + .5; this.emit(null, { t: 'core', hp: Math.ceil(this.hearth) }); } if (this.hearth <= 0) this.lose(); }

  /* ---------- people ---------- */
  hpOf() { return 100; } have(p) { return p.found || 0; } discover() {} travel() {} rest() {} sync() {}
  use(p, what) { if (what === 'fruit' || what === 'stew') this.emit(p.id, { t: 'say', s: 'Sunfruit bushes near the hearth heal you where they grow.' }); }
  spawnPoint(p) { const a = [...this.players.keys()].indexOf(p.id) * 1.57 + .8; return { x: HOLD.x + Math.sin(a) * 3.2, z: HOLD.z + Math.cos(a) * 3.2 }; }
  addPlayer(id, info = {}) { return withLive(this.live, () => super.addPlayer(id, { ...info, at: null })); }
  removePlayer(id) { super.removePlayer(id); this.vote(); }
  handle(id, m) {
    return withLive(this.live, () => { const p = this.players.get(id); if (!p || !m) return;
      if (p.alive && this.phase !== 'over') { if (m.t === 'build') return this.build(p, String(m.k), m.x, m.z); if (m.t === 'unbuild') return this.unbuild(p, m.id); if (m.t === 'mend') return this.mend(p, m.id); if (m.t === 'gale') return this.gale(p); }
      if (m.t === 'bring') { const g = cleanProgress({ ...(m.g || {}), relics: m.r }); p.own = g.relics; p.found = points(g); return; }
      super.handle(id, m); });
  }
  act(p) {
    const near = (o, r) => Math.hypot(o.x - p.x, o.z - p.z) < r;
    for (let i = 0; i < layout.fruit.length; i++) { const f = layout.fruit[i]; if (!near(f, 3) || (this.taken.get(i) || 0) > this.t) continue; this.taken.set(i, this.t + 45); this.emit(null, { t: 'fruit', i, on: false, by: p.id }); p.hp = Math.min(100, p.hp + 45); this.emit(null, { t: 'heal', id: p.id, by: 'fruit' }); return; }
    if (near(CORE, 4.2) && this.phase === 'day' && !p.ready) { p.ready = true; this.vote(p); }
  }
  /** Night comes early once everyone is ready. */
  vote(p) { if (this.phase !== 'day') return; const all = [...this.players.values()].filter(q => !q.away), n = all.filter(q => q.ready).length; if (!n) return; if (n >= all.length) this.sundown(); else if (p) this.emit(null, { t: 'say', s: `${p.name} is ready for the night. ${n} of ${all.length}.` }); }
  land(s) {
    super.land(s); if (s.relic) return; const { p, h, k: cut } = s; let best = null, d = 1e9; NODES.forEach((n, i) => { const q = Math.hypot(n.x - p.x, n.z - p.z) - n.r; if (q < 2.7 && q < d && this.chips[i] > 0 && Math.cos(Math.atan2(n.x - p.x, n.z - p.z) - h) > .1) { d = q; best = i; } });
    if (best == null) return; const k = NODES[best].k, n = Math.min(this.chips[best], cut === 4 ? 3 : cut === 2 ? 2 : 1); this.chips[best] -= n; this[k] = Math.min(HOLD.stock, this[k] + n); this.touched(); this.emit(null, { t: 'chip', i: best, n, by: p.id, left: this.chips[best] });
  }
  fall(p, by, kind) { super.fall(p, by, kind); const help = [...this.players.values()].some(q => q !== p && q.alive && !q.away); p.respawn = this.t + (help ? 16 : 7); p.help = 0; this.emit(null, { t: 'downed', id: p.id, r: r2(p.respawn - this.t), help }); }
  lift(p) { p.alive = true; this.rest0(p); p.hp = 55; p.inv = 2; p.credit = null; p.fellAt = null; p.last = this.t; this.emit(null, { t: 'spawn', id: p.id, h: r2(p.h), up: 1 }); }

  /* ---------- fire, wind and lightning ---------- */
  hurtFoe(f, d, p, how, push = 0, crit = false) {
    if (f.dead) return; f.hp -= d;
    if (!f.boss && p && how !== 'burn') { const n = dist(f, p) || 1, k = f.fly ? .7 : .5, x = f.x + (f.x - p.x) / n * k, z = f.z + (f.z - p.z) / n * k; if (f.fly || !this.wallAt(x, z)) { f.x = x; f.z = z; } }
    this.emit(null, { t: 'fhit', i: f.i, by: p?.id, d, hp: Math.max(0, f.hp), s: r2(clamp(f.stance / STANCE[f.kind], 0, 1)), ...(crit ? { r: 1 } : {}), burn: how === 'burn' ? 1 : undefined });
    if (f.hp <= 0) { f.dead = true; f.on = false; this.shots = this.shots.filter(s => s.foe !== f); this.waves = this.waves.filter(w => w.foe !== f); this.strikes = this.strikes.filter(w => w.foe !== f); if (p) p.kos++; this.emit(null, { t: 'fdead', i: f.i }); if (f.boss) { this.stone = Math.min(HOLD.stock, this.stone + 40); this.wood = Math.min(HOLD.stock, this.wood + 40); } }
    if (how === 'blade' && p?.combo === 2 && !f.dead) this.light(f, p);
    if (how === 'bolt' && f.burn > 0) { f.burn = 0; this.emit(null, { t: 'burst', x: r2(f.x), y: r2(f.y + 1), z: r2(f.z) }); for (const o of this.foes) if (!o.dead && dist(o, f) < 4.5 + o.r) this.hurtFoe(o, 20, p, 'burst'); }
  }
  light(f, p) { f.burn = 4; f.burnT = .5; f.burnBy = p; }
  gale(p) {
    if ((p.galeT || 0) > this.t) return; p.galeT = this.t + 11; const hit = this.foes.filter(f => !f.dead && dist(f, p) < 8 + f.r), lit = hit.find(f => f.burn > 0);
    for (const f of hit) { if (!f.boss) { const n = dist(f, p) || 1; f.kx = (f.x - p.x) / n * 13; f.kz = (f.z - p.z) / n * 13; f.wind = 0; f.cool = Math.max(f.cool, 1); } if (lit && !(f.burn > 0)) this.light(f, lit.burnBy); }
    if (lit) this.emit(null, { t: 'spread', x: r2(p.x), z: r2(p.z) });
  }

  /* ---------- finding a way in ---------- */
  /** The cheapest way to the hearth from everywhere, where a wall costs about as long as it takes to break. A small server cannot do the whole map in one tick, so `some` limits how many cells are done now; the old map stays in use until the new one is finished. */
  chart(some = 1e9) {
    let m = this.map; if (!m || some === 1e9) { this.stale = false; m = this.map = { cost: new Float64Array(W * W).fill(1e9), flow: new Int32Array(W * W).fill(-1), toll: new Float64Array(W * W), wall: new Uint8Array(W * W), heap: [], key: [] }; for (const [i, q] of this.grid) { m.wall[i] = PARTS[q.k].solid ? 1 : 0; m.toll[i] = m.wall[i] ? 4 + q.hp / 5 : 2.5; } m.cost[at(0, 0)] = 0; m.heap.push(at(0, 0)); m.key.push(0); }
    const { cost, flow, toll, wall, heap, key } = m;
    while (heap.length && some-- > 0) {
      const i = heap[0], c = key[0], ei = heap.pop(), ek = key.pop(), len = heap.length;
      if (len) { let k = 0; for (;;) { let l = 2 * k + 1; if (l >= len) break; if (l + 1 < len && key[l + 1] < key[l]) l++; if (key[l] >= ek) break; heap[k] = heap[l]; key[k] = key[l]; k = l; } heap[k] = ei; key[k] = ek; }
      if (c > cost[i]) continue; const own = toll[i], near = LINKS[i]; // the cost of a cell is paid when it is left towards the hearth
      for (let q = 0; q < near.length; q += 4) {
        const j = near[q]; if (near[q + 1] && (wall[near[q + 2]] || wall[near[q + 3]])) continue; const n = c + own + (near[q + 1] ? 1.414 : 1);
        if (n < cost[j]) { cost[j] = n; flow[j] = i; let k = heap.length; heap.push(j); key.push(n); while (k) { const u = (k - 1) >> 1; if (key[u] <= n) break; heap[k] = heap[u]; key[k] = key[u]; k = u; } heap[k] = j; key[k] = n; }
      }
    }
    if (!heap.length) { this.cost = cost; this.flow = flow; this.map = null; this.chartT = this.t + .5; }
  }
  wallCell(x, z) { const q = this.find(x, z); return q && PARTS[q.k].solid; }
  sees(a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)); for (let i = 1; i < n; i++) if (this.wallAt(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; return true; }

  /* ---------- the night ---------- */
  sundown() {
    this.dusk = this.pack(); this.v++; this.dusk.v = this.v; this.phase = 'night'; this.phaseEnd = this.t + HOLD.night; for (const p of this.players.values()) p.ready = false; if (this.stale || this.map) this.chart();
    const n = this.night, crowd = .55 + .45 * clamp([...this.players.values()].filter(p => !p.away).length, 1, HOLD.size), groups = Math.min(4, 2 + (n > 2) + (n > 5)); let purse = (5 + n * 5.5) * crowd; const kinds = COMES.filter(k => k[2] <= n); this.plan = [];
    const ways = COMPASS.map((name, i) => ({ name, i, cells: [] })); for (let z = -HOLD.span + 2; z <= HOLD.span - 2; z++) for (let x = -HOLD.span + 2; x <= HOLD.span - 2; x++) { const r = Math.hypot(x, z); if (r < 20 || r > 23 || this.cost[at(x, z)] > 1e8) continue; ways[Math.round(Math.atan2(x, z) / (Math.PI / 4) + 8) % 8].cells.push([x, z]); }
    const good = ways.filter(w => w.cells.length > 5); let side = good[this.random() * good.length | 0]; const each = purse / groups;
    for (let g = 0; g < groups; g++) { const list = []; let left = each; while (left > .9) { const can = kinds.filter(k => k[1] <= left + .3); if (!can.length) break; const k = can[this.random() * can.length | 0]; list.push(k[0]); left -= k[1]; } if (n > 1 || g) side = good[this.random() * good.length | 0]; if (n % HOLD.goal === 0 && g === groups - 1) list.push('!' + LEADERS[(n / HOLD.goal - 1) % LEADERS.length]); this.plan.push({ at: this.t + 2 + g * 24, list, side }); }
    this.emit(null, { t: 'base', b: this.dusk }); this.emit(null, this.phaseMsg());
  }
  arrive(g) {
    let sx = 0, sz = 0; const tough = 1 + (this.night - 1) * .1; for (const k0 of g.list) { const lead = k0[0] === '!', k = lead ? k0.slice(1) : k0, c = g.side.cells[this.random() * g.side.cells.length | 0], p = cellAt(...c), b = lead && BOSSES.find(o => o.kind === k);
      const f = this.addFoe(k, p.x + this.random() - .5, p.z + this.random() - .5, b ? { ...b, hint: 'Keep it off the hearth.', hp: Math.round(780 * (.6 + .4 * Math.max(1, this.humans())) * (1 + (this.night / HOLD.goal - 1) * .3)) } : null); if (!lead) { f.hp = f.max = Math.round(f.max * tough * .62); f.dmg *= .85; } f.on = true; f.y = terrain(f.x, f.z) + f.fly; f.h = Math.atan2(CORE.x - f.x, CORE.z - f.z); sx += f.x; sz += f.z; this.emit(null, { t: 'fnew', f: this.foeCard(f) }); }
    const n = g.list.length || 1; this.emit(null, { t: 'horn', side: g.side.name, x: r2(sx / n), z: r2(sz / n), boss: g.list.some(k => k[0] === '!') });
  }
  foeCard(f) { return { i: f.i, kind: f.kind, x: r2(f.x), z: r2(f.z), max: f.max, hp: f.hp, dead: f.dead, name: f.name, boss: f.boss ? { id: 'night', name: f.boss.name, color: f.boss.color, hint: f.boss.hint } : null }; }
  clearFoes() { this.foes = []; this.shots.length = this.waves.length = this.strikes.length = 0; this.emit(null, { t: 'fclear' }); }
  sunrise() {
    for (const f of this.foes) if (!f.dead) this.emit(null, { t: 'fdead', i: f.i }); this.plan = []; this.phase = 'day'; this.best = Math.max(this.best, this.night); const held = this.night; this.night++; this.phaseEnd = this.t + HOLD.day; this.hearth = HOLD.hearth; const n = Math.max(1, this.humans()); this.wood = Math.min(HOLD.stock, this.wood + 14 + 6 * n); this.stone = Math.min(HOLD.stock, this.stone + 8 + 4 * n); this.chips = NODES.map(q => CHIPS[q.k]); this.dusk = null; this.clearT = this.t + 2.5;
    for (const p of this.players.values()) { p.ready = false; if (!p.alive) this.lift(p); p.hp = 100; } this.emit(null, { ...this.phaseMsg(), held }); this.keep();
  }
  lose() { this.phase = 'over'; this.phaseEnd = this.t + 9; this.plan = []; this.shots.length = this.waves.length = this.strikes.length = 0; this.emit(null, this.phaseMsg()); }
  again() { const b = this.dusk, v = this.v; this.clearFoes(); for (const id of [...this.parts.keys()]) this.emit(null, { t: 'pgone', id, why: 'swap' }); this.load(b); this.v = v; this.dusk = null; this.shape(); for (const p of this.parts.values()) this.emit(null, { t: 'part', p: this.partCard(p) }); this.hearth = HOLD.hearth; this.phase = 'day'; this.phaseEnd = this.t + HOLD.day; this.chips = NODES.map(q => CHIPS[q.k]); for (const p of this.players.values()) this.toSpawn(p); this.emit(null, this.phaseMsg()); this.keep(); }
  phaseMsg() { return { t: 'hold', phase: this.phase, night: this.night, best: this.best, left: r2(this.phaseEnd - this.t), cards: [...this.players.values()].map(p => this.card(p)) }; }

  foeStep(f, dt) {
    if (f.dead) return; if (f.burn > 0) { f.burn -= dt; f.burnT -= dt; if (f.burnT <= 0) { f.burnT = .5; this.hurtFoe(f, 4, f.burnBy, 'burn'); if (f.dead) return; } }
    if (f.boss) { const ph = f.hp / f.max < .33 ? 3 : f.hp / f.max < .66 ? 2 : 1; if (ph > f.phase) { f.phase = ph; this.emit(null, { t: 'rage', i: f.i, n: ph }); } }
    if (this.t - f.stanceT > STANCE.wait) f.stance = Math.min(STANCE[f.kind], f.stance + STANCE.regen * dt); const floor = () => { f.y = terrain(f.x, f.z) + f.fly + (f.lift || 0); }, trap = !f.fly && this.under(f.x, f.z), pace = trap?.k === 'spikes' ? .5 : 1;
    if (trap?.k === 'spikes' && !((f.spikeT = (f.spikeT || 0) - dt) > 0)) { f.spikeT = .6; this.hurtFoe(f, 10, null, 'spikes'); this.harm(trap, f.boss ? 14 : 3); if (f.dead) return; }
    /** Steps, and returns the wall in the way if there is one. */
    const go = (vx, vz) => { const x = f.x + vx * dt, z = f.z + vz * dt; if (!f.fly) { const w = this.wallAt(x, z); if (w && w !== this.wallAt(f.x, f.z)) return w; } const q = withLive(null, () => resolve(x, z, terrain(f.x, f.z), Math.min(1, f.r * .5))); if (terrain(q.x, q.z) > .1 || f.fly) { f.x = q.x; f.z = q.z; } return null; };
    if ((f.kx || f.kz) && !f.mv) { go(f.kx, f.kz); const k = Math.exp(-5 * dt); f.kx *= k; f.kz *= k; if (Math.hypot(f.kx, f.kz) < .6) f.kx = f.kz = 0; floor(); return; }
    for (const o of this.foes) if (o !== f && !o.dead) { const dx = f.x - o.x, dz = f.z - o.z, m = (f.r + o.r) * .8, d2 = dx * dx + dz * dz; if (d2 < m * m && !f.boss) { const d = Math.sqrt(d2) || .1; go(dx / d * 2.2, dz / d * 2.2); } }
    f.cool -= dt; const ranged = f.kind === 'moth' || f.kind === 'stalker' || f.kind === 'wisp', hd = dist(f, CORE); let p = null, d = 1e9; for (const q of this.players.values()) if (q.alive && !q.away) { const n = dist(q, f); if (n < d) { d = n; p = q; } }
    if (d > (f.boss ? 13 : ranged ? 17 : 9) || p && Math.abs(p.y - f.y + f.fly) > 5 || p && !f.fly && !this.sees(f, p)) p = null;
    if (f.mv) { const was = f.charge; this.run(f, dt, go); if (was && f.charge && hd < f.r + 1.6) { this.harmCore(f.boss ? 60 : 24); f.mt = Math.max(f.mt, f.mv.hits[f.mi].at + f.mv.hits[f.mi].for); } floor(); return; }
    const strike = (aim, far) => { this.face(f, aim, dt, 9); if (f.cool <= 0) this.begin(f, MOVES[f.kind].find(m => far ? m.hits[0].shots : m.hits[0].arc) || MOVES[f.kind][0], aim); };
    if (p) { // someone to fight
      if (!this.attack(f, p, d)) this.prowl(f, p, d, dt, (x, z) => go(x * pace, z * pace)); floor(); return;
    }
    if (hd < (ranged ? 12 : f.r + 2.1)) { strike(CORE, ranged); floor(); return; }
    let tx = CORE.x - f.x, tz = CORE.z - f.z; const [gx, gz] = cellOf(f.x, f.z), n = !f.fly && inside(gx, gz) ? this.flow[at(gx, gz)] : -1;
    if (n >= 0) { const c = cellAt(n % W - HOLD.span, (n / W | 0) - HOLD.span), w = this.wallCell(n % W - HOLD.span, (n / W | 0) - HOLD.span); tx = c.x - f.x; tz = c.z - f.z; if (w && Math.hypot(tx, tz) < f.r + 1.7) { strike(this.wallAt(c.x, c.z)); floor(); return; } }
    const l = Math.hypot(tx, tz) || 1; f.h = Math.atan2(tx, tz); const w = go(tx / l * f.speed * pace, tz / l * f.speed * pace); if (w) strike(w); floor();
  }
  bump(f, w) { this.harm(w, f.boss ? 120 : 45); }
  deal(f, h, a) {
    super.deal(f, h, a); if (!h.arc && !h.slam) return; const reach = f.r + (h.slam ? h.slam + (h.out || 0) * .5 : 2.3);
    if (f.boss) { for (const q of [...this.parts.values()]) if (dist(q, f) < reach + .6) this.harm(q, 75 * (h.m || 1)); } else if (a?.k && this.parts.has(a.id) && dist(a, f) < reach + .4) this.harm(a, f.dmg * 1.35 * (h.m || 1));
    if (dist(CORE, f) < reach + .8) this.harmCore(f.dmg * (h.m || 1) * (f.boss ? 1.6 : .8));
  }
  shotStep(s, dt) {
    if (!s.foe) return withLive(null, () => super.shotStep(s, dt)); // our own bolts slip between the stakes
    const ok = super.shotStep(s, dt); if (!ok && s.life > 0) { const w = this.wallAt(s.x, s.z) || this.wallAt(s.x + Math.sign(s.vx) * .7, s.z + Math.sign(s.vz) * .7); if (w) this.harm(w, 9); }
    else if (ok && Math.hypot(s.x - CORE.x, s.z - CORE.z) < 1.5 && s.y < CORE.y + 2.6) { this.harmCore(s.dmg * .7); this.emit(null, { t: 'pop', id: s.id, x: r2(s.x), y: r2(s.y), z: r2(s.z) }); return false; } return ok;
  }
  towers(dt) { for (const q of this.parts.values()) if (q.k === 'tower' && (q.cool -= dt) <= 0) { q.cool = .25; let f = null, d = 23; for (const o of this.foes) if (!o.dead) { const n = dist(o, q); if (n < d) { d = n; f = o; } } if (!f) continue; q.cool = 1.15; const y = terrain(q.x, q.z) + 4.1, lead = d / 44, dx = f.x - q.x + (f.x - (f.px ?? f.x)) / .05 * lead * .8, dy = f.y + (f.fly ? 0 : f.r * .7) - y, dz = f.z - q.z + (f.z - (f.pz ?? f.z)) / .05 * lead * .8, n = Math.hypot(dx, dy, dz) || 1; this.shoot(q.x + dx / n * 1.2, y, q.z + dz / n * 1.2, dx / n * 44, dy / n * 44, dz / n * 44, 1, null, null); const s = this.shots.at(-1); s.tower = true; s.dmg = 14; } }
  tick(dt) { withLive(this.live, () => this.think(dt)); }
  think(dt) {
    if (this.phase === 'night') { if (this.stale && !this.map && !(this.chartT > this.t)) { this.stale = false; this.chart(CHUNK); } else if (this.map) this.chart(CHUNK); } for (const f of this.foes) { f.px = f.lx; f.pz = f.lz; f.lx = f.x; f.lz = f.z; } super.tick(dt); this.towers(dt);
    for (const p of this.players.values()) { if (p.alive) { if (this.t - (p.lastHurt || -9) > 6 && p.hp < 100) p.hp = Math.min(100, p.hp + 5 * dt); continue; } if (this.phase === 'over') continue; const by = [...this.players.values()].find(q => q.alive && !q.away && Math.hypot(q.x - p.x, q.z - p.z) < 2.6 && Math.abs(q.y - p.y) < 3); p.help = clamp((p.help || 0) + (by ? dt / 2.2 : -dt * .5), 0, 1); if (p.help >= 1) { this.lift(p); this.emit(null, { t: 'raised', id: p.id, by: by.id }); } }
    if (this.dirtyAt && this.t > this.dirtyAt && this.phase === 'day') this.keep(); if (this.clearT && this.t > this.clearT) { this.clearT = 0; if (this.phase === 'day') this.clearFoes(); }
    if (this.phase === 'day' && this.t >= this.phaseEnd) this.sundown(); else if (this.phase === 'over' && this.t >= this.phaseEnd) this.again();
    else if (this.phase === 'night') { while (this.plan.length && this.t >= this.plan[0].at) this.arrive(this.plan.shift()); if (!this.plan.length && this.foes.every(f => f.dead) || this.t >= this.phaseEnd) this.sunrise(); else if (this.plan.length && this.foes.length && this.foes.every(f => f.dead)) this.plan[0].at = Math.min(this.plan[0].at, this.t + 5); }
  }
  hello(id) { return { ...super.hello(id), dead: [], on: [], hold: { ...this.phaseMsg(), chips: this.chips, core: Math.ceil(this.hearth), parts: [...this.parts.values()].map(p => this.partCard(p)), foes: this.foes.map(f => this.foeCard(f)), base: this.base() } }; }
  snapshot() { const s = super.snapshot(); let k = 0; for (const f of this.foes) if (f.on) { if (f.burn > 0) s.f[k].push(1); k++; } s.h = [Math.max(0, Math.ceil(this.phaseEnd - this.t)), Math.ceil(this.hearth), this.wood, this.stone, this.foes.filter(f => !f.dead).length + this.plan.reduce((a, g) => a + g.list.length, 0)]; for (const q of s.p) { const p = this.players.get(q[0]); if (!p.alive) q.push(r2(p.help || 0)); } return s; }
}
export const makeSim = (mode, emit, opts = {}) => mode === 'hearth' ? new Hold(emit, opts) : mode === 'raid' ? new Raid(emit, opts) : new Sim(mode, emit, opts);
