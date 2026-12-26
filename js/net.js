// Two ways to reach a world: one running right here, or one on the server. The game cannot tell them apart.
import { TICK } from '../shared/sim.mjs';
import { makeSim } from '../shared/hearth.mjs';

/** Where matches run: normally the place this page came from. A page on a plain web host names its match server in <meta name="match-server">. */
export const HOME = (document.querySelector('meta[name=match-server]')?.content || location.origin).replace(/\/+$/, '');
export class Local {
  constructor(mode, me, on) { this.mode = mode; this.solo = true; this.acc = 0; const q = this.q = []; this.on = on; this.sim = makeSim(mode, (id, m) => { if (id == null || id === 'me') q.push(m); }, { progress: me.progress, base: me.base }); this.sim.addPlayer('me', { name: me.name, look: me.look, style: me.style, at: me.at, pick: me.pick }); const p = this.sim.players.get('me'); q.length = 0; q.push(this.sim.hello('me')); this.sim.place(p, p.x, p.z); }
  flush() { while (this.q.length) this.on(JSON.parse(JSON.stringify(this.q.shift()))); }
  send(m) { this.sim.handle('me', m); this.flush(); }
  update(dt) { this.acc = Math.min(this.acc + dt, .25); while (this.acc >= TICK) { this.acc -= TICK; this.sim.tick(TICK); this.q.push(this.sim.snapshot()); } this.flush(); }
  close() { this.on = () => {}; }
}
export class Remote {
  constructor(opt, on, onState) { this.opt = opt; this.on = on; this.state = onState; this.mode = opt.mode; this.solo = false; this.tries = 0; this.out = []; this.open(); this.ping = 0; this.pt = 0; }
  open() {
    const ws = this.ws = new WebSocket(HOME.replace(/^http/, 'ws') + '/ws'); const timer = setTimeout(() => ws.close(), 8000);
    ws.onopen = () => { clearTimeout(timer); ws.send(JSON.stringify(this.key ? { t: 'resume', code: this.code, id: this.id, key: this.key } : { t: 'enter', ...this.opt })); };
    ws.onmessage = e => { if (this.done) return; const m = JSON.parse(e.data); if (m.t === 'welcome') { this.code = m.code; this.key = m.key; this.id = m.id; this.mode = m.mode; this.tries = 0; this.ok = true; } if (m.t === 'pong') { this.ping = this.ping ? this.ping * .7 + (performance.now() - m.c) * .3 : performance.now() - m.c; return; } if (m.t === 'error') { this.done = true; ws.close(); this.state('error', m.why); return; } this.on(m); };
    ws.onclose = () => { clearTimeout(timer); this.ok = false; if (this.done) return; if (!this.key) { this.done = true; this.state('error', 'offline'); return; } if (this.tries++ > 7) { this.done = true; this.state('error', 'lost'); return; } this.state('retry'); setTimeout(() => !this.done && this.open(), Math.min(4000, 400 * this.tries)); };
  }
  send(m) { if (this.ok && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  update(dt) { this.pt -= dt; if (this.pt < 0) { this.pt = 2; this.send({ t: 'ping', c: performance.now() }); } }
  close() { this.done = true; if (this.ws.readyState === 1) this.ws.send('{"t":"bye"}'); this.ws.close(); }
}
