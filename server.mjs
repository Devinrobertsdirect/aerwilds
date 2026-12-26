// Serves the game and runs every shared world.  node server.mjs [--open] [--lan] [--tunnel] [--online] [--port 8791] [--data folder]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { WebSocketServer } from 'ws';
import { TICK } from './shared/sim.mjs';
import { makeSim, cleanBase, HOLD } from './shared/hearth.mjs';
import { Store, isKey } from './store.mjs';
import { loadNav } from './shared/nav.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url)), args = process.argv.slice(2), has = f => args.includes(f);
const PORT = Number(args[args.indexOf('--port') + 1] && has('--port') ? args[args.indexOf('--port') + 1] : process.env.PORT) || 8791;
const store = new Store(join(has('--data') ? args[args.indexOf('--data') + 1] : process.env.AERWILD_DATA || join(ROOT, 'data'), 'hearths')), born = Date.now();
const PUBLIC = new Set(['index.html', 'style.css', 'js', 'shared', 'vendor', 'assets']);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const PACK = new Set(['.html', '.js', '.mjs', '.css', '.svg', '.bin', '.wasm']), packed = new Map(), squeeze = promisify(gzip); // sent compressed, and compressed only once
const LIMIT = { rooms: 40, room: 8, sockets: 120, perSec: 90 };

try { await loadNav(new Uint8Array(await readFile(join(ROOT, 'assets/nav.bin')))); } catch (e) { console.warn('No walkable map, so bots will walk in straight lines:', e.message); }
let invite = null; // the address friends can reach, once there is one
const http = createServer(async (req, res) => {
  try {
    if (req.url === '/invite') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify({ url: invite })); }
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ game: 'aerwild', ok: !closing, rooms: rooms.size, players: wss.clients.size, modes: Object.fromEntries(MODES.map(m => [m, [...rooms.values()].filter(r => r.mode === m).length])), hearths: store.count, upSeconds: Math.round((Date.now() - born) / 1000), slowestTickMs: Math.round(slow * 10) / 10 })); }
    const rel = normalize(path === '/' ? 'index.html' : path.slice(1));
    if (rel.startsWith('..') || !PUBLIC.has(rel.split(sep)[0])) throw 0;
    const file = join(ROOT, rel), info = await stat(file); if (!info.isFile()) throw 0;
    const tag = `"${info.size}-${info.mtimeMs | 0}"`, head = { 'content-type': TYPES[extname(file)] || 'application/octet-stream', etag: tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
    let body = null; head.vary = 'accept-encoding';
    if (PACK.has(extname(file)) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { let k = packed.get(rel); if (k?.tag !== tag) { k = { tag, body: readFile(file).then(b => squeeze(b)) }; packed.set(rel, k); k.body.catch(() => packed.delete(rel)); } body = await k.body; head['content-encoding'] = 'gzip'; }
    body ??= await readFile(file); head['content-length'] = body.length; res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404); res.end('Not found'); }
});

/* ---------- rooms ---------- */
let closing = false, slow = 0;
const rooms = new Map(), ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const newCode = () => { let c; do c = Array.from({ length: 4 }, () => ALPHA[randomInt(ALPHA.length)]).join(''); while (rooms.has(c)); return c; };
class Room {
  constructor(mode, open, { progress, key, base } = {}) {
    this.code = newCode(); this.mode = mode; this.open = open; this.links = new Map(); this.max = mode === 'journey' ? LIMIT.room : mode === 'duel' ? 2 : mode === 'hearth' ? HOLD.size : 6; this.key = key; this.empty = 0;
    this.sim = makeSim(mode, (id, m) => this.send(id, m), { progress, base }); rooms.set(this.code, this);
  }
  /** A hearth is written to disk whenever it changes, and its keeper gets a copy. */
  keep(b) { store.put(this.key, b); const s = JSON.stringify({ t: 'base', b }); for (const w of this.links.values()) if (w.owner && w.ws?.readyState === 1) w.ws.send(s); }
  end() { if (this.mode === 'hearth' && this.sim.v > 0) try { this.sim.keep(); } catch (e) { console.error('A hearth could not be saved:', e); } rooms.delete(this.code); }
  send(id, m) {
    if (m.t === 'base') return this.keep(m.b);
    const s = JSON.stringify(m);
    if (id != null) { const w = this.links.get(id); if (w?.ws?.readyState === 1) w.ws.send(s); return; }
    for (const w of this.links.values()) if (w.ws?.readyState === 1 && w.ready && w.ws.bufferedAmount < 262144) w.ws.send(s);
  }
  tick() {
    this.sim.tick(TICK); const now = Date.now();
    for (const [id, w] of this.links) if (!w.ws && now > w.until) { this.links.delete(id); this.sim.removePlayer(id); }
    if (this.links.size) { this.empty = 0; this.send(null, this.sim.snapshot()); } else if ((this.empty += TICK) > 20) this.end();
  }
}
const cleanName = s => String(s ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 16) || 'Wanderer';
const MODES = ['journey', 'war', 'duel', 'hearth', 'raid'];

const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 8192 });
wss.on('connection', ws => {
  if (closing || wss.clients.size > LIMIT.sockets) return ws.close(1013, 'full');
  let room = null, id = null, count = 0, since = Date.now(); ws.alive = true; ws.on('pong', () => ws.alive = true); ws.on('error', () => {});
  const fail = why => ws.send(JSON.stringify({ t: 'error', why }));
  const enter = (r, link, pid) => { room = r; id = pid; link.ws = ws; link.ready = false; ws.send(JSON.stringify({ ...r.sim.hello(pid), code: r.code, key: link.key, hearth: link.owner ? r.key : undefined })); link.ready = true; };
  ws.on('message', raw => { try { hear(raw); } catch (e) { console.error('A message was dropped after an error:', e); } });
  const hear = raw => {
    const now = Date.now(); if (now - since > 1000) { since = now; count = 0; } if (++count > LIMIT.perSec) return;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (room) { if (m.t === 'bye') { room.links.delete(id); room.sim.removePlayer(id); return ws.close(); } return room.sim.handle(id, m); }
    if (m.t === 'resume') {
      const r = rooms.get(String(m.code)), link = r?.links.get(m.id); if (!link || link.key !== m.key) return fail('gone');
      if (link.ws && link.ws !== ws) { link.ws.replaced = true; link.ws.close(); } const p = r.sim.players.get(m.id); if (p) { p.away = false; p.last = r.sim.t; } enter(r, link, m.id); r.sim.place(p, p.x, p.z); return;
    }
    if (m.t !== 'enter') return;
    let r, owner = false; const code = String(m.code ?? '').toUpperCase().slice(0, 4);
    if (code) { r = rooms.get(code); if (!r) return fail('missing'); if (r.links.size >= r.max) return fail('full'); }
    else {
      if (!MODES.includes(m.mode)) return fail('mode');
      if (m.mode === 'hearth') { // your own hearth: the room if it is already burning, else the newest copy of it
        const key = isKey(m.hearth) ? m.hearth : store.newKey(); owner = true; r = [...rooms.values()].find(q => q.key === key); if (r && r.links.size >= r.max) return fail('full');
        if (!r) { if (rooms.size >= LIMIT.rooms) return fail('busy'); const kept = store.get(key), sent = m.base ? cleanBase(m.base) : null; r = new Room('hearth', false, { key, base: kept && (!sent || kept.v >= sent.v) ? kept : sent }); }
      } else if (!m.private && m.mode !== 'journey') r = [...rooms.values()].filter(q => q.open && q.mode === m.mode && q.links.size < q.max && q.links.size).sort((a, b) => b.links.size - a.links.size)[0];
      if (!r) { if (rooms.size >= LIMIT.rooms) return fail('busy'); r = new Room(m.mode, !m.private && m.mode !== 'journey', { progress: m.progress }); }
    }
    const pid = 'p' + randomBytes(5).toString('hex'), link = { key: randomBytes(12).toString('hex'), ws, ready: false, until: 0, owner }; r.links.set(pid, link);
    const at = m.at && Number.isFinite(m.at.x) && Number.isFinite(m.at.z) && Math.hypot(m.at.x, m.at.z) < 640 && !code ? { x: m.at.x, z: m.at.z } : null;
    r.sim.addPlayer(pid, { name: cleanName(m.name), look: m.look | 0, style: m.style, at, pick: m.pick }); enter(r, link, pid); const p = r.sim.players.get(pid); r.sim.place(p, p.x, p.z);
  };
  ws.on('close', () => {
    if (!room || ws.replaced) return; const link = room.links.get(id); if (!link || link.ws !== ws) return;
    link.ws = null; link.until = Date.now() + 25000; const p = room.sim.players.get(id); if (p) p.away = true; // the place is held for a dropped connection
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000).unref();

let next = performance.now();
const loop = () => {
  const now = performance.now(); if (now - next > 500) next = now;
  while (now >= next) { next += TICK * 1000; const t0 = performance.now(); for (const r of rooms.values()) try { r.tick(); } catch (e) { console.error(`Room ${r.code} closed after an error:`, e); for (const w of r.links.values()) w.ws?.close(); rooms.delete(r.code); } slow = Math.max(slow * .999, performance.now() - t0); }
  setTimeout(loop, Math.max(1, next - performance.now()));
};
loop();

// Opens the game in its own window. Chrome and Edge are asked for the fast graphics chip, which laptops otherwise leave asleep;
// that only works in a window with its own profile, kept in .window (your saved journey lives there too).
const open = url => {
  if (process.platform !== 'win32') return; const E = process.env, b = [[E.ProgramFiles, 'Google/Chrome/Application/chrome.exe'], [E['ProgramFiles(x86)'], 'Google/Chrome/Application/chrome.exe'], [E.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'], [E['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'], [E.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe']].map(([d, f]) => d && join(d, f)).find(f => f && existsSync(f));
  if (b) spawn(b, [`--user-data-dir=${fileURLToPath(new URL('.window', import.meta.url))}`, '--force_high_performance_gpu', '--no-first-run', '--no-default-browser-check', '--start-maximized', `--app=${url}`], { detached: true, stdio: 'ignore' }).unref();
  else spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
};
http.on('error', e => { if (e.code === 'EADDRINUSE') { console.log(`Port ${PORT} is already in use. If Aerwild is running, just open http://localhost:${PORT}`); if (has('--open')) open(`http://localhost:${PORT}`); process.exit(1); } throw e; });
http.listen(PORT, has('--lan') || has('--online') ? '0.0.0.0' : '127.0.0.1', () => {
  const url = `http://localhost:${PORT}`; console.log(`\n  AERWILD is running:  ${url}\n`);
  if (has('--lan')) for (const l of Object.values(networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log((invite ||= `http://${l.address}:${PORT}`) && `  On your network:     http://${l.address}:${PORT}`);
  if (has('--open')) open(url); if (has('--tunnel')) tunnel();
});
function tunnel() {
  const exe = ['D:/Devtech/bin/cloudflared.exe', join(ROOT, 'cloudflared.exe')].find(existsSync) || 'cloudflared';
  const t = spawn(exe, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] }); let shown = false;
  const read = b => { const m = String(b).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/); if (m && !shown) { shown = true; invite = m[0]; console.log(`\n  SEND THIS TO FRIENDS:  ${m[0]}\n\n  It works until you close this window.\n`); } };
  t.stdout.on('data', read); t.stderr.on('data', read); t.on('error', () => console.log('  Could not start cloudflared, so there is no public link. The game still works on this PC.')); t.on('exit', () => { if (shown) { invite = null; console.log('  The public link has closed.'); } }); process.on('exit', () => t.kill());
}
// Closing the window, Ctrl+C or a host's stop signal: save every hearth, tell people, then go.
const stop = () => { if (closing) return; closing = true; for (const r of [...rooms.values()]) r.end(); for (const ws of wss.clients) ws.close(1001, 'closing'); console.log('  Aerwild has closed. Every hearth is saved.'); setTimeout(() => process.exit(), 250); };
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, stop); if (process.send) process.on('message', m => m === 'stop' && stop());
