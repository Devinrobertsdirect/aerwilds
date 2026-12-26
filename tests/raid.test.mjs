import test from 'node:test';
import assert from 'node:assert/strict';
import { Raid, RAID, LOOT, POWERS, SPOTS, cleanPick } from '../shared/raid.mjs';
import { terrain, dist } from '../shared/world.mjs';
const make = (n = 2, pick = [0, 1, 2]) => { const log = [], g = new Raid((id, m) => log.push({ to: id, ...m }), { seed: 5, bots: false }); for (let i = 0; i < n; i++) g.addPlayer('p' + i, { name: 'P' + i, pick }); run(g, RAID.ready + .2); for (const f of g.foes) if (!f.out) { f.dead = true; f.back = Infinity; } return { g, log, a: g.players.get('p0'), b: g.players.get('p1') }; };
const run = (g, s) => { for (let i = 0; i < s * 20; i++) g.tick(.05); }, put = (p, o, d = 0) => { p.x = o.x + d; p.z = o.z; p.y = terrain(p.x, p.z); p.a = 0; p.inv = 0; };
const A = SPOTS[10], B = SPOTS.find(s => dist(s, A) > 90), said = (log, t, to) => log.filter(m => m.t === t && (to === undefined || m.to === to));

test('open a chest, carry it home and it is safe', () => {
  const { g, log, a } = make(); assert.equal(g.phase, 'play'); put(a, A); g.handle('p0', { t: 'home' }); assert.ok(g.homes.has('p0')); const c = g.boxes.find(q => !q.k); put(a, c); g.handle('p0', { t: 'act' }); assert.equal(a.loot, LOOT.chest); assert.ok(!g.boxes.includes(c)); put(a, A); run(g, .2); assert.equal(a.loot, 0); assert.equal(g.homes.get('p0').vault, LOOT.chest); assert.equal(said(log, 'bank', 'p0').length, 1);
});
test('a hidden home is told to nobody until they come near it', () => {
  const { g, log, a, b } = make(); put(b, B); put(a, A); g.handle('p0', { t: 'home' }); run(g, 1); assert.ok(!said(log, 'home').some(m => m.to !== 'p0')); assert.equal(g.hello('p1').raid.homes.length, 0); for (const m of said(log, 'settled')) assert.ok(m.x === undefined); put(b, A, RAID.see - 3); run(g, .5); assert.equal(said(log, 'home', 'p1').length, 1);
});
test('robbing takes time, stops at the locked half, and a blow ends it', () => {
  const { g, a, b, log } = make(); put(a, A); g.handle('p0', { t: 'home' }); a.loot = 20; run(g, .1); const h = g.homes.get('p0'); assert.equal(h.vault, 20); put(a, B); put(b, A, 2); g.handle('p1', { t: 'act' }); assert.ok(b.rob); assert.equal(said(log, 'thief', 'p0').length, 1); run(g, 2); assert.ok(b.loot > 0 && b.loot < 10); const n = b.loot; b.inv = 0; g.hurt(b, 5, a, 'blade', 1); assert.equal(b.rob, null); run(g, 1); assert.equal(b.loot, n);
  g.handle('p1', { t: 'act' }); run(g, 12); assert.equal(h.vault, 10); assert.equal(b.loot, 10);
});
test('fall and what you carried spills for anyone', () => {
  const { g, a, b } = make(); put(a, A); put(b, B); a.loot = 9; a.inv = 0; g.fall(a, b, 'blade'); assert.equal(a.loot, 0); assert.equal(g.bags.length, 1); run(g, 1); put(b, g.bags[0]); run(g, .4); assert.equal(b.loot, 9); assert.equal(g.bags.length, 0);
});
test('a power is spent once and fills again at home', () => {
  const { g, a, b } = make(2, [0, 1, 2]); put(a, A); g.handle('p0', { t: 'home' }); a.loot = 10; run(g, .1); g.handle('p0', { t: 'power', i: 0 }); assert.equal(a.ready[0], 0); put(a, B); put(b, A, 2); g.handle('p1', { t: 'act' }); assert.ok(!b.rob, 'the Bulwark holds'); g.handle('p0', { t: 'power', i: 2 }); assert.ok(a.haste > 1); run(g, POWERS[2].time + .5); assert.equal(a.haste, 1); put(a, A); run(g, RAID.again + .5); assert.deepEqual(a.ready, [1, 1, 1]);
});
test('three rounds, homes stay, the richest wins', () => {
  const { g, a, log } = make(); put(a, A); g.handle('p0', { t: 'home' }); a.loot = 6; run(g, .1); for (let r = 1; r < 3; r++) { run(g, g.phaseEnd - g.t + .1); assert.equal(g.round, r + 1); assert.equal(g.homes.get('p0').vault, 6); run(g, g.phaseEnd - g.t + .1); } run(g, g.phaseEnd - g.t + .1); assert.equal(g.phase, 'over'); assert.deepEqual(said(log, 'raid').at(-1).won, ['p0']); run(g, RAID.over + .2); assert.equal(g.round, 1); assert.equal(g.homes.size, 0);
});
test('nonsense from a client changes nothing', () => {
  const { g, a } = make(); for (const m of [{ t: 'power', i: 99 }, { t: 'power', i: -1 }, { t: 'power' }, { t: 'pick', l: 'x' }, { t: 'pick', l: [9, null, {}] }, { t: 'style', s: 99 }, { t: 'style', s: '__proto__' }, { t: 'home', x: 1e9 }]) g.handle('p0', m); assert.deepEqual(cleanPick([9, 'a', 1, 1]).length, 3); assert.ok(a.pick.every(k => POWERS[k]));
});
