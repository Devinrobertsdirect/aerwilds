// Finding a way round: a walkable map of the island, baked by tools/bake-nav.mjs, read with Recast.
import { init, importNavMesh, NavMeshQuery } from '@recast-navigation/core';
import { terrain } from './world.mjs';

let query = null; const REACH = { x: 2.5, y: 4, z: 2.5 };
/** Without this, everyone simply walks straight at what they want. */
export async function loadNav(bytes) { await init(); const { navMesh } = importNavMesh(bytes); query = new NavMeshQuery(navMesh, { maxNodes: 4096 }); }
export const setNav = on => { if (!on) query = null; };
export const hasNav = () => !!query;

/** Unit direction from `who` towards `goal`, round whatever is in between. Null when there is no walkable way. */
export function steer(who, goal, now) {
  if (!query) return null;
  let w = who.way; const moved = w ? Math.hypot(goal.x - w.gx, goal.z - w.gz) : 1e9;
  if (!w || now >= w.next || moved > 3) {
    const a = { x: who.x, y: terrain(who.x, who.z), z: who.z }, b = { x: goal.x, y: terrain(goal.x, goal.z), z: goal.z };
    const r = query.computePath(a, b, { halfExtents: REACH, maxPathPolys: 512 }), p = r.success ? r.path : [], end = p[p.length - 1];
    const ok = p.length > 1 && Math.hypot(end.x - b.x, end.z - b.z) < 3;
    w = who.way = { gx: goal.x, gz: goal.z, next: now + (ok ? .8 : 1.6) + ((who.i ?? 0) % 7) * .04, path: ok ? p : null, k: 1 };
  }
  if (!w.path) return null;
  while (w.k < w.path.length - 1 && Math.hypot(w.path[w.k].x - who.x, w.path[w.k].z - who.z) < .7) w.k++;
  const p = w.path[w.k], dx = p.x - who.x, dz = p.z - who.z, d = Math.hypot(dx, dz); if (d < .05) return null;
  return { x: dx / d, z: dz / d };
}
