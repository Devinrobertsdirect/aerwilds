import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLES, Sim, TICK, GUARD, HEAVY, DUEL, PACE, FLING, FLOW, flung, POWER } from '../shared/sim.mjs'; const SPAR = PACE.duel.sword * POWER[0];

const duel = () => { const log = [], sim = new Sim('duel', (id, m) => log.push(m), { seed: 5, bots: false }), a = sim.addPlayer('a'), b = sim.addPlayer('b'); const run = s => { for (let i = 0; i < Math.round(s / TICK); i++) sim.tick(); }; run(5.2); const face = (d = 2.4) => { sim.place(a, DUEL.center.x, DUEL.center.z); sim.place(b, DUEL.center.x, DUEL.center.z + d); a.inv = b.inv = 0; a.h = 0; b.h = Math.PI; }; face(); return { sim, a, b, run, face, log, of: t => log.filter(m => m.t === t), do: (id, m) => sim.handle(id, m) }; };
const cut = { t: 'atk', h: 0 };

test('a held guard stops light strikes, but not from behind, and wears out', () => {
  const d = duel(); d.do('b', { t: 'guard', on: true }); d.run(.5); d.do('a', cut); d.run(.3); assert.equal(d.b.pct, 0); assert.equal(d.of('block').length, 1);
  d.b.h = 0; d.run(.25); d.do('a', cut); d.run(.3); assert.ok(d.b.pct > 0, 'the back is open'); d.b.h = Math.PI; d.b.pct = 0;
  for (let i = 0; i < 60 && !d.of('break').length; i++) { d.b.h = Math.PI; d.do('a', cut); d.run(.35); } assert.equal(d.of('break').length, 1); assert.ok(d.b.stun > 0); assert.equal(d.b.guard, false);
});
test('a blocked chain bounces off and leaves an opening', () => {
  const d = duel(); d.do('b', { t: 'guard', on: true }); d.run(.5); for (let i = 0; i < 40 && !d.of('stun').length; i++) { d.do('a', cut); d.run(.05); } assert.equal(d.of('stun')[0].id, 'a'); assert.equal(d.b.pct, 0); assert.ok(d.b.guard);
});
test('a well-timed guard parries: the striker is stunned, cannot act, and takes a harder blow', () => {
  const d = duel(); d.do('a', cut); d.run(.05); d.do('b', { t: 'guard', on: true }); d.run(.1); assert.equal(d.of('parry').length, 1); assert.equal(d.b.pct, 0); assert.ok(d.a.stun > .5);
  d.do('a', cut); d.run(.05); assert.equal(d.of('swing').length, 1, 'no striking while stunned'); d.do('b', { t: 'guard', on: false }); d.do('b', { t: 'atk', h: Math.PI }); d.run(.2); assert.equal(d.a.pct, Math.round(16 * SPAR * GUARD.riposte));
});
test('tapping the guard over and over does not parry', () => {
  const d = duel(); for (let i = 0; i < 6; i++) { d.do('b', { t: 'guard', on: true }); d.run(.05); d.do('b', { t: 'guard', on: false }); d.run(.05); } d.do('b', { t: 'guard', on: true }); d.do('a', cut); d.run(.2); assert.equal(d.of('parry').length, 0); assert.equal(d.of('block').length, 1);
});
test('a heavy strike goes through a guard, even a well-timed one', () => {
  const d = duel(); d.do('a', { t: 'charge', on: true }); d.run(.6); d.do('a', { ...cut, k: 'heavy' }); d.do('b', { t: 'guard', on: true }); d.run(.25); assert.equal(d.of('break').length, 1); assert.ok(d.b.pct > 0 && d.b.pct < HEAVY.dmg[0]); assert.ok(d.b.stun > .5);
});
test('a light strike interrupts a heavy, and a heavy cannot be thrown without winding up', () => {
  const d = duel(); d.do('a', { ...cut, k: 'heavy' }); d.run(.3); assert.equal(d.of('swing').length, 0); d.do('a', { t: 'charge', on: true }); d.run(.3); d.do('b', { t: 'atk', h: Math.PI }); d.run(.15); assert.equal(d.a.chargeAt, 0); d.do('a', { ...cut, k: 'heavy' }); d.run(.4); assert.equal(d.b.pct, 0);
});
test('nobody can be stunned for ever', () => {
  const d = duel(); let worst = 0, run = 0; for (let i = 0; i < 200; i++) { d.b.pct = 0; d.b.alive = true; d.a.x = d.b.x; d.a.z = d.b.z - 2.4; if (d.a.cd <= 0) d.do('a', cut); d.sim.tick(); run = d.b.stun > 0 ? run + TICK : 0; worst = Math.max(worst, run); } assert.ok(worst < .5, 'longest stun ' + worst);
});
test('a parried bolt flies back at whoever threw it', () => {
  const d = duel(); d.face(12); d.do('a', { t: 'bolt', x: 0, y: (d.b.y - d.a.y) / 12, z: 1 }); d.run(.1); d.do('b', { t: 'guard', on: true }); d.run(.6); assert.equal(d.of('parry').length, 1); assert.equal(d.b.pct, 0); assert.ok(d.a.pct > 0);
});
test('creatures can be blocked and parried', () => {
  const log = [], sim = new Sim('journey', (id, m) => log.push(m), { seed: 3 }), p = sim.addPlayer('p'), f = sim.foes.find(q => q.kind === 'mossling'); let parry = false;
  for (let i = 0; i < 1200 && !parry; i++) { if (i % 1 === 0 && Math.hypot(p.x - f.x, p.z - f.z) > 6 && !f.on) { sim.place(p, f.x + 3, f.z); } p.inv = 0; p.h = Math.atan2(f.x - p.x, f.z - p.z); p.hp = 100; const up = f.wind > 0 && f.wind < .12; if (up !== p.want) sim.handle('p', { t: 'guard', on: up }); sim.tick(); parry = log.some(m => m.t === 'parry'); }
  assert.ok(parry); assert.ok(f.daze > 0); assert.ok(log.some(m => m.t === 'fstun'));
});

const smash = (pct, mode = 'duel') => { const d = duel(); d.b.pct = pct; d.do('a', { t: 'charge', on: true }); d.run(.6); d.do('a', { ...cut, k: 'heavy' }); d.run(.25); return { d, hit: d.of('hit')[0] }; };
test('the more hurt you are, the farther a blow throws you', () => {
  const go = [0, 40, 80, 120].map(n => { const { hit } = smash(n); return Math.hypot(hit.kx, hit.kz); }); for (let i = 1; i < 4; i++) assert.ok(go[i] > go[i - 1] + 3, go.join()); assert.ok(smash(60).hit.vy > 5, 'thrown off your feet'); assert.ok(flung(13, 5000, PACE.duel) <= FLING.most);
});
test('a thrown bot flies, lands inside when fresh, and goes through the storm when badly hurt', () => {
  const far = pct => { const log = [], sim = new Sim('duel', (id, m) => log.push(m), { seed: 11, bots: false }), a = sim.addPlayer('a'), b = sim.addPlayer('b', { bot: true }); for (let i = 0; i < 104; i++) sim.tick(); sim.place(a, DUEL.center.x, DUEL.center.z + 6); sim.place(b, DUEL.center.x, DUEL.center.z + 8.4); b.inv = 0; b.pct = pct; b.random = 0; sim.random = () => .99; sim.hurt(b, 30, a, 'heavy', STYLES[0].push[4], a); for (let i = 0; i < 40; i++) sim.tick(); return { ko: log.find(m => m.t === 'ko'), score: sim.score[a.team], kos: a.kos }; };
  assert.equal(far(10).ko, undefined); const r = far(100); assert.equal(r.ko.k, 'ring'); assert.equal(r.ko.by, 'a'); assert.equal(r.score, 1); assert.equal(r.kos, 1);
});
test('no striking or guarding while thrown, but a dodge catches you', () => {
  const { d } = smash(70); assert.ok(d.b.fly > 0); d.do('b', { t: 'guard', on: true }); d.do('b', { t: 'atk', h: Math.PI }); d.run(.1); assert.equal(d.of('swing').filter(m => m.id === 'b').length, 0); assert.equal(d.b.guard, false); d.do('b', { t: 'dodge' }); assert.ok(d.b.fly > 0, 'too soon'); d.run(.35); d.do('b', { t: 'dodge' }); assert.equal(d.b.fly, 0);
});
test('sprint, dodge and air strikes only count when you were really doing it', () => {
  const kinds = [['rush', d => { d.a.ranAt = d.sim.t; }], ['rise', d => d.do('a', { t: 'dodge' })], ['air', d => { d.a.a = 3; }]]; for (const [k, set] of kinds) { let d = duel(); d.do('a', { ...cut, k }); assert.equal(d.of('swing')[0].k, 0, k + ' without earning it is a plain cut'); d = duel(); set(d); if (k === 'rise') { d.run(.4); d.face(); } if (k === 'rush') d.a.ranAt = d.sim.t; if (k === 'air') d.a.a = 3; d.do('a', { ...cut, k }); assert.equal(d.of('swing')[0].k, FLOW[k].k); d.run(.3); assert.equal(d.of('hit').length, 1, k); assert.equal(d.b.pct, Math.round(FLOW[k].dmg * SPAR)); if (k === 'rise') assert.ok(d.of('hit')[0].vy >= 10, 'sends them up'); }
});
test('in a beacon war a hard enough blow is a knockout wherever you stand', () => {
  const log = [], sim = new Sim('war', (id, m) => log.push(m), { seed: 2, bots: false }), a = sim.addPlayer('a'), b = sim.addPlayer('b'); for (let i = 0; i < 104; i++) sim.tick(); const hit = pct => { sim.place(a, 60, 40); sim.place(b, 60, 42); a.inv = b.inv = 0; b.pct = pct; sim.hurt(b, 30, a, 'heavy', STYLES[0].push[4], a); return log.findLast(m => m.t === 'hit'); };
  assert.equal(hit(0).o, undefined); assert.equal(hit(90).o, 1); for (let i = 0; i < 20; i++) sim.tick(); assert.equal(log.find(m => m.t === 'ko').k, 'sky'); assert.ok(sim.score[a.team] >= 5); for (let i = 0; i < 100; i++) sim.tick(); assert.equal(b.pct, 0, 'a fresh start');
});
