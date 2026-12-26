import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLES, Sim, TICK, DUEL, PACE, GUARD } from '../shared/sim.mjs';
import { makeSim } from '../shared/hearth.mjs';
const [SWORD, AXE, CHAIN, MAGIC] = [0, 1, 2, 3], S = PACE.duel.sword;
const duel = (sa, sb, gap = 2.4) => { const log = [], sim = new Sim('duel', (id, m) => log.push(m), { seed: 5, bots: false }), a = sim.addPlayer('a', { style: sa }), b = sim.addPlayer('b', { style: sb }); const run = s => { for (let i = 0; i < Math.round(s / TICK); i++) sim.tick(); }; run(5.2); const face = d => { sim.place(a, DUEL.center.x, DUEL.center.z); sim.place(b, DUEL.center.x, DUEL.center.z + d); a.inv = b.inv = 0; a.h = 0; b.h = Math.PI; }; face(gap); return { sim, a, b, run, face, of: t => log.filter(m => m.t === t), do: (id, m) => sim.handle(id, m) }; };
const cut = { t: 'atk', h: 0 }, wind = d => { d.do('a', { t: 'charge', on: true }); d.run(1.3); };

test('every style has a whole set of moves', () => { for (const s of STYLES) { for (const k of [0, 1, 2]) assert.ok(s.dmg[k] > 0 && s.hit[k] > 0 && s.rest[k] > 0, s.id); assert.deepEqual(['rush', 'rise', 'air'].map(n => s.flow[n].k), [5, 6, 7]); assert.ok(s.heavy.full > s.heavy.wind && s.note); } });
test('an axe swing is not stopped by a light cut, but a sword wind-up is', () => {
  for (const [st, kept] of [[AXE, true], [SWORD, false]]) { const d = duel(st, SWORD); d.do('a', { t: 'charge', on: true }); d.run(.3); d.do('b', { t: 'atk', h: Math.PI }); d.run(.2); assert.ok(d.a.pct > 0); assert.equal(d.a.chargeAt > 0, kept, STYLES[st].id); }
});
test('the axe heavy shakes people standing just outside its reach', () => { const d = duel(AXE, SWORD, 6); wind(d); d.do('a', { ...cut, k: 'heavy' }); d.run(.5); assert.ok(d.b.pct > 0); assert.ok(d.b.pct < STYLES[AXE].heavy.dmg[0] * S); });
test('the scythe reaches where a sword cannot, and is weak up close', () => {
  const far = duel(CHAIN, SWORD, 5); far.do('a', cut); far.run(.4); assert.ok(far.b.pct > 0); const no = duel(SWORD, SWORD, 5); no.do('a', cut); no.run(.4); assert.equal(no.b.pct, 0);
  const near = duel(CHAIN, SWORD, 1.4); near.do('a', cut); near.run(.4); assert.ok(near.b.pct > 0 && near.b.pct < far.b.pct);
});
test('the hook drags people in; a guard stops it and a parry turns it', () => {
  const d = duel(CHAIN, SWORD, 8); wind(d); d.do('a', { ...cut, k: 'heavy' }); d.run(.4); assert.equal(d.of('hook').length, 1); assert.ok(d.of('hit')[0].kz < -10, 'pulled toward the thrower');
  const g = duel(CHAIN, SWORD, 8); g.do('b', { t: 'guard', on: true }); wind(g); g.do('a', { ...cut, k: 'heavy' }); g.run(.4); assert.equal(g.of('hook').length, 0); assert.equal(g.b.pct, 0); assert.ok(g.b.poise < GUARD.max);
  const p = duel(CHAIN, SWORD, 8); wind(p); p.do('a', { ...cut, k: 'heavy' }); p.run(.15); p.do('b', { t: 'guard', on: true }); p.run(.25); assert.equal(p.of('parry').length, 1); assert.ok(p.a.stun > .5);
});
test('magic hits from range, where you look, and can be guarded and sent back', () => {
  const d = duel(MAGIC, SWORD, 12); d.do('a', { ...cut, x: 0, y: 0, z: 12 }); d.run(.8); assert.ok(d.b.pct > 0); const m = duel(MAGIC, SWORD, 12); m.do('a', { ...cut, x: 12, y: 0, z: 0 }); m.run(.8); assert.equal(m.b.pct, 0);
  const g = duel(MAGIC, SWORD, 12); g.do('b', { t: 'guard', on: true }); g.run(.4); g.do('a', { ...cut, x: 0, y: 0, z: 12 }); g.run(.8); assert.equal(g.b.pct, 0);
});
test('called lightning shows where it will land and can be walked out of', () => {
  const go = move => { const d = duel(MAGIC, SWORD, 12); wind(d); d.do('a', { ...cut, k: 'heavy', x: 0, y: 0, z: 12 }); d.run(.3); assert.equal(d.of('mark').length, 1); if (move) d.sim.place(d.b, d.b.x + 6, d.b.z); d.b.inv = 0; d.run(1); assert.equal(d.of('strike').length, 1); return d.b.pct; }; assert.ok(go(false) > 0); assert.equal(go(true), 0);
  const d = duel(MAGIC, SWORD, 12); wind(d); d.do('a', { ...cut, k: 'heavy', x: 0, y: 0, z: 900 }); d.run(.4); const m = d.of('mark')[0]; assert.ok(Math.hypot(m.x - d.a.x, m.z - d.a.z) <= STYLES[MAGIC].storm.far + .1, 'no lightning across the island');
});
test('a new style waits for your next life in a match, and nonsense is ignored', () => {
  const d = duel(SWORD, SWORD); d.do('a', { t: 'style', s: AXE }); assert.equal(d.a.style, SWORD); d.sim.toSpawn(d.a); assert.equal(d.a.style, AXE); for (const s of [99, -1, 'x', null, {}, '__proto__', 'length']) d.do('a', { t: 'style', s }); d.sim.toSpawn(d.a); assert.ok(STYLES[d.a.style]);
  for (const style of [99, -1, 'x', {}, NaN]) assert.equal(new Sim('duel', () => {}, { bots: false }).addPlayer('q', { style })?.style ?? 0, 0);
});
test('every style can gather and fight at the hearth and on the journey', async () => {
  const { NODES } = await import('../shared/hearth.mjs'); for (const style of [0, 1, 2, 3]) { const log = [], h = makeSim('hearth', (i, m) => log.push(m), { seed: 3 }); h.addPlayer('a', { style }); const a = h.players.get('a'), n = NODES[0]; h.place(a, n.x, n.z - n.r - 1.2); h.handle('a', { t: 'atk', h: 0 }); for (let i = 0; i < 12; i++) h.tick(TICK); assert.ok(log.some(m => m.t === 'chip'), STYLES[style].id);
    const j = new Sim('journey', () => {}, { seed: 3 }); j.addPlayer('a', { style }); const p = j.players.get('a'), f = j.foes[0]; j.place(p, f.x, f.z - 3.2); p.inv = 99; for (let i = 0; i < 300 && !f.dead; i++) { const d = Math.hypot(f.x - p.x, f.z - p.z); j.handle('a', { t: 'atk', h: Math.atan2(f.x - p.x, f.z - p.z), x: f.x - p.x, y: 0, z: f.z - p.z }); if (d > 3.4) j.place(p, f.x, f.z - 2.8); p.inv = 99; j.tick(TICK); } assert.ok(f.dead, STYLES[style].id + ' beats a mossling'); }
});
