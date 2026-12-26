import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { loadNav, setNav, steer } from '../shared/nav.mjs'; import { ground } from '../shared/world.mjs';
test('the walkable map leads somewhere, and without it nobody is steered', async () => {
  await loadNav(new Uint8Array(await readFile(new URL('../assets/nav.bin', import.meta.url))));
  const who = { x: 8, z: 66, i: 0 }, goal = { x: 30, z: 80 }; let t = 0, best = 1e9;
  for (let n = 0; n < 1200; n++) { const d = steer(who, goal, t); if (!d) break; assert.ok(Math.abs(Math.hypot(d.x, d.z) - 1) < 1e-6); who.x += d.x * .08; who.z += d.z * .08; t += .02; best = Math.min(best, Math.hypot(goal.x - who.x, goal.z - who.z)); }
  assert.ok(best < 2, `stopped ${best.toFixed(1)} m short`); assert.ok(Number.isFinite(ground(who.x, who.z))); setNav(false); assert.equal(steer(who, goal, t), null);
});
