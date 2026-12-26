// Hidden Homes: hide a home, risk what you carry, bank it, and find out where everyone else hid theirs. The heart of The Expanse, played with Aerwild's fighting.
// Nobody is told where a home is until they have been close enough to see it, so the server never sends a hidden one.
import { Sim, STYLES } from './sim.mjs';
import { STANCE } from './beasts.mjs';
import { layout, terrain, ground, slope, resolve, clamp, dist, cleanProgress } from './world.mjs';

export const RAID = { rounds: 3, time: 240, ready: 6, rest: 11, over: 16, size: 6, storm: 190, center: { x: -4, z: -38 }, chests: 26, old: 5, see: 24, near: 4, reach: 3.6, rob: .45, apart: 26, again: 25 };
export const LOOT = { chest: 4, old: 10, beast: 2, sentinel: 5, boss: 20 };
/** Six powers. You carry three, each good for one use, and only standing at your own home fills them again. */
export const POWERS = [
  { id: 'bulwark', name: 'Bulwark', note: 'Nobody can rob your home for 45 seconds', time: 45 },
  { id: 'petrify', name: 'Petrify', note: 'Turns everyone near you to stone for a moment', time: 1.7, r: 13 },
  { id: 'wind', name: 'Windrider', note: 'Run far faster for 20 seconds', time: 20, k: 1.35 },
  { id: 'giant', name: 'Giant’s Grip', note: 'Hit half as hard again for 20 seconds', time: 20, k: 1.5 },
  { id: 'eye', name: 'Seeker’s Eye', note: 'See treasure, rivals and homes around you for 20 seconds', time: 20, r: 95 },
  { id: 'snare', name: 'Gravity Snare', note: 'Slows every rival around you for 8 seconds', time: 8, r: 30, k: .6 }];
export const RIVALS = ['#f0a63a', '#5a8dff', '#e2607a', '#69c98a', '#b98cff', '#52c9d6'];
const r2 = n => Math.round(n * 100) / 100, inside = o => dist(o, RAID.center) < RAID.storm - 14;
/** Open, fairly level ground where a person can stand. */
export const fits = (x, z) => { const y = terrain(x, z); if (!inside({ x, z }) || y < 1.2 || slope(x, z) > .5) return false; const q = resolve(x, z, y, 1.3); return Math.hypot(q.x - x, q.z - z) < .05 && Math.abs(ground(x, z) - y) < .4; };
export const SPOTS = []; for (let x = -200; x <= 200; x += 11) for (let z = -200; z <= 200; z += 11) { const a = RAID.center.x + x + (z / 11 & 1) * 5, b = RAID.center.z + z; if (fits(a, b)) SPOTS.push({ x: a, z: b }); }
const GIFTS = () => cleanProgress({ beacons: ['dawnspire', 'cloudrest'] });
export const cleanPick = l => { const a = [...new Set(Array.isArray(l) ? l : [])].filter(n => Number.isInteger(n) && POWERS[n]).slice(0, 3); for (const n of [0, 2, 4]) if (a.length < 3 && !a.includes(n)) a.push(n); return a; };

export class Raid extends Sim {
  constructor(emit, opts = {}) {
    super('raid', emit, { ...opts, progress: GIFTS() }); this.rule = { center: RAID.center, storm: RAID.storm, size: RAID.size, time: RAID.time, score: 0 };
    for (const f of this.foes) { Object.assign(f, { style: 0, inv: 0, stun: 0, a: 0, chargeAt: 0 }); if (f.kind === 'sovereign' || !inside({ x: f.hx, z: f.hz })) { f.dead = f.gone = f.out = true; f.back = Infinity; } }
    this.homes = new Map(); this.boxes = []; this.bags = []; this.score = [0, 0]; this.points = []; this.newMatch();
  }
  /* ---------- people ---------- */
  hpOf() { return 100; } discover() {} travel() {} sync() {} won() {}
  friendly(a, b) { return a === b; }
  might(p) { return super.might(p) * (p.fx?.giant > this.t ? POWERS[3].k : 1); }
  pickTeam() { const used = new Set([...this.players.values()].map(p => p.team)); for (let i = 0; i < RAID.size; i++) if (!used.has(i)) return i; return 0; }
  addPlayer(id, info = {}) {
    const p = super.addPlayer(id, { ...info, at: null }); Object.assign(p, { loot: 0, fx: {}, haste: 1, pick: cleanPick(info.bot ? [0, 1, 2, 3, 4, 5].sort(() => this.random() - .5) : info.pick), ready: [1, 1, 1], usedAt: [-99, -99, -99], known: new Set() }); this.purse = true;
    if (!p.bot) this.fill(); return p;
  }
  removePlayer(id) { this.unhome(id); super.removePlayer(id); this.purse = true; if (!String(id).startsWith('b')) this.fill(); }
  unhome(id) { if (!this.homes.delete(id)) return; for (const p of this.players.values()) p.known?.delete(id); this.emit(null, { t: 'homegone', id }); }
  /** Bots take the empty places, and give them up to people. */
  fill() {
    if (!this.bots) return; const bots = () => [...this.players.values()].filter(p => p.bot); while (this.players.size > RAID.size && bots().length) { const b = bots().sort((a, c) => (this.homes.get(a.id)?.vault || 0) - (this.homes.get(c.id)?.vault || 0))[0]; this.unhome(b.id); this.players.delete(b.id); this.sweep(b); this.emit(null, { t: 'leave', id: b.id }); }
    if (!this.humans()) return; const names = ['Wren', 'Tamsin', 'Oake', 'Pell', 'Sorrel', 'Linnet', 'Bracken', 'Isolde', 'Corin', 'Merle']; while (this.players.size < RAID.size) { const used = new Set([...this.players.values()].map(p => p.name)), free = names.filter(n => !used.has(n)); this.addPlayer('b' + this.nextId++, { name: free[this.random() * free.length | 0], bot: true, look: (this.random() * 2 | 0) * 6, style: this.random() * STYLES.length | 0 }); }
  }
  /** Somewhere open, well away from other people and from every home. */
  spawnPoint(p) { let best = SPOTS[0], b = -1; for (let i = 0; i < 24; i++) { const s = SPOTS[this.random() * SPOTS.length | 0]; let d = 90; for (const q of this.players.values()) if (q !== p && q.alive) d = Math.min(d, dist(q, s)); for (const h of this.homes?.values() || []) d = Math.min(d, dist(h, s)); if (d > b) { b = d; best = s; } } return best; }
  handle(id, m) {
    const p = this.players.get(id); if (!p || !m) return;
    if (m.t === 'style') { if (!STYLES[m.s]) return; p.next = m.s | 0; const h = this.homes.get(id); if (this.phase === 'ready' || !h || p.alive && dist(h, p) < RAID.near + 2) this.equip(p); else this.emit(id, { t: 'say', s: 'You change weapons at home, or the next time you fall.' }); return; }
    if (m.t === 'pick') { const l = cleanPick(m.l); if (String(l) === String(p.pick)) return; const was = p.pick; p.ready = l.map((k, i) => this.phase === 'ready' && this.round === 1 ? 1 : was.includes(k) ? p.ready[was.indexOf(k)] : 0); p.usedAt = l.map(k => was.includes(k) ? p.usedAt[was.indexOf(k)] : -99); p.pick = l; this.tellPowers(p); return; }
    if (this.phase === 'play' && p.alive && !(p.stun > 0)) { if (m.t === 'home') return this.settleAt(p, p.x, p.z); if (m.t === 'power') return this.power(p, m.i | 0); }
    if (['bring', 'relic', 'use', 'travel'].includes(m.t)) return; if (m.t === 'atk' || m.t === 'bolt' || m.t === 'dodge') this.stopRob(p); super.handle(id, m);
  }

  /* ---------- the match ---------- */
  newMatch() { this.round = 0; for (const id of [...this.homes.keys()]) this.unhome(id); this.nextRound(); }
  nextRound() {
    this.round++; this.phase = 'ready'; this.phaseEnd = this.t + (this.round > 1 ? RAID.rest : RAID.ready); this.shots.length = this.storms.length = this.waves.length = this.strikes.length = this.bags.length = 0; this.sweep();
    for (const f of this.foes) if (!f.out) { if (f.on) this.rest(f); if (f.dead) { f.dead = false; f.hp = f.max; f.stance = STANCE[f.kind]; f.x = f.hx; f.z = f.hz; this.emit(null, { t: 'fback', i: f.i }); } }
    this.boxes = []; const free = SPOTS.slice(), take = i => { const s = free.splice(i, 1)[0]; for (let k = free.length; k--;) if (dist(free[k], s) < 20) free.splice(k, 1); return s; }, put = (k, s) => this.boxes.push({ id: this.nextId++, k, x: s.x, z: s.z });
    const guarded = free.map((s, i) => [s, i]).filter(([s]) => this.foes.some(f => !f.out && Math.hypot(f.hx - s.x, f.hz - s.z) < 16)).map(q => q[0]); for (let n = 0; n < RAID.old && guarded.length; n++) { const s = guarded.splice(this.random() * guarded.length | 0, 1)[0], i = free.indexOf(s); if (i >= 0) put(1, take(i)); }
    for (let n = 0; n < RAID.chests && free.length; n++) put(0, take(this.random() * free.length | 0));
    for (const p of this.players.values()) { p.loot = 0; p.rob = null; p.fx = {}; p.goal = null; this.pace(p); if (this.round === 1) { p.kos = p.falls = 0; p.ready = [1, 1, 1]; p.usedAt = [-99, -99, -99]; p.known = new Set(); } this.toSpawn(p); this.tellPowers(p); }
    this.purse = true; this.emit(null, { t: 'raid', ...this.stateCard() }); this.emit(null, { t: 'boxes', l: this.boxCards() });
  }
  stateCard() { return { phase: this.phase, round: this.round, left: r2(this.phaseEnd - this.t), cards: [...this.players.values()].map(p => ({ ...this.card(p), vault: this.homes.get(p.id)?.vault || 0, home: this.homes.has(p.id) })) }; }
  boxCards() { return this.boxes.map(b => [b.id, b.k, r2(b.x), r2(b.z)]); }
  purseCard() { return [...this.players.values()].map(p => [p.id, this.homes.get(p.id)?.vault || 0, p.loot | 0, this.homes.has(p.id) ? 1 : 0]); }
  tellPowers(p) { if (!p.bot) this.emit(p.id, { t: 'powers', l: p.pick, r: p.ready }); }
  hello(id) { const p = this.players.get(id); return { ...super.hello(id), dead: this.foes.filter(f => f.dead).map(f => f.i), raid: { ...this.stateCard(), boxes: this.boxCards(), bags: this.bags.map(b => [b.id, r2(b.x), r2(b.z), b.n]), homes: [...this.homes.values()].filter(h => h.id === id || p.known.has(h.id)).map(h => this.homeCard(h)), purse: this.purseCard(), powers: { l: p.pick, r: p.ready } } }; }
  homeCard(h) { return { id: h.id, x: r2(h.x), z: r2(h.z), h: r2(h.h) }; }
  snapshot() { const s = super.snapshot(); s.r = Math.max(0, Math.ceil(this.phaseEnd - this.t)); return s; }

  /* ---------- home ---------- */
  settleAt(p, x, z) {
    const no = s => { this.emit(p.id, { t: 'nobuild', s }); return false; }; if (this.homes.has(p.id)) return no('You already have a home'); if (!inside({ x, z })) return no('Too close to the storm'); if (p.a === 3 || !fits(x, z)) return no('A home needs level, open ground');
    for (const h of this.homes.values()) if (dist(h, { x, z }) < RAID.apart) return no('Someone has already settled near here');
    const h = { id: p.id, x, z, h: p.h, vault: 0, floor: 0, wardTo: 0, cryAt: -9 }; this.homes.set(p.id, h); this.purse = true; this.emit(p.id, { t: 'home', ...this.homeCard(h), own: 1 }); this.emit(null, { t: 'settled', id: p.id }); return true;
  }
  /** Coming home: what you carry is safe, your wounds close, and your powers fill. */
  atHome(p, h, dt) {
    if (p.loot > 0) { h.vault += p.loot; h.floor = Math.ceil(h.vault / 2); this.emit(p.id, { t: 'bank', n: p.loot, v: h.vault }); p.loot = 0; this.purse = true; }
    if (p.hp < 100 && this.t - (p.lastHurt || -9) > 2) p.hp = Math.min(100, p.hp + 14 * dt); let got = false; p.ready.forEach((r, i) => { if (!r && this.t - p.usedAt[i] > RAID.again) { p.ready[i] = 1; got = true; } }); if (got) this.tellPowers(p);
  }
  stopRob(p) { if (!p.rob) return; const h = this.homes.get(p.rob.id); this.emit(p.id, { t: 'rob', on: 0, n: p.rob.n }); if (h) this.emit(h.id, { t: 'thief', on: 0, n: p.rob.n }); p.rob = null; }
  startRob(p, h) {
    if (p.rob) return; const no = s => this.emit(p.id, { t: 'nobuild', s }); if (h.wardTo > this.t) return no('A Bulwark guards this home'); if (h.vault <= h.floor) return no(h.vault ? 'The rest is locked away too deep to reach' : 'There is nothing here yet');
    p.rob = { id: h.id, at: this.t + .8, n: 0, x: p.x, z: p.z }; this.emit(p.id, { t: 'rob', on: 1, n: 0, of: h.vault - h.floor }); if (this.t - h.cryAt > 6) { h.cryAt = this.t; this.emit(h.id, { t: 'thief', on: 1 }); }
  }
  robStep(p) {
    const h = this.homes.get(p.rob.id); if (!h || dist(h, p) > RAID.reach + 1.2 || h.wardTo > this.t || h.vault <= h.floor) return this.stopRob(p); if (this.t < p.rob.at) return;
    p.rob.at = this.t + RAID.rob; h.vault--; p.loot++; p.rob.n++; this.purse = true; this.emit(p.id, { t: 'rob', on: 1, n: p.rob.n, of: h.vault - h.floor }); if (h.vault <= h.floor) this.stopRob(p);
  }

  /* ---------- treasure ---------- */
  gain(p, n, why, id) { p.loot += n; this.purse = true; this.emit(p.id, { t: 'loot', n, why, id }); }
  unlock(p, b) { this.boxes = this.boxes.filter(q => q !== b); this.emit(null, { t: 'boxopen', id: b.id, by: p.id }); this.gain(p, b.k ? LOOT.old : LOOT.chest, b.k ? 'old' : 'chest'); }
  spillBag(p) { const n = p.loot | 0; p.loot = 0; if (!n) return; this.purse = true; const s = terrain(p.x, p.z) > .3 && inside(p) ? p : SPOTS.reduce((m, q) => dist(q, p) < dist(m, p) ? q : m), b = { id: this.nextId++, x: s.x, z: s.z, n, at: this.t + .8 }; this.bags.push(b); this.emit(null, { t: 'bag', id: b.id, x: r2(b.x), z: r2(b.z), n }); }
  act(p) {
    const near = (o, r) => dist(o, p) < r && Math.abs(p.y - terrain(o.x, o.z)) < 4; for (const h of this.homes.values()) if (h.id !== p.id && near(h, RAID.reach)) return this.startRob(p, h);
    const b = this.boxes.find(q => near(q, 3)); if (b) return this.unlock(p, b);
    for (let i = 0; i < layout.fruit.length; i++) { const f = layout.fruit[i]; if (!near(f, 3) || (this.taken.get(i) || 0) > this.t) continue; this.taken.set(i, this.t + 40); this.emit(null, { t: 'fruit', i, on: false, by: p.id }); p.hp = Math.min(100, p.hp + 40); this.emit(null, { t: 'heal', id: p.id, by: 'fruit' }); return; }
  }
  fall(p, by, kind) { this.stopRob(p); super.fall(p, by, kind); this.spillBag(p); p.respawn = this.t + 5; }
  /** Rivals trade blows without the long safe moment creatures allow, and the more hurt you are the farther you are thrown. */
  hurt(p, dmg, by, kind, push = 0, ...rest) { if (this.phase !== 'play') return false; const got = super.hurt(p, dmg, by, kind, by ? push * (1 + 1.5 * (1 - clamp(p.hp / 100, 0, 1))) : push, ...rest); if (got === true) { if (by) p.inv = Math.min(p.inv, .12); this.stopRob(p); } return got; }
  hurtFoe(f, d, p, how, push, crit) { const was = f.dead; super.hurtFoe(f, p?.fx?.giant > this.t ? Math.round(d * POWERS[3].k) : d, p, how, push, crit); if (!was && f.dead) { f.back = Infinity; if (p?.alive) this.gain(p, f.boss ? LOOT.boss : f.guard ? LOOT.sentinel : LOOT.beast, 'beast'); } }
  wake(f) { super.wake(f); if (f.boss) { f.max = f.hp = Math.round(f.boss.hp * .5); this.emit(null, { t: 'fwake', i: f.i, max: f.max, hp: f.hp }); } }

  /* ---------- powers ---------- */
  pace(p) { const k = (p.fx.wind > this.t ? POWERS[2].k : 1) * (p.fx.snare > this.t ? POWERS[5].k : 1); if (k === p.haste) return; p.haste = k; this.emit(p.id, { t: 'pace', k }); }
  power(p, i) {
    const k = p.pick[i], P = POWERS[k]; if (!P) return; if (!p.ready[i]) { this.emit(p.id, { t: 'nobuild', s: `${P.name} is spent. Go home to fill it` }); return; } const h = this.homes.get(p.id); if (P.id === 'bulwark' && !h) { this.emit(p.id, { t: 'nobuild', s: 'You have no home to guard yet' }); return; }
    p.ready[i] = 0; p.usedAt[i] = this.t; this.tellPowers(p); this.emit(null, { t: 'power', id: p.id, k, x: r2(p.x), z: r2(p.z) }); const near = [...this.players.values()].filter(o => o !== p && o.alive && dist(o, p) < (P.r || 0));
    if (P.id === 'bulwark') { h.wardTo = this.t + P.time; for (const q of this.players.values()) if (q.rob?.id === p.id) this.stopRob(q); }
    else if (P.id === 'petrify') { for (const o of near) if (!(o.inv > 0)) { this.stopRob(o); this.stagger(o, P.time, 'stone'); } for (const f of this.foes) if (f.on && !f.dead && !f.boss && dist(f, p) < P.r) this.daze(f, P.time + .6); }
    else if (P.id === 'snare') { for (const o of near) { o.fx.snare = this.t + P.time; this.pace(o); this.emit(o.id, { t: 'say', s: `${p.name} drags at your feet.` }); } }
    else if (P.id === 'eye') { p.fx.eye = this.t + P.time; p.eyeT = 0; } else { p.fx[P.id] = this.t + P.time; this.pace(p); }
  }

  /* ---------- the clock ---------- */
  tick(dt) {
    if (this.phase !== 'play') { this.t += dt; for (const p of this.players.values()) if (p.bot) p.a = 0; if (this.t >= this.phaseEnd) { if (this.phase === 'over') this.newMatch(); else { this.phase = 'play'; this.phaseEnd = this.t + RAID.time; this.emit(null, { t: 'raid', ...this.stateCard() }); } } this.flushPurse(); return; }
    super.tick(dt); this.lookT = (this.lookT || 0) - dt; const look = this.lookT <= 0; if (look) this.lookT = .25;
    for (const p of this.players.values()) {
      if (p.haste !== 1) this.pace(p); if (!p.alive) continue; const own = this.homes.get(p.id); if (own && dist(own, p) < RAID.near) this.atHome(p, own, dt); if (p.rob) this.robStep(p);
      const out = dist(p, RAID.center) - RAID.storm; if (out > 0) { p.stormT = (p.stormT || 0) + dt; if (p.stormT > .5) { p.stormT = 0; this.hurt(p, 8, null, 'storm'); } if (!p.alive) continue; }
      if (look) { const b = this.bags.find(q => this.t > q.at && dist(q, p) < 2.2); if (b) { this.bags = this.bags.filter(q => q !== b); this.emit(null, { t: 'bagoff', id: b.id, by: p.id }); this.gain(p, b.n, 'bag'); } for (const h of this.homes.values()) if (h.id !== p.id && !p.known.has(h.id) && dist(h, p) < RAID.see) { p.known.add(h.id); this.emit(p.id, { t: 'home', ...this.homeCard(h) }); } }
      if (p.fx.eye > this.t && !p.bot && (p.eyeT = (p.eyeT || 0) - dt) <= 0) { p.eyeT = .5; const R = POWERS[4].r, at = o => dist(o, p) < R; this.emit(p.id, { t: 'sight', l: [...this.boxes.filter(at).map(o => [r2(o.x), r2(o.z), 0]), ...this.bags.filter(at).map(o => [r2(o.x), r2(o.z), 0]), ...[...this.players.values()].filter(o => o !== p && o.alive && at(o)).map(o => [r2(o.x), r2(o.z), 1]), ...[...this.homes.values()].filter(o => o.id !== p.id && at(o)).map(o => [r2(o.x), r2(o.z), 2])] }); }
    }
    this.flushPurse(); if (this.t >= this.phaseEnd) this.endRound();
  }
  flushPurse() { if (!this.purse) return; this.purse = false; this.emit(null, { t: 'purse', l: this.purseCard() }); }
  endRound() {
    for (const p of this.players.values()) { this.stopRob(p); p.loot = 0; } this.purse = true; if (this.round < RAID.rounds) return this.nextRound();
    this.phase = 'over'; this.phaseEnd = this.t + RAID.over; const top = Math.max(0, ...[...this.homes.values()].map(h => h.vault)), won = [...this.homes.values()].filter(h => h.vault === top && top > 0).map(h => h.id); for (const id of won) this.players.get(id).wins++;
    this.emit(null, { t: 'raid', ...this.stateCard(), won });
  }

  /* ---------- bots ---------- */
  /** What a bot minds most: a creature on top of it, otherwise the nearest rival. */
  prey(p) { for (const f of this.foes) if (f.on && !f.dead && !f.boss && dist(f, p) < 6 + f.r) { let near = false; for (const q of this.players.values()) if (q !== p && q.alive && dist(q, p) < 6) near = true; if (!near) return [f, dist(f, p)]; } return super.prey(p); }
  wants(p, foe, fd) { if (foe.hx !== undefined) return true; if (p.rob) return fd < 6; const mad = this.t - (p.lastHurt || -99) < 4, h = this.homes.get(p.id); if (h && dist(foe, h) < 14) return true; if (p.loot >= 8 && !mad) return fd < 5; return mad || foe.loot >= 5 || fd < 8; }
  botStep(p, dt) {
    if (p.alive && this.phase === 'play' && !(p.plan > this.t)) { p.plan = this.t + .8 + this.random() * .6; this.scheme(p); }
    if (p.alive && p.goal && !(p.stun > 0) && dist(p.goal, p) < 4.6) this.arrive(p); if (p.rob) { const h = this.homes.get(p.rob.id); if (h) p.goal = h; } super.botStep(p, dt);
  }
  scheme(p) {
    const own = this.homes.get(p.id), left = this.phaseEnd - this.t, w = this.random, any = () => SPOTS[w() * SPOTS.length | 0]; if (p.rob) return; const use = id => { const i = p.pick.findIndex(k => POWERS[k].id === id); if (i >= 0 && p.ready[i]) this.power(p, i); };
    if (!own) { if (p.goal?.site) return; let best = any(), b = 1e9; for (let i = 0; i < 8; i++) { const s = any(), c = Math.abs(dist(s, p) - 55) + ([...this.homes.values()].some(h => dist(h, s) < RAID.apart + 4) ? 500 : 0); if (c < b) { b = c; best = s; } } p.goal = { ...best, site: true }; return; }
    const way = dist(own, p) / 9; if (p.loot >= 12 || p.loot > 0 && left < way + 16) { if (p.goal !== own && w() < .5) use('wind'); p.goal = own; return; } if (p.goal === own && p.loot > 0) return;
    if (own.vault > 14 && w() < .03) use('bulwark'); if (p.hp < 45 && this.t - (p.lastHurt || -9) < 2) use(w() < .5 ? 'petrify' : 'snare'); if (this.t - (p.lastHurt || -9) < 2 && w() < .3) use('giant');
    if (p.goal?.box && this.boxes.includes(p.goal.box) && w() > .06) return; if (p.goal?.mark && this.homes.has(p.goal.mark) && w() > .05) return;
    const rich = [...p.known].map(id => this.homes.get(id)).filter(h => h && h.vault - h.floor >= 4 && h.wardTo < this.t).sort((a, b) => (b.vault - b.floor) - (a.vault - a.floor))[0]; if (rich && w() < .35) { p.goal = { x: rich.x, z: rich.z, mark: rich.id }; return; }
    let box = null, d = 1e9; for (const b of this.boxes) { const c = dist(b, p) * (.7 + w() * .6) * (b.k ? .7 : 1); if (c < d) { d = c; box = b; } } p.goal = box && d < 150 ? { x: box.x, z: box.z, box } : { ...any(), roam: true };
  }
  arrive(p) {
    const g = p.goal; if (g.site) { const ok = this.settleAt(p, g.x, g.z); p.goal = null; if (!ok) p.plan = 0; } else if (g.box) { if (this.boxes.includes(g.box)) this.unlock(p, g.box); p.goal = null; p.plan = 0; } else if (g.mark) { const h = this.homes.get(g.mark); p.goal = null; if (h && !p.rob) this.startRob(p, h); } else if (g.roam) { p.goal = null; p.plan = 0; }
  }
}
