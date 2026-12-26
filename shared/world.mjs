// The Windward Isle. Pure data and maths: runs unchanged in the browser and on the server,
// so both sides agree on every hill, wall and tree.
import { RELICS } from './relics.mjs';

export const CELL = 2, N = 769, HALF = 768, WATER = 0;
export const clamp = (n, a, b) => n < a ? a : n > b ? b : n;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- noise ---------- */
function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
}
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, y, o = 4) {
  let s = 0, a = .5;
  for (let i = 0; i < o; i++) { s += a * noise(x, y); const t = x * 1.6 - y * 1.2 + 17.3; y = x * 1.2 + y * 1.6 + 9.1; x = t; a *= .5; }
  return s;
}
function ridge(x, y, o = 5) {
  let s = 0, a = .55, w = 1;
  for (let i = 0; i < o; i++) {
    let n = 1 - Math.abs(noise(x, y)); n *= n * w; w = clamp(n * 1.8, 0, 1); s += a * n;
    const t = x * 1.6 - y * 1.2 + 31.7; y = x * 1.2 + y * 1.6 + 4.7; x = t; a *= .5;
  }
  return s;
}

/* ---------- places ---------- */
export const START = { x: 0, z: 76 };
export const BEACONS = [
  { id: 'dawnspire', x: 0, z: -48, name: 'Dawnspire', gift: 'bolt', giftName: 'Wind Bolt', giftLine: 'Right click or F looses a bolt of wind where you aim.' },
  { id: 'cloudrest', x: -86, z: -74, name: 'Cloudrest', gift: 'gale', giftName: 'Gale Leap', giftLine: 'G throws you skyward. Open your sail at the top.' },
  { id: 'emberwatch', x: 83, z: 28, name: 'Emberwatch', gift: 'ember', giftName: 'Ember Edge', giftLine: 'The third strike of a combo now burns for far more.' },
];
export const TOWNS = [
  { id: 'hearth', name: 'Hearthwick', x: 32, z: 128, person: 'Mara', line: 'A warm bowl and a long road. Bring three sunfruit to the hearth and I will teach you our trail stew.' },
  { id: 'fern', name: 'Fernhollow', x: -292, z: -65, person: 'Ivo', line: 'The chimes remember the old roads. Find three, and their song will strengthen your wind sail.' },
  { id: 'saffron', name: 'Saffron Rest', x: 290, z: 128, person: 'Suri', line: 'Four great creatures carry the storm seals. Break their hold, then seek the crown at the northern summit.' },
];
export const BOSSES = [
  { id: 'briarhorn', name: 'Briarhorn, the Rootbound', x: -375, z: 270, kind: 'briarhorn', hp: 760, color: '#c9d68b', hint: 'Sidestep the charge. Strike while it recovers.' },
  { id: 'tidecaller', name: 'The Hollow Tidecaller', x: -360, z: -345, kind: 'tidecaller', hp: 830, color: '#a8e6ef', hint: 'Jump the frost rings. Keep moving between volleys.' },
  { id: 'glasswing', name: 'Glasswing, Dune Matriarch', x: 375, z: 290, kind: 'glasswing', hp: 760, color: '#efd391', hint: 'Dodge the fan of shards. Bolts reach her wings.' },
  { id: 'basalt', name: 'The Basalt Bellower', x: 350, z: -320, kind: 'basalt', hp: 970, color: '#ff9a5c', hint: 'Jump the shockwave, then close in.' },
  { id: 'sovereign', name: 'The Tempest Sovereign', x: 0, z: -465, kind: 'sovereign', hp: 1760, color: '#cfa8ff', hint: 'Read the rings, the charges and the falling light.' },
];
export const LANDMARKS = [
  { id: 'arch', name: 'The Listening Arch', x: 80, z: 232 }, { id: 'garden', name: 'Firefly Garden', x: -165, z: 215 },
  { id: 'observatory', name: 'The Fallen Observatory', x: 225, z: -200 }, { id: 'steps', name: 'Pilgrim Steps', x: -180, z: -230 },
  { id: 'bones', name: 'The Sand Cathedral', x: 390, z: 25 }, { id: 'lake', name: 'Stillwater Hollow', x: -92, z: 332 },
];
export const CHIMES = [
  { id: 'chime-meadow', x: 118, z: 205 }, { id: 'chime-forest', x: -262, z: 60 }, { id: 'chime-snow', x: -230, z: -285 },
  { id: 'chime-dune', x: 340, z: 65 }, { id: 'chime-marsh', x: -165, z: 372 }, { id: 'chime-ash', x: 240, z: -262 },
];
export const WINDS = [[26, 50], [-14, -8], [-42, -34], [58, -8], [-195, -180], [-330, -240], [170, -155], [290, -230], [-320, 180], [300, 230], [20, -345], [140, 170], [-190, 100], [40, -120]].map(([x, z]) => ({ x, z }));
export const KEEP = { x: 0, z: -92 };
export const LAKE = { x: -52, z: -5, r: 37 };
export const RIVER = [[-52, -5], [-100, 34], [-165, 58], [-212, 130], [-228, 215], [-215, 300], [-262, 400], [-330, 540], [-380, 690]];
export const POND = { x: -112, z: 392, r: 42 };
export const FALLS = [{ a: 0, w: 9 }, { a: -.55, w: 4 }, { a: .5, w: 5 }];

export const PATHS = [
  [[0, 82], [6, 100], [32, 128]],
  [[0, 82], [34, 62], [58, 42], [83, 28]],
  [[0, 82], [16, 52], [18, 18], [8, -20], [0, -48], [0, -74]],
  [[0, -48], [-26, -72], [-48, -104], [-76, -98], [-86, -74]],
  [[0, 82], [-50, 84], [-108, 82], [-124, 70], [-141, 26], [-180, -8], [-240, -40], [-292, -65]],
  [[32, 128], [110, 140], [200, 118], [290, 128]],
  [[32, 128], [62, 190], [80, 232]],
  [[290, 128], [340, 65], [390, 25]], [[290, 128], [330, 220], [375, 290]],
  [[-292, -65], [-300, 60], [-345, 180], [-375, 270]], [[-292, -65], [-240, -160], [-180, -230], [-230, -285], [-360, -345]],
  [[83, 28], [140, -70], [225, -200], [290, -265], [350, -320]], [[0, -120], [14, -210], [-10, -330], [0, -465]],
  [[32, 128], [-20, 210], [-70, 280], [-92, 332]],
];
export const BRIDGE = { x: -132.5, z: 48, dx: -.36, dz: -.933, len: 46, w: 4.4, arch: 2.2, y0: 0, y1: 0 };

/* ---------- biomes ---------- */
export const BIOMES = {
  meadow: { name: 'Ambermead' }, forest: { name: 'The Velvetwood' }, marsh: { name: 'Glimmerfen' },
  dunes: { name: 'Saffron Expanse' }, snow: { name: 'Frostveil Highlands' }, ash: { name: 'Cinderreach' },
};
export const BIOME_KEYS = Object.keys(BIOMES);
const _w = [0, 0, 0, 0, 0, 0];
/** Soft weights in BIOME_KEYS order; borders wander instead of running straight. */
export function biomeWeights(x, z, out = _w) {
  const wx = x + 46 * fbm(x * .011 + 3, z * .011, 3), wz = z + 46 * fbm(x * .011 - 7, z * .011 + 5, 3);
  const north = 1 - smooth(-222, -178, wz), east = smooth(108, 152, wx);
  const south = 1 - north, dune = south * smooth(172, 212, wx), west = south * (1 - smooth(-166, -120, wx));
  const wm = smooth(122, 162, wz), fen = Math.max(west * wm, south * (1 - dune) * smooth(290, 330, wz));
  const wood = west * (1 - wm) * (1 - smooth(290, 330, wz));
  out[3] = dune; out[4] = north * (1 - east); out[5] = north * east; out[2] = fen; out[1] = wood;
  out[0] = Math.max(0, 1 - out[1] - out[2] - out[3] - out[4] - out[5]);
  return out;
}
export function biomeAt(x, z) {
  const w = biomeWeights(x, z); let b = 0;
  for (let i = 1; i < 6; i++) if (w[i] > w[b]) b = i;
  return BIOME_KEYS[b];
}

/* ---------- height ---------- */
export function segDist(px, pz, pts) {
  let best = 1e9;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], vx = bx - ax, vz = bz - az;
    const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const d = Math.hypot(px - ax - vx * t, pz - az - vz * t);
    if (d < best) best = d;
  }
  return best;
}
export const pathDist = (x, z) => { let d = 1e9; for (const p of PATHS) d = Math.min(d, segDist(x, z, p)); return d; };

const MESA = { x: -88, z: -76 };
function natural(x, z) {
  const warp = fbm(x * .006, z * .006, 3) * 60;
  const r = Math.hypot(x / 700, z / 680) + fbm(x * .004 + 9, z * .004, 4) * .09;
  let h = 15 + 13 * fbm((x + warp) * .0075, (z - warp) * .0075, 5) + 3 * fbm(x * .035, z * .035, 3);
  const rd = ridge((x + warp) * .0085, (z + warp) * .0085, 5);
  const g = (cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / s);
  h += g(-310, -370, 33000) * (52 + 105 * rd) + g(350, -335, 25000) * (42 + 95 * rd) + g(0, -470, 21000) * (66 + 85 * rd);
  h += g(-400, 60, 9000) * 50 * rd + g(150, -90, 5200) * 34 * rd + g(210, 330, 9000) * 26 * rd;
  if (x > 150 && z > -200) {
    const s = smooth(170, 240, x) * smooth(-180, -130, z), d = Math.sin(x * .045 + z * .024 + warp * .06);
    h += s * (9 * (1 - Math.abs(d)) - 3 + 5 * fbm(x * .02, z * .02, 2));
  }
  h += 9 * g(0, 76, 900) + 7 * g(0, -84, 2600);                 // the overlook, and Dawnspire's hill
  h -= Math.max(0, r - .8) ** 2 * 900;                            // coastline
  // Cloudrest mesa: a sheer face towards the lake, a walkable shoulder behind.
  const mx = x - MESA.x, mz = z - MESA.z, md = Math.hypot(mx, mz) || 1;
  const facing = (mx * .447 + mz * .894) / md, edge = lerp(46, 5, smooth(-.15, .35, facing));
  const rim = 37 + 5 * fbm(x * .05, z * .05, 3);
  h += 27 * (1 - smooth(rim - edge * .4, rim + edge * .6, md));
  return h;
}
function carved(x, z) {
  let h = natural(x, z);
  const n = fbm(x * .045 + 5, z * .045, 3) * 7;
  const lake = Math.hypot(x - LAKE.x, z - LAKE.z) + n, pond = Math.hypot(x - POND.x, z - POND.z) + n;
  const rv = segDist(x, z, RIVER) + n * .7;
  if (rv < 40) h = lerp(-3.2, h, smooth(8, 34, rv));
  if (lake < 60) h = lerp(-4.2, h, smooth(LAKE.r - 9, LAKE.r + 12, lake));
  if (pond < 76) h = lerp(-3.4, h, smooth(POND.r - 12, POND.r + 28, pond));
  return h;
}
const PADS = [
  ...TOWNS.map(p => ({ ...p, r: 33, f: 20 })), ...BOSSES.map(p => ({ ...p, r: 30, f: 22 })),
  ...BEACONS.map(p => ({ ...p, r: 9, f: 10 })), { ...KEEP, r: 20, f: 16 }, { ...START, r: 7, f: 9 },
  ...LANDMARKS.map(p => ({ ...p, r: 12, f: 12 })), ...CHIMES.map(p => ({ ...p, r: 4, f: 8 })),
];
for (const p of PADS) p.y = Math.max(4.5, carved(p.x, p.z));

export const heights = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i * CELL - HALF, z = j * CELL - HALF;
  let h = Math.hypot(x, z) > 860 ? -40 : carved(x, z);
  for (const p of PADS) {
    const dx = x - p.x, dz = z - p.z, m = p.r + p.f;
    if (dx > m || dx < -m || dz > m || dz < -m) continue;
    const d = Math.hypot(dx, dz); if (d < m) h = lerp(p.y, h, smooth(p.r, m, d));
  }
  heights[j * N + i] = h;
}
/** Height of the ground, matching the rendered triangles exactly. */
export function terrain(x, z) {
  const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001);
  const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * N + i;
  const a = heights[k], b = heights[k + 1], c = heights[k + N], d = heights[k + N + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
export function slope(x, z) { return Math.hypot(terrain(x + 1, z) - terrain(x - 1, z), terrain(x, z + 1) - terrain(x, z - 1)) / 2; }
{
  const b = BRIDGE, end = s => Math.max(1.6, terrain(b.x + b.dx * b.len / 2 * s, b.z + b.dz * b.len / 2 * s));
  b.y0 = end(-1) + .12; b.y1 = end(1) + .12;
}

/* ---------- things that stand on the island ---------- */
export const solids = { circles: [], boxes: [] };
const GRID = 16, cells = new Map();
const key = (i, j) => i * 4096 + j;
function register(o, r) {
  for (let i = Math.floor((o.x - r) / GRID); i <= Math.floor((o.x + r) / GRID); i++)
    for (let j = Math.floor((o.z - r) / GRID); j <= Math.floor((o.z + r) / GRID); j++) {
      const k = key(i, j); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(o);
    }
}
function circle(x, z, r, y0, y1) { const o = { x, z, r, y0, y1 }; solids.circles.push(o); register(o, r + 1); return o; }
function box(x, z, rot, hx, hz, y0, y1) {
  const o = { x, z, c: Math.cos(rot), s: Math.sin(rot), rot, hx, hz, y0, y1, box: true }; solids.boxes.push(o); register(o, Math.hypot(hx, hz) + 1); return o;
}
const NONE = [];
let live = null; // walls people have built: each world has its own, so they are switched in only while that world is thinking
export const near = (x, z) => { const k = key(Math.floor(x / GRID), Math.floor(z / GRID)); return live?.get(k) || cells.get(k) || NONE; };
export const setLive = m => { live = m; };
export function withLive(m, f) { const was = live; live = m; try { return f(); } finally { live = was; } }
export const bar = (x, z, rot, hx, hz, y0, y1) => ({ x, z, c: Math.cos(rot), s: Math.sin(rot), rot, hx, hz, y0, y1, box: true });
/** Built things together with what already stood there, ready for setLive. */
export function liveMap(list) {
  const m = new Map(); for (const o of list) { const r = Math.hypot(o.hx, o.hz) + 1; for (let i = Math.floor((o.x - r) / GRID); i <= Math.floor((o.x + r) / GRID); i++) for (let j = Math.floor((o.z - r) / GRID); j <= Math.floor((o.z + r) / GRID); j++) { const k = key(i, j); let c = m.get(k); if (!c) m.set(k, c = [...(cells.get(k) || NONE)]); c.push(o); } } return m;
}

function deck(x, z) {
  const b = BRIDGE, rx = x - b.x, rz = z - b.z, along = rx * b.dx + rz * b.dz, across = rx * -b.dz + rz * b.dx;
  if (Math.abs(along) > b.len / 2 || Math.abs(across) > b.w / 2) return -1e9;
  const t = along / b.len + .5; return lerp(b.y0, b.y1, t) + b.arch * Math.sin(Math.PI * t);
}
/** What a body with feet at y stands on: terrain, the bridge, or the top of a wall. */
export function ground(x, z, y = 1e9) {
  let g = terrain(x, z); const d = deck(x, z); if (d > g && y > d - .9) g = d;
  for (const o of near(x, z)) {
    if (o.y1 <= g || y < o.y1 - .55) continue;
    if (o.box) {
      const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.c - dz * o.s) <= o.hx && Math.abs(dx * o.s + dz * o.c) <= o.hz) g = o.y1;
    } else if (Math.hypot(x - o.x, z - o.z) < o.r) g = o.y1;
  }
  return g;
}
/** Push a body of radius r out of every wall and trunk at its height. */
export function resolve(x, z, y, r = .42) {
  for (const o of near(x, z)) {
    if (y >= o.y1 - .5 || y + 1.6 < o.y0) continue;
    const dx = x - o.x, dz = z - o.z;
    if (o.box) {
      const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, px = o.hx + r - Math.abs(lx), pz = o.hz + r - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      let nx = lx, nz = lz; if (px < pz) nx += px * (lx < 0 ? -1 : 1); else nz += pz * (lz < 0 ? -1 : 1);
      x = o.x + nx * o.c + nz * o.s; z = o.z - nx * o.s + nz * o.c;
    } else {
      const d = Math.hypot(dx, dz) || 1e-4, m = o.r + r; if (d < m) { x = o.x + dx / d * m; z = o.z + dz / d * m; }
    }
  }
  return { x, z };
}
/** True when a straight shot between two points meets no hill or wall. */
export function clear(ax, ay, az, bx, by, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
  for (let i = 1; i < n; i++) { const t = i / n; if (blocked(lerp(ax, bx, t), lerp(ay, by, t), lerp(az, bz, t))) return false; }
  return true;
}
export function blocked(x, y, z) {
  if (y < terrain(x, z)) return true;
  for (const o of near(x, z)) {
    if (y < o.y0 || y > o.y1) continue; const dx = x - o.x, dz = z - o.z;
    if (o.box ? Math.abs(dx * o.c - dz * o.s) < o.hx && Math.abs(dx * o.s + dz * o.c) < o.hz : dx * dx + dz * dz < o.r * o.r) return true;
  }
  return false;
}

/* ---------- layout ---------- */
export const layout = { houses: [], trees: [], rocks: [], fruit: [], pillars: [], people: [], lamps: [], foes: [], cacti: [], slabs: [] };
{
  const R = rng(81879);
  TOWNS.forEach((t, ti) => {
    const y = terrain(t.x, t.z);
    for (let i = 0; i < 7; i++) {
      let a = i / 7 * Math.PI * 2 + .35, x, z, ok = false; const d = 22 + (i % 2) * 3;
      for (const da of [0, .16, -.16, .3, -.3]) { x = t.x + Math.sin(a + da) * d; z = t.z + Math.cos(a + da) * d; if (pathDist(x, z) > 5) { a += da; ok = true; break; } }
      if (!ok) continue;
      const w = 3.2 + R() * .9, l = 2.7 + R() * .7, h = 3.1 + (i % 3 === 0 ? 2.1 : 0), rot = a + Math.PI;
      layout.houses.push({ x, z, y, rot, w, l, h, town: ti, seed: i }); box(x, z, rot, w, l, y - 1, y + h + .6);
    }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; layout.lamps.push({ x: t.x + Math.sin(a) * 12.5, z: t.z + Math.cos(a) * 12.5, y }); }
    for (let i = 0; i < 3; i++) layout.people.push({ x: t.x + (i - 1) * 6, z: t.z + 6.5 + (i % 2) * 1.5, y, town: ti, n: i });
    circle(t.x, t.z, 1.5, y - 1, y + .7);
  });
  { const y = terrain(KEEP.x, KEEP.z); box(KEEP.x, KEEP.z, 0, 13, 11, y - 3, y + 5.2); box(KEEP.x, KEEP.z, 0, 9.6, 7.8, y + 5, y + 26); KEEP.y = y; }
  // Terraced walls in front of the keep.
  for (const [x, z, hx] of [[-17, -66, 9], [17, -66, 9]]) { const y = terrain(x, z); box(x, z, 0, hx, .9, y - 4, y + 1.7); layout.slabs.push({ x, z, hx, hz: .9, y: y + 1.7, h: 4 }); }
  BEACONS.forEach(b => { const y = terrain(b.x, b.z); b.y = y; for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * Math.PI * 2, x = b.x + Math.sin(a) * 6, z = b.z + Math.cos(a) * 6; layout.pillars.push({ x, z, y, h: 6.5, r: .7, kind: 0 }); circle(x, z, .8, y - 1, y + 6.5); } });
  LANDMARKS.forEach((l, i) => { const y = terrain(l.x, l.z); for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI * 2 + i, x = l.x + Math.sin(a) * 9, z = l.z + Math.cos(a) * 9, h = 2 + (j * 7 + i * 3) % 6; layout.pillars.push({ x, z, y, h, r: .75, kind: 1 }); circle(x, z, .85, y - 1, y + h); } });
  BOSSES.forEach((b, i) => { const y = terrain(b.x, b.z); for (let j = 0; j < 12; j++) { const a = j / 12 * Math.PI * 2, x = b.x + Math.sin(a) * 28, z = b.z + Math.cos(a) * 28, h = 3.5 + (j * 5 + i) % 4; if (pathDist(x, z) < 4) continue; layout.pillars.push({ x, z, y, h, r: 1, kind: 2 }); circle(x, z, 1.1, y - 1, y + h); } });

  const keepOut = (x, z, m) => TOWNS.some(t => dist(t, { x, z }) < 31 + m) || BOSSES.some(t => dist(t, { x, z }) < 29 + m) || BEACONS.some(t => dist(t, { x, z }) < 9 + m)
    || LANDMARKS.some(t => dist(t, { x, z }) < 11 + m) || CHIMES.some(t => dist(t, { x, z }) < 4 + m) || WINDS.some(t => dist(t, { x, z }) < 4 + m)
    || Math.abs(x - KEEP.x) < 17 + m && Math.abs(z - KEEP.z) < 15 + m || dist(START, { x, z }) < 9 + m || pathDist(x, z) < 2.6 + m;
  const taken = new Map(); // spacing between trunks
  const spaced = (x, z, d) => { const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const p of taken.get(key(i + a, j + b)) || []) if (Math.hypot(p[0] - x, p[1] - z) < d) return false; const k = key(i, j); if (!taken.has(k)) taken.set(k, []); taken.get(k).push([x, z]); return true; };
  const tree = (x, z, kind, s) => { const y = terrain(x, z); layout.trees.push({ x, z, y: y - .15, kind, s, rot: R() * 6.283 }); circle(x, z, .42 * s, y - 1, y + 5 * s); };
  // Composed planting: blossom around the lake and in front of the keep, seen from the first overlook.
  for (let i = 0; i < 300; i++) {
    const a = R() * 6.283, d = LAKE.r + 9 + R() * 42, x = LAKE.x + Math.sin(a) * d, z = LAKE.z + Math.cos(a) * d;
    if (terrain(x, z) < 1.6 || slope(x, z) > .75 || keepOut(x, z, 1.5) || Math.hypot(x, z - 60) < 22 || (Math.abs(x + z * .1) < 13 && z > -30 && z < 76) || !spaced(x, z, 5.5)) continue;
    tree(x, z, R() < .58 ? 'blossom' : R() < .5 ? 'maple' : 'oak', .75 + R() * .5);
  }
  for (const [x, z, k] of [[-22, -62, 'blossom'], [23, -60, 'blossom'], [-27, -76, 'maple'], [28, -74, 'blossom'], [-24, -92, 'oak'], [26, -98, 'maple'], [20, -112, 'blossom'], [-18, -116, 'blossom']]) if (spaced(x, z, 4)) tree(x, z, k, 1);
  for (let i = 0; i < 22000 && layout.trees.length < 3000; i++) {
    const x = (R() - .5) * 1280, z = (R() - .5) * 1280, h = terrain(x, z), b = biomeAt(x, z);
    if (h < 1.4 || slope(x, z) > .85 || keepOut(x, z, 2) || (Math.abs(x) < 26 && z > -30 && z < 74)) continue;
    const grove = fbm(x * .016 + 40, z * .016, 3), want = { meadow: .05, forest: -.5, marsh: -.02, dunes: .28, snow: -.02, ash: .06 }[b];
    if (grove < want || !spaced(x, z, b === 'forest' ? 5 : 6.5)) continue;
    const r = R(), kind = b === 'meadow' ? (r < .55 ? 'oak' : r < .8 ? 'maple' : 'blossom') : b === 'forest' ? (r < .75 ? 'oak' : 'fir') : b === 'marsh' ? (r < .75 ? 'willow' : 'oak') : b === 'dunes' ? 'palm' : b === 'snow' ? 'fir' : 'dead';
    tree(x, z, kind, (b === 'forest' ? 1.15 : .8) + R() * .55);
  }
  for (let i = 0; i < 2600 && layout.rocks.length < 760; i++) {
    const x = (R() - .5) * 1300, z = (R() - .5) * 1300, h = terrain(x, z); if (h < -2 || keepOut(x, z, 3)) continue;
    const st = slope(x, z), shore = h < 1.4; if (st < .5 && !shore && R() > .3) continue;
    const s = (st > .9 ? 2.4 : 1) * (.5 + R() * R() * 2.6), rock = { x, z, y: h - s * .3, s, sy: .6 + R() * .5, rot: R() * 6.283, v: R() * 4 | 0 }; if (st < 1.05) layout.rocks.push(rock); // nothing perches on a sheer face
    if (s > .9) circle(x, z, s * .78, h - 2, h + s * .55);
  }
  // Boulders and slabs that dress the falls.
  for (let i = 0; i < 90; i++) {
    const a = -1.15 + R() * 2.3, dir = Math.atan2(-.447, -.894) + a, d = LAKE.r - 1 + R() * 13, x = LAKE.x + Math.sin(dir) * d, z = LAKE.z + Math.cos(dir) * d;
    const s = 1.1 + R() * 2.6; layout.rocks.push({ x, z, y: terrain(x, z) - s * .2, s, sy: .8 + R() * .7, rot: R() * 6.283, v: R() * 4 | 0 });
  }
  for (let i = 0; i < 900 && layout.fruit.length < 260; i++) { const x = (R() - .5) * 1100, z = (R() - .5) * 1100; if (terrain(x, z) > 1.5 && slope(x, z) < .6 && !keepOut(x, z, -1)) layout.fruit.push({ x, z, y: terrain(x, z) }); }
  for (const [x, z] of [[9, 64], [-12, 60], [22, 34], [36, 8], [-6, -26], [60, 18], [-62, -88], [44, 100], [14, -66], [92, 6], [-100, -60], [26, -40]]) layout.fruit.push({ x, z, y: terrain(x, z) });
  for (let i = 0; i < 260 && layout.foes.length < 84; i++) {
    const x = (R() - .5) * 1140, z = (R() - .5) * 1140; if (terrain(x, z) < 2 || slope(x, z) > .7 || TOWNS.some(t => dist(t, { x, z }) < 62) || BOSSES.some(t => dist(t, { x, z }) < 78) || Math.hypot(x, z - 20) < 118) continue;
    const b = biomeAt(x, z); layout.foes.push({ x, z, kind: b === 'snow' ? 'wisp' : b === 'marsh' ? 'stalker' : b === 'dunes' ? 'thornback' : b === 'forest' ? (i % 2 ? 'moth' : 'mossling') : b === 'ash' ? (i % 2 ? 'thornback' : 'wisp') : i % 2 ? 'thornback' : 'mossling' });
  }
  for (const r of RELICS) circle(r.x, r.z, 1.1, terrain(r.x, r.z) - 1, terrain(r.x, r.z) + 1.1);
}

/* ---------- saved progress ---------- */
const ids = l => l.map(o => o.id);
export function cleanProgress(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, pick = (v, l) => Array.isArray(v) ? [...new Set(v.filter(s => ids(l).includes(s)))] : [];
  return {
    beacons: pick(r.beacons, BEACONS), bosses: pick(r.bosses, BOSSES), towns: pick(r.towns, TOWNS), chimes: pick(r.chimes, CHIMES),
    chests: pick(r.chests, LANDMARKS), relics: pick(r.relics, RELICS), finds: pick(r.finds, LANDMARKS), cooked: !!r.cooked, spoke: !!r.spoke,
    fruit: clamp(Math.floor(Number(r.fruit ?? 2)) || 0, 0, 99), stew: clamp(Math.floor(Number(r.stew)) || 0, 0, 99),
    home: ids(TOWNS).includes(r.home) ? r.home : '',
  };
}
export const seals = p => p.bosses.filter(b => b !== 'sovereign').length;
export const maxHp = p => 100 + 20 * seals(p);
export const maxStamina = p => 100 + (p.chimes.length >= 3 ? 25 : 0) + (p.chimes.length >= 6 ? 25 : 0);
/** The next thing worth doing, so the player is never without a direction. */
export function objective(p, at) {
  const go = (o, title, line) => ({ x: o.x, z: o.z, title, line, label: o.name.split(',')[0].replace(/^The /, '') });
  const order = ['dawnspire', 'emberwatch', 'cloudrest'], nb = order.map(id => BEACONS.find(b => b.id === id)).find(b => !p.beacons.includes(b.id));
  if (nb) return go(nb, `Wake ${nb.name}`, { dawnspire: 'Follow the path around the lake, or leap from the overlook and open your sail.', emberwatch: 'East of the lake, on the open ridge.', cloudrest: 'Above the falls. Climb the cliff, or take the shoulder behind it.' }[nb.id]);
  if (!p.cooked) return go(TOWNS[0], 'Rest in Hearthwick', 'Bring three sunfruit to the hearth and learn trail stew.');
  const left = BOSSES.slice(0, 4).filter(b => !p.bosses.includes(b.id));
  if (left.length) { const b = at ? left.sort((a, c) => dist(a, at) - dist(c, at))[0] : left[0]; return go(b, 'Break the storm seals', `${4 - left.length} of 4 broken. Nearest: ${b.name}.`); }
  if (!p.bosses.includes('sovereign')) return go(BOSSES[4], 'Climb to the summit', 'The seals are broken. The Tempest Sovereign waits in the north.');
  const c = CHIMES.find(o => !p.chimes.includes(o.id)); if (c) return go({ ...c, name: 'Wind chime' }, 'Find the last chimes', `${p.chimes.length} of 6 answer you.`);
  return { x: START.x, z: START.z, title: 'The wilds are free', line: 'Wander as long as you like, Windkeeper.', label: 'The overlook' };
}
