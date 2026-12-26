// The other ways to fight: their weapons, how each is carried, and a whole set of moves for each. The sword's own moves live in motion.js.
import * as T from 'three';
import { Build, pbr, SPH, CYL, LATHE, mat4 } from './gfx.js';
import { gear } from './trio.js';
const PI = Math.PI;
/** Marks are [time, pose, feet]. Extra tracks: spin (turning round), flip (heels over head), fly (where the thrown scythe is: [time, x, y, z, turn, how far out of the hand]). */
export const film = (T, end, marks, more = {}) => { const tr = {}, feet = [[], []]; for (const [u, o, f] of marks) { for (const k in o) (tr[k] ||= []).push([u, o[k]]); if (f) f.forEach((v, i) => feet[i].push([u, v])); } return { T, end, tr, feet, ...more }; };
const READY = [[-.17, 0, -.22, .12, .4], [.13, 0, .20, 0, .13]], BACK = [[-.19, 0, -.34, .08, .55], [.13, .04, .12, -.15, .13]], STEP = [[-.18, .04, -.40, .5, .5], [.13, 0, .38, 0, .13]], DEEP = [[-.19, .06, -.52, .75, .5], [.14, 0, .48, 0, .14]], WIDE = [[-.27, 0, -.12, 0, .5], [.27, 0, .10, 0, .5]];
const turnAround = [[0, 0], [.15, .5], [.62, 5.4], [.85, PI * 2], [2, PI * 2]];

/* ---------------- the axe: both hands, the whole back, and a long time to come round ---------------- */
const AXE = {
  idle: { hY: -.10, hy: -.30, hx: .05, sx: .10, cx: .08, cy: -.12, nx: -.16, ny: .36, axR: -.52, ayR: 0, azR: .10, eR: -.95, wxR: .55, wzR: 0, gR: 1.8, axL: -.7, azL: -.2, eL: -.7, gL: 1.8, two: 1 },
  run: { cy: -.18, sx: .20, axR: -.55, ayR: 0, azR: -.30, eR: -1.95, wxR: -.75, wzR: 0, axL: -1.0, azL: -.2, eL: -1.2, gR: 1.8, gL: 1.8, two: 1 }, sway: .10,
  guard: { hY: -.13, hy: -.12, hx: .05, sx: .10, cx: .06, cy: -.05, nx: -.10, ny: .14, axR: -1.42, ayR: 0, azR: -.20, eR: -.95, wxR: .1, wyR: 0, wzR: 1.35, gR: 1.8, axL: -1.42, azL: .1, eL: -.8, gL: 1.8, two: 1 },
  wound: l => ({ hY: -.12 - l * .06, hX: -.02, hZ: -.05, hy: -.34 - l * .1, hx: -.02, sx: -.10 - l * .06, sy: -.1, cx: -.24 - l * .08, cy: -.26, cz: .05, nx: .16, ny: .58, axR: -2.75 - l * .12, ayR: 0, azR: .06, eR: -1.25 - l * .15, wxR: -.35, wzR: 0, gR: 1.8, axL: -2.6, azL: -.3, eL: -1.2, wxL: 0, gL: 1.8, two: 1 }),
  dive: { hx: .02, sx: -.16, cx: -.30, axR: -2.95, axL: -2.95, azR: .22, azL: -.22, eR: -1.15, eL: -1.15, wxR: -.3, two: 1 },
  pry: { hy: .2, cy: .5, cx: -.06, axR: -1.5, azR: -.7, eR: -.35, wxR: .5, wzR: .9, axL: -1.4, azL: -.2, eL: -.4, two: 1 },
  films: {
    // over the right shoulder and down across the body, dragging the hips after it
    0: film(.56, 1.75, [
      [0, { hY: -.09, hZ: -.02, hy: -.42, hx: .02, sx: -.02, sy: -.16, cx: -.10, cy: -.36, cz: .10, axR: -2.05, azR: -.75, eR: -1.25, wxR: -.1, two: 1 }, READY],
      [.24, { hY: -.11, hZ: -.06, hy: -.62, sy: -.24, cx: -.20, cy: -.58, axR: -2.55, azR: -.80, eR: -1.45, wxR: -.35 }, BACK],
      [.46, { hY: -.20, hZ: .12, hy: .08, hx: .14, sx: .16, sy: .06, cx: .20, cy: .10, cz: -.06, axR: -1.45, azR: -.05, eR: -.20, wxR: 1.05 }, STEP],
      [.66, { hY: -.24, hZ: .16, hy: .48, hx: .18, sx: .24, sy: .22, cx: .28, cy: .46, cz: -.12, axR: -.80, azR: .52, eR: -.22, wxR: 1.35 }, STEP],
      [1.05, { hY: -.20, hZ: .12, hy: .55, cy: .52, axR: -.62, azR: .60, eR: -.40, wxR: 1.15 }, STEP],
      [1.7, { hY: -.10, hZ: 0, hy: -.1, hx: .05, sx: .1, sy: 0, cx: .08, cy: 0, cz: 0, axR: -.55, azR: .12, eR: -.95, wxR: .55 }, READY]]),
    // the weight comes back the other way, flat and wide at the waist
    1: film(.6, 1.75, [
      [0, { hY: -.18, hZ: .06, hy: .50, hx: .14, sx: .16, sy: .2, cx: .16, cy: .46, axR: -.72, azR: .62, eR: -.50, wxR: 1.1, two: 1 }, READY],
      [.24, { hY: -.20, hy: .66, sy: .3, cy: .64, axR: -.80, azR: .74, eR: -.70, wxR: .9 }, [[-.17, .02, -.20, .3, .4], [.15, 0, .16, 0, .3]]],
      [.46, { hY: -.23, hZ: .08, hy: .02, hx: .12, sx: .12, sy: 0, cx: .10, cy: 0, cz: .08, axR: -1.18, azR: .10, eR: -.22, wxR: 1.3 }, [[-.18, .02, .26, 0, .3], [.17, .03, -.24, .4, .5]]],
      [.68, { hY: -.22, hZ: .06, hy: -.58, sy: -.24, cy: -.56, cz: .12, axR: -1.08, azR: -.62, eR: -.22, wxR: 1.42, two: .8 }, [[-.18, 0, .30, 0, .2], [.17, .06, -.30, .6, .5]]],
      [1.05, { hY: -.18, hy: -.62, cy: -.6, axR: -.9, azR: -.70, eR: -.5, wxR: 1.1, two: 1 }, [[-.18, 0, .28, 0, .2], [.17, .04, -.28, .5, .5]]],
      [1.7, { hY: -.10, hZ: 0, hy: -.28, hx: .05, sx: .1, sy: 0, cx: .08, cy: -.1, cz: 0, axR: -.52, azR: .1, eR: -.95, wxR: .55 }, READY]]),
    // a full turn on the heel to gather weight, then straight down into the ground
    2: film(.9, 1.7, [
      [0, { hY: -.18, hZ: .02, hy: -.3, hx: .10, sx: .1, cx: .06, cy: -.2, cz: .08, axR: -1.15, azR: -.55, eR: -.30, wxR: 1.35, two: .8 }, WIDE],
      [.18, { hY: -.12, hy: -.2, sx: 0, cx: -.06, cy: -.1, axR: -1.75, azR: -.40, eR: -.35, wxR: 1.0 }, [[-.16, .02, -.1, .3, .4], [.14, .07, .05, .4, .1]]],
      [.33, { hY: .0, hZ: .02, hy: 0, hx: -.04, sx: -.14, cx: -.30, cy: 0, cz: 0, axR: -2.95, azR: .10, eR: -.75, wxR: -.15, two: 1 }, [[-.15, .07, -.18, .6, .3], [.13, .10, .12, .1, .1]]],
      [.47, { hY: -.30, hZ: .16, hx: .24, sx: .30, cx: .34, axR: -1.35, azR: .16, eR: -.12, wxR: 1.0 }, DEEP],
      [.56, { hY: -.36, hZ: .17, hx: .30, sx: .36, cx: .38, axR: -1.20, eR: -.10, wxR: 1.0 }, DEEP],
      [.95, { hY: -.34, hx: .28, sx: .33, cx: .34, axR: -1.17, eR: -.16, wxR: 1.0 }, DEEP],
      [1.65, { hY: -.11, hZ: 0, hx: .05, hy: -.28, sx: .1, cx: .08, cy: -.1, axR: -.52, azR: .1, eR: -.95, wxR: .55 }, READY]], { spin: [[0, 0], [.08, .5], [.33, PI * 2], [2, PI * 2]] }),
    // let go: up on the toes and through the ground
    4: film(.62, 1.9, [
      [0, { hY: -.05, hZ: -.03, hy: -.3, hx: -.06, sx: -.14, cx: -.34, cy: -.2, axR: -2.95, azR: .06, eR: -1.3, wxR: -.4, two: 1 }, BACK],
      [.22, { hY: .05, hZ: .04, hy: -.1, hx: -.05, sx: -.18, cx: -.38, cy: 0, axR: -3.1, eR: -.9, wxR: -.35 }, [[-.17, .09, -.26, .8, .4], [.13, .12, .20, .2, .1]]],
      [.45, { hY: -.36, hZ: .20, hy: .04, hx: .30, sx: .36, cx: .40, axR: -1.42, azR: .16, eR: -.10, wxR: 1.0 }, DEEP],
      [.54, { hY: -.42, hZ: .22, hx: .34, sx: .42, cx: .44, axR: -1.30, eR: -.08, wxR: .98 }, DEEP],
      [1.1, { hY: -.39, hZ: .20, hx: .32, sx: .38, cx: .38, axR: -1.24, eR: -.18, wxR: 1.0 }, DEEP],
      [1.85, { hY: -.11, hZ: 0, hy: -.28, hx: .05, sx: .1, cx: .08, cy: -.1, axR: -.52, azR: .1, eR: -.95, wxR: .55 }, READY]]),
    // rush: the axe trails behind, then the whole run goes into one rising sweep
    5: film(.62, 1.85, [
      [0, { hY: -.16, hZ: 0, hy: -.55, hx: .16, sx: .14, sy: -.22, cx: .10, cy: -.52, axR: .42, azR: -.60, eR: -.25, wxR: 1.2, axL: -.6, azL: -.4, two: .5 }, [[-.16, 0, -.34, .4, .4], [.12, .10, .18, -.2, .1]]],
      [.26, { hY: -.27, hZ: .06, hy: -.72, sy: -.3, cy: -.70, axR: .52, azR: -.72, wxR: 1.35 }, [[-.18, .03, -.46, .6, .5], [.13, .03, .44, -.15, .1]]],
      [.46, { hY: -.28, hZ: .17, hy: .10, hx: .12, sx: .12, sy: .1, cx: .10, cy: .12, axR: -1.05, azR: -.10, eR: -.10, wxR: 1.35, two: 1 }, DEEP],
      [.70, { hY: -.16, hZ: .16, hy: .62, hx: .02, sx: -.02, sy: .26, cx: -.10, cy: .58, cz: -.12, axR: -2.05, azR: .52, eR: -.25, wxR: 1.05 }, DEEP],
      [1.1, { hY: -.15, hy: .60, cy: .56, axR: -2.1, azR: .5, eR: -.6, wxR: .6 }, STEP],
      [1.8, { hY: -.10, hZ: 0, hy: -.2, hx: .05, sx: .1, sy: 0, cx: .08, cy: -.1, cz: 0, axR: -.55, azR: .1, eR: -.95, wxR: .55 }, READY]]),
    // rise: scooped up from beside the back foot until it hangs overhead
    6: film(.6, 1.9, [
      [0, { hY: -.30, hy: -.42, hx: .26, sx: .24, sy: -.2, cx: .22, cy: -.40, axR: .10, azR: -.35, eR: -.20, wxR: 1.2, two: 1 }, WIDE],
      [.22, { hY: -.37, hy: -.56, cy: -.54, axR: .28, azR: -.42 }, WIDE],
      [.46, { hY: -.18, hZ: .06, hy: 0, hx: .06, sx: .04, sy: 0, cx: 0, cy: 0, axR: -1.35, azR: .02, eR: -.08, wxR: 1.25 }, STEP],
      [.68, { hY: .05, hZ: .08, hy: .26, hx: -.10, sx: -.16, sy: .1, cx: -.32, cy: .24, axR: -2.90, azR: .20, eR: -.15, wxR: .85 }, [[-.17, .11, -.22, .85, .3], [.13, .10, .18, .7, .1]]],
      [1.0, { hY: .0, axR: -2.95, eR: -.5, wxR: .3 }, [[-.17, .07, -.22, .6, .3], [.13, .05, .18, .4, .1]]],
      [1.85, { hY: -.10, hZ: 0, hy: -.28, hx: .05, sx: .1, sy: 0, cx: .08, cy: -.1, axR: -.52, azR: .1, eR: -.95, wxR: .55 }, READY]]),
    // air: heels over head, the blade coming round with you like a wheel
    7: film(.52, 1.35, [
      [0, { hY: .02, hx: 0, sx: -.1, cx: -.26, cy: 0, axR: -2.85, azR: .08, eR: -1.0, wxR: -.3, two: 1, txR: -.6, kR: 1.4, txL: -.8, kL: 1.5, fR: .5, fL: .5 }],
      [.28, { sx: .2, cx: .2, axR: -2.5, eR: -.4, wxR: .6, txR: -1.5, kR: 1.9, txL: -1.6, kL: 1.9 }],
      [.52, { sx: .34, cx: .36, axR: -1.25, eR: -.12, wxR: 1.2, txR: -1.1, kR: 1.3, txL: -1.3, kL: 1.5 }],
      [.9, { sx: .2, cx: .2, axR: -.8, eR: -.3, wxR: 1.1, txR: -.3, kR: .7, txL: -.7, kL: .9 }], [1.35, { sx: .05, cx: .05, eR: -.9, wxR: .6 }]], { air: true, flip: [[0, 0], [.10, .25], [.52, 5.2], [.78, PI * 2], [1.4, PI * 2]] }),
    // the plunge lands: buried to the eye, then wrenched free
    3: film(.8, 1.75, [
      [0, { hY: -.44, hZ: .08, hx: .36, sx: .40, cx: .44, hy: 0, sy: 0, cy: 0, axR: -1.40, azR: .16, eR: -.10, wxR: .98, two: 1 }, DEEP],
      [.4, { hY: -.46, hx: .36, sx: .42, cx: .42, axR: -1.36, wxR: .98 }, DEEP],
      [.7, { hY: -.40, hx: .22, sx: .22, cx: .16, axR: -1.05, eR: -.4 }, DEEP],
      [1.1, { hY: -.2, hZ: 0, hy: -.3, hx: .02, sx: -.04, cx: -.08, axR: -1.2, eR: -.9, wxR: .9 }, STEP],
      [1.7, { hY: -.10, hx: .05, sx: .1, cx: .08, axR: -.52, azR: .1, eR: -.95, wxR: .55 }, READY]]) },
};

/* ---------------- the chain scythe: loose and circling, thrown from the shoulder, hauled back with the hips ---------------- */
const CHAIN = {
  idle: { hY: -.12, hy: -.55, hx: .06, sx: .08, cx: .05, cy: -.15, nx: -.12, ny: .62, axR: -.15, ayR: 0, azR: -.62, eR: -.75, wxR: .1, gR: 1.8, axL: -1.05, azL: .12, eL: -.75, wxL: 0, gL: 1.7 },
  run: { axR: .35, azR: -.55, eR: -.55, wxR: .5, axL: -.55, azL: .35, eL: -1.0, gR: 1.8, gL: 1.7 }, sway: .3,
  guard: { hY: -.12, hy: -.1, hx: .04, sx: .06, cx: .04, cy: 0, nx: -.1, ny: .1, axR: -1.75, ayR: 0, azR: -.42, eR: -.75, wxR: -.1, wzR: .3, gR: 1.8, axL: -1.10, azL: .50, eL: -.70, wxL: 0, gL: 1.8 },
  wound: l => ({ hY: -.13 - l * .04, hZ: -.05, hy: -.62, hx: .02, sx: -.04, sy: -.2, cx: -.08, cy: -.32, nx: 0, ny: 1.0, axR: -2.6, ayR: 0, azR: -.45, eR: -.35, wxR: .2, gR: 1.8, axL: -1.35, azL: .1, eL: -.25, gL: 1.6 }), whirl: true,
  dive: { hx: .15, cx: .05, axR: -2.6, azR: -.5, eR: -.5, axL: -1.2, azL: .6, eL: -.5 },
  pry: { hy: -.2, cy: .5, axR: -1.8, azR: -.9, eR: -.3, axL: -1.2, azL: .9, eL: -.2 },
  films: {
    // the scythe swings out wide from the right and is gathered in on the left
    0: film(.4, 1.6, [
      [0, { hY: -.10, hy: -.6, sy: -.2, cy: -.5, cx: 0, sx: .04, axR: -.7, azR: -1.4, eR: -.6, wxR: .6, axL: -.9, azL: .3, eL: -.9 }, READY],
      [.2, { hY: -.14, hZ: .02, hy: -.45, cy: -.55, axR: -1.2, azR: -1.45, eR: -.25, wxR: .9 }, STEP],
      [.45, { hY: -.18, hZ: .10, hy: .25, hx: .08, sx: .1, sy: .15, cx: .08, cy: .28, axR: -1.5, azR: -.1, eR: -.05, wxR: 1.2, axL: -.2, azL: .8, eL: -.8 }, STEP],
      [.8, { hY: -.16, hy: .5, sy: .22, cy: .52, axR: -1.35, azR: .65, eR: -.25, axL: .1, azL: .9 }, STEP],
      [1.1, { hZ: .02, hy: .2, cy: .2, axR: -.8, azR: .2, eR: -1.1, wxR: .4 }, READY],
      [1.55, { hY: -.12, hZ: 0, hy: -.4, hx: .06, sx: .08, sy: 0, cx: .05, cy: -.15, axR: -.15, azR: -.6, eR: -.75, wxR: .1, axL: -1.0, azL: .12, eL: -.75 }, READY]], { fly: [[.05, -1.3, 1.1, .4, -1.6, 0], [.2, -2.4, 1.0, 2.6, -1.1, 1], [.45, 0, 1.05, 5.3, .4, 1], [.72, 2.4, 1.1, 2.9, 1.9, 1], [1.0, .6, 1.2, .8, 4.2, .6], [1.12, 0, 1.2, .4, 5.4, 0]] }),
    // caught and sent straight back the other way
    1: film(.4, 1.6, [
      [0, { hY: -.12, hy: .5, sy: .2, cy: .5, cx: .02, sx: .06, axR: -1.2, azR: .7, eR: -1.2, wxR: .4, axL: -.4, azL: .7, eL: -.9 }, READY],
      [.2, { hY: -.15, hy: .42, cy: .6, axR: -1.4, azR: .8, eR: -.8, wxR: .8 }, READY],
      [.45, { hY: -.17, hZ: .08, hy: -.2, hx: .07, sy: -.12, cy: -.25, axR: -1.5, azR: -.2, eR: -.05, wxR: 1.2, axL: -.9, azL: .4, eL: -.7 }, STEP],
      [.8, { hY: -.15, hy: -.55, sy: -.2, cy: -.5, axR: -1.35, azR: -1.2, eR: -.2, axL: -1.2, azL: .1, eL: -.4 }, STEP],
      [1.1, { hZ: 0, hy: -.55, cy: -.3, axR: -.6, azR: -.9, eR: -.9, wxR: .4 }, READY],
      [1.55, { hY: -.12, hy: -.5, hx: .06, sx: .08, sy: 0, cx: .05, cy: -.15, axR: -.15, azR: -.6, eR: -.75, wxR: .1, axL: -1.0, azL: .12, eL: -.75 }, READY]], { fly: [[.05, .9, 1.2, .6, 1.6, 0], [.2, 2.3, 1.15, 2.7, 1.2, 1], [.45, 0, 1.0, 5.3, -.4, 1], [.72, -2.5, 1.0, 2.8, -1.9, 1], [1.0, -.8, 1.1, .6, -4.2, .6], [1.12, -.4, 1.1, .3, -5.4, 0]] }),
    // paid out to its full length and swung all the way round you
    2: film(.62, 1.6, [
      [0, { hY: -.12, hy: -.5, cy: -.5, sx: .04, cx: -.04, axR: -1.6, azR: -1.2, eR: -.7, wxR: .5, axL: -.4, azL: .9, eL: -.9 }, READY],
      [.18, { hY: -.20, hy: -.3, cy: -.3, axR: -1.9, azR: -1.15, eR: -.2, wxR: 1.1, axL: 0, azL: 1.1, eL: -.5 }, WIDE],
      [.45, { hY: -.23, hz: .06, hy: 0, cy: 0, cx: 0, axR: -1.75, azR: -.85, eR: -.08, wxR: 1.25, azL: 1.2 }, WIDE],
      [.8, { hY: -.20, hz: -.04, hy: .3, cy: .3, axR: -1.7, azR: -.5, eR: -.2 }, WIDE],
      [1.1, { hY: -.16, hz: 0, hy: 0, cy: 0, axR: -.9, azR: -.5, eR: -1.0, wxR: .4, axL: -.6, azL: .5 }, READY],
      [1.55, { hY: -.12, hy: -.5, hx: .06, sx: .08, cx: .05, cy: -.15, axR: -.15, azR: -.6, eR: -.75, wxR: .1, axL: -1.0, azL: .12, eL: -.75 }, READY]], { spin: turnAround, ring: 4.7, fly: [[.05, 0, 1.2, 0, 0, 0], [.2, 0, 1.0, 0, 0, 1], [.85, 0, 1.0, 0, 0, 1], [1.05, 0, 1.1, 0, 0, 0]] }),
    // the hook: straight out from the shoulder, a beat while it bites, then the whole body hauls
    4: film(.52, 1.95, [
      [0, { hY: -.12, hZ: -.05, hy: -.6, sy: -.2, cy: -.5, cx: -.08, axR: -2.6, azR: -.5, eR: -.6, wxR: .1, axL: -1.4, azL: .1, eL: -.2 }, BACK],
      [.22, { hY: -.15, hZ: .04, hy: -.3, cy: -.35, axR: -2.5, azR: -.35, eR: -.9 }, STEP],
      [.42, { hY: -.24, hZ: .18, hy: .32, hx: .16, sx: .16, sy: .18, cx: .14, cy: .42, axR: -1.55, azR: .05, eR: -.03, wxR: 1.1, axL: .4, azL: .6, eL: -.6 }, DEEP],
      [.62, { hY: -.25, hZ: .16, axR: -1.5, axL: -.9, azL: -.2, eL: -.5, gL: 1.8 }, DEEP],
      [.88, { hY: -.26, hZ: -.12, hy: -.45, hx: -.10, sx: -.10, sy: -.2, cx: -.16, cy: -.5, axR: -.5, azR: -.75, eR: -1.55, wxR: .3, axL: -.6, azL: .2, eL: -1.5 }, [[-.20, 0, -.42, 0, .6], [.14, 0, .30, -.18, .1]]],
      [1.25, { hY: -.20, hZ: -.08, hy: -.5, hx: 0, sx: .02, cx: 0, axR: -.3, azR: -.7, eR: -1.2 }, READY],
      [1.9, { hY: -.12, hZ: 0, hy: -.55, hx: .06, sx: .08, sy: 0, cx: .05, cy: -.15, axR: -.15, azR: -.62, eR: -.75, wxR: .1, axL: -1.05, azL: .12, eL: -.75 }, READY]], { fly: [[.16, -.3, 1.9, .2, 0, 0], [.26, -.2, 1.6, 2.2, 0, 1], [.5, 0, 1.1, 9.0, 0, 1], [.66, 0, 1.0, 9.1, 0, 1], [.98, -.2, 1.1, 1.6, .4, 1], [1.12, -.4, 1.1, .4, .8, 0]] }),
    // rush: no throw at all: under their guard with the blade in the fist
    5: film(.46, 1.8, [
      [0, { hY: -.22, hZ: 0, hy: .5, hx: .22, sx: .16, sy: .2, cx: .14, cy: .5, axR: -1.0, azR: .75, eR: -1.2, wxR: .5, axL: .5, azL: .6, eL: -.4 }, [[-.15, 0, -.3, .4, .4], [.12, .08, .2, -.2, .1]]],
      [.24, { hY: -.33, hZ: .08, hy: .6, cy: .62, axR: -1.1, azR: .9 }, DEEP],
      [.46, { hY: -.36, hZ: .20, hy: -.1, hx: .20, sy: -.05, cy: -.15, axR: -1.35, azR: -.3, eR: -.06, wxR: 1.0, axL: .2, azL: 1.0 }, DEEP],
      [.72, { hY: -.33, hZ: .20, hy: -.62, sy: -.25, cy: -.6, axR: -1.2, azR: -1.35, eR: -.12, axL: -.5, azL: .7 }, DEEP],
      [1.1, { hY: -.24, hZ: .1, hy: -.6, cy: -.4, axR: -.7, azR: -1.0, eR: -.5 }, STEP],
      [1.75, { hY: -.12, hZ: 0, hy: -.55, hx: .06, sx: .08, sy: 0, cx: .05, cy: -.15, axR: -.15, azR: -.62, eR: -.75, wxR: .1, axL: -1.05, azL: .12, eL: -.75 }, READY]]),
    // rise: whipped underhand, up in front of you and over
    6: film(.5, 1.8, [
      [0, { hY: -.30, hy: -.3, hx: .24, sx: .2, cx: .16, cy: -.3, axR: .5, azR: -.3, eR: -.2, wxR: .9, axL: -.8, azL: .3, eL: -.8 }, READY],
      [.2, { hY: -.33, axR: .75, cy: -.36 }, STEP],
      [.44, { hY: -.14, hZ: .1, hy: 0, hx: .02, sx: 0, cx: -.04, cy: 0, axR: -1.4, azR: 0, eR: -.05, wxR: 1.2, axL: .2, azL: .7 }, STEP],
      [.72, { hY: .03, hZ: .06, hy: .1, hx: -.08, sx: -.14, cx: -.3, cy: .1, axR: -2.95, azR: -.1, eR: -.1 }, [[-.16, .1, -.2, .8, .3], [.13, .07, .2, .5, .1]]],
      [1.1, { hY: -.04, axR: -2.4, eR: -.9, cx: -.1 }, READY],
      [1.75, { hY: -.12, hZ: 0, hy: -.55, hx: .06, sx: .08, cx: .05, cy: -.15, axR: -.15, azR: -.62, eR: -.75, wxR: .1, axL: -1.05, azL: .12, eL: -.75 }, READY]], { fly: [[.1, -.4, .5, -.6, 0, 0], [.22, -.3, .35, .9, 0, 1], [.44, 0, .9, 3.9, 0, 1], [.7, 0, 3.6, 2.6, 0, 1], [.95, -.3, 3.0, .2, 0, .8], [1.1, -.4, 2.2, .1, 0, 0]] }),
    // air: tucked up small in the middle of a spinning ring
    7: film(.5, 1.4, [
      [0, { hx: .1, sx: .1, cx: .05, cy: -.3, axR: -1.4, azR: -1.2, eR: -.5, wxR: .9, axL: -.3, azL: .9, eL: -.8, txR: -.9, kR: 1.6, txL: -1.1, kL: 1.7, fR: .6, fL: .6 }],
      [.36, { hz: .12, cy: 0, axR: -1.7, azR: -1.1, eR: -.06, wxR: 1.25, azL: 1.25, txR: -1.4, kR: 2.0, txL: -1.5, kL: 2.0 }],
      [.8, { hz: 0, axR: -1.5, azR: -.9, eR: -.3, txR: -.6, kR: 1.1, txL: -.9, kL: 1.3 }], [1.4, { axR: -.5, azR: -.6, eR: -.8, txR: 0, kR: .5, txL: -.5, kL: .7 }]], { air: true, spin: [[0, 0], [.1, .4], [.7, 5.7], [.95, PI * 2], [1.5, PI * 2]], ring: 4, fly: [[.02, 0, 1.0, 0, 0, 0], [.18, 0, .8, 0, 0, 1], [.8, 0, .8, 0, 0, 1], [.98, 0, 1.0, 0, 0, 0]] }) },
};

/* ---------------- storm magic: open hands, long lines, the body light on its feet ---------------- */
const MAGIC = {
  idle: { hY: -.03, hy: -.35, hx: -.02, sx: -.03, cx: -.06, cy: -.12, nx: .02, ny: .42, axR: -.55, ayR: 0, azR: -.62, eR: -1.15, wxR: -.55, wzR: 0, gR: .25, axL: -1.10, azL: .22, eL: -.60, wxL: -.65, gL: .2 },
  run: { cx: .06, axR: .75, azR: -.55, eR: -.22, wxR: .5, axL: .75, azL: .55, eL: -.22, wxL: .5, gR: .2, gL: .2 }, sway: .12,
  guard: { hY: -.10, hy: 0, hx: .04, sx: .04, cx: .05, cy: 0, nx: -.02, ny: 0, axR: -1.50, ayR: 0, azR: .10, eR: -.35, wxR: -1.2, wzR: 0, gR: -.1, axL: -1.50, azL: -.10, eL: -.35, wxL: -1.2, gL: -.1 },
  wound: l => ({ hY: .0 + l * .02, hZ: -.02, hy: -.1, hx: -.06, sx: -.08, cx: -.20 - l * .06, cy: -.05, nx: .02 - l * .05, ny: .14, axR: -2.75, ayR: 0, azR: -.40, eR: -.35 - l * .1, wxR: -.5, gR: .1, axL: -1.35, azL: .35, eL: -.55, wxL: -.9, gL: .1 }),
  dive: { hx: .1, axR: -2.8, azR: -.2, eR: -.4, axL: -2.8, azL: .2, eL: -.4, gR: .1, gL: .1 },
  pry: { cy: .45, axR: -1.3, azR: -1.0, eR: -.2, wxR: -.9, axL: -.4, azL: .7, eL: -.9 },
  films: {
    // the right palm, drawn from the hip
    0: film(.36, 1.75, [
      [0, { hY: -.05, hy: -.42, sy: -.12, cy: -.42, cx: 0, axR: .15, azR: -.25, eR: -1.85, wxR: -.5, gR: .7, axL: -1.35, azL: .1, eL: -.25, wxL: -.8 }, READY],
      [.2, { hY: -.10, hy: -.46, cy: -.5, axR: .30, eR: -2.0 }, READY],
      [.45, { hY: -.15, hZ: .11, hy: .22, hx: .08, sx: .08, sy: .12, cy: .40, cx: .08, axR: -1.56, azR: .06, eR: -.03, wxR: -1.25, gR: -.1, axL: .10, azL: .45, eL: -1.5, wxL: 0 }, STEP],
      [.75, { hY: -.12, hZ: .06, hy: .20, hx: .02, cx: -.02, axR: -1.62, eR: -.18, wxR: -1.0 }, STEP],
      [1.7, { hY: -.03, hZ: 0, hy: -.35, hx: -.02, sx: -.03, sy: 0, cx: -.06, cy: -.12, axR: -.55, azR: -.62, eR: -1.15, wxR: -.55, gR: .25, axL: -1.1, azL: .22, eL: -.6, wxL: -.65 }, READY]]),
    // the left, flicked backhand from across the chest
    1: film(.36, 1.75, [
      [0, { hY: -.06, hy: .25, sy: .12, cy: .45, cx: .03, axL: -1.30, azL: -.75, eL: -1.75, wxL: -.2, gL: .8, axR: -.6, azR: -.5, eR: -.9 }, READY],
      [.2, { hY: -.09, cy: .54, azL: -.9, eL: -1.95 }, READY],
      [.45, { hY: -.12, hZ: .06, hy: -.30, hx: 0, sy: -.12, cy: -.42, cx: -.05, axL: -1.52, azL: .22, eL: -.04, wxL: -.9, gL: -.1, axR: .5, azR: -.75, eR: -.6 }, STEP],
      [.75, { hY: -.10, hy: -.34, cy: -.48, azL: .42, eL: -.15, wxL: -.6 }, STEP],
      [1.7, { hY: -.03, hZ: 0, hy: -.35, hx: -.02, sx: -.03, sy: 0, cx: -.06, cy: -.12, axL: -1.1, azL: .22, eL: -.6, wxL: -.65, gL: .2, axR: -.55, azR: -.62, eR: -1.15, wxR: -.55 }, READY]]),
    // both wrists together at the waist, then the whole front thrown open
    2: film(.58, 1.7, [
      [0, { hY: -.10, hy: -.4, cy: -.3, sx: .08, cx: .1, axR: -.4, azR: .1, eR: -1.6, wxR: -.8, gR: .6, axL: -.7, azL: -.5, eL: -1.5, wxL: -.8, gL: .6 }, READY],
      [.24, { hY: -.20, hZ: -.05, hy: -.62, hx: .1, cy: -.52, sx: .14, cx: .16, axR: .0, azR: .15, eR: -1.6, axL: -.55, azL: -.75, eL: -1.7 }, BACK],
      [.45, { hY: -.20, hZ: .18, hy: 0, hx: .12, sx: .1, cx: .04, cy: 0, axR: -1.52, azR: -.12, eR: -.05, wxR: -1.3, gR: -.1, axL: -1.52, azL: .12, eL: -.05, wxL: -1.3, gL: -.1 }, DEEP],
      [.66, { hY: -.18, hZ: .14, hx: .02, sx: -.04, cx: -.16, azR: -.65, azL: .65, eR: -.12, eL: -.12 }, DEEP],
      [1.0, { hY: -.14, hZ: .06, axR: -1.2, axL: -1.2, azR: -.9, azL: .9, eR: -.4, eL: -.4, wxR: -.8, wxL: -.8 }, STEP],
      [1.65, { hY: -.03, hZ: 0, hy: -.35, hx: -.02, sx: -.03, cx: -.06, cy: -.12, axR: -.55, azR: -.62, eR: -1.15, wxR: -.55, gR: .25, axL: -1.1, azL: .22, eL: -.6, wxL: -.65, gL: .2 }, READY]]),
    // the raised hand is brought down like a judge's, and the sky follows it
    4: film(.5, 1.95, [
      [0, { hY: .02, hZ: -.02, hy: -.1, hx: -.08, sx: -.12, cx: -.28, cy: -.05, axR: -2.95, azR: -.15, eR: -.25, wxR: -.4, gR: .1, axL: -1.3, azL: .3, eL: -.5, wxL: -.9 }, [[-.15, .05, -.16, .5, .3], [.12, .05, .14, .4, .1]]],
      [.2, { hY: .05, cx: -.32, axR: -3.05, eR: -.1 }, [[-.15, .09, -.16, .75, .3], [.12, .08, .14, .6, .1]]],
      [.42, { hY: -.22, hZ: .10, hy: .12, hx: .16, sx: .18, cx: .24, cy: .2, axR: -1.15, azR: .02, eR: -.05, wxR: .5, axL: .4, azL: .75, eL: -.35, wxL: 0 }, DEEP],
      [.95, { hY: -.20, hZ: .09, axR: -1.05, eR: -.1 }, DEEP],
      [1.9, { hY: -.03, hZ: 0, hy: -.35, hx: -.02, sx: -.03, cx: -.06, cy: -.12, axR: -.55, azR: -.62, eR: -1.15, wxR: -.55, gR: .25, axL: -1.1, azL: .22, eL: -.6, wxL: -.65 }, READY]]),
    // rush: drawn thin and gone, then arms flung open where you arrive
    5: film(.46, 1.75, [
      [0, { hY: -.08, hZ: 0, hx: .45, sx: .12, cx: .10, hy: 0, cy: 0, axR: .95, azR: -.12, eR: -.05, axL: .95, azL: .12, eL: -.05, wxR: .4, wxL: .4, gR: .8, gL: .8 }, [[-.09, .08, -.45, 1.0, .1], [.09, .02, -.30, .9, .1]]],
      [.34, { hY: -.10, hx: .40, axR: .9, axL: .9 }, [[-.09, .06, -.42, 1.0, .1], [.09, .02, -.1, .4, .1]]],
      [.52, { hY: -.20, hZ: .06, hx: -.05, sx: -.08, cx: -.22, axR: -1.35, azR: -1.15, eR: -.1, wxR: -.6, axL: -1.35, azL: 1.15, eL: -.1, wxL: -.6, gR: -.1, gL: -.1 }, STEP],
      [.95, { hY: -.14, hx: 0, sx: -.03, cx: -.12, axR: -1.1, axL: -1.1, eR: -.35, eL: -.35 }, STEP],
      [1.7, { hY: -.03, hZ: 0, hy: -.35, hx: -.02, cx: -.06, cy: -.12, axR: -.55, azR: -.62, eR: -1.15, wxR: -.55, gR: .25, axL: -1.1, azL: .22, eL: -.6, wxL: -.65, gL: .2 }, READY]]),
    // rise: gathered to the chest, then pushed out on every side
    6: film(.34, 2.1, [
      [0, { hY: -.26, hx: .22, sx: .2, cx: .26, hy: 0, cy: 0, axR: -.95, azR: .55, eR: -1.9, wxR: 0, gR: 1.5, axL: -.95, azL: -.55, eL: -1.9, wxL: 0, gL: 1.5 }, READY],
      [.18, { hY: -.30, cx: .3 }, WIDE],
      [.44, { hY: -.12, hx: -.04, sx: -.1, cx: -.26, axR: -1.35, azR: -1.45, eR: -.05, wxR: -1.0, gR: -.1, axL: -1.35, azL: 1.45, eL: -.05, wxL: -1.0, gL: -.1 }, WIDE],
      [1.0, { hY: -.14, cx: -.2, eR: -.2, eL: -.2 }, WIDE],
      [2.05, { hY: -.03, hy: -.35, hx: -.02, sx: -.03, cx: -.06, cy: -.12, axR: -.55, azR: -.62, eR: -1.15, wxR: -.55, gR: .25, axL: -1.1, azL: .22, eL: -.6, wxL: -.65, gL: .2 }, READY]]),
    // air: hung for a moment, both hands cast down and out
    7: film(.32, 1.9, [
      [0, { hx: -.1, sx: -.1, cx: -.2, cy: 0, axR: -2.7, azR: -.35, eR: -.7, wxR: -.4, axL: -2.7, azL: .35, eL: -.7, wxL: -.4, gR: .6, gL: .6, txR: .1, kR: .9, txL: -.6, kL: 1.2, fR: .8, fL: .7 }],
      [.44, { hx: .22, sx: .16, cx: .2, axR: -1.35, azR: -.2, eR: -.04, wxR: -.9, axL: -1.35, azL: .2, eL: -.04, wxL: -.9, gR: -.1, gL: -.1, txR: .35, kR: .7, txL: -.2, kL: .8 }],
      [1.0, { hx: .1, sx: .05, cx: 0, azR: -.6, azL: .6, eR: -.3, eL: -.3 }], [1.9, { hx: 0, axR: -.7, axL: -.9, eR: -.9, eL: -.7 }]], { air: true }),
    // the plunge lands on one palm, and the ground answers
    3: film(.66, 1.9, [
      [0, { hY: -.46, hZ: 0, hx: .42, sx: .34, cx: .26, nx: -.5, hy: 0, cy: -.2, axR: -1.25, azR: -.05, eR: -.05, wxR: -1.1, gR: -.1, axL: .7, azL: .9, eL: -.3, wxL: 0 }, [[-.17, .03, -.38, 1.0, .3], [.16, 0, .24, 0, .3]]],
      [.5, { hY: -.50, hx: .44 }, [[-.17, .03, -.38, 1.0, .3], [.16, 0, .24, 0, .3]]],
      [1.05, { hY: -.26, hx: .1, sx: .1, cx: 0, nx: -.1, axR: -.9, eR: -.6, axL: 0, azL: .6 }, STEP],
      [1.85, { hY: -.03, hy: -.35, hx: -.02, sx: -.03, cx: -.06, cy: -.12, nx: .02, axR: -.55, azR: -.62, eR: -1.15, wxR: -.55, gR: .25, axL: -1.1, azL: .22, eL: -.6, wxL: -.65 }, READY]]) },
};
export const SETS = [null, AXE, CHAIN, MAGIC];

/* ---------------- what they carry ---------------- */
const glowM = (c, k) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), toneMapped: false }), haloM = c => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { c: { value: new T.Color(c) }, k: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;uniform vec3 c;uniform float k;void main(){float r=length(v);float a=pow(max(0.,1.-r),2.6);gl_FragColor=vec4(c*a*k*2.2,1.);}' });
let steel; const STEEL = () => steel ||= new T.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .40 });
/** The blade of a scythe or an axe: an outline with a thick back and a ground edge. */
const blade = (draw, depth, bevel) => { const s = new T.Shape(); draw(s); const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel * .8, bevelSegments: 2, curveSegments: 14 }); g.translate(0, 0, -depth / 2); return g; };
export function arm(style) { // the thing in the right hand; its grip is at the origin and it points along +Y
  if (style > 4) return gear(style, STEEL(), blade);
  const b = new Build(), hd = pbr('hide'), mt = pbr('metal'), wd = pbr('wood'), st = STEEL(), g = new T.Group();
  if (style === 1) {
    b.add(wd, LATHE([[0, -.52], [.022, -.52], [.025, -.3], [.021, 0], [.024, .5], [.022, .86], [0, .87]], 10), null, '#6b4a30', 1.2); for (const y of [-.36, -.02]) b.add(hd, CYL(.029, .029, .20, 10), mat4(0, y, 0), '#3d2a20', 2); b.add(mt, LATHE([[0, -.60], [.03, -.56], [.034, -.50], [.024, -.46]], 10), null, '#c9a45a');
    b.add(st, blade(s => { s.moveTo(-.02, .10); s.quadraticCurveTo(-.13, .12, -.22, .27); s.quadraticCurveTo(-.36, .02, -.24, -.29); s.quadraticCurveTo(-.16, -.10, -.02, -.10); s.closePath(); }, .012, .014), mat4(0, .68, 0, 0, PI / 2, 0), '#cfd8de', 1);
    b.add(st, blade(s => { s.moveTo(.02, .07); s.quadraticCurveTo(.10, .06, .17, .13); s.quadraticCurveTo(.23, 0, .17, -.13); s.quadraticCurveTo(.10, -.06, .02, -.07); s.closePath(); }, .012, .012), mat4(0, .68, 0, 0, PI / 2, 0), '#bcc6cd', 1);
    b.box(mt, 0, .68, 0, .055, .24, .075, '#8f7a4e'); b.add(mt, LATHE([[.028, .80], [.030, .84], [.014, .93], [0, .97]], 8), null, '#cfd8de'); g.add(b.mesh());
  } else if (style === 2) {
    b.add(wd, CYL(.017, .020, .40, 10), mat4(0, .06, 0), '#3e2c26', 1.2); b.add(hd, CYL(.022, .022, .16, 10), mat4(0, 0, 0), '#8a3327', 2); b.add(mt, new T.TorusGeometry(.024, .007, 6, 14), mat4(0, -.165, 0), '#9aa3a8'); b.box(mt, 0, .27, 0, .05, .07, .05, '#7d868c');
    b.add(st, blade(s => { s.moveTo(-.035, -.03); s.quadraticCurveTo(.02, .16, .24, .15); s.quadraticCurveTo(.40, .13, .47, -.06); s.quadraticCurveTo(.36, .055, .22, .05); s.quadraticCurveTo(.09, .05, .035, -.03); s.closePath(); }, .008, .010), mat4(0, .29, 0, 0, -PI / 2, 0), '#d6dfe4', 1); g.add(b.mesh());
  } else if (style === 4) { // a hooked tooth of green steel, longer than a knife and shorter than a sword
    b.add(hd, CYL(.017, .019, .15, 10), null, '#2f4a35', 2); b.add(mt, SPH(.024, 10, 8), mat4(0, -.09, 0), '#c9a45a'); b.box(mt, 0, .085, 0, .03, .028, .12, '#c9a45a');
    b.add(st, blade(s => { s.moveTo(-.03, .09); s.quadraticCurveTo(-.055, .34, .055, .55); s.quadraticCurveTo(.035, .33, .032, .22); s.lineTo(.062, .185); s.lineTo(.028, .15); s.lineTo(.026, .09); s.closePath(); }, .007, .009), mat4(0, 0, 0, 0, -PI / 2, 0), '#c4dccb', 1); g.add(b.mesh());
  } else {
    const o = new T.Mesh(SPH(.032, 14, 10), glowM('#bfe6ff', 3.2)), h = new T.Mesh(new T.PlaneGeometry(1, 1), haloM('#6fb4ff')); h.scale.setScalar(.42); g.add(o, h); for (const m of [o, h]) { m.layers.set(1); m.castShadow = false; } g.halo = h; g.frustumCulled = false; h.frustumCulled = false;
  }
  return g;
}
/** Links of iron between two points, hanging when slack and straight when pulled. */
export class Chain {
  constructor(root) { const g = new T.TorusGeometry(.017, .0055, 5, 9).scale(.72, 1.35, 1); this.n = 150; const m = this.m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: '#8b949b', metalness: .85, roughness: .36 }), this.n); m.frustumCulled = false; m.castShadow = true; m.visible = false; root.add(m); this.o = new T.Object3D(); this.p = new T.Vector3(); this.q = new T.Vector3(); this.up = new T.Vector3(0, 1, 0); }
  draw(a, b, len, t) {
    const d = a.distanceTo(b), slack = Math.sqrt(Math.max(0, len * len - d * d)) * .52, L = Math.max(d, len), n = Math.min(this.n, Math.max(8, Math.round(L / .042))), at = (u, v) => { v.lerpVectors(a, b, u); const s = Math.sin(u * PI); v.y -= slack * s; if (d > 1.4) { v.x += Math.sin(u * 9 - t * 26) * .05 * s; v.y += Math.cos(u * 8 - t * 23) * .06 * s; } return v; };
    for (let i = 0; i < n; i++) { at(i / (n - 1), this.p); at(Math.min(1, (i + .5) / (n - 1)), this.q); if (i === n - 1) at(1 - .5 / (n - 1), this.q); const o = this.o; o.position.copy(this.p); this.q.sub(this.p); if (this.q.lengthSq() > 1e-9) o.quaternion.setFromUnitVectors(this.up, this.q.normalize()); o.rotateY(i % 2 ? PI / 2 : 0); const k = L / n / .042; o.scale.set(1, Math.max(1, Math.min(2.4, k)), 1); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); } this.m.count = n; this.m.instanceMatrix.needsUpdate = true; this.m.visible = true;
  }
}
/** The pane of still air a storm caller holds up as a guard. */
export function pane(col = [.45, .78, 1.35], kind = 3) { const m = new T.Mesh(new T.CircleGeometry(.78, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, uniforms: { k: { value: 0 }, t: { value: 0 }, f: { value: 1 }, c: { value: new T.Color(...col) }, kind: { value: kind } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float k,t,f,kind;uniform vec3 c;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
    float cr(vec2 p){vec2 i=floor(p),q=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));vec2 o=vec2(h(i+g),h(i+g+7.));float d=length(g+o-q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return smoothstep(.07,.0,b-a);}
    void main(){float r=length(v),a=atan(v.y,v.x),n=kind<.5?4.:kind<1.5?6.:kind<2.5?8.:5.;float s=kind<2.5||kind>3.5?cos(3.14159/n)/cos(mod(a+1.5708,6.28318/n)-3.14159/n):1.;float q=r/s;if(q>1.)discard;float e=smoothstep(.86,.97,q)*smoothstep(1.,.985,q);float w=kind<.5?smoothstep(.03,.0,abs(v.x))+smoothstep(.03,.0,abs(v.y)):kind<1.5?smoothstep(.02,.0,abs(q-.62)):kind<2.5?smoothstep(.55,1.,sin(a*8.+r*16.-t*3.)):.5+.5*sin(a*3.+r*9.-t*5.);
    float g=e*.95+.055+.12*w*(.3+q*q)+cr(v*4.)*(1.-f)*.9;gl_FragColor=vec4(mix(vec3(1.5,.32,.16),c,smoothstep(.15,.6,f))*g*k,1.);}` })); m.layers.set(1); m.position.set(0, 1.18, .78); m.visible = false; return m; }
