import test from 'node:test';
import assert from 'node:assert/strict';
const cls = { add() {}, toggle() {} }, el = () => ({ addEventListener() {} }); let pads = [];
Object.assign(globalThis, { addEventListener() {}, innerWidth: 1280, document: { addEventListener() {}, body: { classList: cls }, pointerLockElement: null, exitPointerLock() {} } }); Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const { Input } = await import('../js/input.js'); let clock = 1; const pad = (down = [], axes = [0, 0, 0, 0], index = 0) => ({ connected: true, index, timestamp: clock++, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })) });
const make = () => { const i = new Input(el()); i.live = true; pads = [pad()]; i.read(.016); return i; }, tap = (i, ...b) => { pads = [pad(b)]; const r = i.read(.016); pads = [pad()]; i.read(.016); return r; };
test('every action in the game has a button', () => {
  const i = make(), got = new Set(); for (let b = 0; b < 17; b++) for (const h of tap(i, b).hit) got.add(h); for (let b = 0; b < 17; b++) if (b !== 6) { pads = [pad([6])]; i.read(.016); for (const h of tap(i, 6, b).hit) got.add(h); }
  for (const a of ['jump', 'dodge', 'attack', 'act', 'bolt', 'gale', 'stew', 'fruit', 'build', 'next', 'swap', 'relic', 'take', 'lock', 'e0', 'e1', 'e2']) assert.ok(got.has(a), a + ' has no button');
});
test('held buttons: shield, crouch, heavy, run', () => {
  const i = make(); pads = [pad([6])]; assert.equal(i.read(.016).guard, true); pads = [pad([4])]; assert.equal(i.read(.016).low, true); pads = [pad([7])]; assert.equal(i.read(.016).heavy, true); pads = [pad([2])]; assert.equal(i.read(.016).fire, true); pads = [pad([10], [0, -1, 0, 0])]; assert.equal(i.read(.016).sprint, true); pads = [pad([], [0, -1, 0, 0])]; const r = i.read(.016); assert.equal(r.sprint, true); assert.ok(r.y > .9); pads = [pad()]; assert.equal(i.read(.016).sprint, false);
});
test('a press counts once, the shield drops for a skill, and any slot works', () => {
  const i = make(); pads = [pad([2])]; assert.ok(i.read(.016).hit.has('attack')); pads = [pad([2])]; assert.ok(!i.read(.016).hit.has('attack')); pads = [pad([6])]; i.read(.016); pads = [pad([6, 2])]; const r = i.read(.016); assert.ok(r.hit.has('e0') && !r.hit.has('attack')); assert.equal(r.guard, false); assert.equal(r.fire, false); pads = [null, null, pad([0], [0, 0, 0, 0], 2)]; assert.ok(i.read(.016).hit.has('jump')); pads = [null]; assert.equal(i.read(.016).jump, false);
});
test('menu and map buttons call the same keys, and a stick at rest does nothing', () => {
  const i = make(), k = []; i.onKey = c => k.push(c); tap(i, 9); tap(i, 8); pads = [pad([6])]; i.read(.016); tap(i, 6, 8); assert.deepEqual(k, ['Escape', 'KeyM', 'KeyK']); pads = [pad([], [.1, -.1, .12, .05])]; const r = i.read(.016); assert.deepEqual([r.x, Math.abs(r.y), r.dx, r.dy], [0, 0, 0, 0]);
});
