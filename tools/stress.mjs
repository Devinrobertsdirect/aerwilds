// node tools/stress.mjs [people=100] [seconds=35] [ws address] [one mode only]: many pretend players with internet delay, dropouts and junk. Without an address it starts its own server.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
const N = +process.argv[2] || 100, SEC = +process.argv[3] || 35, far = process.argv[4], PORT = 8797, sleep = ms => new Promise(r => setTimeout(r, ms));
let srv, dir; const loud = [];
if (!far) { dir = mkdtempSync(join(tmpdir(), 'aerwild-stress-')); srv = spawn(process.execPath, ['server.mjs', '--port', PORT, '--data', dir], { cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'pipe'] }); srv.stderr.on('data', d => loud.push(String(d).slice(0, 300))); await new Promise(r => srv.stdout.on('data', d => String(d).includes('running') && r())); }
const URL_ = far || `ws://127.0.0.1:${PORT}/ws`, HTTP = URL_.replace(/^ws/, 'http').replace(/\/ws$/, ''), MODES = process.argv[5] ? Array(5).fill(process.argv[5]) : ['journey', 'war', 'duel', 'hearth', 'raid'];
const gaps = [], pings = [], S = { joined: 0, refused: {}, drops: 0, back: 0, lost: {}, bytes: 0, hits: 0, kos: 0, moved: 0, corrected: 0 }; let on = true;
class Pal {
  constructor(i, mode, code) { this.i = i; this.mode = mode; this.code = code; this.lag = far ? 0 : 15 + Math.random() * 90; this.others = new Map(); }
  open(first) {
    return new Promise(ok => { const ws = this.ws = new WebSocket(URL_); let done = 0; const fin = v => { if (!done) { done = 1; ok(v); } }; this.at = 0;
      ws.on('open', () => ws.send(JSON.stringify(first))); ws.on('error', () => fin('error')); ws.on('close', () => fin('closed'));
      ws.on('message', d => { S.bytes += d.length; const t = performance.now(), m = JSON.parse(d); if (m.t === 's') { if (this.at) gaps.push(t - this.at); this.at = t; } setTimeout(() => this.hear(m, fin), this.lag * (.8 + Math.random() * .4)); }); });
  }
  hear(m, fin) {
    if (m.t === 'welcome') { this.id = m.id; this.key = m.key; this.code = m.code; fin('in'); } else if (m.t === 'error') { this.why = m.why; fin(m.why); }
    else if (m.t === 'place') { if (this.x !== undefined) S.corrected++; this.x = m.x; this.y = m.y; this.z = m.z; } else if (m.t === 'pong') pings.push(performance.now() - m.c); else if (m.t === 'hit') S.hits++; else if (m.t === 'ko') S.kos++;
    else if (m.t === 's') for (const p of m.p) if (p[0] !== this.id) this.others.set(p[0], p);
  }
  say(m) { const w = this.ws; setTimeout(() => w.readyState === 1 && w.send(typeof m === 'string' ? m : JSON.stringify(m)), this.lag); }
  async live() {
    let n = 0, h = 0; while (on) { await sleep(50); if (this.x === undefined || this.ws.readyState !== 1) continue; n++;
      let best = null, bd = 1e9; for (const p of this.others.values()) { const d = Math.hypot(p[1] - this.x, p[3] - this.z); if (d < bd) { bd = d; best = p; } }
      if (best && bd < 200) h = Math.atan2(best[1] - this.x, best[3] - this.z); else h += (Math.random() - .5) * .4;
      if (bd > 1.8) { this.x += Math.sin(h) * .3; this.z += Math.cos(h) * .3; if (best && bd < 200) this.y = best[2]; } this.say({ t: 'm', x: this.x, y: this.y, z: this.z, h, a: 1 }); S.moved++;
      if (n % 9 === 0) this.say({ t: 'atk', h, k: ['', 'heavy', 'end'][Math.random() * 3 | 0] }); if (n % 31 === 0) this.say({ t: 'dodge' }); if (n % 40 === 0) this.say({ t: 'ping', c: performance.now() });
      if (n % 77 === 0) this.say(['{oops', 'null', '{"t":"m","x":1e999}', '{"t":"atk","h":"no"}', '{"t":"__proto__"}', '{"t":"style","s":"constructor"}', '{"t":"use","what":{}}'][Math.random() * 7 | 0]);
      if (Math.random() < .0016) { S.drops++; this.ws.terminate(); await sleep(400 + Math.random() * 3000); if (!on) return; const r = await this.open({ t: 'resume', code: this.code, id: this.id, key: this.key }); if (r === 'in') S.back++; else { S.lost[r] = (S.lost[r] || 0) + 1; return; } }
    }
  }
}
const all = [], t0 = Date.now(); try {
  let i = 0; const SIZE = { journey: 8, war: 6, duel: 2, hearth: 4, raid: 6 };
  while (i < N) { const mode = MODES[(all.length ? all.at(-1).g + 1 : 0) % 5], g = all.length ? all.at(-1).g + 1 : 0; let code; for (let k = 0; k < SIZE[mode] && i < N; k++, i++) { const p = new Pal(i, mode); p.g = g; const r = await p.open(code ? { t: 'enter', code, name: 'P' + i, style: i % 8 } : { t: 'enter', mode, private: true, name: 'P' + i, style: i % 8 }); all.push(p); if (r === 'in') { S.joined++; code ||= p.code; p.live().catch(e => loud.push(String(e))); } else S.refused[r] = (S.refused[r] || 0) + 1; } }
  const joinSec = (Date.now() - t0) / 1000; gaps.length = 0; S.bytes = 0; const t1 = Date.now(); await sleep(SEC * 1000); const took = (Date.now() - t1) / 1000, health = await (await fetch(HTTP + '/health')).json(); on = false;
  const q = (a, f) => { a.sort((x, y) => x - y); return a.length ? +a[Math.min(a.length - 1, a.length * f | 0)].toFixed(1) : null; };
  console.log(`people ${S.joined}/${N}, joined in ${joinSec.toFixed(1)} s`, 'refused', S.refused); console.log('update gap ms: middle', q(gaps, .5), ' 99%', q(gaps, .99), ' worst', q(gaps, 1), ' (ideal 50)'); console.log('ping ms: middle', q(pings, .5), ' 95%', q(pings, .95)); console.log('download per person', (S.bytes / took / S.joined / 1024).toFixed(1), 'KB/s'); console.log('dropouts', S.drops, 'returned', S.back, 'lost', S.lost, ' hits', S.hits, 'knockouts', S.kos, ' corrections', S.corrected, 'of', S.moved, 'moves'); console.log('health', JSON.stringify(health)); console.log('server errors', loud.length, loud.slice(0, 4));
} finally { on = false; for (const p of all) p.ws?.terminate(); if (srv) { srv.kill(); await sleep(400); rmSync(dir, { recursive: true, force: true }); } } process.exit(0);
