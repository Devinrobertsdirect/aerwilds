import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../shared/world.mjs';
import { PACE, POWER, Sim, TICK, WAR } from '../shared/sim.mjs';

const make = (mode, opts = {}) => { const log = []; const sim = new Sim(mode, (id, m) => log.push([id, m]), { seed: 7, ...opts }); return { sim, log, of: t => log.filter(e => e[1].t === t).map(e => e[1]) }; };
const run = (sim, s, each) => { for (let i = 0; i < s / TICK; i++) { each?.(); sim.tick(); } };
const put = (sim, p, x, z) => { sim.place(p, x, z); p.inv = 0; };

test('every place in the world is on dry, reachable ground', () => {
  for (const p of [...W.TOWNS, ...W.BOSSES, ...W.BEACONS, ...W.LANDMARKS, ...W.CHIMES, W.START]) { assert.ok(W.terrain(p.x, p.z) > 2, p.id); const r = W.resolve(p.x, p.z + 4.4, W.terrain(p.x, p.z)); assert.ok(Math.hypot(r.x - p.x, r.z - p.z - 4.4) < 1.5, p.id + ' blocked'); }
});
test('the bridge carries you over the river', () => { const b = W.BRIDGE; for (let i = -9; i <= 9; i++) { const x = b.x + b.dx * i * 2.4, z = b.z + b.dz * i * 2.4; assert.ok(W.ground(x, z, 30) > 1.4); } assert.ok(W.terrain(b.x, b.z) < 0); });
test('walls push bodies out in every direction', () => { for (const o of W.solids.boxes) for (let i = 0; i < 8; i++) { const a = i, x = o.x + Math.sin(a) * o.hx * .9, z = o.z + Math.cos(a) * o.hz * .9, r = W.resolve(x, z, o.y0 + 1), dx = r.x - o.x, dz = r.z - o.z; const inside = Math.abs(dx * o.c - dz * o.s) < o.hx && Math.abs(dx * o.s + dz * o.c) < o.hz; assert.ok(!inside); } });

test('a whole journey can be finished', () => {
  const { sim, of } = make('journey'); const p = sim.addPlayer('a', { name: 'A' });
  const slay = f => { for (let i = 0; i < 900 && !f.dead; i++) { p.hp = 100; p.alive = true; put(sim, p, f.x + 1, f.z); p.y = f.y; sim.handle('a', { t: 'atk', h: Math.atan2(-1, 0) }); sim.tick(); } assert.ok(f.dead, f.name + ' survived'); };
  assert.equal(W.objective(sim.progress).label, 'Dawnspire');
  put(sim, p, 0, -46); sim.handle('a', { t: 'act' }); assert.equal(sim.progress.beacons.length, 0, 'guarded beacon must stay asleep');
  for (const b of W.BEACONS) { slay(sim.foes.find(f => f.guard === b.id)); put(sim, p, b.x, b.z + 2); sim.handle('a', { t: 'act' }); }
  assert.equal(sim.progress.beacons.length, 3);
  sim.progress.fruit = 3; put(sim, p, 32, 131); run(sim, .2); sim.handle('a', { t: 'act' }); assert.ok(sim.progress.cooked); assert.equal(sim.progress.stew, 1);
  const king = sim.foes.find(f => f.kind === 'sovereign'); put(sim, p, king.x + 3, king.z); run(sim, .2); sim.hurtFoe(king, 50, p); assert.equal(king.hp, king.max, 'sealed boss must not take damage');
  for (const id of ['briarhorn', 'tidecaller', 'glasswing', 'basalt']) slay(sim.foes.find(f => f.boss?.id === id)); assert.equal(sim.hpOf(p), 180);
  put(sim, p, king.x + 4, king.z); run(sim, .2); slay(king);
  for (const c of W.CHIMES) { put(sim, p, c.x + 1, c.z); sim.handle('a', { t: 'act' }); } assert.equal(W.maxStamina(sim.progress), 150);
  assert.equal(W.objective(sim.progress).title, 'The wilds are free'); assert.ok(of('boss').length === 5);
});
test('creatures and bosses really hurt a player who stands still', () => {
  for (const id of W.BOSSES.map(b => b.id)) { const { sim, of } = make('journey', { progress: id === 'sovereign' ? { bosses: W.BOSSES.slice(0, 4).map(b => b.id) } : {} }); const p = sim.addPlayer('a'); const f = sim.foes.find(f => f.boss?.id === id); put(sim, p, f.x + 9, f.z); run(sim, 40); assert.ok(of('ko').length > 0, id + ' never won'); assert.ok(new Set(of('tell').map(m => m.k)).size > 1, id + ' repeats one attack'); }
});
test('a beacon war with bots starts, scores and finishes, then starts again', () => {
  const { sim, of } = make('war'); const p = sim.addPlayer('me'); assert.equal(sim.players.size, WAR.size); const n = [0, 0]; for (const q of sim.players.values()) n[q.team]++; assert.deepEqual(n, [3, 3]);
  run(sim, 420); assert.ok(of('cap').length > 2, 'bots must capture beacons'); assert.ok(of('ko').length > 2, 'bots must fight'); const over = of('phase').filter(m => m.phase === 'over'); assert.ok(over.length >= 1); assert.ok(of('phase').filter(m => m.phase === 'ready').length >= 2);
  console.log('war:', over[0].score, 'caps', of('cap').length, 'KOs', of('ko').length, 'hits by', Object.entries(of('hit').reduce((a, m) => (a[m.k] = (a[m.k] || 0) + 1, a), {})).join(' '));
});
test('people replace bots and teams stay even', () => { const { sim } = make('war'); for (let i = 0; i < 8; i++) { sim.addPlayer('p' + i); const n = [0, 0]; for (const q of sim.players.values()) n[q.team]++; assert.ok(Math.abs(n[0] - n[1]) <= 1, n.join()); } assert.equal(sim.humans(), 8); assert.equal(sim.players.size, 8); for (let i = 0; i < 7; i++) sim.removePlayer('p' + i); assert.equal(sim.players.size, WAR.size); });
test('a duel is won at five', () => {
  const { sim, of } = make('duel'); const a = sim.addPlayer('a'), b = sim.addPlayer('b'); assert.equal(sim.players.size, 2); assert.notEqual(a.team, b.team); run(sim, 5.2);
  for (let i = 0; i < 4000 && sim.phase === 'play'; i++) { if (a.alive && b.alive && !b.fly) { put(sim, b, a.x, a.z + 2); sim.handle('a', { t: 'atk', h: 0 }); } sim.tick(); if (b.alive && b.fly) sim.place(b, a.x, a.z + 40); } assert.equal(sim.phase, 'over'); assert.equal(sim.score[a.team], 5); assert.equal(a.wins, 1); assert.equal(of('ko').length, 5);
});
test('teammates cannot hurt each other, dodging works, and cheats are refused', () => {
  const { sim, of } = make('war', { bots: false }); const a = sim.addPlayer('a'), b = sim.addPlayer('b'), c = sim.addPlayer('c'); run(sim, 5.1); assert.equal(a.team, c.team);
  put(sim, a, 60, 40); put(sim, c, 60, 41.5); sim.handle('a', { t: 'atk', h: 0 }); run(sim, .3); assert.equal(c.pct, 0);
  run(sim, .6); put(sim, b, 60, 42); put(sim, a, 60, 40); sim.handle('b', { t: 'dodge' }); sim.handle('a', { t: 'atk', h: 0 }); run(sim, .3); assert.equal(b.pct, 0, 'dodge must protect');
  run(sim, 1); put(sim, b, 60, 42); for (let i = 0; i < 20; i++) sim.handle('a', { t: 'atk', h: 0 }); assert.equal(b.pct, 0, 'the blade has not arrived yet'); run(sim, .25); assert.equal(b.pct, Math.round(16 * PACE.war.sword * POWER[0]), 'no hitting faster than the blade');
  run(sim, 1.2); sim.handle('a', { t: 'm', x: 300, y: 50, z: 300, h: 0, a: 0 }); assert.ok(a.x < 100, 'teleport refused'); sim.handle('a', { t: 'm', x: NaN, y: 0, z: 0, h: 0 }); sim.handle('a', null); sim.handle('a', { t: 'bolt', x: 0, y: 0, z: 0 });
  put(sim, a, 60, 20); put(sim, b, 60, 34); b.hp = 100; run(sim, 1); b.inv = 0; sim.handle('a', { t: 'bolt', x: 0, y: (b.y - a.y) / 14, z: 1 }); run(sim, .6); assert.equal(of('hit').at(-1).k, 'bolt');
});
test('saves survive bad data', () => { const p = W.cleanProgress({ beacons: ['dawnspire', 'nope', 'dawnspire'], fruit: 'x', bosses: 5 }); assert.deepEqual(p.beacons, ['dawnspire']); assert.equal(p.fruit, 0); assert.deepEqual(W.cleanProgress(null).bosses, []); });
