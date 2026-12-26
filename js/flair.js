// What every strike leaves in the air. Every one of them has its own shape, colours and way of moving; no two share a recipe.
import { terrain } from '../shared/world.mjs';
const TAU = Math.PI * 2, R = (a = 1) => (Math.random() - .5) * 2 * a;
/* Marks: 0 petal, 1 spark, 2 puff, 3 bubble ring, 4 star, 5 crescent, 6 lightning, 7 splinter, 8 stone chip.
   A layer is [shape, how many, colours, mark, { s: size, v: speed, g: fall, l: life, k: brightness, a: opacity, d: delay from the blow, t: time the shape takes to draw, ...the shape's own numbers }].
   Shapes work in the fighter's own space: +z ahead, +x left, y up. u runs 0 to 1 along the shape. */
const SHAPES = {
  // round you at one height, from one bearing to another, thrown the way the blade is going
  sweep: (u, o) => { const a = o.from + (o.to - o.from) * u, r = (o.r ?? 2) + R(.14), w = Math.sign(o.to - o.from), y = (o.y ?? 1.1) + ((o.y2 ?? o.y ?? 1.1) - (o.y ?? 1.1)) * u; return [Math.sin(a) * r, y + R(.06), Math.cos(a) * r, (Math.cos(a) * w + Math.sin(a) * .5) * o.v, R(.3) + (o.up || 0), (-Math.sin(a) * w + Math.cos(a) * .5) * o.v]; },
  // over or under, in the plane you face: 0 is straight ahead, a quarter turn is overhead
  wheel: (u, o) => { const a = o.from + (o.to - o.from) * u, r = (o.r ?? 1.9) + R(.12), w = Math.sign(o.to - o.from); return [R(.12) + (o.x || 0), (o.y ?? 1.1) + Math.sin(a) * r, Math.cos(a) * r, R(.4), (Math.cos(a) * w + Math.sin(a) * .4) * o.v, (-Math.sin(a) * w + Math.cos(a) * .4) * o.v]; },
  // a narrow stream along a direction
  jet: (u, o) => { const q = (o.r || 0) + (o.len || 0) * u, [x, y, z] = o.dir || [0, 0, 1], v = o.v * (.5 + Math.random() * .7), w = o.w ?? .12; return [(o.x || 0) + x * q + R(w), (o.y ?? 1.1) + y * q + R(w), (o.z || 0) + z * q + R(w), x * v + R(o.v * w), y * v + R(o.v * w), z * v + R(o.v * w)]; },
  // outward along the ground
  ring: (u, o) => { const a = u * TAU + R(.05), r = o.r ?? .6; return [Math.sin(a) * r, (o.y ?? .15), (o.z || 0) + Math.cos(a) * r, Math.sin(a) * o.v, o.up ?? .4, Math.cos(a) * o.v]; },
  // climbing round and round
  helix: (u, o) => { const a = u * TAU * (o.n || 2) + (o.a || 0), r = (o.r ?? 1.1) * (1 - u * (o.shut || 0)); return [Math.sin(a) * r, (o.y ?? .1) + u * (o.h ?? 2.6), (o.z || 0) + Math.cos(a) * r, Math.cos(a) * o.v, o.up ?? 1.5, -Math.sin(a) * o.v]; },
  // a few straight rays
  rays: (u, o) => { const n = o.n || 6, i = Math.floor(u * n), q = (u * n) % 1, a = i / n * TAU + (o.a || 0), r = .3 + q * (o.r ?? 2); return o.flat ? [Math.sin(a) * r, o.y ?? .15, (o.z || 0) + Math.cos(a) * r, Math.sin(a) * o.v, .2, Math.cos(a) * o.v] : [Math.sin(a) * r, (o.y ?? 1.1) + Math.cos(a) * r, o.z ?? 1.4, Math.sin(a) * o.v, Math.cos(a) * o.v, 0]; },
  // falling out of the air above
  rain: (u, o) => [R(o.r ?? 1.5), (o.y ?? 3) + R(.4), (o.z ?? 0) + R(o.r ?? 1.5), R(.3), -o.v, R(.3)],
  // thrown up out of the ground
  spout: (u, o) => { const a = Math.random() * TAU, r = Math.random() * (o.r ?? .5); return [(o.x || 0) + Math.sin(a) * r, .1, (o.z ?? 1.5) + Math.cos(a) * r, Math.sin(a) * o.v * .3, o.v * (.5 + Math.random() * .7), Math.cos(a) * o.v * .3]; },
  // a line of small eruptions running away from you
  trail: (u, o) => { const z = (o.z0 ?? .8) + u * (o.len ?? 4); return [Math.sin(u * (o.wave || 0)) * .5 + R(.12), .12, z, R(.5), o.v * (.5 + Math.random() * .6), o.run || 0]; },
  // drawn in toward one place
  gather: (u, o) => { const a = Math.random() * TAU, b = R(1.3), r = o.r ?? 1.6; const x = Math.sin(a) * Math.cos(b), y = Math.sin(b), z = Math.cos(a) * Math.cos(b); return [x * r, (o.y ?? 1.2) + y * r, (o.z || 0) + z * r, -x * o.v, -y * o.v, -z * o.v]; },
};
const L = (shape, n, c, m, o) => [shape, n, c, m, { v: 3, s: .14, g: 0, l: .45, k: m === 1 || m > 2 && m < 8 ? 2.6 : 1, a: 1, d: 0, t: .1, ...o }];
const GOLD = ['#fff1c4', '#ffc65a'], LEAF = ['#9fce5a', '#d8e27a', '#6da544'], PETAL = ['#ffd3de', '#ff9db6'], EMBER = ['#ffd08a', '#ff6a1e', '#c8330c'], STONE = ['#a8957a', '#cbb898', '#7b6c5a'], DUST = ['#c9b592'], IRON = ['#dfe8ee', '#93a3b0'], BLOOM = ['#ff7ab8', '#b23cff'], DUSK = ['#8a5cff', '#4b2a8c'], SMOKE = ['#4a3a5c', '#6b5580'], BOLT = ['#eaf7ff', '#6fb8ff'], FROST = ['#dffaff', '#8fe4ff'], AIR = ['#e8fff6', '#a8ead8'], SEA = ['#bff4ff', '#3fb4e8'], VIOLET = ['#e6d2ff', '#9a6bff'], THORN = ['#d6ffb8', '#5fd06a'], ROSE = ['#ff9ab4', '#d83a5e', '#a81f45'], BRIAR = ['#6f9a4e', '#4b7340', '#94b866'];
const F = [
  { // sword: light, leaves, and a clean edge
    0: [L('sweep', 16, GOLD, 1, { from: -1.3, to: 1.2, v: 3 })],
    1: [L('sweep', 14, LEAF, 0, { from: 1.3, to: -1.2, v: 3.4, l: .9, g: 1.5, s: .13 })],
    2: [L('wheel', 18, GOLD, 4, { from: 1.9, to: -.5, v: 2.4, s: .2 }), L('ring', 14, DUST, 2, { z: 1.8, v: 3, s: .5, a: .3, k: .8, l: .6 })],
    3: [L('rays', 40, GOLD, 1, { flat: 1, n: 8, r: 2.4, v: 5 }), L('ring', 20, LEAF, 0, { v: 5, up: 4, g: 5, l: 1.1 })],
    4: [L('wheel', 30, ['#fff', '#ffcf6a'], 5, { from: 2.2, to: -.7, v: 3, s: .3 }), L('spout', 18, GOLD, 1, { z: 2, v: 7, g: 9 })],
    5: [L('jet', 26, GOLD, 1, { y: .9, dir: [0, 0, 1], len: 3, v: 7, w: .2 }), L('trail', 18, LEAF, 0, { len: -2.5, z0: 0, v: 3, g: 3, l: .9 })],
    6: [L('helix', 26, PETAL, 0, { n: 1.5, r: .9, v: 2, l: 1.1, up: 3 }), L('wheel', 14, GOLD, 1, { from: -1.2, to: 1.7, v: 4 })],
    7: [L('sweep', 34, PETAL, 0, { from: 0, to: TAU, v: 4, y: 1, l: .9, g: .6 }), L('sweep', 16, GOLD, 4, { from: 0, to: TAU, r: 2.2, v: 1.5 })],
    12: [L('wheel', 24, ['#fffbe0', '#ffd75e'], 4, { from: 1.8, to: -1, r: 2, v: 3.4, s: .19 }), L('wheel', 14, LEAF, 0, { from: 1.4, to: -.8, r: 1.5, v: 3, l: .9, g: 2 })],
    13: [L('wheel', 30, ['#ffffff', '#ffe08a'], 5, { from: -.6, to: 2.9, r: 1.9, y: 1.4, v: 2, s: .28 }), L('rain', 12, PETAL, 0, { y: 3.6, v: 1.4, l: 1.2, d: .08 })],
    14: [L('jet', 28, GOLD, 1, { y: .6, dir: [0, -1, .08], len: 1.4, v: 9, w: .07 }), L('gather', 12, ['#fff6d8'], 4, { y: -.6, r: 1, v: 3, s: .16 })],
    15: [L('jet', 14, ['#ffffff', '#ffe9b0'], 7, { y: .45, r: .8, len: 1.4, v: 6, w: .05, s: .2, l: .25 })],
    16: [L('trail', 26, LEAF, 0, { len: 3.4, v: 3.4, run: 3, g: 5, l: .9, s: .15 }), L('sweep', 14, DUST, 2, { from: -1, to: 1, y: .2, r: 2, v: 3, s: .5, a: .35, k: .8 })],
    17: [L('helix', 40, GOLD, 4, { n: 2.5, r: 1.3, shut: .5, h: 3.4, v: 1.4, up: 3, s: .17, t: .2 }), L('spout', 12, PETAL, 0, { z: .3, v: 6, g: 4, l: 1.2 })],
    18: [L('sweep', 38, ['#d8c48a', '#9fce5a'], 0, { from: -.6, to: TAU - .6, y: .25, r: 2.1, v: 4, up: 2, g: 6, l: .8, t: .16 }), L('sweep', 20, GOLD, 1, { from: -.6, to: TAU - .6, y: .3, r: 2.3, v: 3, t: .16 })] },
  { // axe: embers, stone, and the ground giving way
    0: [L('sweep', 20, EMBER, 1, { from: -1.4, to: 1.1, y: 1.7, y2: .6, v: 4, g: 5, l: .6 })],
    1: [L('sweep', 18, EMBER, 7, { from: 1.4, to: -1.3, y: 1, v: 5, s: .2, l: .4 }), L('sweep', 10, DUST, 2, { from: 1, to: -1, y: .5, v: 2, a: .3, k: .8, s: .5 })],
    2: [L('spout', 30, STONE, 8, { z: 2.1, v: 8, g: 14, k: .8, s: .2, l: .9 }), L('rays', 24, EMBER, 1, { flat: 1, z: 2.1, n: 5, r: 1.4, v: 3 })],
    3: [L('spout', 40, STONE, 8, { z: 0, r: 1.8, v: 10, g: 15, k: .8, s: .24, l: 1.1 }), L('ring', 36, EMBER, 1, { v: 9, up: 1.5, g: 4 })],
    4: [L('trail', 46, EMBER, 1, { z0: 1.6, len: 5, v: 9, g: 12, l: .8, t: .16, s: .18 }), L('trail', 26, STONE, 8, { z0: 1.6, len: 5, v: 7, g: 14, k: .8, s: .26, l: 1, t: .16 }), L('spout', 14, ['#5b4c42'], 2, { z: 2.4, v: 4, s: 1, a: .4, k: .8, l: 1.1 })],
    5: [L('wheel', 28, EMBER, 1, { from: -1.6, to: 1.2, r: 2.2, v: 6, g: 6, l: .6 }), L('trail', 20, DUST, 2, { len: -3, z0: 0, v: 1.5, s: .7, a: .35, k: .8, l: .8 })],
    6: [L('wheel', 24, STONE, 8, { from: -1.5, to: 1.7, r: 2, v: 6, g: 11, k: .8, s: .18, l: 1 }), L('wheel', 18, ['#ffe0a0', '#ff8a2e'], 5, { from: -1.2, to: 1.6, r: 2.1, v: 2, s: .32 })],
    7: [L('wheel', 40, EMBER, 1, { from: 3, to: -3.2, r: 2.1, v: 5, t: .2 }), L('wheel', 16, ['#ffb35c'], 5, { from: 3, to: -3.2, r: 1.6, v: 1, s: .3, t: .2 })],
    12: [L('sweep', 30, ['#ffdf9a', '#ff7a22'], 7, { from: -1.5, to: 1.4, r: 2.4, y: 1.3, v: 7, s: .24, l: .4 }), L('sweep', 14, SMOKE, 2, { from: -1.2, to: 1.2, r: 1.9, y: 1.2, v: 2, s: .6, a: .3, l: .7, k: .9 })],
    13: [L('sweep', 44, EMBER, 1, { from: 0, to: TAU * 1.8, r: 1.9, y: 2.3, y2: 2.8, v: 6, up: 2, g: 3, t: .28 }), L('ring', 16, ['#ffe2b0'], 3, { y: 2.6, v: 5, s: .3, up: 0 })],
    14: [L('jet', 34, ['#fff0c4', '#ff5a14'], 1, { y: 1.6, z: .7, dir: [0, -1, 0], len: 2.2, v: 12, w: .16, s: .2 }), L('jet', 16, SMOKE, 2, { y: 2.6, z: .3, dir: [0, 1, -.3], v: 3, s: .6, a: .35, k: .9 })],
    15: [L('jet', 12, ['#e8c9a0', '#8d6a48'], 0, { y: .7, r: .9, v: 5, w: .3, g: 5, s: .12 }), L('ring', 8, ['#ffe6bf'], 3, { y: .7, z: 1.2, r: .1, v: 1.6, up: 0, s: .4, l: .25 })],
    16: [L('sweep', 34, ['#c2a878', '#8fae58', '#7b6c5a'], 0, { from: -1.4, to: 1.4, y: .2, r: 2.4, v: 6, up: 3.5, g: 10, s: .18, l: .8 }), L('sweep', 16, EMBER, 1, { from: -1.4, to: 1.4, y: .15, r: 2.5, v: 5 })],
    17: [L('spout', 30, STONE, 8, { z: 1.3, r: .4, v: 13, g: 15, k: .8, s: .22, l: 1.2 }), L('wheel', 24, EMBER, 1, { from: -1.4, to: 2, r: 2.2, v: 7, g: 3 })],
    18: [L('rays', 48, ['#ffcb7a', '#ff5210'], 1, { flat: 1, n: 7, r: 3.6, v: 2.4, l: .8, s: .19, t: .14 }), L('ring', 30, STONE, 8, { r: 1.6, v: 4, up: 6, g: 13, k: .8, s: .22, l: 1 }), L('ring', 14, DUST, 2, { v: 6, s: .9, a: .35, k: .8, l: .8 })] },
  { // chain scythe: iron sparks, dusk smoke, and thorns of pink light
    0: [L('sweep', 24, IRON, 1, { from: -1.4, to: 1.2, r: 4.4, v: 4, s: .1 }), L('sweep', 9, BLOOM, 5, { from: -1.1, to: 1, r: 4.7, v: 1, s: .34 })],
    1: [L('sweep', 24, IRON, 7, { from: 1.4, to: -1.2, r: 4.4, v: 5, s: .14, l: .3 }), L('sweep', 12, DUSK, 2, { from: 1.1, to: -1, r: 4.2, v: 1, s: .5, a: .5, k: 1.2 })],
    2: [L('sweep', 60, BLOOM, 1, { from: -1.6, to: TAU - 1.6, r: 4.6, v: 5, t: .3 }), L('sweep', 20, SMOKE, 2, { from: -1.6, to: TAU - 1.6, r: 4, v: 2, s: .7, a: .4, k: 1, t: .3 })],
    3: [L('rays', 40, BLOOM, 7, { flat: 1, n: 6, r: 2.6, v: 5, s: .22 }), L('ring', 20, SMOKE, 2, { v: 5, s: .8, a: .45, k: 1, l: .9 })],
    4: [L('jet', 40, IRON, 1, { len: 8, v: 3, w: .06, s: .1, t: .12 }), L('jet', 10, BLOOM, 3, { r: 1, len: 7, v: 0, w: .02, s: .42, t: .16, l: .3 })],
    5: [L('sweep', 22, BLOOM, 5, { from: 1.2, to: -1.2, r: 1.7, y: .9, v: 3, s: .3 }), L('trail', 14, DUSK, 2, { len: -3, z0: 0, v: .6, s: .8, a: .5, k: 1.1 })],
    6: [L('wheel', 30, IRON, 1, { from: -1.2, to: 1.8, r: 3.2, v: 5, s: .11 }), L('wheel', 12, BLOOM, 4, { from: -.8, to: 1.7, r: 3.3, v: 1, s: .28 })],
    7: [L('sweep', 40, DUSK, 1, { from: 0, to: TAU, r: 3.8, y: .9, v: 4, t: .24, k: 3.4 }), L('sweep', 24, IRON, 7, { from: 0, to: TAU, r: 3.5, y: .8, v: 6, s: .13, l: .3, t: .24 })],
    12: [L('jet', 34, BLOOM, 1, { y: 1.4, dir: [0, -.17, .98], len: 5.4, v: 4, w: .07, t: .1 }), L('rays', 18, IRON, 7, { n: 5, r: .5, y: .5, z: 5.6, v: 4, s: .16, d: .08, l: .3 })],
    13: [L('sweep', 44, VIOLET, 5, { from: 0, to: TAU * 1.5, r: 1.9, y: 2.9, y2: 3.3, v: 2, s: .24, t: .24 }), L('rain', 18, IRON, 1, { y: 3.2, r: 1.8, v: 3, g: 4, s: .09, d: .1 })],
    14: [L('wheel', 10, BLOOM, 4, { from: -1.6, to: -1.5, r: 1.8, y: .4, v: 1, s: .3 }), L('sweep', 36, DUSK, 1, { from: -1.6, to: 1.6, r: 2.2, y: -.4, v: 5, up: -2, k: 3.4, t: .18 })],
    15: [L('sweep', 12, BLOOM, 7, { from: -.7, to: .6, r: 1.6, y: .35, v: 5, s: .2, l: .25 })],
    16: [L('trail', 34, IRON, 1, { len: 6, v: 4, g: 11, s: .11, t: .12 }), L('trail', 12, SMOKE, 2, { len: 6, v: .8, s: .6, a: .45, k: 1, t: .12 }), L('gather', 14, BLOOM, 1, { y: .4, z: 5.8, r: 1.2, v: 5, d: .1 })],
    17: [L('helix', 54, IRON, 1, { n: 3, r: 2.2, shut: .55, h: 4, v: 4, up: 2, s: .11, t: .28 }), L('helix', 16, BLOOM, 5, { n: 3, r: 2.3, shut: .55, h: 4, v: 1, up: 1, s: .32, t: .28 })],
    18: [L('sweep', 56, IRON, 1, { from: .6, to: .6 - TAU, r: 3.8, y: .18, v: 5, up: 1.8, g: 8, s: .11, t: .24 }), L('sweep', 22, DUSK, 2, { from: .6, to: .6 - TAU, r: 3.6, y: .2, v: 1.5, s: .4, a: .28, k: 1, t: .24 })] },
  { // storm magic: each strike is a different weather
    0: [L('jet', 14, BOLT, 6, { y: 1.35, r: .6, len: .6, v: 5, w: .2, s: .3, l: .22 })],
    1: [L('jet', 14, FROST, 4, { y: 1.35, r: .6, len: .5, v: 4, w: .25, s: .2, l: .5 })],
    2: [L('rays', 30, BOLT, 1, { n: 3, a: 0, r: 1.1, y: 1.3, z: .9, v: 5 }), L('ring', 10, VIOLET, 3, { y: 1.3, z: .9, r: .1, v: 2.4, up: 0, s: .45, l: .3 })],
    3: [L('rays', 40, BOLT, 6, { flat: 1, n: 8, r: 2.6, v: 3, s: .4, l: .4 }), L('ring', 30, SEA, 1, { v: 9, up: 2, g: 3 })],
    4: [L('gather', 34, VIOLET, 1, { y: 2.4, r: 2, v: 6, l: .4 }), L('helix', 20, BOLT, 6, { n: 1, r: .5, h: 4, y: 1.4, v: 1, up: 5, s: .4, l: .35 })],
    5: [L('sweep', 24, BOLT, 6, { from: 0, to: TAU, r: 1.2, v: 3, s: .4, l: .3 }), L('trail', 20, FROST, 1, { len: -4.5, z0: 0, v: 1.6, l: .6 })],
    6: [L('ring', 40, AIR, 5, { r: .8, y: 1, v: 9, up: .5, s: .4, l: .4 }), L('sweep', 24, LEAF, 0, { from: 0, to: TAU, r: 1, y: .4, v: 9, up: 2, g: 2, l: .8 })],
    7: [L('jet', 14, BOLT, 6, { y: 1, x: .3, dir: [.1, -.6, .8], v: 6, w: .2, s: .32, l: .28 }), L('jet', 14, VIOLET, 1, { y: 1, x: -.3, dir: [-.1, -.6, .8], v: 6, w: .2 })],
    12: [L('jet', 30, ['#ffffff', '#ffe27a'], 6, { y: 1.5, len: 2.6, v: 9, w: .06, s: .34, l: .25 }), L('ring', 4, ['#fff3b8'], 3, { y: 1.5, z: .8, r: .05, v: 1, up: 0, s: .3, l: .22, k: 1.2 })],
    13: [L('jet', 30, FROST, 4, { y: 2, dir: [0, 1, 0], len: 1.8, v: 7, w: .3, s: .24, g: 6, l: .8 }), L('rays', 20, SEA, 1, { flat: 1, y: 2.6, n: 6, r: 1.2, v: 4 })],
    14: [L('jet', 34, AIR, 5, { y: .3, dir: [0, -1, 0], len: 1.3, v: 6, w: .32, s: .36, l: .35 }), L('ring', 26, AIR, 1, { y: -.9, r: .4, v: 8, up: .6 })],
    15: [L('jet', 9, ['#ffffff', '#c49bff'], 4, { y: .8, r: .9, len: .7, v: 3, w: .16, s: .26, l: .25 })],
    16: [L('trail', 40, FROST, 7, { len: 5, v: 5, g: 8, s: .26, l: .6, t: .16 }), L('trail', 18, ['#cfeef8'], 2, { len: 5, v: .8, s: .7, a: .35, k: 1, l: .9, t: .16 })],
    17: [L('spout', 44, SEA, 1, { z: 1, r: .7, v: 12, g: 14, l: 1, s: .17, t: .12 }), L('helix', 16, SEA, 3, { z: 1, n: 2, r: .7, h: 3.4, v: 1, up: 3, s: .3, l: .5, t: .18 })],
    18: [L('rays', 40, VIOLET, 6, { flat: 1, n: 9, r: 3.8, v: 1.5, s: .42, l: .45, t: .12 }), L('ring', 22, BOLT, 3, { r: .8, v: 6, up: .2, s: .34, l: .4 }), L('spout', 16, VIOLET, 1, { z: 0, r: 2.6, v: 6, g: 9 })] }];
F.push({ // fangs: thorns, rose petals, and thin green light, always in pairs
    0: [L('jet', 12, THORN, 7, { x: -.2, y: 1.1, dir: [.35, 0, 1], len: 1.5, v: 5, w: .05, s: .2, l: .24 })],
    1: [L('jet', 12, ROSE, 7, { x: .2, y: 1.1, dir: [-.35, 0, 1], len: 1.5, v: 5, w: .05, s: .2, l: .24, k: 1.8 })],
    2: [L('sweep', 12, THORN, 7, { from: .1, to: 1.4, r: 1.7, v: 6, s: .24, l: .26 }), L('sweep', 12, THORN, 7, { from: -.1, to: -1.4, r: 1.7, v: 6, s: .24, l: .26 }), L('jet', 10, ROSE, 0, { len: 1.4, v: 3, w: .3, l: .9, g: 1.6 })],
    3: [L('rays', 36, THORN, 7, { flat: 1, n: 5, r: 2.2, v: 5, s: .26 }), L('spout', 16, BRIAR, 0, { z: 0, r: .8, v: 6, g: 9, l: .9 })],
    4: [L('jet', 24, THORN, 1, { x: .5, y: 1, len: 3.4, v: 7, w: .05 }), L('jet', 24, THORN, 1, { x: -.5, y: 1, len: 3.4, v: 7, w: .05 }), L('rays', 16, ROSE, 5, { n: 2, a: .78, r: 1.5, z: 2.2, v: 2, s: .32, d: .05, k: 2 })],
    5: [L('trail', 22, ROSE, 0, { len: -3, z0: 0, v: 2.6, g: 3, l: 1 }), L('jet', 16, THORN, 7, { y: .9, len: 2.2, v: 8, w: .08, s: .22 })],
    6: [L('helix', 20, THORN, 7, { n: 2, r: .7, v: 2, up: 4, s: .2 }), L('helix', 20, ROSE, 0, { n: 2, a: 3.14, r: .7, v: 2, up: 4, l: .9 })],
    7: [L('sweep', 24, THORN, 1, { from: 0, to: TAU * 2, r: 1.5, y: 1.25, y2: .7, v: 4, t: .3 }), L('sweep', 18, ROSE, 0, { from: 3.14, to: 3.14 + TAU * 2, r: 1.2, v: 3, l: .8, t: .3 })],
    8: [L('spout', 12, BRIAR, 0, { z: 1.2, r: .2, v: 3, g: 8 }), L('gather', 10, THORN, 1, { z: 1.2, y: .2, r: .8, v: 3 })],
    12: [L('helix', 16, THORN, 7, { n: 1, y: 1, h: .2, r: .3, z: 1.4, v: 6, up: 0, s: .2 }), L('jet', 26, ROSE, 5, { y: 1.1, len: 2.6, v: 6, w: .14, s: .22, l: .3, k: 2 })],
    13: [L('jet', 16, THORN, 5, { x: .7, y: 1.8, dir: [-.6, 1, 0], len: 1.3, v: 2, w: .03, s: .2, l: .28, k: 1.8 }), L('jet', 16, THORN, 5, { x: -.7, y: 1.8, dir: [.6, 1, 0], len: 1.3, v: 2, w: .03, s: .2, l: .28, k: 1.8 }), L('rain', 9, ROSE, 0, { y: 3.2, r: .7, v: 1.2, l: 1.1, d: .06 })],
    14: [L('jet', 14, THORN, 7, { x: .22, y: .2, dir: [0, -1, .1], len: 1.1, v: 7, w: .04, s: .24 }), L('jet', 14, THORN, 7, { x: -.22, y: .2, dir: [0, -1, .1], len: 1.1, v: 7, w: .04, s: .24 }), L('ring', 12, ROSE, 0, { y: -.7, v: 3, up: 1, l: .8 })],
    15: [L('jet', 8, ROSE, 7, { y: .4, r: .7, len: 1, v: 5, w: .04, s: .17, l: .2, k: 2 })],
    16: [L('trail', 20, BRIAR, 0, { len: 3.4, v: 3, run: 4, g: 6, l: .8 }), L('jet', 18, THORN, 1, { x: .25, y: .4, len: 3, v: 6, w: .04 }), L('jet', 18, THORN, 1, { x: -.25, y: .4, len: 3, v: 6, w: .04 })],
    17: [L('wheel', 16, THORN, 5, { x: .3, from: -1, to: 1.8, r: 1.8, v: 3, s: .28 }), L('wheel', 16, ROSE, 5, { x: -.3, from: -1, to: 1.8, r: 1.8, v: 3, s: .28, d: .09, k: 2 })],
    18: [L('sweep', 30, BRIAR, 0, { from: 0, to: -TAU, y: .2, r: 1.8, v: 6, up: 1.6, g: 6, l: .7, t: .16 }), L('sweep', 22, THORN, 1, { from: 0, to: -TAU * 1.5, y: .3, r: 2, v: 5, t: .18 })] });
Object.assign(F[0], { 8: [L('jet', 18, GOLD, 1, { y: 1.6, z: .7, dir: [0, -1, 0], len: 1.4, v: 5, w: .04 }), L('ring', 12, LEAF, 0, { z: .7, v: 2.4, l: .8 })] });
Object.assign(F[1], { 8: [L('spout', 20, STONE, 8, { z: 1.8, v: 6, g: 12, s: .2, l: .8 }), L('trail', 20, EMBER, 1, { z0: 1.6, len: 3.4, v: 2, t: .3 })] });
Object.assign(F[2], { 8: [L('sweep', 20, IRON, 7, { from: 0, to: TAU, y: .2, r: .9, v: 2, s: .18 }), L('gather', 12, BLOOM, 1, { z: 2.2, y: .3, r: 1, v: 3 })] });
Object.assign(F[3], { 8: [L('helix', 24, VIOLET, 4, { z: 1.4, n: 1, r: .9, h: .5, v: 1.6, up: .4, s: .2, t: .2 }), L('jet', 10, BOLT, 6, { y: 1.2, z: .6, dir: [0, -1, .5], len: 1.2, v: 3, s: .3, l: .25 })] });
const ENDFLAIR = [
  { 20: [L('trail', 34, LEAF, 0, { len: 5.4, v: 2.4, g: 2, l: 1 }), L('jet', 26, GOLD, 7, { y: 1.1, len: 4.4, v: 9, w: .1, s: .22 })], 21: [L('wheel', 30, GOLD, 1, { from: -1.2, to: 2, r: 2.4, v: 3, s: .24 }), L('spout', 26, GOLD, 1, { z: 2, r: .8, v: 8, g: 11, l: .8 }), L('ring', 20, PETAL, 0, { z: 2, v: 5, l: .9 })] },
  { 20: [L('sweep', 26, EMBER, 1, { from: 1.5, to: -1, r: 2.4, v: 5, g: 5 }), L('spout', 14, STONE, 8, { z: 2, v: 5, g: 12, s: .18, l: .7 })], 21: [L('wheel', 34, EMBER, 1, { from: -1.6, to: 2, r: 3, v: 4, s: .28 }), L('spout', 40, STONE, 8, { z: 2.2, r: 1.2, v: 9, g: 13, s: .26, l: 1 }), L('trail', 26, EMBER, 1, { z0: 1.6, len: 4.5, v: 4, t: .2, g: 4 })] },
  { 20: [L('jet', 30, IRON, 7, { y: 1.2, len: 8, v: 10, w: .05, s: .2 }), L('gather', 16, BLOOM, 1, { z: 7.4, y: 1.2, r: 1.2, v: 3, d: .05 })], 21: [L('sweep', 44, BLOOM, 1, { from: -TAU / 2, to: TAU / 2, r: 4.4, y: 1, v: 5, s: .22, t: .22 }), L('sweep', 24, DUSK, 0, { from: -TAU / 2, to: TAU / 2, r: 3.2, v: 3, l: .8, t: .22 })] },
  { 20: [L('jet', 20, BOLT, 6, { y: 1.25, len: 2.6, v: 7, w: .3, s: .3, l: .22 }), L('ring', 20, VIOLET, 4, { y: 1.2, z: .8, r: .3, v: 6, up: 0, s: .2 })], 21: [L('rays', 30, BOLT, 6, { n: 4, a: -.5, r: 4.6, v: 3, s: .34, l: .3, flat: 1 }), L('helix', 26, VIOLET, 4, { z: 2, n: 3, r: 1.5, h: 3, v: 4, s: .22 }), L('rain', 18, BOLT, 6, { y: 4, z: 2.6, r: 1.6, v: 13, s: .3, l: .28 })] },
  { 20: [L('jet', 18, THORN, 5, { x: .4, y: .7, dir: [-.2, .8, .7], len: 2, v: 5, w: .05, s: .24 }), L('spout', 12, ROSE, 0, { z: 1.4, v: 4, g: 3, l: .9 })], 21: [L('rays', 21, ROSE, 5, { n: 3, a: -.4, r: 2.6, v: 3, s: .28, t: .46 }), L('rain', 20, ROSE, 0, { y: 2.8, z: 1.2, r: 1.2, v: 1.4, l: 1.3, d: .3 }), L('sweep', 18, THORN, 7, { from: 1.2, to: -1.2, r: 1.8, v: 5, d: .44 })] }];
ENDFLAIR.forEach((e, i) => Object.assign(F[i], e));
/** The strikes from the skill trees. */
[{ 22: [L('jet', 30, LEAF, 0, { y: 1, len: 4, v: 8, w: .2, l: .9 }), L('sweep', 24, GOLD, 5, { from: 1.4, to: -1.4, r: 2.6, v: 4, s: .26 })], 23: [L('spout', 34, GOLD, 4, { z: 1.8, r: 1, v: 10, g: 13, s: .22, l: .9 }), L('rays', 30, LEAF, 0, { flat: 1, z: 1.8, n: 7, r: 2.6, v: 4, l: .8 })] },
  { 22: [L('sweep', 34, EMBER, 1, { from: 1.9, to: -1.9, r: 3.2, v: 6, s: .24 }), L('ring', 20, STONE, 8, { z: 1.4, v: 7, up: 5, g: 13, s: .22, l: .9, d: 1.1 })], 23: [L('ring', 18, ['#fff', '#ffcf9a'], 3, { y: 1.1, z: 1.2, r: .2, v: 5, up: 0, s: .34 }), L('jet', 20, STONE, 8, { y: .9, len: 1.4, v: 9, w: .3, g: 8 })] },
  { 22: [L('sweep', 46, DUSK, 5, { from: 1.8, to: -1.8, y: .35, r: 4.6, v: 5, s: .28, t: .16 }), L('sweep', 24, BLOOM, 0, { from: 1.8, to: -1.8, y: .2, r: 3.4, v: 3, l: .9, t: .16 })], 23: [L('helix', 50, IRON, 7, { n: 3, r: 3, h: 2.2, v: 7, s: .22, t: .34 }), L('helix', 26, BLOOM, 1, { n: 2, r: 3.6, h: 1.4, v: 4, a: 1.5, t: .34 })] },
  { 22: [L('rain', 40, ['#fff', '#8fd0ff', '#b48cff'], 4, { y: 6, z: 4, r: 1.1, v: 18, s: .36, l: .35 }), L('ring', 34, BOLT, 1, { z: 4, r: .5, v: 11, up: 3, g: 6, d: .08 }), L('spout', 22, VIOLET, 6, { z: 4, r: 1.6, v: 8, s: .34, l: .4, d: .08 })], 23: [L('jet', 60, BOLT, 6, { y: 1.3, len: 14, v: 6, w: .04, s: .4, l: .3 }), L('jet', 26, FROST, 3, { y: 1.3, len: 12, v: 2, w: .1, s: .24, l: .6 })] },
  { 22: [L('jet', 22, BRIAR, 7, { y: 1.2, x: .2, len: 1.8, v: 7, w: .06, s: .26 }), L('gather', 20, ROSE, 0, { z: 1.4, y: 1.1, r: 1.3, v: 4, l: .6, d: .16 })], 23: [L('trail', 26, THORN, 7, { z0: 0, len: 3, v: 4, g: 5, s: .22 }), L('ring', 22, ROSE, 0, { z: 1.6, v: 5, up: 3, g: 5, l: 1 })] }].forEach((e, i) => Object.assign(F[i], e));
/* ---------------- the boxer: brass, hot sun and struck bells ---------------- */
const SUN = ['#fff3c0', '#ffc23a', '#ff8a1e'], BRASS = ['#f0c57c', '#b57a34'], TEAL = ['#dffff6', '#5fd8c2', '#2a9d8f'], FUR = ['#d5d8d4', '#8f989c'], SKY = ['#ffffff', '#9fdcff', '#4aa8ff'], FLETCH = ['#ffffff', '#dfefff', '#8fd4ff'];
F.push({
    0: [L('ring', 9, SUN, 7, { y: 1.25, z: 1.5, r: .1, v: 3.4, up: 0, s: .18, l: .2 }), L('jet', 8, BRASS, 1, { y: 1.25, r: .8, len: .6, v: 5, w: .1 })],
    1: [L('rays', 12, SUN, 1, { n: 4, a: .78, r: .7, y: 1.25, z: 1.5, v: 3, s: .16, l: .24 }), L('jet', 8, BRASS, 7, { x: -.2, y: 1.2, dir: [.2, 0, 1], len: 1.2, v: 4, w: .06, s: .16 })],
    2: [L('sweep', 26, SUN, 5, { from: -1.5, to: 1.1, r: 1.6, y: .8, y2: 1.5, v: 4, s: .28 }), L('ring', 10, DUST, 2, { r: .3, v: 2.4, s: .5, a: .35, k: .8 })],
    3: [L('ring', 34, SUN, 1, { r: .5, v: 8, up: 2, g: 6 }), L('rays', 24, BRASS, 8, { flat: 1, n: 5, r: 2.4, v: 4, s: .2 })],
    4: [L('wheel', 26, SUN, 5, { from: -.9, to: 1.3, r: 1.7, v: 4, s: .34 }), L('ring', 22, ['#fff', '#ffd98a'], 3, { y: 1.6, z: 1.3, r: .15, v: 5, up: 0, s: .4, l: .3 }), L('jet', 18, SUN, 1, { y: 1.5, z: 1, v: 11, w: .3 })],
    5: [L('trail', 22, DUST, 2, { len: -3, z0: 0, v: 1, s: .6, a: .4, k: .8 }), L('jet', 18, SUN, 7, { y: 1.3, len: 1.8, v: 9, w: .1, s: .24 })],
    6: [L('helix', 24, SUN, 1, { n: 1, r: .5, h: 2.2, z: .9, v: 2, up: 5 }), L('jet', 10, BRASS, 5, { y: .9, z: 1, dir: [0, 1, .1], len: 1.4, v: 4, w: .05, s: .28 })],
    7: [L('sweep', 24, SUN, 7, { from: 1.8, to: -2.4, r: 1.5, y: 1, v: 6, s: .2 }), L('ring', 8, BRASS, 3, { y: 1, r: .8, v: 2, up: 0, s: .3 })],
    8: [L('gather', 20, SUN, 1, { y: 1.8, z: .4, r: 1, v: 5 }), L('ring', 10, DUST, 2, { z: .9, v: 3, s: .5, a: .35, k: .8 })],
    12: [L('jet', 24, SUN, 5, { y: 1.2, len: 2.3, v: 7, w: .04, s: .3, l: .28 }), L('ring', 12, ['#fff', '#ffcf6a'], 4, { y: 1.2, z: 1.9, r: .1, v: 4, up: 0, s: .2 })],
    13: [L('wheel', 24, SUN, 1, { from: -.6, to: 2.2, r: 1.7, y: 1.4, v: 5, s: .18 }), L('rain', 10, BRASS, 4, { y: 3.2, r: .6, v: 2, s: .2, l: .6, d: .05 })],
    14: [L('jet', 26, SUN, 7, { y: .3, dir: [0, -1, .15], len: 1.4, v: 8, w: .1, s: .26 }), L('ring', 16, SUN, 3, { y: -.9, r: .2, v: 4, up: .2, s: .3, l: .3 })],
    15: [L('jet', 7, BRASS, 7, { y: .6, r: .7, len: .5, v: 6, w: .12, s: .15, l: .2 })],
    16: [L('sweep', 24, DUST, 2, { from: 1.4, to: -1.2, r: 1.8, y: .2, v: 3, s: .5, a: .4, k: .8 }), L('sweep', 14, SUN, 7, { from: 1.4, to: -1.2, r: 2, y: .3, v: 6, s: .2 })],
    17: [L('spout', 34, SUN, 1, { z: .9, r: .25, v: 12, g: 13, s: .2, l: .8 }), L('ring', 14, ['#fff', '#ffd98a'], 3, { y: 1.8, z: .9, r: .1, v: 3, up: 1, s: .4 })],
    18: [L('sweep', 34, BRASS, 8, { from: 0, to: TAU, y: .2, r: 1.8, v: 6, up: 2, g: 9, s: .16 }), L('sweep', 18, SUN, 5, { from: 0, to: TAU, y: .3, r: 1.9, v: 2, s: .26 })],
    20: [L('jet', 26, SUN, 1, { y: 1, z: 1, dir: [0, .9, .4], len: 1.8, v: 9, w: .1 }), L('ring', 18, SUN, 3, { y: 1.5, z: 1.2, r: .1, v: 6, up: 1, s: .36, l: .35 })],
    21: [L('rays', 40, SUN, 4, { n: 8, r: 1.5, y: 1.25, z: 1.6, v: 5, s: .22, t: .74 }), L('ring', 26, BRASS, 3, { y: 1.3, z: 1.6, r: .2, v: 6, up: 0, s: .4, d: .74 })],
    22: [L('wheel', 36, SUN, 5, { from: 2.6, to: -.5, r: 1.8, v: 5, s: .3, t: .3, d: -.2 }), L('spout', 22, STONE, 8, { z: 1.7, r: .6, v: 7, g: 13, s: .18 })],
    23: [L('spout', 24, BOLT, 6, { z: 1.2, r: .3, v: 10, s: .36, l: .4 }), L('helix', 30, SUN, 1, { z: 1.1, n: 2, r: .5, h: 3, v: 3, up: 5 }), L('ring', 16, SUN, 3, { z: 1.2, v: 6, s: .3 })] },
  { // the hunting spear: still water, wolf fur and split earth
    0: [L('jet', 22, TEAL, 7, { y: 1.1, len: 4.8, v: 5, w: .025, s: .2, l: .26 })],
    1: [L('jet', 14, TEAL, 5, { y: 1.05, r: 3.2, len: 1.6, v: 3, w: .04, s: .26, l: .26 }), L('jet', 12, FUR, 0, { y: 1.05, r: 2.4, len: 1, v: 2, w: .16, l: .7 })],
    2: [L('sweep', 34, TEAL, 5, { from: 1.4, to: -1.4, r: 3.8, v: 4, s: .3 }), L('sweep', 14, FUR, 0, { from: 1.2, to: -1.2, r: 3.2, v: 3, l: .8 })],
    3: [L('jet', 30, TEAL, 7, { y: 2.6, dir: [0, -1, .1], len: 2.6, v: 6, w: .05, s: .28 }), L('ring', 24, STONE, 8, { r: .4, v: 5, up: 4, g: 12, s: .18 })],
    4: [L('jet', 44, TEAL, 7, { y: 1.1, len: 6.2, v: 9, w: .02, s: .3, l: .3 }), L('ring', 14, ['#fff', '#aef5e6'], 3, { y: 1.1, z: 2.4, r: .1, v: 4, up: 0, s: .32 }), L('ring', 14, ['#fff', '#aef5e6'], 3, { y: 1.1, z: 4.4, r: .1, v: 3, up: 0, s: .26, d: .05 })],
    5: [L('trail', 18, LEAF, 0, { len: -3.4, z0: 0, v: 2, l: .9 }), L('jet', 24, TEAL, 1, { y: 1, len: 5, v: 7, w: .05 })],
    6: [L('helix', 34, TEAL, 5, { n: 1.5, r: 2, h: 2.4, v: 3, up: 2, s: .28 }), L('helix', 12, FUR, 0, { n: 1, r: 1.4, v: 2, up: 3, l: .8 })],
    7: [L('sweep', 28, TEAL, 1, { from: 2, to: -2.6, r: 3, y: 1.3, y2: .7, v: 5 }), L('sweep', 10, FUR, 2, { from: 2, to: -2.6, r: 2.6, v: 1, s: .5, a: .3, k: 1 })],
    8: [L('trail', 18, STONE, 8, { z0: 2.6, len: 1.8, v: 4, g: 10, s: .16 }), L('jet', 10, TEAL, 7, { y: 1.4, z: 1, dir: [0, -1, 1], len: 1.6, v: 3, w: .04, s: .2 })],
    12: [L('jet', 30, TEAL, 5, { y: 1.3, dir: [0, -.2, 1], len: 4.8, v: 6, w: .05, s: .3 }), L('trail', 12, FUR, 0, { z0: 0, len: 3, v: 2, l: .8 })],
    13: [L('jet', 26, TEAL, 7, { y: 1.8, dir: [0, 1, .2], len: 2.8, v: 6, w: .03, s: .26 }), L('ring', 14, TEAL, 3, { y: 3.6, r: .1, v: 3, up: 0, s: .28 })],
    14: [L('wheel', 28, TEAL, 5, { from: 2, to: -1.4, r: 2.8, v: 4, s: .32 }), L('spout', 18, STONE, 8, { z: 2, v: 6, g: 12, s: .18 })],
    15: [L('jet', 9, FUR, 7, { y: .8, r: 1.6, len: 2, v: 4, w: .04, s: .17, l: .22 })],
    16: [L('trail', 34, LEAF, 0, { len: 5.4, v: 3.4, g: 5, l: .8, t: .14 }), L('jet', 20, TEAL, 7, { y: .35, len: 5.2, v: 6, w: .03, s: .22 })],
    17: [L('wheel', 32, TEAL, 1, { from: -1.1, to: 1.9, r: 2.8, v: 6, s: .2 }), L('spout', 14, LEAF, 0, { z: 1.6, v: 6, g: 5, l: 1 })],
    18: [L('sweep', 40, LEAF, 0, { from: 2.4, to: 2.4 - TAU, y: .2, r: 3.6, v: 4, up: 2, g: 5, l: .9, t: .2 }), L('sweep', 26, TEAL, 5, { from: 2.4, to: 2.4 - TAU, y: .3, r: 3.8, v: 3, s: .28, t: .2 })],
    20: [L('jet', 40, ['#ffffff', '#9ff5e4'], 7, { y: 1.15, len: 6.4, v: 7, w: .015, s: .26, l: .32 }), L('gather', 14, TEAL, 1, { y: 1.15, z: 6.2, r: .9, v: 4 })],
    21: [L('sweep', 48, TEAL, 5, { from: 0, to: TAU, r: 4.6, y: .9, v: 4, s: .32, t: .26, d: -.1 }), L('ring', 22, FUR, 0, { r: 1.4, y: .6, v: 6, up: 2, l: 1 })],
    22: [L('wheel', 36, TEAL, 1, { from: 1.9, to: -.6, r: 3, v: 5, s: .24 }), L('spout', 34, STONE, 8, { z: 2.4, r: .9, v: 8, g: 13, s: .22, l: .9 }), L('ring', 18, FUR, 0, { z: 2.4, v: 5, l: .9 })],
    23: [L('trail', 60, STONE, 8, { z0: 1.2, len: 9.8, v: 8, g: 13, s: .28, l: .9, t: .24 }), L('trail', 34, TEAL, 1, { z0: 1.2, len: 9.8, v: 5, g: 5, s: .22, t: .24 })] },
  { // the bow: white fletching, thin sky-blue lines and clean air
    0: [L('jet', 12, SKY, 7, { y: 1.4, r: .7, len: 1.6, v: 9, w: .02, s: .18, l: .2 }), L('ring', 6, SKY, 3, { y: 1.4, z: .8, r: .05, v: 1.6, up: 0, s: .2, l: .22 })],
    1: [L('jet', 12, FLETCH, 0, { y: 1.4, r: .6, len: .5, v: 4, w: .16, l: .6 }), L('jet', 8, SKY, 1, { y: 1.4, r: .7, len: 2, v: 7, w: .02, s: .12, l: .2 })],
    2: [L('jet', 12, SKY, 7, { y: 1.35, x: -.1, dir: [-.12, 0, 1], len: 2.2, v: 8, w: .02, s: .2 }), L('jet', 12, SKY, 7, { y: 1.35, len: 2.4, v: 8, w: .02, s: .2 }), L('jet', 12, SKY, 7, { y: 1.35, x: .1, dir: [.12, 0, 1], len: 2.2, v: 8, w: .02, s: .2 })],
    3: [L('ring', 28, AIR, 2, { r: .4, v: 6, s: .5, a: .35, k: 1 }), L('rays', 24, SKY, 7, { flat: 1, n: 8, r: 2.2, v: 4, s: .2 })],
    4: [L('jet', 40, ['#ffffff', '#bfe8ff'], 7, { y: 1.4, r: .6, len: 5, v: 16, w: .012, s: .32, l: .3 }), L('ring', 16, SKY, 3, { y: 1.4, z: 1, r: .1, v: 5, up: 0, s: .36 }), L('ring', 14, AIR, 2, { r: .3, v: 3, s: .5, a: .3, k: 1 })],
    5: [L('trail', 18, AIR, 2, { len: -2.8, z0: 0, v: .8, s: .5, a: .35, k: 1 }), L('ring', 12, SKY, 4, { y: 1, z: 1.2, r: .1, v: 4, up: 0, s: .18 })],
    6: [L('sweep', 22, SKY, 5, { from: -1.2, to: 1.2, r: 1.5, y: 1.3, v: 4, s: .26 }), L('ring', 18, AIR, 5, { r: .6, y: .8, v: 8, s: .3, l: .3 })],
    7: [L('jet', 14, SKY, 7, { y: 1.2, r: .5, dir: [0, -.4, .9], len: 1.6, v: 9, w: .03, s: .18, l: .22 }), L('rain', 6, FLETCH, 0, { y: 1.8, r: .5, v: .8, l: .9 })],
    8: [L('gather', 16, AIR, 5, { y: .4, z: 3, r: 1.2, v: 4, s: .24 }), L('jet', 10, SKY, 7, { y: 1.2, dir: [0, -.4, 1], len: 2.6, v: 6, w: .02, s: .2 })],
    12: [L('jet', 24, SKY, 1, { y: 1.4, r: .6, len: 3.2, v: 11, w: .015, s: .16, l: .24 }), L('helix', 12, AIR, 5, { y: 1.2, h: .5, n: 1, r: .5, v: 3, up: 0, s: .22, l: .3 })],
    13: [L('jet', 18, AIR, 5, { y: 1.2, z: .5, dir: [0, 1, .3], len: 1.6, v: 5, w: .1, s: .28 }), L('rain', 12, FLETCH, 0, { y: 2.8, r: .8, v: 1, l: 1.1 })],
    14: [L('ring', 22, AIR, 5, { y: -.4, r: .3, v: 6, up: .2, s: .3 }), L('jet', 14, SKY, 7, { y: .2, dir: [0, -1, 0], len: 1.2, v: 6, w: .12, s: .2 })],
    15: [L('jet', 7, SKY, 5, { y: .9, r: .6, len: .7, v: 3, w: .1, s: .2, l: .2 })],
    16: [L('jet', 34, ['#ffffff', '#9fdcff'], 7, { y: .9, r: .7, len: 4.4, v: 13, w: .014, s: .24, l: .26 }), L('trail', 20, LEAF, 0, { z0: .8, len: 3.6, v: 2, l: .8 })],
    17: [L('helix', 26, AIR, 5, { n: 1.5, r: .7, z: .5, v: 3, up: 4, s: .28 }), L('spout', 14, FLETCH, 0, { z: .8, v: 5, g: 3, l: 1.1 })],
    18: [L('sweep', 26, DUST, 2, { from: -1.6, to: 1.6, r: 1.6, y: .2, v: 3, s: .5, a: .35, k: .8 }), L('sweep', 18, SKY, 5, { from: 0, to: TAU, r: 1.7, y: .3, v: 3, s: .22 })],
    20: [L('jet', 24, SKY, 4, { y: 1.1, z: .9, v: 9, len: 1.2, w: .16, s: .2 }), L('ring', 14, AIR, 5, { y: 1.1, z: 1.4, r: .2, v: 5, up: 0, s: .3 })],
    21: [L('rays', 44, SKY, 7, { flat: 1, y: 1.2, n: 9, a: .1, r: 7, v: 5, s: .24, t: .06 }), L('ring', 26, FLETCH, 0, { y: 1.3, z: 1, r: .4, v: 5, l: 1 })],
    22: [L('rain', 60, SKY, 7, { y: 6, z: 7, r: 3.6, v: 20, s: .3, l: .35, t: .7 }), L('spout', 30, DUST, 2, { z: 7, r: 3.4, v: 2, s: .5, a: .35, k: .8, t: .7 })],
    23: [L('jet', 54, ['#ffffff', '#7fd0ff'], 7, { y: 1.2, r: .7, len: 13, v: 8, w: .015, s: .3, l: .32 }), L('ring', 18, DUST, 2, { r: .3, v: 3, s: .5, a: .35, k: .8 }), L('ring', 10, SKY, 3, { y: 1.2, z: 1, r: .1, v: 4, up: 0, s: .34 })] });
export const FLAIR = F;
/** Draws a strike: b is the particle store, p where the fighter stands, h where they face. wait is how long until the blow. */
export function flair(b, st, k, p, h, wait = 0, thin = 1) {
  const S = Math.sin(h), C = Math.cos(h), low = terrain(p.x, p.z);
  for (const [shape, n, cols, mark, o] of F[st]?.[k] || []) { const N = Math.max(4, Math.round(n * thin)), f = SHAPES[shape]; for (let i = 0; i < N; i++) { const u = (i + Math.random() * .6) / N, [x, y, z, vx, vy, vz] = f(u, o), X = p.x + x * C + z * S, Z = p.z - x * S + z * C, floor = o.flat && !o.y || shape === 'trail' || shape === 'spout' ? terrain(X, Z) : Math.max(p.y, low); b.put(X, floor + y, Z, vx * C + vz * S, vy, -vx * S + vz * C, o.l * (.7 + Math.random() * .5), o.s * (.7 + Math.random() * .6), o.g, cols[i % cols.length], o.k, o.a, mark, Math.max(0, wait + o.d - .04) + u * o.t); } }
}
/** The second jump, a sidestep, and going and arriving, each in the style's own colours. */
const STEPS = [
  { leap: [L('ring', 18, GOLD, 4, { y: 0, r: .3, v: 3.6, up: -.6, s: .18 }), L('ring', 8, PETAL, 0, { y: 0, r: .3, v: 2.4, l: .9 })], spot: [L('sweep', 14, GOLD, 5, { from: -1.6, to: 1.6, r: .8, v: 1, s: .26 })] },
  { leap: [L('ring', 20, EMBER, 1, { y: 0, r: .4, v: 4.5, up: -1, g: 3 }), L('ring', 12, DUST, 2, { y: 0, r: .4, v: 3, s: .6, a: .35, k: .8 })], spot: [L('ring', 14, DUST, 2, { r: .4, v: 2.6, s: .5, a: .35, k: .8 })] },
  { leap: [L('ring', 18, DUSK, 2, { y: 0, r: .3, v: 2.6, up: -.4, s: .6, a: .55, k: 1.2 }), L('ring', 12, BLOOM, 7, { y: 0, r: .3, v: 5, up: -.6, s: .18 })], spot: [L('helix', 20, SMOKE, 2, { n: 1, r: .5, h: 1.8, v: 1, up: .4, s: .6, a: .5 })], go: [L('helix', 26, DUSK, 2, { n: 1.5, r: .4, h: 1.8, v: 1.4, up: .6, s: .8, a: .7, k: 1.2, t: .04 }), L('sweep', 12, BLOOM, 1, { from: 0, to: TAU, r: .5, v: 4 })], come: [L('gather', 26, DUSK, 1, { y: 1, r: 1.3, v: 5, k: 3.4, l: .3 }), L('ring', 12, SMOKE, 2, { r: .3, v: 2.4, s: .7, a: .5 })] },
  { leap: [L('ring', 22, FROST, 3, { y: 0, r: .1, v: 2.2, up: 0, s: .36, l: .4 }), L('rays', 16, BOLT, 1, { flat: 1, y: -.05, n: 6, r: .6, v: 3 })], spot: [L('sweep', 18, BOLT, 6, { from: 0, to: TAU, r: .8, v: 1, s: .34, l: .3 })], go: [L('gather', 30, BOLT, 1, { y: 1, r: 1.1, v: 5, l: .25 }), L('helix', 12, VIOLET, 6, { n: 1, r: .4, h: 1.8, v: 0, up: 2, s: .4, l: .3, t: .04 })], come: [L('rays', 30, BOLT, 6, { n: 7, r: .8, y: 1, z: 0, v: 4, s: .34, l: .3 }), L('ring', 16, FROST, 4, { r: .3, v: 4, s: .2 })] }];
STEPS.push({ leap: [L('ring', 14, ROSE, 0, { y: 0, r: .25, v: 3, up: -.4, l: .9 }), L('rays', 14, THORN, 7, { flat: 1, y: 0, n: 2, r: .7, v: 3, s: .2 })], spot: [L('sweep', 12, ROSE, 0, { from: 0, to: TAU, r: .6, v: 2, l: .8 }), L('sweep', 8, THORN, 5, { from: 2, to: 4.4, r: .7, v: 1, s: .24 })] });
/** What each leaves on the ground, when it goes off. */
[[L('rays', 60, GOLD, 1, { flat: 1, n: 12, r: 3.2, v: 5 }), L('ring', 30, ['#fff', '#ffe08a'], 5, { r: 1, y: .5, v: 9, up: 1, s: .36 }), L('helix', 24, PETAL, 0, { n: 2, r: 1.6, h: 2, v: 2, l: 1.2 })],
  [L('spout', 44, STONE, 8, { z: 0, r: 2.2, v: 12, g: 18, s: .3, l: 1.1 }), L('rays', 50, EMBER, 1, { flat: 1, n: 7, r: 3.8, v: 3, l: .7 }), L('ring', 16, DUST, 2, { r: 1.4, v: 5, s: .9, a: .35, k: .8, l: .9 })],
  [L('helix', 44, IRON, 7, { n: 4, r: 1.5, shut: .75, h: 2, v: 5, up: .4, s: .24, t: .16 }), L('gather', 24, BLOOM, 1, { y: .8, r: 2, v: 8 })],
  [L('rays', 44, VIOLET, 6, { flat: 1, n: 6, r: 3, v: 2, s: .44 }), L('spout', 26, BOLT, 1, { z: 0, r: 1.6, v: 10, g: 12 }), L('ring', 10, FROST, 3, { r: .6, v: 6, up: .3, s: .34 })],
  [L('spout', 40, THORN, 7, { z: 0, r: .5, v: 9, g: 12, s: .28, l: .7 }), L('ring', 26, BRIAR, 0, { r: .3, v: 6, up: 3, g: 7, l: .9 }), L('ring', 12, ROSE, 0, { r: .3, v: 3, up: 4, g: 3, l: 1.2 })]].forEach((s, i) => { STEPS[i].burst = s; });
STEPS.push(
  { leap: [L('ring', 16, SUN, 3, { y: 0, r: .2, v: 3.4, up: -.4, s: .3 }), L('ring', 10, DUST, 2, { y: 0, r: .3, v: 2.4, s: .5, a: .35, k: .8 })], spot: [L('ring', 12, BRASS, 7, { y: 1.1, r: .5, v: 1.5, up: 0, s: .18 })], burst: [L('ring', 44, SUN, 1, { r: .4, v: 11, up: 3, g: 8, s: .24 }), L('rays', 40, STONE, 8, { flat: 1, n: 8, r: 2.8, v: 4, s: .22, l: .8 }), L('ring', 16, ['#fff', '#ffd98a'], 3, { r: .3, v: 8, up: .2, s: .5 })] },
  { leap: [L('helix', 18, TEAL, 5, { n: 1, y: -.2, r: .5, h: .5, v: 2, up: -1, s: .24 }), L('ring', 8, FUR, 0, { y: 0, v: 2.4, l: .8 })], spot: [L('sweep', 14, TEAL, 5, { from: 1.6, to: -1.6, r: .9, v: 1, s: .26 })], burst: [L('spout', 40, ['#c9a878', '#8a6a48'], 8, { z: 0, r: 1.8, v: 10, g: 16, s: .28, l: .9 }), L('rays', 34, TEAL, 7, { flat: 1, n: 6, r: 2.2, v: 3, s: .26 })] },
  { leap: [L('ring', 20, AIR, 5, { y: 0, r: .2, v: 4, up: -.8, s: .28 }), L('ring', 8, FLETCH, 0, { y: 0, v: 2, l: 1 })], spot: [L('helix', 16, AIR, 5, { n: 1, r: .6, h: 1.6, v: 2, up: .2, s: .24 })], burst: [L('ring', 48, AIR, 5, { r: .4, y: .5, v: 13, up: 1, s: .42, l: .5 }), L('helix', 40, SKY, 1, { n: 3, r: 1.6, h: 3, v: 7, up: 4 }), L('spout', 20, FLETCH, 0, { z: 0, r: .8, v: 7, g: 3, l: 1.4 })] });
export function stepped(b, st, what, p, h) { const keep = F[st][-1]; F[st][-1] = STEPS[st]?.[what] || []; flair(b, st, -1, p, h); F[st][-1] = keep; }
