// Finishers and relics: they open when they should, land when the picture does, and stay out of duels.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Sim, TICK, STYLES } from '../shared/sim.mjs';
import { ENDS, RELICS } from '../shared/relics.mjs';
import { makeSim } from '../shared/hearth.mjs';
import { LANDMARKS, terrain, slope, cleanProgress } from '../shared/world.mjs';
import { BLOWS, RELICSOUND } from '../js/blows.js';
const src = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
function world(mode = 'journey', opts = {}) { const out = [], sim = new Sim(mode, (id, m) => out.push(m), { seed: 5, ...opts }), p = sim.addPlayer('a', { style: opts.style || 0 }); p.inv = 0; return { sim, p, out, run: s => { for (let i = 0; i < Math.round(s / TICK); i++) { p.last = sim.t; sim.tick(); } } }; }
function dummy(w, d = 2, kind = 'thornback') { const f = w.sim.foes.find(q => q.kind === kind && !q.boss); w.sim.wake(f); f.x = w.p.x; f.z = w.p.z + d; f.y = w.p.y; f.hp = f.max = 9999; f.stance = 9999; w.sim.foeStep = () => {}; return f; }
test('a finisher needs a light strike first, and two open the bigger one', () => {
  STYLES.forEach((S, style) => { const w = world('journey', { style }); w.sim.handle('a', { t: 'atk', k: 'end', h: 0 }); assert.ok(!w.out.some(m => m.t === 'swing')); for (const n of [1, 2]) { w.run(1.6); w.out.length = 0; for (let i = 0; i < n; i++) { w.sim.handle('a', { t: 'atk', k: 'light', h: 0 }); w.run(S.rest[S.chain[i]]); } w.sim.handle('a', { t: 'atk', k: 'end', h: 0 }); assert.equal(w.out.filter(m => m.t === 'swing').at(-1).k, 19 + n, S.id); w.run(1.5); } });
});
test('every finisher hits as many times as it says, when it says', () => {
  ENDS.forEach((set, style) => set.forEach((e, i) => { const w = world('journey', { style }), f = dummy(w, 2.2); w.p.lit = i + 1; w.p.comboT = w.sim.t; w.out.length = 0; const t0 = w.sim.t; assert.ok(w.sim.end(w.p, 0)); const at = []; for (let q = 0; q < 40; q++) { const n = w.out.filter(m => m.t === 'fhit').length; w.sim.tick(); if (w.out.filter(m => m.t === 'fhit').length > n) at.push(w.sim.t - t0); f.x = w.p.x; f.z = w.p.z + 2.2; } assert.equal(at.length, e.hits.length, e.name); at.forEach((t, q) => assert.ok(Math.abs(t - e.hits[q]) < TICK + .01, e.name)); }));
});
test('relics are found once, kept, and never used in a duel', () => {
  for (const [i, R] of RELICS.entries()) {
    const w = world(); assert.equal(w.sim.relic(w.p, i, 0), false); Object.assign(w.p, { x: R.x, z: R.z, y: terrain(R.x, R.z) }); w.sim.act(w.p); w.sim.act(w.p); assert.deepEqual(w.sim.progress.relics, [R.id]); assert.deepEqual(cleanProgress(JSON.parse(JSON.stringify(w.sim.progress))).relics, [R.id]);
    const f = dummy(w, 2.2); w.out.length = 0; assert.ok(w.sim.relic(w.p, i, 0)); w.run(1.3); assert.equal(w.out.filter(m => m.t === 'fhit').length, R.hits.length, R.name); assert.equal(w.sim.relic(w.p, i, 0), false, 'still waking'); if (R.hold) assert.ok(f.daze > 0); w.run(R.wait); assert.ok(w.sim.relic(w.p, i, 0));
    assert.ok(slope(R.x, R.z) < .3 && LANDMARKS.some(l => l.id === R.chest), R.name);
  }
  const d = world('duel'); d.sim.progress.relics.push('pillar'); d.p.own = ['pillar']; assert.equal(d.sim.relic(d.p, 0, 0), false); assert.equal(new Set(RELICS.map(r => r.chest)).size, RELICS.length); assert.deepEqual(cleanProgress({ relics: ['nonsense', 'star'] }).relics, ['star']);
});
test('you bring your relics to the hearth', () => { const s = makeSim('hearth', () => {}, {}), p = s.addPlayer('a', {}); assert.equal(s.owns(p, 'ram'), false); s.handle('a', { t: 'bring', r: ['ram', 'bogus'] }); assert.ok(s.owns(p, 'ram')); assert.equal(s.owns(p, 'bogus'), false); });
test('a great creature can floor you, and cannot do it again while you get up', () => { const w = world(), b = w.sim.foes.find(f => f.boss); w.p.hp = 100; assert.ok(w.sim.hurt(w.p, 20, null, 'slam', 5, b)); assert.ok(w.out.some(m => m.t === 'stun' && m.k === 'floor')); assert.ok(w.p.stun > .9 && w.p.inv > w.p.stun); assert.equal(w.sim.hurt(w.p, 20, null, 'slam', 5, b), false); });
test('every clip that is asked for was baked, and the blow falls on the mark', () => {
  const b = fs.readFileSync(new URL('../assets/moves.bin', import.meta.url)), M = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))), js = src('../js/clips.js'), v = { A: 'Sword_Regular_A', C: 'Sword_Regular_C', RC: 'Sword_Regular_Combo', HC: 'Sword_Heavy_Combo', ARC: 'Knight-ironarc', SLAM: 'Knight-2', N: (...t) => t }, pick = n => new Function(...Object.keys(v), 'return ' + js.split(`export const ${n} = `)[1].split('\n];')[0].split('\n};')[0] + (n === 'HURTS' ? '}' : ']'))(...Object.values(v));
  const three = new Function('N', src('../js/trio.js').split('\n').filter(l => /^const (B|mv) = /.test(l)).join('\n') + ';return ' + src('../js/trio.js').split('export const MOVES3 = ')[1].split('\nexport ')[0])((...t) => t);
  const P = [...pick('PLAYS'), ...three], Q = pick('RELICPLAY'), U = pick('HURTS'), all = [...P.flatMap(p => [p[20], p[21]]), ...Q, ...Object.values(U)];
  for (const d of all) d.time.forEach(([t, n, s], i) => { assert.ok(M.clips[n], n); assert.ok(s <= M.clips[n][1] / M.fps + .02, `${n} ${s}`); if (i) assert.ok(t > d.time[i - 1][0]); });
  const marks = d => d.time.map(q => q[0]); ENDS.forEach((set, s) => set.forEach((e, i) => { for (const h of e.hits) assert.ok(marks(P[s][20 + i]).includes(h), e.name); assert.ok(marks(P[s][20 + i]).at(-1) >= e.cd - .05, e.name); })); for (const [i, r] of RELICS.entries()) if (r.id !== 'glaive' && r.id !== 'ram' && r.id !== 'step' && r.id !== 'horn') assert.ok(marks(Q[i]).includes(r.hits[0]), r.id);
});
test('each finisher and relic has its own sound and particles', async () => { const { FLAIR } = await import('data:text/javascript,' + encodeURIComponent(src('../js/flair.js').replace('../shared/world.mjs', new URL('../shared/world.mjs', import.meta.url).href))); const a = new Set(), c = new Set(); STYLES.forEach((_, i) => { for (const k of [20, 21]) { assert.equal(typeof BLOWS[i][k], 'function'); a.add(String(BLOWS[i][k])); assert.ok(FLAIR[i][k]?.length); c.add(JSON.stringify(FLAIR[i][k])); } }); assert.equal(a.size, 16); assert.equal(c.size, 16); assert.equal(new Set(RELICSOUND.map(String)).size, RELICS.length); });
