import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
const PORT = 8797, URL_ = `ws://127.0.0.1:${PORT}/ws`;
const join = (msg) => new Promise((ok, no) => { const ws = new WebSocket(URL_), log = []; const c = { ws, log, send: m => ws.send(JSON.stringify(m)), wait: (f, ms = 9000) => new Promise((y, n) => { const t0 = Date.now(), h = setInterval(() => { const m = log.find(f); if (m) { clearInterval(h); y(m); } else if (Date.now() - t0 > ms) { clearInterval(h); n(new Error('timed out waiting: ' + f)); } }, 15); }) }; ws.on('open', () => c.send(msg)); ws.on('message', d => { const m = JSON.parse(d); log.push(m); if (m.t === 'welcome' || m.t === 'error') { c.hello = m; ok(c); } }); ws.on('error', no); });
test('two people meet, fight, drop and return', async t => {
  const srv = spawn(process.execPath, ['server.mjs', '--port', PORT], { cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'inherit'] }); t.after(() => srv.kill()); await new Promise(r => srv.stdout.on('data', d => String(d).includes('running') && r()));
  assert.equal((await fetch(`http://127.0.0.1:${PORT}/`)).status === 500, false); for (const bad of ['/server.mjs', '/package.json', '/..%2f..%2fserver.mjs', '/js/..%5c..%5cserver.mjs', '/tests/sim.test.mjs']) assert.equal((await fetch(`http://127.0.0.1:${PORT}${bad}`)).status, 404, bad);
  const a = await join({ t: 'enter', mode: 'duel', private: true, name: '<b>Ann</b>' }); assert.equal(a.hello.t, 'welcome'); assert.match(a.hello.code, /^[A-Z]{4}$/); assert.equal(a.hello.players.find(p => p.id === a.hello.id).name, 'bAnnb'); assert.ok(a.hello.players.some(p => p.bot), 'a bot spars until someone arrives');
  assert.equal((await join({ t: 'enter', code: 'ZZZZ' })).hello.why, 'missing'); const b = await join({ t: 'enter', code: a.hello.code.toLowerCase(), name: 'Bo' }); assert.equal(b.hello.players.filter(p => !p.bot).length, 2); assert.equal(b.hello.players.length, 2, 'the bot leaves'); assert.equal((await join({ t: 'enter', code: a.hello.code })).hello.why, 'full');
  await a.wait(m => m.t === 'phase' && m.phase === 'play'); const pa = a.log.findLast(m => m.t === 'place'), pb = b.log.findLast(m => m.t === 'place');
  let z = pb.z; const step = Math.sign(pa.z - pb.z); while (Math.abs(z - pa.z) > 2) { z += step * .5; b.send({ t: 'm', x: pb.x, y: pb.y, z, h: 0, a: 1 }); await new Promise(r => setTimeout(r, 40)); }
  a.send({ t: 'atk', h: Math.atan2(pb.x - pa.x, z - pa.z) }); const hit = await b.wait(m => m.t === 'hit'); assert.equal(hit.id, b.hello.id); assert.equal(hit.hp, 3);
  b.ws.terminate(); await a.wait(m => m.t === 's' && m.p.some(p => p[0] === b.hello.id && p[7] & 4)); const b2 = await join({ t: 'resume', code: a.hello.code, id: b.hello.id, key: b.hello.key }); assert.equal(b2.hello.id, b.hello.id); assert.equal((await join({ t: 'resume', code: a.hello.code, id: a.hello.id, key: 'wrong' })).hello.why, 'gone');
  a.ws.send('{bad json'); a.ws.send('null'); a.ws.send('[1]'); await new Promise(r => setTimeout(r, 200)); assert.equal(a.ws.readyState, 1);
  const c = await join({ t: 'enter', mode: 'war', name: 'C' }), d = await join({ t: 'enter', mode: 'war', name: 'D' }); assert.equal(c.hello.code, d.hello.code, 'quick match pairs people'); for (const x of [a, b2, c, d]) x.ws.close();
});
