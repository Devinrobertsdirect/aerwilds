import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { Hold, HOLD, NODES, PARTS, cellAt, cleanBase, colliders } from '../shared/hearth.mjs';
import { terrain, resolve, dist, liveMap, withLive, near } from '../shared/world.mjs';
const make = (base, n = 1) => { const log = [], h = new Hold((id, m) => log.push(m), { seed: 3, base }); for (let i = 0; i < n; i++) h.addPlayer('p' + i, { name: 'P' + i }); return { h, log, p: h.players.get('p0') }; }, run = (h, s) => { for (let i = 0; i < s * 20; i++) h.tick(.05); };
const put = (p, o, d = 0) => { p.x = o.x + d; p.z = o.z; p.y = terrain(p.x, p.z); };

test('gather, build, upgrade, mend and take down', () => {
  const { h, p, log } = make(); const i = NODES.findIndex(n => n.k === 'wood'), n = NODES[i]; put(p, n, n.r + 1.4); const w = h.wood; h.handle('p0', { t: 'atk', h: Math.atan2(n.x - p.x, n.z - p.z) }); assert.equal(h.wood, w, 'the blade has not arrived yet'); for (let i = 0; i < 5; i++) h.tick(.05); assert.equal(h.wood, w + 1);
  put(p, cellAt(4, 1)); h.handle('p0', { t: 'build', k: 'wall', x: 4, z: 3 }); const q = h.find(4, 3); assert.equal(q.k, 'wall'); assert.equal(h.wood, w + 1 - PARTS.wall.wood);
  h.handle('p0', { t: 'build', k: 'wall', x: 4, z: 3 }); assert.equal(h.parts.size, 1); h.handle('p0', { t: 'build', k: 'wall', x: 1, z: 1 }); h.handle('p0', { t: 'build', k: 'wall', x: -9, z: 0 }); h.handle('p0', { t: 'build', k: '__proto__', x: 5, z: 3 }); h.handle('p0', { t: 'build', k: 'wall', x: 4.5, z: 3 }); assert.equal(h.parts.size, 1); assert.ok(log.filter(m => m.t === 'nobuild').length >= 3);
  h.harm(q, 60); h.tick(.05); h.handle('p0', { t: 'mend', id: q.id }); assert.ok(q.hp > 90); h.handle('p0', { t: 'build', k: 'stone', x: 4, z: 3 }); assert.equal(h.find(4, 3).k, 'stone'); const s = h.stone; h.handle('p0', { t: 'unbuild', id: h.find(4, 3).id }); assert.ok(h.stone > s && !h.parts.size);
});
test('built walls stop people in their own world only', () => {
  const parts = [{ id: 1, k: 'wall', gx: 5, gz: 0 }], find = (x, z) => parts.find(p => p.gx === x && p.gz === z), m = liveMap(colliders(parts, find)), c = cellAt(5, 0), y = terrain(c.x, c.z); const inside = withLive(m, () => resolve(c.x, c.z, y, .4)); assert.ok(Math.hypot(inside.x - c.x, inside.z - c.z) > .3); const out = resolve(c.x, c.z, y, .4); assert.ok(Math.hypot(out.x - c.x, out.z - c.z) < .01); assert.ok(!near(c.x, c.z).some(o => o.rot === 0 && o.x === c.x));
});
test('creatures go round a gap and break through a closed ring', () => {
  const ring = gap => { const a = []; for (let i = -5; i <= 5; i++) for (const [x, z] of [[i, -5], [i, 5], [-5, i], [5, i]]) if (!(gap && x === 5 && z === 0) && !a.some(q => q[1] === x && q[2] === z)) a.push(['stone', x, z, 320]); return { v: 1, night: 1, wood: 0, stone: 0, parts: a }; };
  for (const gap of [true, false]) { const { h, log, p } = make(ring(gap)); assert.equal(h.parts.size, gap ? 39 : 40); h.phase = 'night'; h.phaseEnd = 1e9; h.plan = [{ at: 1e9, list: ['mossling'] }]; put(p, HOLD, 60); p.inv = 1e9; const c = cellAt(-15, 0), f = h.addFoe('mossling', c.x, c.z); f.on = true; f.hp = f.max = 9999; let t = 0; while (h.hearth === HOLD.hearth && t++ < 20 * 150) h.tick(.05); assert.ok(h.hearth < HOLD.hearth, 'it reached the hearth'); assert.equal(h.parts.size === (gap ? 39 : 40), gap, gap ? 'walls untouched' : 'a wall fell'); void log; }
});
test('fire spreads on the wind and a bolt sets it off', () => {
  const { h, p } = make(); h.phase = 'night'; h.phaseEnd = 1e9; h.plan = [{ at: 1e9, list: [] }]; put(p, cellAt(8, 0)); const fs = [2, 3, 4].map(d => { const f = h.addFoe('thornback', p.x + d, p.z); f.on = true; f.cool = 99; return f; }); h.light(fs[0], p); h.handle('p0', { t: 'gale' }); assert.ok(fs.every(f => f.burn > 0)); const hp = fs[1].hp; h.hurtFoe(fs[0], 5, p, 'bolt'); assert.ok(fs[1].hp < hp || fs[1].dead); assert.ok(!(fs[0].burn > 0));
});
test('a friend lifts you up; a lost night costs nothing', () => {
  const { h, p, log } = make({ v: 3, night: 2, wood: 50, stone: 9, parts: [['wall', 4, 4, 120]] }, 2), b = h.players.get('p1'); h.sundown(); p.inv = 0; h.hurt(p, 999, null, 'swipe', 0); assert.equal(p.alive, false); put(b, p, 1); run(h, 3); assert.equal(p.alive, true); h.wood = 0; h.drop(h.find(4, 4), 'broke'); h.harmCore(9999); assert.equal(h.phase, 'over'); assert.equal(h.base().parts.length, 1); run(h, 10); assert.equal(h.phase, 'day'); assert.equal(h.night, 2); assert.equal(h.wood, 50); assert.equal(h.parts.size, 1); assert.ok(log.some(m => m.t === 'raised'));
});
test('a boss leads the fifth night, and holding it counts', () => { const { h, log } = make({ v: 1, night: 5, parts: [] }, 2); h.sundown(); const g = h.plan.at(-1); assert.ok(g.list.some(k => k[0] === '!')); h.arrive(g); assert.ok(log.some(m => m.t === 'horn' && m.boss)); h.plan = []; for (const f of h.foes) f.dead = true; h.tick(.05); assert.equal(h.phase, 'day'); assert.equal(h.best, 5); assert.equal(h.night, 6); });
test('odd saves are cleaned', () => { for (const bad of [null, 5, [], { parts: 'x' }, { parts: [['wall', 1e9, 0], ['constructor', 5, 5, 1], ['wall', 5, 5, -4], ['wall', 5, 5, 9], [null], 7], wood: 1e12, night: 'x' }]) { const b = cleanBase(bad); assert.ok(b.wood <= HOLD.stock && b.night >= 1 && b.parts.length <= 1); new Hold(() => {}, { base: bad }); } });

const PORT = Number(process.env.AERWILD_TEST_PORT) || 8798, dir = mkdtempSync(join(tmpdir(), 'aerwild-')), boot = () => new Promise(ok => { const s = fork('server.mjs', ['--port', PORT, '--data', dir], { cwd: new URL('..', import.meta.url), silent: true }); s.stderr.pipe(process.stderr); s.stdout.on('data', d => String(d).includes('running') && ok(s)); }), halt = s => new Promise(ok => { s.on('exit', ok); s.send('stop'); });
const enter = msg => new Promise(ok => { const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`), log = []; const c = { ws, log, send: m => ws.send(JSON.stringify(m)), wait: (f, ms = 8000) => new Promise((y, n) => { const t0 = Date.now(), k = setInterval(() => { const m = log.find(f); if (m || Date.now() - t0 > ms) { clearInterval(k); m ? y(m) : n(new Error('nothing came')); } }, 15); }) }; ws.on('open', () => c.send({ t: 'enter', ...msg })); ws.on('message', d => { const m = JSON.parse(d); log.push(m); if (m.t === 'welcome' || m.t === 'error') { c.hello = m; ok(c); } }); });
test('the server keeps a hearth through a restart', async t => {
  let srv = await boot(); t.after(() => { srv.kill(); rmSync(dir, { recursive: true, force: true }); });
  const a = await enter({ mode: 'hearth', name: 'Ann', base: { v: 2, night: 3, wood: 90, stone: 40, parts: [['wall', 3, 3, 120]] } }), key = a.hello.hearth; assert.match(key, /^[0-9a-f]{32}$/); assert.equal(a.hello.hold.night, 3);
  const b = await enter({ code: a.hello.code, name: 'Bo' }); assert.equal(b.hello.hearth, undefined, 'only the keeper gets the key'); assert.equal(b.hello.hold.parts.length, 1);
  const pl = a.log.find(m => m.t === 'place'); let best = null; for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) { const c = cellAt(x, z), d = Math.hypot(c.x - pl.x, c.z - pl.z); if (Math.max(Math.abs(x), Math.abs(z)) > 1 && d < 6 && !(x === 3 && z === 3)) best ||= [x, z]; }
  a.send({ t: 'build', k: 'tower', x: best[0], z: best[1] }); const got = await b.wait(m => m.t === 'part'); assert.equal(got.p[1], 'tower'); b.send({ t: 'build' }); b.send({ t: 'mend', id: {} }); b.send({ t: 'unbuild', id: 'x' });
  await enter({ code: a.hello.code }); await enter({ code: a.hello.code }); assert.equal((await enter({ code: a.hello.code })).hello.why, 'full');
  assert.equal((await fetch(`http://127.0.0.1:${PORT}/data/hearths/${key}.json`)).status, 404); assert.equal((await (await fetch(`http://127.0.0.1:${PORT}/health`)).json()).modes.hearth, 1);
  await halt(srv); assert.deepEqual(readdirSync(dir + '/hearths'), [key + '.json']); assert.equal(JSON.parse(readFileSync(`${dir}/hearths/${key}.json`)).parts.length, 2);
  srv = await boot(); const c = await enter({ mode: 'hearth', hearth: key, base: { v: 1, night: 9 } }); assert.equal(c.hello.hold.night, 3, 'an older copy never wins'); assert.equal(c.hello.hold.parts.length, 2); assert.equal(c.hello.hearth, key);
  const d = await enter({ mode: 'hearth', hearth: '../../x' }); assert.notEqual(d.hello.code, c.hello.code); await halt(srv);
  writeFileSync(`${dir}/hearths/${key}.json`, '{"night":'); srv = await boot(); const e = await enter({ mode: 'hearth', hearth: key }); assert.equal(e.hello.hold.night, 1); assert.ok(readdirSync(dir + '/hearths').some(f => f.includes('damaged')));
});

test('creatures can find the hearth from all the open ground, and the map done in pieces equals the map done at once', () => {
  const parts = []; for (let i = -6; i <= 6; i++) parts.push(['wood', i, 6, 40], ['stone', i, -6, 90]); const { h } = make({ v: 1, night: 3, best: 2, wood: 9, stone: 9, parts }); h.chart(); const whole = h.cost, W = HOLD.span * 2 + 1;
  let lost = 0; for (let z = 1; z < W - 1; z++) for (let x = 1; x < W - 1; x++) { const i = z * W + x; if (whole[i] > 1e8 && [i - 1, i + 1, i - W, i + W].some(j => whole[j] < 1e8)) { const c = cellAt(x - HOLD.span, z - HOLD.span), q = resolve(c.x, c.z, terrain(c.x, c.z), .55); if (Math.hypot(q.x - c.x, q.z - c.z) < .01 && terrain(c.x, c.z) > 1 && h.flow[i] < 0 && whole[i - 1] < 1e8 && whole[i + 1] < 1e8 && whole[i - W] < 1e8 && whole[i + W] < 1e8) lost++; } } assert.ok(lost < 6, `${lost} cells with a way on every side have none themselves`);
  assert.ok(whole.filter(v => v < 1e8).length > W * W * .9, 'nearly all the ground has a way in'); h.map = null; h.chart(200); let n = 1; while (h.map) { h.chart(200); n++; } assert.ok(n > 5); assert.deepEqual([...h.cost], [...whole]);
});
