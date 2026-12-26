import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLES, CRAFT, POWER, WAYS, SPOT, GUARD, Sim, TICK, DUEL } from '../shared/sim.mjs';
import { ground, terrain } from '../shared/world.mjs';
const N = STYLES.length, [SWORD, AXE, CHAIN, MAGIC, FANGS, FIST, SPEAR, BOW] = [0, 1, 2, 3, 4, 5, 6, 7];
const duel = (sa, sb = 0, gap = 2.4, mode = 'duel') => { const log = [], sim = new Sim(mode, (id, m) => log.push(m), { seed: 5, bots: false }), a = sim.addPlayer('a', { style: sa }), b = sim.addPlayer('b', { style: sb }), c = DUEL.center; const run = s => { for (let i = 0; i < Math.round(s / TICK); i++) sim.tick(); }; run(5.2); sim.place(a, c.x, c.z); sim.place(b, c.x, c.z + gap); a.h = 0; b.h = Math.PI; a.inv = b.inv = 0; log.length = 0; return { sim, a, b, run, log, of: t => log.filter(m => m.t === t), do: (id, m) => sim.handle(id, m), crouch() { sim.handle('a', { t: 'm', x: a.x, y: a.y, z: a.z, h: 0, a: 9 }); }, lay() { this.crouch(); sim.handle('a', { t: 'lay', h: 0 }); } }; };

test('every fighter gives something up: no two share a card, and the numbers back it up', () => {
  assert.equal(CRAFT.length, N); assert.equal(POWER.length, N); assert.equal(new Set(STYLES.map(s => s.card.join())).size, N);
  const most = f => STYLES.reduce((a, s, i) => f(s) > f(STYLES[a]) ? i : a, 0), least = f => most(s => -f(s));
  assert.equal(most(s => s.run), FANGS); assert.equal(least(s => s.run), AXE); assert.equal(most(s => s.weight), AXE); assert.equal(least(s => s.hit[0]), FANGS); assert.equal(least(s => s.cast ? 99 : s.range), FANGS); assert.equal(most(s => s.push[2]), AXE);
});
test('all seven directional strikes exist for everyone and only work from the right stance', () => {
  for (let i = 0; i < N; i++) { for (const n in WAYS) assert.equal(STYLES[i].flow[n].k, WAYS[n]);
    const stand = duel(i); stand.do('a', { t: 'atk', k: 'lowD', h: 0 }); assert.equal(stand.of('swing')[0].k, 0, 'standing up it is only a plain cut'); const d = duel(i, 0, 2); d.crouch(); d.do('a', { t: 'atk', k: 'lowD', h: 0 }); d.run(.6); assert.equal(d.of('swing')[0].k, WAYS.lowD); assert.ok(d.b.pct > 0, STYLES[i].id + ' sweep lands'); }
});
test('rolls differ in length, two of them blink, and a spot dodge slips a strike', () => {
  assert.equal(new Set(STYLES.map(s => s.roll.len)).size, N); assert.deepEqual(STYLES.map(s => !!s.roll.blink), [false, false, true, true, false, false, false, false]);
  const d = duel(SWORD); d.do('b', { t: 'dodge', k: 'spot' }); d.do('a', { t: 'atk', h: 0 }); d.run(SPOT.inv - .1); assert.equal(d.b.pct, 0); assert.equal(d.of('roll')[0].k, 'spot');
});
test('the same blow throws a light fighter farther than a heavy one', () => {
  const push = st => { const d = duel(SWORD, st); d.sim.hurt(d.b, 1, d.a, 'blade', 6, d.a, false, 0); return Math.abs(d.of('hit')[0].kz); }; assert.ok(push(MAGIC) > push(SWORD)); assert.ok(push(SWORD) > push(AXE));
});
test('ground abilities need a crouch, have a wait, and clear between rounds', () => {
  const d = duel(FANGS, 0, 12); d.do('a', { t: 'lay', h: 0 }); assert.equal(d.sim.traps.length, 0); d.lay(); d.lay(); assert.equal(d.sim.traps.length, 1);
  for (let i = 0; i < 4; i++) { d.run(CRAFT[FANGS].cd); d.lay(); } assert.equal(d.sim.traps.length, CRAFT[FANGS].most, 'the oldest thorn goes'); assert.equal(d.sim.hello('b').traps.length, CRAFT[FANGS].most); d.sim.newRound(); assert.equal(d.sim.traps.length, 0); assert.ok(d.of('lift').length >= CRAFT[FANGS].most);
});
test('timed ones go off by themselves and can be walked out of', () => {
  for (const st of [SWORD, AXE, FIST]) for (const move of [false, true]) { const d = duel(st, 0, CRAFT[st].out + 1); d.lay(); assert.equal(d.b.pct, 0); if (move) d.sim.place(d.b, d.b.x, d.b.z + 9); d.b.inv = 0; d.run(CRAFT[st].wait + .1); assert.equal(d.of('spring').length, 1); assert.equal(d.b.pct > 0, !move, STYLES[st].id); }
});
test('waiting ones spring under an enemy, never under the one who laid them', () => {
  for (const st of [CHAIN, MAGIC, FANGS, SPEAR, BOW]) { const d = duel(st, 0, 14); d.lay(); const w = d.sim.traps[0]; d.sim.place(d.a, w.x, w.z); d.a.inv = 0; d.run(CRAFT[st].arm + .3); assert.equal(d.of('spring').length, 0); d.sim.place(d.b, w.x, w.z); d.b.inv = 0; d.run(.15); assert.equal(d.of('spring').length, 1, STYLES[st].id); assert.ok(d.b.pct > 0); assert.equal(d.a.pct, 0); }
});
test('a snare holds, a shield stops it, and a dodge passes over', () => {
  const go = how => { const d = duel(CHAIN, 0, 14); d.lay(); const w = d.sim.traps[0]; d.run(CRAFT[CHAIN].arm + .1); d.sim.place(d.b, w.x, w.z); d.b.inv = 0; if (how === 'guard') { d.b.guard = d.b.want = true; } if (how === 'dodge') d.do('b', { t: 'dodge' }); d.run(.1); return d; };
  assert.ok(go().b.stun > .7); const g = go('guard'); assert.equal(g.b.stun, 0); assert.equal(g.b.pct, 0); assert.ok(g.b.poise < GUARD.max); assert.equal(go('dodge').of('spring').length, 0);
});
test('ground abilities also hurt creatures, and strength between people does not weaken blows on creatures', () => {
  const log = [], sim = new Sim('journey', (id, m) => log.push(m), { seed: 2 }), a = sim.addPlayer('a', { style: FANGS }), f = sim.foes.find(f => f.kind === 'mossling' && !f.dead); sim.place(a, f.x, f.z - 6); f.x = a.x; f.z = a.z + CRAFT[FANGS].out; f.y = terrain(f.x, f.z); f.on = true; f.daze = 9; const hp = f.hp;
  sim.handle('a', { t: 'm', x: a.x, y: a.y, z: a.z, h: 0, a: 9 }); sim.handle('a', { t: 'lay', h: 0 }); assert.equal(sim.traps.length, 1); for (let i = 0; i < 16; i++) { f.x = sim.traps[0]?.x ?? f.x; f.z = sim.traps[0]?.z ?? f.z; sim.tick(); } assert.equal(hp - f.hp, CRAFT[FANGS].dmg); void ground;
});
test('bots of every kind use their ground ability', () => { for (let i = 0; i < N; i++) { let n = 0; const sim = new Sim('duel', (id, m) => { if (m.t === 'lay') n++; }, { seed: 9 }); sim.addPlayer('x', { bot: true, style: i }); sim.addPlayer('y', { bot: true, style: i }); for (let t = 0; t < 60 / TICK; t++) sim.tick(); assert.ok(n > 1, STYLES[i].id + ' ' + n); } });
test('a boxer in rhythm hits harder with every blow, and going quiet loses it', () => {
  const d = duel(FIST, 0, 1.9), one = () => { const was = d.b.pct; d.sim.place(d.b, d.a.x, d.a.z + 1.9); d.b.inv = 0; d.b.kv = null; d.b.stun = 0; d.do('a', { t: 'atk', h: 0 }); d.run(.6); return d.b.pct - was; };
  const first = one(); let last = first; for (let i = 0; i < 6; i++) { one(); } d.a.combo = 0; assert.equal(d.a.beat, 5, 'five is the most'); assert.ok(d.sim.beat(d.a) > 1.2); assert.ok(d.of('beat').length >= 6); d.run(STYLES[FIST].calm + .2); assert.equal(d.sim.beat(d.a), 1); last = one(); assert.ok(last > 0 && first > 0);
});
test('a spear reaches past an axe but only in a narrow line, and an arrow crosses the arena', () => {
  const far = duel(SPEAR, 0, 5); far.do('a', { t: 'atk', h: 0 }); far.run(.4); assert.ok(far.b.pct > 0); const wide = duel(SPEAR, 0, 4); wide.sim.place(wide.b, wide.a.x + 2.9, wide.a.z + 2.9); wide.b.inv = 0; wide.do('a', { t: 'atk', h: 0 }); wide.run(.4); assert.equal(wide.b.pct, 0);
  const bow = duel(BOW, 0, 16); bow.do('a', { t: 'atk', h: 0 }); bow.run(.9); assert.equal(bow.of('shot')[0].k, 4); assert.ok(bow.b.pct > 0);
});
