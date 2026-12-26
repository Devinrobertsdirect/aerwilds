// The boxer, the spear and the bow: how they stand, what they carry, and which of the animators' moves each strike is. Particles and sounds are in flair.js and blows.js.
import * as T from 'three';
import { Build, LATHE, CYL, SPH, mat4, pbr } from './gfx.js';
const PI = Math.PI, N = (...t) => t;
export const FIST = 5, SPEAR = 6, BOW = 7;
/* ---------- stances ---------- */
export const STANCES = [
  { idle: { hY: -.08, hy: -.38, hx: .06, sx: .12, cx: .10, cy: -.08, nx: -.14, ny: .42, axR: -.75, ayR: 0, azR: .12, eR: -2.05, wxR: 0, wzR: 0, gR: 2.1, axL: -1.05, azL: -.12, eL: -1.75, wxL: 0, gL: 2.1 },
    run: { sx: .20, cx: .12, axR: -.1, azR: -.2, eR: -1.7, axL: -.1, azL: .2, eL: -1.7, gR: 2.1, gL: 2.1 }, sway: .75,
    guard: { hY: -.14, hy: -.1, hx: .10, sx: .18, cx: .16, cy: 0, nx: .1, ny: .05, axR: -1.25, ayR: 0, azR: .32, eR: -2.15, wxR: 0, wzR: 0, gR: 2.1, axL: -1.25, azL: -.32, eL: -2.15, wxL: 0, gL: 2.1 },
    wound: l => ({ hY: -.16 - l * .05, hZ: -.05, hy: -.62 - l * .12, hx: .04, sx: .06, sy: -.2, cx: .06, cy: -.45 - l * .12, nx: 0, ny: .85, axR: .55 + l * .2, azR: -.35, eR: -1.95, gR: 2.1, axL: -1.3, azL: -.05, eL: -1.0, gL: 2.1 }),
    dive: { hx: .2, cx: .1, axR: -2.7, azR: -.1, eR: -.9, axL: -2.7, azL: .1, eL: -.9 }, pry: { hy: .3, cy: .4, axR: -1.4, azR: -.6, eR: -1.2, axL: -1.2, azL: .3, eL: -1.6 }, films: {} },
  { idle: { hY: -.10, hy: -.55, hx: .05, sx: .10, cx: .08, cy: -.16, nx: -.14, ny: .62, axR: -.10, ayR: 0, azR: -.28, eR: -1.30, wxR: 1.0, wzR: 0, gR: 1.8, axL: -.95, azL: -.05, eL: -.65, gL: 1.8, two: 1 },
    run: { cy: -.15, sx: .22, axR: .25, ayR: 0, azR: -.30, eR: -1.15, wxR: .9, wzR: 0, axL: -.5, azL: .3, eL: -1.1, gR: 1.8, gL: 1.8 }, sway: .14,
    guard: { hY: -.12, hy: -.1, hx: .05, sx: .10, cx: .06, cy: -.05, nx: -.08, ny: .1, axR: -1.35, ayR: 0, azR: -.25, eR: -.95, wxR: .1, wyR: 0, wzR: 1.35, gR: 1.8, axL: -1.35, azL: .1, eL: -.8, gL: 1.8, two: 1 },
    wound: l => ({ hY: -.18 - l * .05, hZ: -.10, hy: -.85 - l * .1, hx: .08, sx: .1, sy: -.15, cx: .06, cy: -.35 - l * .1, nx: 0, ny: 1.05, axR: .55 + l * .15, ayR: 0, azR: -.35, eR: -1.75, wxR: 1.0, wzR: 0, gR: 1.8, axL: -1.1, azL: -.1, eL: -.5, gL: 1.8, two: .8 }),
    dive: { hx: .15, cx: .1, axR: -2.6, azR: .1, eR: -1.0, wxR: 1.4, axL: -2.4, azL: -.1, eL: -1.0, two: 1 }, pry: { hy: .2, cy: .5, axR: -1.5, azR: -.7, eR: -.35, wxR: .5, wzR: .9, axL: -1.4, azL: -.2, eL: -.4, two: 1 }, films: {} },
  { idle: { hY: -.05, hy: -.60, hx: .02, sx: .03, cx: .02, cy: -.18, nx: -.04, ny: .72, axR: -.35, ayR: 0, azR: -.30, eR: -1.05, wxR: 0, wzR: 0, gR: .6, axL: -.72, azL: .10, eL: -.50, wxL: 0, gL: 1.8 },
    run: { sx: .14, cx: .08, axR: .2, azR: -.3, eR: -.9, axL: .35, azL: .35, eL: -.55, wxL: 0, gR: .8, gL: 1.8 }, sway: .2,
    guard: { hY: -.10, hy: 0, hx: .04, sx: .06, cx: .05, cy: 0, nx: -.02, ny: 0, axR: -1.2, ayR: 0, azR: .2, eR: -1.4, wxR: 0, wzR: 0, gR: 1.2, axL: -1.45, azL: -.25, eL: -.75, wxL: 0, gL: 1.8 },
    wound: l => ({ hY: -.06, hy: -1.15, hx: 0, sx: 0, cx: -.04, cy: -.25, nx: 0, ny: 1.3, axR: -1.2, azR: -1.05, eR: -2.0 - l * .1, gR: 1.6, axL: -1.5, azL: .95, eL: -.05, gL: 1.8 }),
    dive: { hx: .1, axR: -2.6, azR: -.2, eR: -.6, axL: -2.6, azL: .2, eL: -.4 }, pry: { cy: .45, axR: -1.0, azR: -.6, eR: -1, axL: -1.4, azL: .7, eL: -.4 }, films: {} }];
/* ---------- the animators' moves: [seconds in, clip, moment in it]; the blow is the mark at the time in the rules ---------- */
const B = n => 'Boxer-' + n, G = n => 'Ranger-' + n, A = n => 'Archer-' + n;
const mv = (o, ...time) => ({ near: .25, ...o, time }), LOOSE = A('arrowstorm_low');
export const MOVES3 = [
  { 0: mv({}, N(0, B('sliphook_low'), .24), N(.12, B('sliphook_low'), .43), N(.24, B('sliphook_low'), .56), N(.6, B('sliphook_low'), .66)),
    1: mv({}, N(0, B('sliphook_low'), .62), N(.13, B('sliphook_low'), .80), N(.26, B('sliphook_low'), .94), N(.62, B('sliphook_low'), 1.06)),
    2: mv({ body: 1 }, N(0, B(0), .38), N(.2, B(0), .67), N(.36, B(0), .84), N(.8, B(0), 1.32)),
    4: mv({ body: 1 }, N(0, B('cross'), .2), N(.2, B('cross'), .47), N(.4, B('cross'), .7), N(.98, B('cross'), 1.3)),
    5: mv({ body: 1 }, N(0, B('flurry_dash'), .62), N(.18, B('flurry_dash'), .9), N(.34, B('flurry_dash'), 1.08), N(.8, B('flurry_dash'), 1.5)),
    6: mv({}, N(0, B('sliphook'), .92), N(.18, B('sliphook'), 1.17), N(.34, B('sliphook'), 1.36), N(.75, B('sliphook'), 1.62)),
    7: mv({ body: 1 }, N(0, B('sliphook_dash'), 1.0), N(.13, B('sliphook_dash'), 1.2), N(.3, B('sliphook_dash'), 1.42), N(.62, B('sliphook_dash'), 1.62)),
    12: mv({ body: 1 }, N(0, B(1), 1.02), N(.16, B(1), 1.27), N(.3, B(1), 1.4), N(.68, B(1), 1.65)),
    13: mv({ body: 1 }, N(0, B('cross_dash'), .7), N(.14, B('cross_dash'), .9), N(.3, B('cross_dash'), 1.1), N(.66, B('cross_dash'), 1.36)),
    14: mv({ body: 1 }, N(0, B('sliphook_air'), 1.52), N(.17, B('sliphook_air'), 1.8), N(.34, B('sliphook_air'), 2.0), N(.74, B('sliphook_air'), 2.36)),
    15: mv({}, N(0, B('jab_low'), 1.28), N(.1, B('jab_low'), 1.43), N(.2, B('jab_low'), 1.54), N(.46, B('jab_low'), 1.62)),
    16: mv({ body: 1 }, N(0, B(2), .36), N(.18, B(2), .6), N(.36, B(2), .8), N(.78, B(2), 1.02)),
    17: mv({ body: 1 }, N(0, B('cross_low'), .92), N(.2, B('cross_low'), 1.2), N(.42, B('cross_low'), 1.45), N(.88, B('cross_low'), 1.8)),
    18: mv({ body: 1 }, N(0, B('sliphook'), 2.06), N(.16, B('sliphook'), 2.3), N(.34, B('sliphook'), 2.48), N(.78, B('sliphook'), 2.95)),
    20: mv({}, N(0, B(1), .34), N(.2, B(1), .63), N(.38, B(1), .8), N(.8, B(1), .98)),
    21: mv({ body: 1 }, N(0, B('cross_dash'), 0), N(.16, B('cross_dash'), .17), N(.36, B('cross_dash'), .57), N(.54, B('cross_dash'), .9), N(.9, B('cross_dash'), 1.53), N(1.5, B('cross_dash'), 2.2)),
    22: mv({ body: 1 }, N(0, B(2), 2.2), N(.46, B(2), 2.87), N(.6, B(2), 2.98), N(.601, B(0), .95), N(1.2, B(0), 1.36)),
    23: mv({ body: 1 }, N(0, B('jab_air'), 2.12), N(.3, B('jab_air'), 2.46), N(.4, B('jab_air'), 2.7), N(.6, B('jab_air'), 2.82), N(1.1, B('jab_air'), 2.92)) },
  { 0: mv({ two: .5 }, N(0, G(3), .2), N(.17, G(3), .54), N(.32, G(3), .64), N(.8, G(3), .78)),
    1: mv({ two: .5 }, N(0, G('lowsweep'), .1), N(.17, G('lowsweep'), .46), N(.34, G('lowsweep'), .56), N(.84, G('lowsweep'), .72)),
    2: mv({ body: 1 }, N(0, G('dashthrow'), .62), N(.26, G('dashthrow'), 1.0), N(.42, G('dashthrow'), 1.2), N(1.0, G('dashthrow'), 1.95)),
    4: mv({ body: 1 }, N(0, G('chargingthrust'), 1.45), N(.24, G('chargingthrust'), 1.8), N(.44, G('chargingthrust'), 2.02), N(1.15, G('chargingthrust'), 3.0)),
    5: mv({ body: 1 }, N(0, G(3), 1.68), N(.22, G(3), 2.0), N(.38, G(3), 2.2), N(.9, G(3), 2.6)),
    6: mv({ body: 1 }, N(0, G('aerialspin'), .82), N(.22, G('aerialspin'), 1.17), N(.34, G('aerialspin'), 1.32), N(.8, G('aerialspin'), 1.5)),
    7: mv({}, N(0, G('aerialspin'), 1.42), N(.16, G('aerialspin'), 1.63), N(.3, G('aerialspin'), 1.74), N(.72, G('aerialspin'), 1.89)),
    12: mv({ body: 1 }, N(0, G('furiousleap'), .74), N(.2, G('furiousleap'), 1.03), N(.34, G('furiousleap'), 1.16), N(.8, G('furiousleap'), 1.34)),
    13: mv({ body: 1 }, N(0, G(3), 2.68), N(.18, G(3), 2.93), N(.36, G(3), 3.15), N(.8, G(3), 3.6)),
    14: mv({ body: 1 }, N(0, G('sidedashslam'), .96), N(.22, G('sidedashslam'), 1.3), N(.4, G('sidedashslam'), 1.5), N(.9, G('sidedashslam'), 2.0)),
    15: mv({ two: .5 }, N(0, G('haftbash'), .32), N(.13, G('haftbash'), .5), N(.28, G('haftbash'), .68), N(.6, G('haftbash'), 1.0)),
    16: mv({ body: 1 }, N(0, G(2), .74), N(.22, G(2), 1.07), N(.4, G(2), 1.3), N(.95, G(2), 2.0)),
    17: mv({ body: 1 }, N(0, G('furiousleap'), 1.36), N(.22, G('furiousleap'), 1.67), N(.42, G('furiousleap'), 1.86), N(.92, G('furiousleap'), 2.14)),
    18: mv({ body: 1 }, N(0, G('lowsweep'), .7), N(.22, G('lowsweep'), 1.0), N(.4, G('lowsweep'), 1.2), N(.96, G('lowsweep'), 1.95)),
    20: mv({}, N(0, G('earthrend'), .04), N(.14, G('earthrend'), .3), N(.141, G('chargingthrust'), 1.6), N(.26, G('chargingthrust'), 1.8), N(.42, G('chargingthrust'), 1.95), N(1.0, G('chargingthrust'), 2.9)),
    21: mv({ body: 1 }, N(0, G('spinningsweep'), .66), N(.36, G('spinningsweep'), 1.17), N(.54, G('spinningsweep'), 1.4), N(1.3, G('spinningsweep'), 2.4)),
    22: mv({ body: 1 }, N(0, G('furiousleap'), 2.12), N(.46, G('furiousleap'), 2.67), N(.64, G('furiousleap'), 2.9), N(1.35, G('furiousleap'), 3.9)),
    23: mv({ body: 1 }, N(0, G('earthrend'), .04), N(.2, G('earthrend'), .36), N(.201, G('aerialspin'), .98), N(.38, G('aerialspin'), 1.2), N(.6, G('aerialspin'), 1.38), N(1.25, G('aerialspin'), 1.5)) },
  { 0: mv({}, N(0, LOOSE, .02), N(.2, LOOSE, .19), N(.36, LOOSE, .33), N(.8, LOOSE, .72)),
    1: mv({}, N(0, A(0), .52), N(.16, A(0), 1.0), N(.161, LOOSE, .1), N(.2, LOOSE, .2), N(.42, LOOSE, .4), N(.8, LOOSE, .7)),
    2: mv({}, N(0, A('disengagevolley_air'), .5), N(.3, A('disengagevolley_air'), 1.25), N(.5, A('disengagevolley_air'), 1.5), N(1.1, A('disengagevolley_air'), 2.3)),
    4: mv({ body: 1 }, N(0, A(1), 3.0), N(.15, A(1), 3.3), N(.151, LOOSE, .08), N(.2, LOOSE, .21), N(.55, LOOSE, .36), N(1.1, LOOSE, .72)),
    5: mv({ body: 1 }, N(0, A('arrowstorm_dash'), .14), N(.2, A('arrowstorm_dash'), .5), N(.36, A('arrowstorm_dash'), .66), N(.8, A('arrowstorm_dash'), 1.0)),
    6: mv({}, N(0, A(3), .04), N(.16, A(3), .28), N(.32, A(3), .44), N(.8, A(3), .9)),
    7: mv({}, N(0, A('disengagevolley_air'), 1.0), N(.16, A('disengagevolley_air'), 1.26), N(.34, A('disengagevolley_air'), 1.5), N(.74, A('disengagevolley_air'), 1.9)),
    12: mv({}, N(0, A('arrowstorm'), .98), N(.16, A('arrowstorm'), 1.27), N(.34, A('arrowstorm'), 1.5), N(.76, A('arrowstorm'), 1.9)),
    13: mv({ body: 1 }, N(0, A('powershot_low'), .16), N(.16, A('powershot_low'), .47), N(.34, A('powershot_low'), .62), N(.76, A('powershot_low'), .98)),
    14: mv({ body: 1 }, N(0, A('arrowstorm_air'), .36), N(.18, A('arrowstorm_air'), .72), N(.36, A('arrowstorm_air'), .92), N(.8, A('arrowstorm_air'), 1.4)),
    15: mv({}, N(0, A(3), .5), N(.12, A(3), .7), N(.24, A(3), .82), N(.56, A(3), 1.02)),
    16: mv({ body: 1 }, N(0, A('arrowstorm'), .6), N(.24, A('arrowstorm'), 1.16), N(.26, A('arrowstorm'), 1.22), N(.5, A('arrowstorm'), 1.45), N(1.05, A('arrowstorm'), 2.1)),
    17: mv({ body: 1 }, N(0, A('powershot_dash'), .16), N(.22, A('powershot_dash'), .48), N(.4, A('powershot_dash'), .64), N(.92, A('powershot_dash'), .98)),
    18: mv({ body: 1 }, N(0, A('quickshot_air'), .62), N(.2, A('quickshot_air'), .95), N(.44, A('quickshot_air'), 1.22), N(.92, A('quickshot_air'), 1.64)),
    20: mv({ body: 1 }, N(0, A(2), .34), N(.2, A(2), .66), N(.4, A(2), .88), N(.9, A(2), 1.42)),
    21: mv({ body: 1 }, N(0, A('disengagevolley_air'), .2), N(.38, A('disengagevolley_air'), 1.24), N(.6, A('disengagevolley_air'), 1.48), N(1.3, A('disengagevolley_air'), 2.34)),
    22: mv({ body: 1 }, N(0, A('arrowstorm'), .3), N(.4, A('arrowstorm'), 1.22), N(.5, A('arrowstorm'), 1.34), N(.501, A('arrowstorm'), .7), N(.75, A('arrowstorm'), 1.22), N(.85, A('arrowstorm'), 1.34), N(.851, A('arrowstorm'), .7), N(1.1, A('arrowstorm'), 1.22), N(1.75, A('arrowstorm'), 2.15)),
    23: mv({ body: 1 }, N(0, A('quickshot_air'), .1), N(.5, A('quickshot_air'), 1.2), N(.501, A('disengagevolley_air'), .75), N(.7, A('disengagevolley_air'), 1.24), N(.9, A('disengagevolley_air'), 1.5), N(1.45, A('disengagevolley_air'), 2.3)) }];
/** The long draw: held for as long as the button is. */
export const DRAW = mv({}, N(0, A(0), .45), N(.42, A(0), 1.0), N(.421, A(1), 0), N(3.6, A(1), 3.3));
/* ---------- what they carry; the grip is at the origin ---------- */
export function gear(style, steel, blade) {
  const b = new Build(), hd = pbr('hide'), mt = pbr('metal'), wd = pbr('wood'), g = new T.Group();
  if (style === FIST) { // a bronze gauntlet: cuff, plate and four knuckles, worn on the hand itself
    b.add(mt, LATHE([[.050, .10], [.062, .095], [.056, .02], [.050, -.01], [.044, -.01]], 14), null, '#b57a34'); b.add(hd, LATHE([[.064, .070], [.067, .060], [.064, .048]], 14), null, '#5a3220', 2);
    b.add(mt, SPH(.060, 14, 10), mat4(0, -.075, .004, 0, 0, 0, .98, 1.05, .86), '#c98d42'); b.box(mt, 0, -.045, -.040, .092, .10, .022, '#e0ab5e'); for (let i = 0; i < 4; i++) b.add(mt, SPH(.0185, 10, 8), mat4(-.036 + i * .024, -.120, -.020, 0, 0, 0, 1, 1.05, 1.25), '#f0c57c');
    g.add(b.mesh());
  } else if (style === SPEAR) { // ash wood, a long leaf of steel, and a tuft of wolf fur below it
    b.add(wd, CYL(.017, .019, 1.95, 10), mat4(0, .33, 0), '#7a5636', 1.2); for (const y of [-.34, 0]) b.add(hd, CYL(.0225, .0225, .17, 10), mat4(0, y, 0), '#2f5a55', 2); b.add(mt, LATHE([[0, -.72], [.016, -.70], [.024, -.62], [.020, -.58]], 10), null, '#c9a45a'); b.add(mt, CYL(.026, .022, .10, 10), mat4(0, 1.30, 0), '#c9a45a');
    b.add(steel, blade(s => { s.moveTo(-.016, 0); s.quadraticCurveTo(-.074, .13, 0, .44); s.quadraticCurveTo(.074, .13, .016, 0); s.closePath(); }, .010, .012), mat4(0, 1.33, 0, 0, PI / 2, 0), '#d9e6e6', 1); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; b.add(hd, new T.ConeGeometry(.013, .13, 5), mat4(Math.sin(a) * .026, 1.19, Math.cos(a) * .026, PI + Math.cos(a) * .3, 0, -Math.sin(a) * .3), i % 2 ? '#9aa3a6' : '#d5d8d4'); }
    g.add(b.mesh());
  } else { // a recurve, its belly toward +Z
    const at = u => [Math.sign(u) * Math.pow(Math.abs(u), .92) * .60, .02 - .20 * u * u + .16 * Math.pow(Math.abs(u), 6)], n = 26; for (let i = 0; i < n; i++) { const a = at(i / n * 2 - 1), c = at((i + 1) / n * 2 - 1), dy = c[0] - a[0], dz = c[1] - a[1], m = 1 - Math.abs((i + .5) / n * 2 - 1); b.add(wd, CYL(.009 + m * .009, .009 + m * .009, Math.hypot(dy, dz) + .006, 8), mat4(0, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, Math.atan2(dz, dy), 0, 0, 1.25, 1, .8), i > 1 && i < n - 2 ? '#8a5a34' : '#e8dcc0', 1.2); }
    b.add(hd, CYL(.024, .024, .13, 10), mat4(0, 0, .018), '#3f7fae', 2); for (const s of [-1, 1]) b.add(mt, CYL(.021, .021, .018, 10), mat4(0, s * .085, .014), '#d9b46a'); const tip = at(1); b.add(hd, CYL(.0022, .0022, tip[0] * 2, 4), mat4(0, 0, tip[1]), '#f3efe2'); g.add(b.mesh());
    const q = new Build(); q.add(wd, CYL(.0055, .0055, .74, 6), mat4(0, .012, .02, PI / 2, 0, 0), '#d8c39a'); q.add(mt, new T.ConeGeometry(.014, .06, 6), mat4(0, .012, .42, PI / 2, 0, 0), '#d9e6ee'); for (let i = 0; i < 3; i++) q.box(hd, 0, .012, -.30, .004, .05, .10, '#8fd4ff', .5, 0, 0, i * PI / 3); g.arrow = q.mesh(); g.arrow.visible = false; g.add(g.arrow);
  }
  return g;
}
