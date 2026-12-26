// The strikes you choose by direction, for every style: three more in the air, four from a crouch, and each style's own second jump.
import { STYLES } from '../shared/sim.mjs';
import { film, SETS } from './styles.js';
import { STANCES } from './trio.js';
const PI = Math.PI, TAU = PI * 2;
const SWORD = { hY: -.08, hy: -.2, hx: .04, sx: .06, cx: .04, cy: 0, axR: -.7, azR: -.35, eR: -1, wxR: .3, axL: .1, azL: .38, eL: -.9 };
const home = i => { const o = { hX: 0, hZ: 0, hz: 0, sy: 0, cz: 0, ...(i ? SETS[i].idle : SWORD) }; delete o.nx; delete o.ny; return o; };
// feet: [x, y, z, pitch, turn-out], right then left
const LOW = [[-.18, .04, -.30, .55, .4], [.15, 0, .26, 0, .2]], LUNGE = [[-.18, .06, -.50, .8, .5], [.14, 0, .50, 0, .1]], SQUAT = [[-.25, .02, -.06, .3, .55], [.25, .02, .08, .3, .55]], TOES = [[-.15, .11, -.14, .85, .3], [.13, .10, .16, .75, .15]], SLIDE = [[-.17, .05, -.36, 1.0, .5], [.10, .02, .78, -.35, 0]], READY = [[-.17, 0, -.22, .12, .4], [.13, 0, .20, 0, .13]];
// legs in the air
const TUCK = { txR: -1.35, kR: 1.9, fR: .5, txL: -1.5, kL: 1.95, fL: .5 }, SPLIT = { txR: .55, kR: .7, fR: .8, txL: -1.0, kL: .7, fL: .2 }, HANG = { txR: .10, kR: .5, fR: .9, txL: -.35, kL: .8, fL: .8 }, POINT = { txR: .05, kR: .12, fR: 1, txL: -.95, kL: 1.7, fL: .8 }, KICK = { txR: -.2, kR: .9, fR: .6, txL: -1.5, kL: .5, fL: .3 };
/** wind up, strike, carry through, settle, and home: every pose starts from the one before it. The strike always falls when the rules say it does. */
const go = (i, k, a, b, c, feet, more = {}) => {
  const h = home(i), A = { ...h, ...a }, B = { ...A, ...b }, C = { ...B, ...c }, mix = (p, q, u) => { const o = {}; for (const n in p) o[n] = p[n] + ((q[n] ?? p[n]) - p[n]) * u; return o; }, S = STYLES[i], hit = k < 3 ? S.hit[k] : k === 4 ? S.heavy.hit : Object.values(S.flow).find(f => f.k === k)?.hit ?? .2, T = Math.min(.72, Math.max(i === 4 ? .22 : .27, hit / .45)), f = feet || [], end = more.end || (more.air ? 1.5 : 1.8);
  return film(T, end, [[0, mix(h, A, .7), f[0]], [.24, A, f[0]], [.45, B, f[1]], [.70, C, f[2] || f[1]], [1.05, mix(C, h, .12), f[2] || f[1]], [end - .05, more.air ? mix(C, h, .8) : h, f[0] ? READY : undefined]], more);
};
const air = (more = {}) => ({ air: true, ...more }), once = (dir = 1) => [[0, 0], [.14, .35 * dir], [.62, 5.5 * dir], [.88, TAU * dir], [2, TAU * dir]];
const X = [{}, {}, {}, {}, {}];
/* The fifth way to fight is written here in full: low, sidelong, never still, and both hands always busy. */
const FANGS = SETS[4] = {
  idle: { hY: -.15, hy: -.42, hx: .12, sx: .12, cx: .10, cy: -.10, nx: -.20, ny: .44, axR: -.35, ayR: 0, azR: -.42, eR: -1.25, wxR: .25, wzR: 0, gR: 1.8, axL: -.95, azL: .18, eL: -1.15, wxL: .35, gL: 1.8 },
  run: { sx: .26, cx: .16, axR: .55, azR: -.45, eR: -.45, wxR: .9, axL: .55, azL: .45, eL: -.45, wxL: .9, gR: 1.8, gL: 1.8 }, sway: .22,
  guard: { hY: -.14, hy: -.08, hx: .08, sx: .12, cx: .10, cy: 0, nx: -.12, ny: .06, axR: -1.35, azR: .42, eR: -1.05, wxR: .1, wzR: .5, gR: 1.8, axL: -1.35, azL: -.42, eL: -1.05, wxL: .1, gL: 1.8 },
  wound: l => ({ hY: -.24 - l * .07, hZ: -.06, hy: -.1, hx: .22, sx: .20 + l * .06, sy: 0, cx: .16, cy: 0, nx: -.45, ny: 0, axR: .65 + l * .2, azR: -.75, eR: -.75, wxR: .4, gR: 1.8, axL: .65 + l * .2, azL: .75, eL: -.75, wxL: .4, gL: 1.8 }),
  dive: { hx: .25, cx: .1, axR: -2.5, azR: -.35, eR: -.6, wxR: .8, axL: -2.5, azL: .35, eL: -.6, wxL: .8 },
  pry: { hy: .2, cy: -.4, axR: -1.5, azR: -.9, eR: -.3, axL: -1.1, azL: .9, eL: -.7 }, films: {} };

/* ---------------- sword: clean lines, the point always knowing where it is going ---------------- */
Object.assign(X[0], {
  // a leaping cleave, the body bent like a bow and then let go
  12: go(0, 12, { hx: -.22, sx: -.22, cx: -.36, cy: -.2, axR: -2.95, azR: -.15, eR: -1.35, wxR: -.3, axL: -1.9, azL: .5, eL: -.4, txR: .55, kR: 1.4, txL: -.2, kL: 1.3 }, { hx: .30, sx: .30, cx: .34, cy: .1, axR: -1.35, azR: 0, eR: -.05, wxR: 1.15, axL: .5, azL: .8, ...SPLIT }, { hx: .42, sx: .36, cx: .40, axR: -.35, azR: .25, wxR: 1.35, axL: .8 }, null, air()),
  // over backwards, the blade drawing a crescent above
  13: go(0, 13, { hY: -.02, hx: .15, sx: .16, cx: .1, axR: .35, azR: -.2, eR: -.3, wxR: 1.1, axL: -.4, azL: .7, ...TUCK }, { hx: -.1, sx: -.22, cx: -.34, axR: -2.45, azR: -.05, eR: -.04, wxR: 1.25, axL: .3, azL: 1.0, ...KICK }, { axR: -3.05, cx: -.2, wxR: 1.0, ...TUCK }, null, air({ flip: once(-1) })),
  // point down, one knee drawn up, the whole weight above the hilt
  14: go(0, 14, { hx: -.05, sx: .05, cx: -.12, axR: -2.3, azR: .15, eR: -1.6, wxR: .7, axL: -2.2, azL: -.15, eL: -1.5, ...TUCK }, { hx: .06, sx: .16, cx: .24, axR: -.42, azR: .16, eR: -.12, wxR: 1.2, axL: -.45, azL: -.2, eL: -.3, ...POINT }, { sx: .22, cx: .28, axR: -.30, eR: -.04 }, null, air({ end: 1.7 })),
  // a straight thrust at the shins
  15: go(0, 15, { hY: -.36, hZ: -.05, hy: -.5, hx: .14, sx: .12, cx: .10, cy: -.45, axR: .45, azR: -.2, eR: -1.75, wxR: 1.0 }, { hY: -.42, hZ: .16, hy: .22, hx: .24, sx: .2, cx: .16, cy: .35, axR: -1.12, azR: .05, eR: -.03, wxR: .72, axL: .7, azL: .5 }, { hZ: .13, axR: -1.05, eR: -.2 }, [LOW, LUNGE]),
  // under everything: a slide on the back leg with the blade skimming the grass
  16: go(0, 16, { hY: -.42, hZ: 0, hy: -.45, hx: .05, sx: .1, cx: .1, cy: -.55, axR: -.55, azR: -1.4, eR: -.5, wxR: 1.2 }, { hY: -.52, hZ: -.05, hy: .1, hx: -.18, sx: .14, cx: .2, cy: .1, axR: -.85, azR: -.2, eR: -.06, wxR: 1.4, axL: .8, azL: 1.0, eL: -.2 }, { hy: .4, cy: .55, axR: -.75, azR: .7, eR: -.2 }, [LOW, SLIDE]),
  // unwound from the ground in one full turn, up onto the toes
  17: go(0, 17, { hY: -.46, hy: .3, hx: .28, sx: .22, cx: .2, cy: .4, axR: -.2, azR: .55, eR: -.7, wxR: 1.2 }, { hY: -.10, hy: 0, hx: 0, sx: -.05, cx: -.16, cy: 0, axR: -1.9, azR: -.2, eR: -.05, wxR: 1.25, axL: -.2, azL: 1.1, eL: -.3 }, { hY: .06, sx: -.14, cx: -.3, axR: -3.0, azR: -.12, wxR: 1.05 }, [SQUAT, TOES], { spin: once(1) }),
  // round on the heel, sweeping both legs from under anyone near
  18: go(0, 18, { hY: -.44, hx: .16, sx: .14, cx: .12, cy: -.4, axR: -.5, azR: -1.1, eR: -.7, wxR: 1.2, axL: -.4, azL: .9 }, { hY: -.50, hx: .2, hz: .10, cy: .1, axR: -.62, azR: -1.05, eR: -.04, wxR: 1.45, axL: -.2, azL: 1.3, eL: -.1 }, { hz: 0, cy: .2 }, [SQUAT, [[-.24, .02, -.05, .3, .5], [.42, .02, .34, -.1, .9]]], { spin: once(1) }),
  // the second jump: tucked tight, heels over head
  19: film(.46, 1.15, [[0, { hx: .1, sx: .1, cx: .1, axR: -.4, azR: -.5, eR: -.8, axL: -.4, azL: .5, eL: -.8, ...HANG }], [.25, { sx: .35, cx: .34, axR: -1.2, azR: -.1, eR: -1.6, axL: -1.2, azL: .1, eL: -1.6, ...TUCK }], [.75, { sx: .3, cx: .26 }], [1.1, { sx: 0, cx: -.1, axR: -.3, azR: -1.1, eR: -.4, axL: -.3, azL: 1.1, eL: -.4, ...HANG }]], { air: true, flip: [[0, 0], [.15, .5], [.8, 5.9], [.95, TAU], [2, TAU]] }),
});

/* ---------------- axe: the weapon goes first and the body has to follow ---------------- */
Object.assign(X[1], {
  12: go(1, 12, { hy: -.5, hx: .02, sx: .02, sy: -.25, cx: 0, cy: -.62, axR: -1.35, azR: -.85, eR: -.55, wxR: 1.1, ...TUCK, two: 1 }, { hy: .05, cy: .05, sy: .05, cz: .14, axR: -1.4, azR: -.1, eR: -.06, wxR: 1.35, ...SPLIT }, { hy: .55, sy: .28, cy: .62, hz: -.16, axR: -1.2, azR: .62, eR: -.15 }, null, air()),
  // whirled flat above the head, rising with it
  13: go(1, 13, { hY: -.05, hx: .08, cx: .1, axR: -2.2, azR: -.2, eR: -1.4, wxR: .3, ...TUCK, two: 1 }, { hx: -.04, sx: -.1, cx: -.2, axR: -2.95, azR: -.05, eR: -.18, wxR: 0, wzR: 1.35, two: .6, ...HANG }, { wzR: 1.5, eR: -.1 }, null, air({ spin: [[0, 0], [.1, .4], [.45, 5], [.9, TAU * 1.9], [1.05, TAU * 2], [2, TAU * 2]] })),
  // the headsman: everything folded behind the blade on its way down
  14: go(1, 14, { hx: -.25, sx: -.2, cx: -.38, axR: -3.0, azR: .1, eR: -1.5, wxR: -.5, txR: .5, kR: 1.8, txL: .3, kL: 1.7, two: 1 }, { hx: .38, sx: .4, cx: .42, axR: -.85, azR: .16, eR: -.06, wxR: 1.2, txR: -.6, kR: 1.2, txL: -.75, kL: 1.3 }, { hx: .46, sx: .46, axR: -.55, wxR: 1.3 }, null, air({ end: 1.7 })),
  // the haft, shoved out crosswise
  15: go(1, 15, { hY: -.34, hZ: -.08, hx: .1, sx: .1, cx: .06, cy: -.1, axR: -.75, azR: -.2, eR: -1.9, wxR: .1, wzR: 1.35, two: 1 }, { hY: -.36, hZ: .20, hx: .22, sx: .18, cx: .16, axR: -1.30, eR: -.12, wxR: .05, wzR: 1.35 }, { hZ: .15, eR: -.4 }, [LOW, LUNGE]),
  // reaping: a hand's breadth above the ground from right to left
  16: go(1, 16, { hY: -.36, hZ: -.04, hy: -.6, hx: .2, sx: .2, sy: -.3, cx: .16, cy: -.65, axR: -.35, azR: -.9, eR: -.4, wxR: 1.3, two: .8 }, { hY: -.46, hZ: .16, hy: .05, sy: 0, cx: .28, cy: 0, axR: -.85, azR: -.1, eR: -.05, wxR: 1.35, two: 1 }, { hy: .6, sy: .3, cy: .6, axR: -.72, azR: .7, eR: -.15 }, [LOW, LUNGE]),
  // dragged up out of the earth until it hangs behind the shoulder
  17: go(1, 17, { hY: -.46, hZ: -.04, hy: -.3, hx: .34, sx: .32, cx: .3, cy: -.3, axR: .15, azR: -.2, eR: -.12, wxR: 1.3, two: 1 }, { hY: -.12, hZ: .10, hy: .05, hx: 0, sx: -.02, cx: -.08, cy: 0, axR: -1.75, azR: .05, eR: -.04, wxR: 1.25 }, { hY: .07, hx: -.16, sx: -.24, cx: -.42, axR: -3.05, eR: -.7, wxR: .3 }, [SQUAT, TOES]),
  // the head driven into the ground between your own feet
  18: go(1, 18, { hY: -.22, hx: -.05, sx: -.14, cx: -.3, axR: -2.95, azR: .1, eR: -1.1, wxR: -.2, two: 1 }, { hY: -.54, hZ: -.04, hx: .42, sx: .42, cx: .42, axR: -1.02, azR: .16, eR: -.2, wxR: .9 }, { hY: -.57, hx: .46 }, [SQUAT, SQUAT]),
  // the second jump: the axe is swung low and its weight hauls you round and up
  19: film(.52, 1.15, [[0, { hY: -.04, hx: .2, sx: .2, cx: .1, cy: -.3, axR: -.3, azR: -.5, eR: -.3, wxR: 1.2, two: 1, ...HANG }], [.25, { hx: .05, cy: .1, axR: -1.2, azR: -.2, eR: -.15, wxR: 1.3, ...TUCK }], [.7, { sx: -.05, cx: -.15, axR: -2.2, azR: 0, eR: -.4, wxR: .8 }], [1.1, { cx: -.1, axR: -1.6, eR: -1, ...HANG }]], { air: true, spin: [[0, 0], [.15, .5], [.8, 5.9], [.98, TAU], [2, TAU]] }),
});

/* ---------------- chain scythe: the hand leads, the blade arrives from somewhere else ---------------- */
Object.assign(X[2], {
  // a dart thrown flat out and down
  12: go(2, 12, { hy: -.5, sx: -.1, cx: -.2, cy: -.6, axR: -2.7, azR: -.6, eR: -1.1, wxR: .1, axL: -1.5, azL: .2, eL: -.1, ...TUCK }, { hy: .3, hx: .2, sx: .18, cx: .2, cy: .5, axR: -1.35, azR: .1, eR: -.03, wxR: 1.2, axL: .6, azL: .8, eL: -.5, ...SPLIT }, { axR: -1.0, eR: -.5, cy: .2, axL: -.4 }, null, air({ fly: [[.18, -.3, 1.8, .3, 0, 0], [.28, -.2, 1.5, 2.4, 0, 1], [.46, 0, .5, 5.8, 0, 1], [.62, .4, .6, 5.2, .7, 1], [.92, -.2, 1.1, .9, 3, .8], [1.05, -.4, 1.1, .4, 5, 0]] })),
  // twirled into a ring above
  13: go(2, 13, { hx: .08, cx: .05, axR: -2.0, azR: -.6, eR: -1.0, axL: -.6, azL: .9, eL: -.6, ...TUCK }, { hx: -.08, sx: -.12, cx: -.28, axR: -3.0, azR: -.05, eR: -.1, wxR: .2, axL: -.2, azL: 1.2, ...HANG }, { hz: .08, axR: -2.9 }, null, air({ spin: [[0, 0], [.2, -.3], [.9, -2.6], [1.3, 0], [2, 0]], ring: 1.9, fly: [[.06, 0, 2.4, 0, 0, 0], [.2, 0, 3.0, 0, 0, 1], [.8, 0, 3.3, 0, 0, 1], [1.0, 0, 2.4, 0, 0, 0]] })),
  // let fall to its full length and swung beneath you like a bell
  14: go(2, 14, { hx: .1, sx: .1, cy: -.3, axR: -1.7, azR: -.9, eR: -.8, axL: -1.0, azL: .9, ...TUCK }, { hx: .28, sx: .22, cx: .26, cy: .1, axR: -.45, azR: -.1, eR: -.05, wxR: 1.2, axL: -1.6, azL: 1.1, eL: -.3, txR: -1.2, kR: 1.6, txL: -1.5, kL: 1.4 }, { hz: -.1, azR: .35 }, null, air({ end: 1.6, fly: [[.08, -.8, .9, .2, -1, 0], [.24, -2.5, -.2, .5, -1, 1], [.46, 0, -1.7, .8, 0, 1], [.72, 2.5, -.2, .5, 1, 1], [.98, .4, .9, .3, 3, .5], [1.08, -.3, 1, .3, 4, 0]] })),
  // no throw: the sickle hooked quickly at the ankle
  15: go(2, 15, { hY: -.38, hy: -.4, hx: .2, sx: .16, cx: .1, cy: -.5, axR: -.6, azR: -1.2, eR: -.9, wxR: .7, axL: -.9, azL: .4 }, { hY: -.44, hZ: .14, hy: .15, cx: .22, cy: .3, axR: -.95, azR: .05, eR: -.05, wxR: 1.3, axL: .3, azL: .9 }, { hy: .3, cy: .5, azR: .5, eR: -.7 }, [LOW, LUNGE]),
  // sent skipping along the ground, then snatched back
  16: go(2, 16, { hY: -.36, hZ: -.08, hy: -.55, hx: .2, sx: .1, cx: .06, cy: -.6, axR: .7, azR: -.7, eR: -.3, wxR: .8, axL: -1.2, azL: .2, eL: -.3 }, { hY: -.46, hZ: .18, hy: .3, hx: .3, sx: .22, cx: .2, cy: .5, axR: -.95, azR: .05, eR: -.03, wxR: 1.3, axL: .6, azL: .5 }, { hZ: -.06, hy: -.4, hx: .02, cx: -.1, cy: -.45, axR: -.2, azR: -.6, eR: -1.5 }, [LOW, LUNGE], { fly: [[.16, -.5, .4, -.4, 0, 0], [.28, -.4, .16, 2.2, 0, 1], [.46, 0, .14, 6.0, 0, 1], [.58, .2, .14, 6.2, .3, 1], [.9, -.2, .3, 1.2, .3, 1], [1.03, -.4, .8, .4, .8, 0]] }),
  // a corkscrew climbing round you
  17: go(2, 17, { hY: -.46, hx: .24, sx: .2, cx: .18, cy: -.4, axR: -.3, azR: -1.0, eR: -.5, wxR: 1, axL: -.4, azL: 1 }, { hY: -.16, hx: 0, sx: -.06, cx: -.15, cy: .1, axR: -1.8, azR: -.7, eR: -.05, wxR: 1.1, axL: .1, azL: 1.2 }, { hY: .05, sx: -.14, cx: -.32, axR: -3.0, azR: -.1 }, [SQUAT, TOES], { spin: once(1), ring: 2.3, fly: [[.08, 0, .3, 0, 0, 0], [.2, 0, .3, 0, 0, 1], [.45, 0, 1.6, 0, 0, 1], [.8, 0, 3.7, 0, 0, 1], [1.02, 0, 2.2, 0, 0, 0]] }),
  // the whole length laid out at ankle height, one hand on the ground
  18: go(2, 18, { hY: -.44, hy: -.3, hx: .28, sx: .2, cx: .2, cy: -.4, axR: -.7, azR: -1.2, eR: -.6, wxR: 1.1, axL: -.9, azL: .3, eL: -.2 }, { hY: -.54, hx: .42, sx: .3, cx: .22, cy: 0, axR: -.75, azR: -1.1, eR: -.04, wxR: 1.3, axL: -1.35, azL: .25, eL: -.05, wxL: -.9, gL: 0 }, { cy: .2 }, [SQUAT, SQUAT], { spin: once(-1), ring: -3.9, fly: [[.08, 0, .3, 0, 0, 0], [.2, 0, .16, 0, 0, 1], [.85, 0, .16, 0, 0, 1], [1.05, 0, .8, 0, 0, 0]] }),
  // the second jump: flung over backwards off the chain's own swing
  19: film(.44, 1.15, [[0, { hx: -.1, cx: -.2, axR: -2.4, azR: -.5, eR: -.3, axL: -.4, azL: 1, eL: -.4, ...HANG }], [.3, { cx: .2, sx: .2, axR: -.6, azR: -.9, eR: -.7, ...TUCK }], [.8, { cx: .1 }], [1.1, { sx: 0, cx: 0, axR: -.4, azR: -1.1, ...SPLIT }]], { air: true, flip: [[0, 0], [.15, -.6], [.8, -5.9], [.95, -TAU], [2, -TAU]] }),
});

/* ---------------- storm magic: the hands draw it and the body only makes room ---------------- */
Object.assign(X[3], {
  // a spear of light, thrown overarm
  12: go(3, 12, { hy: -.5, hx: -.12, sx: -.14, cx: -.3, cy: -.6, axR: -2.6, azR: -.6, eR: -1.5, wxR: -.2, gR: 1.5, axL: -1.5, azL: .05, eL: -.05, ...POINT }, { hy: .35, hx: .22, sx: .2, cx: .22, cy: .55, axR: -1.45, azR: .15, eR: -.03, wxR: .2, gR: -.1, axL: .7, azL: .7, eL: -.8, ...SPLIT }, { axR: -.7, azR: .5 }, null, air()),
  // both hands thrown open to the sky
  13: go(3, 13, { hx: .15, sx: .2, cx: .28, axR: -.8, azR: .4, eR: -1.9, gR: 1.4, axL: -.8, azL: -.4, eL: -1.9, gL: 1.4, ...TUCK }, { hx: -.12, sx: -.16, cx: -.36, axR: -3.0, azR: -.15, eR: -.03, wxR: -.9, gR: -.1, axL: -3.0, azL: .15, eL: -.03, wxL: -.9, gL: -.1, txR: .2, kR: .1, fR: 1, txL: .05, kL: .15, fL: 1 }, { azR: -.9, azL: .9 }, null, air()),
  // standing on the blast: palms straight down
  14: go(3, 14, { sx: -.05, cx: -.1, axR: -1.5, azR: .3, eR: -1.9, axL: -1.5, azL: -.3, eL: -1.9, ...TUCK }, { hY: .06, hx: .02, sx: .08, cx: .12, axR: -.12, azR: -.22, eR: -.02, wxR: -1.35, gR: -.1, axL: -.12, azL: .22, eL: -.02, wxL: -1.35, gL: -.1, txR: -.9, kR: 1.6, txL: -1.1, kL: 1.7 }, { azR: -.6, azL: .6 }, null, air({ end: 1.7 })),
  // a flick of two fingers from the knee
  15: go(3, 15, { hY: -.34, hy: .3, hx: .1, cy: .4, axL: -.7, azL: -.6, eL: -1.9, gL: 1.2, axR: .3, azR: -.6, eR: -.8 }, { hY: -.38, hZ: .10, hy: -.2, hx: .16, cx: .1, cy: -.4, axL: -1.1, azL: .1, eL: -.04, wxL: -.5, gL: .2 }, { azL: .45, eL: -.3 }, [LOW, LOW]),
  // a palm pushed along the ground, and the ground carries it
  16: go(3, 16, { hY: -.40, hZ: -.08, hy: -.5, hx: .2, cx: .1, cy: -.5, axR: .6, azR: -.4, eR: -.9, wxR: -.6, axL: -1.1, azL: .3 }, { hY: -.50, hZ: .16, hy: .25, hx: .36, sx: .24, cx: .2, cy: .4, axR: -.80, azR: .05, eR: -.03, wxR: -1.2, gR: -.1, axL: .7, azL: .8 }, { azR: .4 }, [LOW, LUNGE]),
  // water lifted in two hands, until it stops being water
  17: go(3, 17, { hY: -.50, hx: .3, sx: .24, cx: .24, axR: -.5, azR: -.2, eR: -.3, wxR: .9, gR: .5, axL: -.5, azL: .2, eL: -.3, wxL: .9, gL: .5 }, { hY: -.12, hx: 0, sx: -.05, cx: -.12, axR: -1.9, eR: -.12, wxR: .6, axL: -1.9, eL: -.12, wxL: .6 }, { hY: .06, sx: -.14, cx: -.34, axR: -2.95, azR: -.35, axL: -2.95, azL: .35 }, [SQUAT, TOES]),
  // both palms to the earth
  18: go(3, 18, { hY: -.30, hx: -.02, cx: -.15, axR: -2.3, azR: -.2, eR: -.9, axL: -2.3, azL: .2, eL: -.9 }, { hY: -.56, hx: .5, sx: .38, cx: .34, axR: -1.15, azR: -.05, eR: -.06, wxR: -1.1, gR: -.1, axL: -1.15, azL: .05, eL: -.06, wxL: -1.1, gL: -.1 }, { hY: -.57 }, [SQUAT, SQUAT]),
  // the second jump: one light step on nothing at all
  19: film(.5, 1.15, [[0, { hY: -.10, hx: .1, sx: .1, cx: .12, axR: -1.0, azR: -.3, eR: -1.2, axL: -1.0, azL: .3, eL: -1.2, ...TUCK }], [.28, { hY: .06, hx: -.06, sx: -.12, cx: -.22, axR: .35, azR: -.5, eR: -.05, wxR: -1.1, axL: .35, azL: .5, eL: -.05, wxL: -1.1, ...POINT }], [.7, { azR: -1.1, azL: 1.1, axR: -.2, axL: -.2 }], [1.1, { hY: 0, cx: -.1, ...HANG }]], { air: true }),
});
/* ---------------- twin fangs: two small questions where another would shout one answer ---------------- */
const STAB = [[-.17, .04, -.36, .5, .45], [.13, 0, .34, 0, .1]];
Object.assign(FANGS.films, {
  0: go(4, 0, { hy: -.5, cy: -.5, sy: -.1, axR: -.7, azR: -1.2, eR: -1.0, wxR: .6 }, { hY: -.18, hZ: .10, hy: .15, sy: .1, cy: .35, axR: -1.3, azR: .2, eR: -.12, wxR: 1.1, axL: -.3, azL: .6, eL: -1.5 }, { cy: .5, azR: .6, eR: -.5 }, [READY, STAB]),
  1: go(4, 1, { hy: .3, cy: .5, sy: .1, axL: -.7, azL: 1.2, eL: -1.0, wxL: .6, axR: -.4, azR: .1, eR: -1.4 }, { hY: -.18, hZ: .12, hy: -.35, sy: -.1, cy: -.4, axL: -1.3, azL: -.2, eL: -.12, wxL: 1.1, axR: .1, azR: -.6 }, { cy: -.55, azL: -.6, eL: -.5 }, [READY, STAB]),
  // both at once, crossed and torn open
  2: go(4, 2, { hY: -.2, hx: .1, cx: .24, cy: 0, axR: -1.2, azR: .75, eR: -1.3, axL: -1.2, azL: -.75, eL: -1.3, wxR: .4, wxL: .4 }, { hY: -.16, hZ: .16, hy: 0, hx: .05, sx: 0, cx: -.12, axR: -1.4, azR: -.75, eR: -.06, wxR: 1.1, axL: -1.4, azL: .75, eL: -.06, wxL: 1.1 }, { cx: -.2, azR: -1.3, azL: 1.3 }, [READY, LUNGE]),
  3: film(.5, 1.9, [[0, { hY: -.40, hx: .4, sx: .3, cx: .26, axR: -.9, azR: -.15, eR: -.1, wxR: 1.1, axL: -.9, azL: .15, eL: -.1, wxL: 1.1 }, SQUAT], [.2, { hY: -.50, hx: .48 }, SQUAT], [.7, { hY: -.46, hx: .4 }, SQUAT], [1.2, { hY: -.24, hx: .2, sx: .16, cx: .12, axR: -.5, azR: -.4, eR: -1, axL: -.8, azL: .3, eL: -1 }, READY], [1.85, home(4), READY]]),
  // the heavy: past them before they have finished blinking, both edges trailing
  4: go(4, 4, { hY: -.28, hx: .3, sx: .24, cx: .2, axR: .8, azR: -.7, eR: -.6, axL: .8, azL: .7, eL: -.6 }, { hY: -.30, hZ: .22, hx: .24, sx: .14, cx: .05, axR: -1.35, azR: .55, eR: -.05, wxR: 1.2, axL: -1.35, azL: -.55, eL: -.05, wxL: 1.2 }, { cx: -.05, axR: -.6, azR: -1.3, axL: -.6, azL: 1.3 }, [LOW, LUNGE]),
  5: go(4, 5, { hY: -.26, hx: .34, sx: .2, cx: .1, axR: .9, azR: -.4, eR: -.3, axL: .9, azL: .4, eL: -.3 }, { hY: -.32, hZ: .2, hx: .30, hy: .2, axR: -1.5, azR: .05, eR: -.03, wxR: .9, axL: -1.2, azL: .3, eL: -.3, wxL: .9 }, { hy: -.2, axL: -1.5, azL: -.05, eL: -.03, axR: -.8, eR: -.8 }, [LOW, LUNGE]),
  6: go(4, 6, { hY: -.34, hx: .24, sx: .2, cx: .2, axR: .1, azR: -.2, eR: -.5, wxR: 1.2, axL: .1, azL: .2, eL: -.5, wxL: 1.2 }, { hY: .02, hx: -.06, sx: -.1, cx: -.22, axR: -2.2, azR: -.1, eR: -.05, wxR: 1.0, axL: -1.6, azL: .1, eL: -.3 }, { axR: -2.95, azR: -.4, axL: -2.95, azL: .4, eL: -.05 }, [SQUAT, TOES], { spin: once(-1) }),
  // a wheel of edges, arms out like a seed falling
  7: go(4, 7, { cx: .1, axR: -1.2, azR: -.4, eR: -1.2, axL: -1.2, azL: .4, eL: -1.2, ...TUCK }, { cx: 0, axR: -.9, azR: -1.35, eR: -.05, wxR: 1.2, axL: -.9, azL: 1.35, eL: -.05, wxL: 1.2, ...HANG }, {}, null, air({ spin: [[0, 0], [.1, .8], [.95, TAU * 2 - .4], [1.15, TAU * 2], [2, TAU * 2]] })),
});
Object.assign(X[4], {
  // a drill: laid out flat behind both points
  12: go(4, 12, { hx: .1, cx: -.1, axR: .5, azR: -.4, eR: -.9, axL: .5, azL: .4, eL: -.9, ...TUCK }, { hx: .85, sx: .15, cx: .05, axR: -2.2, azR: .1, eR: -.03, wxR: .3, axL: -2.2, azL: -.1, eL: -.03, wxL: .3, txR: .35, kR: .2, fR: 1, txL: .2, kL: .3, fL: 1 }, { hx: .6 }, null, air()),
  // scissors snapped shut overhead
  13: go(4, 13, { cx: .1, axR: -1.6, azR: -1.2, eR: -.5, axL: -1.6, azL: 1.2, eL: -.5, ...TUCK }, { cx: -.3, sx: -.1, axR: -2.95, azR: .35, eR: -.08, wxR: .5, axL: -2.95, azL: -.35, eL: -.08, wxL: .5, ...POINT }, { azR: .5, azL: -.5 }, null, air()),
  // running down the air on their shoulders: two stabs under the heels, forward roll
  14: go(4, 14, { hx: .2, cx: .2, axR: -2, azR: -.2, eR: -1.4, axL: -2, azL: .2, eL: -1.4, ...TUCK }, { hx: .3, sx: .25, cx: .3, axR: -.5, azR: -.1, eR: -.03, wxR: 1.2, axL: -.5, azL: .1, eL: -.03, wxL: 1.2, txR: -1.3, kR: 2, txL: -1.3, kL: 2 }, { axR: -.3, axL: -.3 }, null, air({ flip: once(1) })),
  15: go(4, 15, { hY: -.40, hy: .2, cy: .3, axL: -.2, azL: .5, eL: -1.7, wxL: .6 }, { hY: -.42, hZ: .1, hy: -.3, cy: -.4, axL: -1.2, azL: 0, eL: -.04, wxL: .9 }, { eL: -.9 }, [LOW, STAB]),
  // a dive onto the hands, both points first, and up again
  16: go(4, 16, { hY: -.44, hZ: -.12, hx: .3, axR: .3, azR: -.4, eR: -1, axL: .3, azL: .4, eL: -1 }, { hY: -.50, hZ: .22, hx: .62, sx: .2, cx: .1, axR: -1.9, azR: .12, eR: -.03, wxR: .5, axL: -1.9, azL: -.12, eL: -.03, wxL: .5 }, { azR: -.9, azL: .9 }, [LOW, LUNGE]),
  // up off the heel, one blade after the other
  17: go(4, 17, { hY: -.48, hx: .3, cx: .2, cy: -.4, axR: 0, azR: -.3, eR: -.4, wxR: 1.2, axL: .2, azL: .3, eL: -.4, wxL: 1.2 }, { hY: -.10, hx: -.04, cx: -.16, cy: .35, axR: -2.6, azR: 0, eR: -.05, wxR: .8, axL: -.7, azL: .3, eL: -.4 }, { hY: .07, cx: -.3, cy: -.35, axL: -2.9, azL: 0, eL: -.05, wxL: .8, axR: -2.2, azR: -.9 }, [SQUAT, TOES]),
  // spun flat with both arms wide, a mower's blade at the ankles
  18: go(4, 18, { hY: -.46, hx: .2, cy: .4, axR: -.8, azR: .4, eR: -1, axL: -.8, azL: -.4, eL: -1 }, { hY: -.52, hx: .22, cy: 0, axR: -.6, azR: -1.25, eR: -.04, wxR: 1.4, axL: -.6, azL: 1.25, eL: -.04, wxL: 1.4 }, {}, [SQUAT, SQUAT], { spin: [[0, 0], [.14, -.6], [.7, -9.6], [.95, -TAU * 2], [2, -TAU * 2]] }),
  19: film(.36, 1.15, [[0, { hx: .1, cx: .1, axR: -.4, azR: -.8, eR: -.8, axL: -.4, azL: .8, eL: -.8, ...HANG }], [.25, { cx: .3, axR: -1.4, azR: .5, eR: -1.8, axL: -1.4, azL: -.5, eL: -1.8, ...TUCK }], [.75, { cx: .2 }], [1.1, { cx: 0, axR: .4, azR: -.9, eR: -.3, axL: .4, azL: .9, eL: -.3, ...SPLIT }]], { air: true, spin: [[0, 0], [.15, -.8], [.8, -5.9], [.95, -TAU], [2, -TAU]], flip: [[0, 0], [.2, .3], [.5, .7], [.95, 0], [2, 0]] }),
});
/* Leaving something behind: each lays it in its own way. */
X[0][8] = go(0, 8, { hY: -.30, hx: .1, cx: -.05, axR: -2.3, azR: .15, eR: -1.1, wxR: .7, axL: -2.2, azL: -.2, eL: -1.2 }, { hY: -.46, hx: .30, sx: .24, cx: .2, axR: -.85, azR: .2, eR: -.3, wxR: 1.0, axL: -.85, azL: -.2, eL: -.4, gL: 1.8 }, {}, [LOW, LOW]);
X[1][8] = go(1, 8, { hY: -.2, hx: -.1, cx: -.3, axR: -2.8, azR: -.2, eR: -.9, two: 1 }, { hY: -.48, hZ: .16, hx: .36, sx: .3, cx: .3, axR: -1.05, azR: .1, eR: -.05, wxR: 1.15 }, { hY: -.50 }, [LOW, LUNGE]);
X[2][8] = go(2, 8, { hY: -.36, hy: -.4, cy: -.4, axL: -.3, azL: .7, eL: -1.4 }, { hY: -.46, hZ: .1, hy: .3, hx: .3, cy: .3, axL: -1.15, azL: .1, eL: -.05, wxL: -.6, gL: 0 }, { azL: .7 }, [LOW, LUNGE]);
X[3][8] = go(3, 8, { hY: -.34, hy: .2, cy: .3, axR: -1.6, azR: .5, eR: -1.2, axL: .2, azL: .5 }, { hY: -.46, hZ: .08, hx: .26, cy: -.1, axR: -1.05, azR: -.3, eR: -.1, wxR: -.8, gR: .3 }, { azR: -1.0, hy: -.3 }, [LOW, LOW]);
X[4][8] = go(4, 8, { hY: -.46, hx: .2, cy: .3, axL: -.9, azL: -.3, eL: -1.7 }, { hY: -.52, hx: .4, sx: .24, cx: .2, cy: -.1, axL: -.95, azL: .1, eL: -.08, wxL: .6, axR: .5, azR: -.8 }, { cy: -.4 }, [SQUAT, SQUAT]);
// The three newest fight with the animators' moves (trio.js). These drawn ones only stand in until those have loaded, and cover the second jump and laying something down.
STANCES.forEach((s, i) => { SETS[5 + i] = s; const from = [4, 1, 3][i]; s.films = SETS[from].films; X[5 + i] = { ...X[from] }; });
X[5][8] = go(5, 8, { hY: -.10, hx: -.1, cx: -.2, cy: -.4, axR: -2.7, azR: -.1, eR: -1.2, axL: -.6, azL: .4, eL: -1.2 }, { hY: -.52, hx: .42, sx: .3, cx: .26, cy: .2, axR: -1.0, azR: .05, eR: -.05, axL: .6, azL: .8, eL: -.6 }, {}, [SQUAT, LOW]);
X[6][8] = go(6, 8, { hY: -.3, hy: -.3, cy: -.3, axR: -1.8, azR: -.5, eR: -.9, wxR: .4 }, { hY: -.46, hy: .4, hx: .3, cx: .2, cy: .4, axR: -.9, azR: .3, eR: -.2, wxR: 1.3 }, { cy: .6 }, [LOW, LUNGE]);
X[7][8] = go(7, 8, { hY: -.3, hy: -.6, cy: -.3, axR: -1.2, azR: -.8, eR: -1.9, axL: -1.1, azL: .3, eL: -.1 }, { hY: -.42, hx: .24, cx: .2, axR: -.6, azR: -1.2, eR: -1.2, axL: -.75, azL: .3, eL: -.05 }, {}, [LOW, LOW]);
export const MORE = X;

/** How each style sits in a crouch. */
export const CROUCH = [
  { hY: -.36, hx: .16, hy: -.30, sx: .12, cx: .10, cy: .06, axR: -.55, azR: -.45, eR: -1.0, wxR: .5, axL: -.65, azL: .25, eL: -.9, gL: .8 },
  { hY: -.34, hx: .20, hy: -.30, sx: .16, cx: .14, cy: -.12, axR: -.62, azR: .10, eR: -.8, wxR: .7, axL: -.8, azL: -.2, eL: -.7, two: 1 },
  { hY: -.42, hx: .26, hy: -.55, sx: .14, cx: .08, cy: -.1, axR: -.1, azR: -.85, eR: -.6, wxR: .3, axL: -1.25, azL: .15, eL: -.45 },
  { hY: -.32, hx: .10, hy: -.35, sx: .06, cx: .04, cy: -.1, axR: -.9, azR: -.5, eR: -1.1, wxR: -.8, axL: -1.25, azL: .15, eL: -.55, wxL: -.7 },
  { hY: -.44, hx: .30, hy: -.45, sx: .16, cx: .12, cy: -.05, axR: .2, azR: -.6, eR: -.7, wxR: .5, axL: -1.0, azL: .2, eL: -.9, wxL: .5 },
  { hY: -.42, hx: .24, hy: -.35, sx: .20, cx: .14, cy: -.05, axR: -.9, azR: .15, eR: -2.05, axL: -1.1, azL: -.15, eL: -1.8 },
  { hY: -.38, hx: .22, hy: -.6, sx: .14, cx: .12, cy: -.15, axR: -.05, azR: -.35, eR: -1.2, wxR: 1.0, axL: -.95, azL: -.05, eL: -.6, two: 1 },
  { hY: -.38, hx: .14, hy: -.7, sx: .08, cx: .06, cy: -.2, axR: -.7, azR: -.5, eR: -1.5, axL: -1.0, azL: .2, eL: -.4 }];
export const CROUCHED = [[-.19, .03, -.26, .5, .4], [.15, 0, .24, 0, .2]];
/** And how each lets a blow go past without leaving the spot. */
export const ASIDE = [
  { hY: -.10, hX: .16, hy: .75, hz: -.16, sx: -.04, sz: -.18, cx: -.10, cz: -.12, cy: .3, axR: -.4, azR: -.6, eR: -.8, axL: .3, azL: .6, eL: -.8 },
  { hY: -.30, hZ: -.14, hx: -.20, sx: -.16, cx: -.26, axR: -1.5, eR: -1.2, wxR: .2, two: 1 },
  { hY: -.40, hX: -.14, hy: -.9, hx: .3, hz: .16, sx: .2, cx: .2, cy: -.3, axR: .5, azR: -.7, eR: -.4, axL: -1.6, azL: .9, eL: -.2 },
  { hY: .02, hZ: -.12, hx: -.14, hy: .3, sx: -.12, cx: -.22, cz: .12, axR: -.5, azR: -1.2, eR: -.2, axL: -.5, azL: 1.2, eL: -.2, wxR: -.6, wxL: -.6 },
  { hY: -.36, hX: .10, hy: .5, hx: -.12, hz: -.2, sx: -.2, cx: -.3, cz: -.2, axR: .3, azR: -1.1, eR: -.4, axL: -.3, azL: 1.2, eL: -.4 },
  { hY: -.34, hX: -.12, hy: .3, hx: .3, hz: .2, sx: .24, cx: .2, cz: .2, axR: -1.2, azR: .2, eR: -2.1, axL: -1.2, azL: -.2, eL: -2.1 },
  { hY: -.12, hX: .14, hy: -.9, sx: -.08, cx: -.12, cz: -.12, axR: -1.2, azR: -.2, eR: -.9, wxR: .3, two: 1 },
  { hY: -.20, hX: -.14, hZ: -.08, hy: .6, sx: -.1, cx: -.2, cz: .16, axR: -.3, azR: -.9, eR: -.7, axL: -.5, azL: .9, eL: -.5 }];
