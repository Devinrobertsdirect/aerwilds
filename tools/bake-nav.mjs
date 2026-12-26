// Bakes assets/nav.bin. Run again (npm run bake) whenever shared/world.mjs changes the land or what stands on it.
import { writeFileSync, mkdirSync } from 'node:fs';
import { init, exportNavMesh } from '@recast-navigation/core';
import { generateTiledNavMesh } from '@recast-navigation/generators';
import { heights, solids, layout, BEACONS, BOSSES, CELL, N, HALF } from '../shared/world.mjs';
import { WAR } from '../shared/sim.mjs';
await init(); const t0 = Date.now(), P = [], I = [], homes = [...layout.foes, ...BEACONS, ...BOSSES];
const wanted = (x, z) => Math.hypot(x - WAR.center.x, z - WAR.center.z) < WAR.storm + 12 || homes.some(h => Math.hypot(h.x - x, h.z - z) < 66);
const at = new Map(), vert = (i, j) => { const k = j * N + i; let v = at.get(k); if (v === undefined) { v = P.length / 3; P.push(i * CELL - HALF, heights[k], j * CELL - HALF); at.set(k, v); } return v; };
for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { if (!wanted(i * CELL - HALF + 1, j * CELL - HALF + 1) || Math.min(heights[j * N + i], heights[j * N + i + 1], heights[(j + 1) * N + i]) < -.8) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); I.push(a, c, b, b, c, d); }
const prism = (pts, y0, y1) => { const b = P.length / 3, n = pts.length; for (const [x, z] of pts) P.push(x, y0, z, x, y1, z); for (let k = 0; k < n; k++) { const m = (k + 1) % n; I.push(b + k * 2, b + m * 2, b + k * 2 + 1, b + m * 2, b + m * 2 + 1, b + k * 2 + 1); } for (let k = 1; k < n - 1; k++) I.push(b + 1, b + (k + 1) * 2 + 1, b + k * 2 + 1); };
for (const o of solids.circles) if (wanted(o.x, o.z)) prism(Array.from({ length: 8 }, (_, k) => { const a = -k / 8 * 6.2832; return [o.x + Math.cos(a) * o.r * 1.04, o.z + Math.sin(a) * o.r * 1.04]; }), o.y0, o.y1);
for (const o of solids.boxes) if (wanted(o.x, o.z)) prism([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => { const x = a * o.hx, z = b * o.hz; return [o.x + x * o.c + z * o.s, o.z - x * o.s + z * o.c]; }), o.y0, o.y1);
const cs = .4, r = generateTiledNavMesh(P, I, { cs, ch: .2, tileSize: 96, walkableSlopeAngle: 46, walkableHeight: 9, walkableClimb: 3, walkableRadius: 2, minRegionArea: 24, mergeRegionArea: 20, maxEdgeLen: 40, maxSimplificationError: 1.3, detailSampleDist: 6, detailSampleMaxError: 1 });
if (!r.success) { console.error('Could not bake:', r.error); process.exit(1); }
const out = exportNavMesh(r.navMesh); mkdirSync('assets', { recursive: true }); writeFileSync('assets/nav.bin', out); console.log(`assets/nav.bin ${(out.length / 1024).toFixed()} KB from ${I.length / 3} triangles in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
