// The rules of Aerwild. One Sim is one world: it runs inside the browser for a solo journey
// and on the server for everything shared. Players report where they are; the Sim decides what happens.
import {
  BEACONS, TOWNS, BOSSES, LANDMARKS, CHIMES, START, KEEP, layout, terrain, ground, resolve, blocked, clear, slope,
  clamp, dist, rng, cleanProgress, maxHp, seals,
} from './world.mjs';
import { steer } from './nav.mjs';
import { ENDS, RELICS } from './relics.mjs';
import { LINK, kindOf, canStrike } from './strings.mjs';
import { ARTS, PERK, cleanSkills, points } from './skills.mjs';

import { MOVES, STANCE, BATTER, HEFT, FLANK, DRINK, pick } from './beasts.mjs';
export const TICK = 1 / 20;
export const MELEE = { light: [16, 16, 26], plunge: 30, range: 3.7, cd: .3, plungeRange: 4.6 };
export const BOLT = { dmg: 13, speed: 52, cd: .62, life: 1.6, cost: 14 };
/** Sword play. A light strike stops a heavy being wound up, a heavy goes through a guard, a guard stops lights and a well-timed one (a parry) leaves the striker open.
 *  Times are seconds. hit: from the click to the blade arriving, matched to the animation. */
export const LIGHT = { hit: [.14, .14, .22] };
export const HEAVY = { wind: .5, full: .95, max: 1.5, hit: .2, dmg: [30, 44], range: 4.3, cd: .75 };
export const GUARD = { max: 100, arc: .2, parry: .22, rearm: .4, cost: { blade: 22, plunge: 55, bolt: 10, chill: 10, trap: 26, swipe: 30, slam: 55, charge: 45, hook: 60 }, third: 34, boss: 1.8, regen: 28, wait: 1, open: .8, broken: 1, riposte: 1.5, calm: .9, bounce: .2, recoil: .4 };
/** Strikes that grow out of how you were moving. k picks the animation; hit is when the blade arrives. */
export const FLOW = { rush: { k: 5, dmg: 24, range: 4.4, hit: .2, cd: .6 }, rise: { k: 6, dmg: 20, range: 3.8, hit: .22, cd: .5 }, air: { k: 7, dmg: 18, range: 3.7, hit: .1, cd: .45 } };
/** Between people, wounds count up as a percentage and every blow throws you farther the higher it is. How hard each strike pushes is in STYLES.
 *  Speeds are metres a second. From 'loose' you leave the ground; from 'gone' nothing will stop you and you do not come back. */
export const FLING = { most: 46, loose: 15, drag: .9, save: .4 };
export const flung = (push, pct, pace) => Math.min(FLING.most, push * (1 + (pct / pace.per) ** pace.curve));
/** The ways to fight. chain is the order of the light strikes (each number is its animation and the key into dmg, hit, push and arc); rest is the wait before the next one.
 *  arc is how squarely you must face someone (cosine, .2 unless given). brace multiplies what a blocked blow costs. near: closer than this, long weapons hit with the shaft. keep and bite: how near a bot likes to stand, and strikes from. */
export const STYLES = [
  { id: 'sword', name: 'Sword', note: 'Balanced reach, speed and guard', chain: [0, 1, 2], dmg: { 0: 16, 1: 16, 2: 26 }, hit: { 0: .14, 1: .14, 2: .22 }, rest: { 0: .31, 1: .31, 2: .53 }, push: { 0: 5, 1: 5, 2: 9, 3: 10, 4: 13, 5: 10, 6: 8, 7: 7 }, arc: {}, range: 3.7, last: .5, heavy: HEAVY, flow: FLOW, parry: GUARD.parry, brace: 1, near: 0, keep: 3, bite: 3.4 },
  // Slow and huge. grit: while it is winding up or swinging, light blows and bolts neither stop it nor push it far. quake: a heavy also shakes the ground around it.
  { id: 'axe', name: 'Battle axe', note: 'Slow, huge blows that light hits cannot stop', chain: [0, 1, 2], dmg: { 0: 19, 1: 19, 2: 31 }, hit: { 0: .26, 1: .28, 2: .42 }, rest: { 0: .68, 1: .70, 2: 1.08 }, push: { 0: 8, 1: 8, 2: 13, 3: 13, 4: 17, 5: 13, 6: 11, 7: 10 }, arc: { 0: -.1, 1: -.1, 2: .4 }, range: 4, last: .3, grit: .6, quake: 6.5,
    heavy: { wind: .7, full: 1.25, max: 1.8, hit: .28, dmg: [36, 52], range: 4.8, cd: 1.1 }, flow: { rush: { k: 5, dmg: 26, range: 4.5, hit: .28, cd: .9 }, rise: { k: 6, dmg: 22, range: 4.1, hit: .28, cd: .75 }, air: { k: 7, dmg: 26, range: 3.9, hit: .24, cd: .7 } }, parry: .14, brace: .7, near: 0, keep: 3, bite: 3.7 },
  // The scythe leaves the hand on its chain. hook: the heavy is thrown straight out and drags in whoever it catches; a guard stops it, a parry turns it on the thrower.
  { id: 'chain', name: 'Chain scythe', note: 'Lash from afar, hook people and drag them in', chain: [0, 1, 2], dmg: { 0: 18, 1: 18, 2: 30 }, hit: { 0: .17, 1: .17, 2: .26 }, rest: { 0: .36, 1: .36, 2: .62 }, push: { 0: 7, 1: 7, 2: 12, 3: 10, 4: 0, 5: 10, 6: 10, 7: 7 }, arc: { 0: .55, 1: .55, 2: -1 }, range: 5.8, last: -.8, hook: 2.3,
    heavy: { wind: .45, full: .85, max: 1.6, hit: .26, dmg: [20, 28], range: 9.5, cd: .85 }, flow: { rush: { k: 5, dmg: 20, range: 4, hit: .2, cd: .6 }, rise: { k: 6, dmg: 22, range: 4.4, hit: .22, cd: .6 }, air: { k: 7, dmg: 15, range: 5, hit: .18, cd: .55 } }, parry: .2, brace: 1, near: 1.8, still: true, keep: 4.9, bite: 5.5 },
  // Light strikes are thrown where you look (cast: how many, how far apart). The heavy calls lightning down on a marked spot. Rush is a blink, rise a burst of wind to make room.
  { id: 'magic', name: 'Storm magic', note: 'Fight from range, fragile up close', chain: [0, 1, 2], dmg: { 0: 19, 1: 19, 2: 14 }, hit: { 0: .16, 1: .16, 2: .26 }, rest: { 0: .42, 1: .42, 2: .8 }, push: { 0: 6, 1: 6, 2: 7, 3: 10, 4: 13, 5: 8, 6: 15, 7: 5 }, arc: { 5: -1, 6: -1 }, range: 3.4, last: 0, cast: { 0: [1, 0], 1: [1, 0], 2: [3, .13], 7: [2, .1] }, bolt: { speed: 34, life: .62 }, storm: { far: 18, wait: .6, r: 3 },
    heavy: { wind: .6, full: 1.1, max: 2, hit: .2, dmg: [36, 50], range: 18, cd: .9 }, flow: { rush: { k: 5, dmg: 13, range: 3, hit: .2, cd: .6 }, rise: { k: 6, dmg: 12, range: 3.8, hit: .14, cd: .7 }, air: { k: 7, dmg: 11, range: 3, hit: .14, cd: .5 } }, parry: .2, brace: 1.3, near: 0, still: true, keep: 12, bite: 17 },
  // Two short blades: the quickest hands and feet, almost no reach, and little weight behind either end of a fight. Thorn seeds make up the difference.
  { id: 'fangs', name: 'Twin fangs', note: 'Fastest hands and feet, shortest reach', chain: [0, 1, 2], dmg: { 0: 11, 1: 11, 2: 18 }, hit: { 0: .1, 1: .1, 2: .16 }, rest: { 0: .22, 1: .22, 2: .4 }, push: { 0: 4, 1: 4, 2: 9, 3: 9, 4: 12, 5: 8, 6: 8, 7: 6 }, arc: {}, range: 3, last: .3,
    heavy: { wind: .35, full: .7, max: 1.4, hit: .16, dmg: [24, 34], range: 4.4, cd: .6 }, flow: { rush: { k: 5, dmg: 17, range: 4.2, hit: .16, cd: .44 }, rise: { k: 6, dmg: 16, range: 3.4, hit: .16, cd: .42 }, air: { k: 7, dmg: 14, range: 3.2, hit: .1, cd: .36 } }, parry: .24, brace: 1.25, near: 0, keep: 2.4, bite: 2.9 },
  // Bare bronze. beat: every blow that lands makes the next hit harder, up to five, and going quiet (calm seconds) loses it all.
  { id: 'fist', name: 'Iron fists', note: 'Every hit that lands makes the next one harder', chain: [0, 1, 2], dmg: { 0: 11, 1: 11, 2: 20 }, hit: { 0: .12, 1: .13, 2: .2 }, rest: { 0: .3, 1: .31, 2: .55 }, push: { 0: 4, 1: 4, 2: 11, 3: 11, 4: 16, 5: 10, 6: 10, 7: 7 }, arc: {}, range: 3, last: .2, beat: .08, calm: 2.2,
    heavy: { wind: .42, full: .85, max: 1.5, hit: .2, dmg: [27, 40], range: 3.7, cd: .72 }, flow: { rush: { k: 5, dmg: 20, range: 4, hit: .18, cd: .52 }, rise: { k: 6, dmg: 19, range: 3.3, hit: .18, cd: .5 }, air: { k: 7, dmg: 16, range: 3.3, hit: .13, cd: .42 } }, parry: .24, brace: 1.05, near: 0, keep: 2.4, bite: 3 },
  // The longest reach that is still held in two hands, and only in a narrow line. Up close it is a stick.
  { id: 'spear', name: 'Hunting spear', note: 'Long, narrow thrusts, weak when crowded', chain: [0, 1, 2], dmg: { 0: 15, 1: 15, 2: 25 }, hit: { 0: .17, 1: .17, 2: .26 }, rest: { 0: .37, 1: .38, 2: .64 }, push: { 0: 6, 1: 6, 2: 11, 3: 11, 4: 14, 5: 11, 6: 9, 7: 7 }, arc: { 0: .8, 1: .8, 2: .3, 4: .85 }, range: 5.2, last: .3,
    heavy: { wind: .5, full: .95, max: 1.6, hit: .24, dmg: [28, 41], range: 6.4, cd: .85 }, flow: { rush: { k: 5, dmg: 22, range: 5.4, hit: .22, cd: .62 }, rise: { k: 6, dmg: 19, range: 4.6, hit: .22, cd: .56 }, air: { k: 7, dmg: 16, range: 4.6, hit: .16, cd: .52 } }, parry: .2, brace: 1.05, near: 1.9, keep: 4.2, bite: 4.9 },
  // Arrows fly farther and faster than magic but strike softer; the heavy is one long draw. Kicks are all there is up close.
  { id: 'bow', name: 'Bow', note: 'The longest reach of all, and only kicks up close', chain: [0, 1, 2], dmg: { 0: 15, 1: 15, 2: 11 }, hit: { 0: .2, 1: .2, 2: .3 }, rest: { 0: .42, 1: .42, 2: .8 }, push: { 0: 5, 1: 5, 2: 5, 3: 9, 4: 14, 5: 9, 6: 14, 7: 5 }, arc: { 6: -1 }, range: 3.2, last: 0, cast: { 0: [1, 0], 1: [1, 0], 2: [3, .09], 4: [1, 0], 7: [1, 0] }, bolt: { speed: 48, life: .56 },
    heavy: { wind: .55, full: 1.1, max: 2, hit: .2, dmg: [34, 50], range: 24, cd: .8 }, flow: { rush: { k: 5, dmg: 13, range: 3.4, hit: .2, cd: .6 }, rise: { k: 6, dmg: 12, range: 3.6, hit: .16, cd: .62 }, air: { k: 7, dmg: 12, range: 3, hit: .16, cd: .5 } }, parry: .18, brace: 1.3, near: 0, still: true, keep: 13, bite: 19 },
];
/** Evens the fighters out against each other. Only between people: creatures feel the full blow. */
export const POWER = [.9, .72, 1.26, 1.34, .98, .58, .97, 1.24];
/** What each fighter gives up for what they get. run multiplies walking and sprinting; weight divides how far blows throw you; card is speed, reach, power and weight out of five. */
[[1, 1, [3, 3, 3, 3]], [.84, 1.22, [1, 3, 5, 5]], [.96, 1, [3, 4, 3, 3]], [.93, .88, [2, 5, 3, 1]], [1.14, .86, [5, 1, 2, 1]], [1.05, 1.08, [4, 1, 4, 4]], [1.02, .96, [3, 4, 4, 2]], [1.06, .84, [4, 5, 2, 1]]].forEach(([run, weight, card], i) => Object.assign(STYLES[i], { run, weight, card }));
/** One thing each leaves on the ground, from a crouch. wait: goes off by itself that long after; arm: lies there and goes off under the first enemy within trig. out: how far ahead it lands. most: how many you can have out. */
export const CRAFT = [
  { name: 'Dawn ring', note: 'light bursts out all round you', wait: .5, r: 3.6, out: 0, dmg: 17, push: 10, cd: 8 },
  { name: 'Fault', note: 'the ground ahead splits after a moment', wait: .9, r: 4.3, out: 4.6, dmg: 27, push: 14, cd: 10 },
  { name: 'Snare', note: 'a coil of chain that holds whoever steps in it', arm: .6, trig: 1.5, r: 2, out: 2.4, dmg: 8, push: 0, hold: 1, life: 18, most: 1, cd: 9 },
  { name: 'Storm glyph', note: 'a mark that calls lightning when crossed', arm: .8, trig: 1.7, r: 3.2, out: 4, dmg: 21, push: 12, life: 14, most: 1, cd: 10 },
  { name: 'Thorn seeds', note: 'up to three thorn seeds that burst underfoot', arm: .5, trig: 1.3, r: 2.2, out: 1.2, dmg: 14, push: 8, life: 22, most: 3, cd: 4.5 },
  { name: 'Drumbeat', note: 'a fist into the ground that throws everyone near', wait: .32, r: 3.2, out: 1, dmg: 16, push: 13, cd: 8 },
  { name: 'Stake row', note: 'up to two rows of stakes that spring under a foot', arm: .6, trig: 1.6, r: 2.4, out: 3.4, dmg: 17, push: 9, life: 18, most: 2, cd: 7 },
  { name: 'Gust arrow', note: 'an arrow in the ground that blows people away', arm: .5, trig: 1.8, r: 3, out: 3, dmg: 10, push: 15, life: 16, most: 2, cd: 7.5 }];
/** Strikes chosen by direction: three more in the air and four from a crouch. Each is [damage, reach, when it lands, wait, push]. */
export const WAYS = { airF: 12, airU: 13, airD: 14, low: 15, lowF: 16, lowU: 17, lowD: 18 };
const DIRECTED = [
  { airF: [20, 4, .17, .5, 9], airU: [17, 3.6, .14, .46, 8], airD: [20, 3.2, .18, .55, 9], low: [12, 3.6, .1, .3, 4], lowF: [17, 4.4, .2, .56, 7], lowU: [19, 3.6, .2, .62, 9], lowD: [15, 3.6, .18, .52, 5] },
  { airF: [28, 4.3, .28, .82, 13], airU: [24, 4, .25, .76, 11], airD: [30, 3.6, .3, .92, 12], low: [17, 3.8, .2, .56, 7], lowF: [24, 4.7, .3, .88, 11], lowU: [27, 4.2, .32, .95, 12], lowD: [22, 4.6, .32, .9, 8] },
  { airF: [19, 6.2, .2, .62, 8], airU: [17, 4.6, .18, .56, 8], airD: [18, 4.4, .2, .62, 8], low: [12, 3.7, .12, .36, 5], lowF: [17, 6.4, .22, .68, 3], lowU: [18, 4.6, .22, .68, 10], lowD: [17, 4.8, .24, .72, 6] },
  { airF: [18, 3, .16, .56, 7], airU: [16, 3.8, .16, .56, 9], airD: [18, 3.6, .18, .62, 9], low: [12, 3.3, .12, .38, 5], lowF: [11, 3, .2, .66, 5], lowU: [18, 3.8, .24, .72, 11], lowD: [15, 4.2, .22, .72, 8] },
  { airF: [15, 3.8, .12, .4, 7], airU: [14, 3.3, .11, .36, 8], airD: [15, 3, .13, .42, 7], low: [9, 3, .08, .22, 3], lowF: [13, 4.2, .16, .42, 6], lowU: [16, 3.3, .15, .46, 9], lowD: [12, 3.3, .13, .4, 5] },
  { airF: [18, 3.5, .16, .46, 9], airU: [17, 3.3, .14, .44, 10], airD: [18, 3.1, .17, .5, 8], low: [10, 3.1, .1, .26, 4], lowF: [15, 4.3, .18, .5, 7], lowU: [21, 3.2, .2, .6, 12], lowD: [14, 3.4, .16, .5, 5] },
  { airF: [20, 5.2, .2, .6, 9], airU: [17, 4.6, .18, .56, 8], airD: [22, 3.8, .22, .66, 10], low: [12, 4.6, .13, .38, 4], lowF: [17, 5.8, .22, .64, 7], lowU: [18, 4.4, .22, .66, 10], lowD: [15, 4.6, .22, .66, 6] },
  { airF: [15, 3, .16, .5, 6], airU: [14, 3.4, .16, .52, 9], airD: [15, 3.2, .18, .56, 8], low: [10, 3.2, .12, .34, 5], lowF: [18, 3, .26, .72, 8], lowU: [15, 3.4, .22, .66, 11], lowD: [12, 3.4, .2, .64, 6] }];
DIRECTED.forEach((set, i) => { for (const n in set) { const [dmg, range, hit, cd, push] = set[n]; STYLES[i].flow[n] = { k: WAYS[n], dmg, range, hit, cd }; STYLES[i].push[WAYS[n]] = push; } });
STYLES[3].cast[WAYS.airF] = [1, 0]; STYLES[3].cast[WAYS.lowF] = [2, .16]; STYLES[7].cast[WAYS.airF] = STYLES[7].cast[WAYS.lowF] = [1, 0];
/** Getting out of the way: how far, how long it takes, the wait, and how long nothing can touch you. blink: gone from one place and there in another. */
[{ len: 4.65, time: .3, cd: .78, inv: .36 }, { len: 3.5, time: .32, cd: .9, inv: .38 }, { len: 4, time: .1, cd: .86, inv: .36, blink: true }, { len: 5.4, time: .12, cd: .98, inv: .36, blink: true }, { len: 4.9, time: .24, cd: .6, inv: .3 }, { len: 4.3, time: .24, cd: .66, inv: .32 }, { len: 5, time: .3, cd: .8, inv: .35 }, { len: 5.2, time: .28, cd: .84, inv: .34 }].forEach((r, i) => { STYLES[i].roll = r; });
export const SPOT = { time: .34, cd: .72, inv: .4 };
const LIFTS = new Set([6, WAYS.airU, WAYS.lowU]), ROUND = new Set([3, 7, WAYS.airU, WAYS.airD, WAYS.lowD]), WEIGHTY = new Set([2, 5, WAYS.airF, WAYS.lowF]);
export const styleOf = n => STYLES[n | 0] ? n | 0 : 0;
/** How long people last. sword and bolt scale damage; a higher per and curve keep early blows short and make late ones fly; gone is the speed that
 *  sends you off the island; storm is the percentage at which standing in the storm finishes you; fruit is what a sunfruit takes off. */
export const PACE = { war: { sword: .75, bolt: 1, per: 46, curve: 1, gone: 34, storm: 150, fruit: 35 }, raid: { sword: .75, bolt: .8, per: 46, curve: 1, gone: 1e9, storm: 1e9, fruit: 40 }, duel: { sword: .24, bolt: .32, per: 90, curve: 2, gone: 42, storm: 220, fruit: 20 } };
export const DODGE = { cd: .75, inv: .36 };
export const WAR = { score: 200, time: 360, radius: 8.5, storm: 172, center: { x: -4, z: -38 }, size: 6 };
export const DUEL = { score: 5, time: 600, storm: 34, center: { x: BOSSES[0].x, z: BOSSES[0].z }, size: 2 };
export const TEAMS = [{ name: 'Dawn', color: '#f0a63a' }, { name: 'Dusk', color: '#5a8dff' }];
export const EMOTES = ['wave', 'cheer', 'bow', 'taunt'];
const BOT_NAMES = ['Wren', 'Tamsin', 'Oake', 'Pell', 'Sorrel', 'Linnet', 'Bracken', 'Isolde', 'Corin', 'Merle'];

export const KINDS = {
  mossling: { name: 'Mossling', hp: 66, speed: 4.2, dmg: 14, r: 1 }, thornback: { name: 'Thornback', hp: 128, speed: 4.4, dmg: 21, r: 1.3 },
  moth: { name: 'Dusk Moth', hp: 60, speed: 4.4, dmg: 14, r: 1.1, fly: 2.4 }, stalker: { name: 'Reed Stalker', hp: 92, speed: 4.8, dmg: 17, r: 1 },
  wisp: { name: 'Frost Wisp', hp: 64, speed: 3.6, dmg: 14, r: 1.1, fly: 2 }, sentinel: { name: 'Ash Sentinel', hp: 180, speed: 3.9, dmg: 22, r: 1.4, fly: 1.6 },
  briarhorn: { speed: 4.6, dmg: 28, r: 3.6 }, tidecaller: { speed: 2.4, dmg: 22, r: 2.6, fly: 3.4 }, glasswing: { speed: 4, dmg: 20, r: 3, fly: 4 },
  basalt: { speed: 3.2, dmg: 28, r: 3.4 }, sovereign: { speed: 4, dmg: 28, r: 3, fly: .6 },
};
const RANGED = new Set(['moth', 'stalker', 'wisp', 'tidecaller', 'glasswing']);
const rested = () => ({ want: false, wantAt: -9, wantOff: -9, guard: false, fresh: false, poise: GUARD.max, poiseT: -9, stun: 0, open: false, calm: -9, chargeAt: 0 });
const r2 = n => Math.round(n * 100) / 100;

export class Sim {
  /** emit(playerId | null, message): null means everyone. */
  constructor(mode, emit, opts = {}) {
    this.mode = mode; this.emit = emit; this.t = 0; this.players = new Map(); this.shots = []; this.waves = []; this.strikes = []; this.swings = []; this.storms = []; this.traps = [];
    this.nextId = 1; this.random = rng(opts.seed ?? (Math.random() * 1e9 | 0)); this.foes = []; this.taken = new Map();
    this.pvp = mode === 'war' || mode === 'duel'; this.rule = mode === 'duel' ? DUEL : WAR;
    this.progress = cleanProgress(opts.progress); this.bots = opts.bots !== false;
    if (mode === 'hearth') { /* see hearth.mjs */ } else if (!this.pvp) {
      layout.foes.forEach(f => this.addFoe(f.kind, f.x, f.z));
      BEACONS.forEach((b, i) => { const f = this.addFoe('sentinel', b.x + 5, b.z + (b.id === 'cloudrest' ? 4 : 7)); f.guard = b.id; f.dead = this.progress.beacons.includes(b.id); f.gone = f.dead; });
      BOSSES.forEach(b => { const f = this.addFoe(b.kind, b.x, b.z, b); f.dead = f.gone = this.progress.bosses.includes(b.id); });
    } else { this.points = mode === 'war' ? BEACONS.map(b => ({ id: b.id, x: b.x, z: b.z, owner: -1, by: -1, hold: 0 })) : []; this.newRound(); }
  }

  /* ---------- players ---------- */
  addPlayer(id, info = {}) {
    const p = {
      id, name: info.name || 'Wanderer', bot: !!info.bot, look: info.look | 0, style: styleOf(info.style), next: null, team: 0, x: START.x, y: 0, z: START.z, h: Math.PI, a: 0,
      hp: 100, alive: true, inv: 2, respawn: 0, cd: 0, boltCd: 0, dodgeCd: 0, craftCd: 0, lowAt: -9, combo: 0, comboT: 0, kos: 0, falls: 0, caps: 0, wins: 0, hist: [], last: this.t, away: false,
      credit: null, buff: 0, pct: 0, fly: 0, flew: -9, doom: 0, ranAt: -9, rolledAt: -9, lit: 0, relicAt: {}, own: [], link: 0, links: 0, used: new Set(), struck: -9, skills: [], trees: [], artAt: [0, 0], ...rested(),
    };
    p.team = this.pickTeam(); this.players.set(id, p);
    if (this.pvp && !p.bot && this.bots) this.balance();
    const s = info.at && !this.pvp ? info.at : this.spawnPoint(p); this.place(p, s.x, s.z); p.hp = this.hpOf(p);
    this.emit(null, { t: 'join', p: this.card(p) });
    return p;
  }
  removePlayer(id) {
    const gone = this.players.get(id); if (!this.players.delete(id)) return; this.sweep(gone); this.emit(null, { t: 'leave', id });
    if (this.pvp && this.bots) this.balance();
  }
  hpOf() { return this.pvp ? 100 : maxHp(this.progress); }
  humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  pickTeam() { const n = [0, 0]; for (const p of this.players.values()) n[p.team]++; return n[0] <= n[1] ? 0 : 1; }
  /** Bots fill empty places and step aside for people. */
  balance() {
    const size = this.rule.size; let bots = [...this.players.values()].filter(p => p.bot);
    while (this.players.size > size && bots.length) {
      const n = [0, 0]; for (const p of this.players.values()) n[p.team]++;
      const out = bots.find(b => n[b.team] >= n[1 - b.team]) || bots[0]; bots = bots.filter(b => b !== out);
      this.players.delete(out.id); this.emit(null, { t: 'leave', id: out.id });
    }
    if (!this.humans()) return;
    while (this.players.size < size) {
      const used = new Set([...this.players.values()].map(p => p.name)), free = BOT_NAMES.filter(n => !used.has(n));
      this.addPlayer('b' + this.nextId++, { name: free[this.random() * free.length | 0], bot: true, look: (this.random() * 2 | 0) * 6, style: this.random() * STYLES.length | 0 });
    }
    const n = [0, 0]; for (const p of this.players.values()) n[p.team]++;
    const d = n[0] - n[1]; if (Math.abs(d) > 1) { const p = [...this.players.values()].reverse().find(q => q.team === (d > 0 ? 0 : 1)); p.team = 1 - p.team; this.toSpawn(p); this.emit(null, { t: 'card', p: this.card(p) }); }
  }
  card(p) { return { id: p.id, name: p.name, look: p.look, style: p.style, team: p.team, bot: p.bot, kos: p.kos, falls: p.falls, caps: p.caps, wins: p.wins, away: p.away }; }
  spawnPoint(p) {
    const j = this.random() * 6 - 3;
    if (this.mode === 'war') return p.team ? { x: 14 + j, z: -152 + j } : { x: j, z: 78 + j * .5 };
    if (this.mode === 'duel') return { x: this.rule.center.x, z: this.rule.center.z + (p.team ? -16 : 16) };
    const town = TOWNS.find(t => t.id === this.progress.home), b = BEACONS.filter(q => this.progress.beacons.includes(q.id));
    const spots = [START, ...b, ...TOWNS.filter(t => this.progress.towns.includes(t.id))];
    const at = p.fellAt ? spots.reduce((m, s) => dist(s, p.fellAt) < dist(m, p.fellAt) ? s : m) : town || START;
    return { x: at.x + j * .4, z: at.z + 4 };
  }
  place(p, x, z) { p.x = x; p.z = z; p.y = ground(x, z); p.hist.length = 0; p.grace = this.t + 1; if (!p.bot) this.emit(p.id, { t: 'place', x: r2(x), y: r2(p.y), z: r2(z) }); }
  /** Change weapons: at once on a journey, at your next life in a match. */
  equip(p) { if (p.next == null || p.next === p.style) { p.next = null; return; } p.style = p.next; p.next = null; p.combo = 0; p.comboT = -9; this.drop(p); this.emit(null, { t: 'card', p: this.card(p) }); }
  toSpawn(p) {
    this.equip(p);
    p.alive = true; p.hp = this.hpOf(p); p.pct = p.fly = p.doom = 0; p.kv = null; this.rest0(p); p.inv = 2.2; p.credit = null; const s = this.spawnPoint(p); this.place(p, s.x, s.z); p.fellAt = null;
    if (this.pvp) p.h = Math.atan2(this.rule.center.x - p.x, this.rule.center.z - p.z);
    this.emit(null, { t: 'spawn', id: p.id, h: r2(p.h) });
  }

  /* ---------- what a client may ask for ---------- */
  handle(id, m) {
    const p = this.players.get(id); if (!p || !m) return; const num = v => typeof v === 'number' && Number.isFinite(v);
    if (m.t === 'm') {
      if (!p.alive || !num(m.x) || !num(m.y) || !num(m.z) || !num(m.h)) return;
      const dt = clamp(this.t - p.last, TICK, 1.5), far = Math.hypot(m.x - p.x, m.z - p.z); p.last = this.t;
      if (this.t < p.grace && far > 12) return;                       // still catching up with a teleport
      if (far > 34 * dt + 3 || Math.abs(m.x) > 760 || Math.abs(m.z) > 760 || m.y - p.y > 40 * dt + 4) { this.emit(id, { t: 'place', x: r2(p.x), y: r2(p.y), z: r2(p.z) }); return; }
      p.x = m.x; p.z = m.z; p.y = Math.max(m.y, terrain(m.x, m.z) - 1.5); p.h = m.h; p.a = m.a | 0; if (p.a === 2) p.ranAt = this.t; if (p.a === 9) p.lowAt = this.t; if (p.fly && p.a !== 8 && this.t - p.flew > .45) { p.fly = 0; if (!p.doom) { p.inv = Math.max(p.inv, .36); p.stun = Math.max(p.stun, .3); p.calm = this.t + .3 + GUARD.calm; } } return;
    }
    if (m.t === 'emote') { if (EMOTES.includes(m.e) && (p.emoteT || 0) < this.t) { p.emoteT = this.t + 1; this.emit(null, { t: 'emote', id, e: m.e }); } return; }
    if (m.t === 'style') { if (!STYLES[m.s]) return; p.next = m.s | 0; if (!this.pvp || this.phase === 'ready') this.equip(p); return; }
    if (m.t === 'skills') { this.learn(p, m.l); return; }
    if (m.t === 'ping') { this.emit(id, { t: 'pong', c: m.c }); return; }
    if (m.t === 'guard') { const on = !!m.on; if (on === p.want) return; p.want = on; if (on) { p.fresh = this.t - p.wantOff > GUARD.rearm; p.wantAt = this.t; } else p.wantOff = this.t; this.settle(p); return; }
    if (!p.alive || this.phase === 'over' || this.phase === 'ready' || p.stun > 0) return;
    if (p.fly) { if (m.t === 'dodge' && !p.doom && this.t - p.flew >= FLING.save - .08) { p.fly = 0; p.dodgeCd = DODGE.cd; p.inv = Math.max(p.inv, .25); } return; }
    if (m.t === 'charge') { if (m.on) this.charge(p); else p.chargeAt = 0; }
    else if (m.t === 'atk' && num(m.h)) { const aim = num(m.x) && num(m.y) && num(m.z) ? { x: m.x, y: m.y, z: m.z } : null; if (m.k === 'heavy') this.heavy(p, m.h, aim); else if (m.k === 'end') this.end(p, m.h, aim); else if (m.k === 'art0' || m.k === 'art1') this.art(p, +m.k[3], m.h); else if (Object.hasOwn(FLOW, m.k) && this.flows(p, m.k)) this.flow(p, m.k, m.h, aim); else this.melee(p, m.k === 'plunge', m.h, aim); }
    else if (m.t === 'bolt' && num(m.x) && num(m.y) && num(m.z)) this.bolt(p, m.x, m.y, m.z);
    else if (m.t === 'dodge') { if (p.dodgeCd <= 0) { this.spill(p); const spot = m.k === 'spot', R = spot ? SPOT : STYLES[p.style].roll; p.dodgeCd = R.cd - .04; p.inv = Math.max(p.inv, R.inv); p.rolledAt = this.t; this.drop(p); this.emit(null, { t: 'roll', id: p.id, ...(spot ? { k: 'spot' } : {}) }); } }
    else if (m.t === 'lay') { if (this.t - p.lowAt < .35 && p.a !== 3) this.lay(p, num(m.h) ? m.h : p.h); }
    else if (m.t === 'leap') { if (p.a === 3 && !(p.leapt > this.t - .4)) { p.leapt = this.t; this.emit(null, { t: 'leap', id: p.id }); } }
    else if (m.t === 'self') { const d = m.k === 'fall' && num(m.d) ? clamp(m.d, 0, 100) : m.k === 'drown' ? 25 : 0; if (d) this.hurt(p, d, null, m.k); }
    else if (m.t === 'relic' && num(m.h)) this.relic(p, m.i | 0, m.h);
    else if (m.t === 'use') this.use(p, m.what);
    else if (m.t === 'act') this.act(p);
    else if (m.t === 'travel') this.travel(p, m.id);
  }
  use(p, what) {
    const g = this.progress, max = this.hpOf(p); if (this.pvp) return;
    if (!p.alive || p.sip || p.stun > 0 || !(what === 'fruit' && g.fruit > 0 && p.hp < max || what === 'stew' && g.stew > 0)) return; p.sip = { what, at: this.t + DRINK[what] }; this.emit(null, { t: 'sip', id: p.id, k: what, d: DRINK[what] });
  }
  swallow(p) { const { what } = p.sip, g = this.progress, max = this.hpOf(p); p.sip = null; if (!(g[what] > 0)) return; g[what]--; if (what === 'fruit') p.hp = Math.min(max, p.hp + 40); else { p.hp = max; p.buff = 60; } this.emit(null, { t: 'heal', id: p.id, by: what }); this.sync(); }
  spill(p) { if (!p.sip) return; p.sip = null; this.emit(null, { t: 'spill', id: p.id }); }
  sync(why) { this.emit(null, { t: 'progress', p: this.progress, why }); }
  act(p) {
    const g = this.progress, at = (o, r) => Math.hypot(o.x - p.x, o.z - p.z) < r && Math.abs(p.y - terrain(o.x, o.z)) < 7;
    for (let i = 0; i < layout.fruit.length; i++) {
      const f = layout.fruit[i]; if (!at(f, 3) || (this.taken.get(i) || 0) > this.t) continue;
      this.taken.set(i, this.t + (this.pvp ? 25 : 240)); this.emit(null, { t: 'fruit', i, on: false, by: p.id });
      if (this.pvp) { p.pct = Math.max(0, p.pct - PACE[this.mode].fruit); this.emit(null, { t: 'heal', id: p.id, by: 'fruit' }); } else { g.fruit = Math.min(99, g.fruit + 1); this.sync(); }
      return;
    }
    if (this.pvp) return;
    for (const b of BEACONS) if (at(b, 7)) {
      if (g.beacons.includes(b.id)) { p.hp = this.hpOf(p); this.emit(p.id, { t: 'say', s: 'The wind restores your strength.' }); return; }
      if (this.foes.some(f => f.guard === b.id && !f.dead)) { this.emit(p.id, { t: 'say', s: 'Disperse the ash sentinel first.' }); return; }
      g.beacons.push(b.id); for (const q of this.players.values()) q.hp = this.hpOf(q);
      this.emit(null, { t: 'beacon', id: b.id, by: p.id }); this.sync('beacon'); return;
    }
    for (const t of TOWNS) if (at(t, 4.5)) {
      g.home = t.id; p.hp = this.hpOf(p);
      if (g.fruit >= 3) { g.fruit -= 3; g.stew = Math.min(99, g.stew + 1); g.cooked = true; this.emit(p.id, { t: 'say', s: 'Trail stew cooked. Press R when you need full hearts and longer breath.' }); }
      else this.emit(p.id, { t: 'say', s: g.cooked ? 'A quiet moment by the fire. You will wake here if you fall.' : `Rested. Bring ${3 - g.fruit} more sunfruit to cook a stew.` });
      this.sync(); return;
    }
    for (const c of CHIMES) if (at(c, 3.6) && !g.chimes.includes(c.id)) { g.chimes.push(c.id); this.emit(null, { t: 'chime', id: c.id }); this.sync('chime'); return; }
    for (const R of RELICS) if (at(R, 3.2) && !g.relics.includes(R.id)) { g.relics.push(R.id); this.emit(null, { t: 'relicfound', id: R.id, by: p.id }); this.sync('relic'); return; }
    for (const l of LANDMARKS) if (at(l, 3.6) && !g.chests.includes(l.id)) { g.chests.push(l.id); g.fruit = Math.min(99, g.fruit + 4); g.stew = Math.min(99, g.stew + 1); this.emit(null, { t: 'chest', id: l.id }); this.sync('chest'); return; }
  }
  travel(p, id) {
    const all = [...TOWNS.filter(t => this.progress.towns.includes(t.id)), ...BEACONS.filter(b => this.progress.beacons.includes(b.id))], t = all.find(o => o.id === id);
    if (this.pvp || !t) return;
    if (this.foes.some(f => f.on && !f.dead && dist(f, p) < 60)) { this.emit(p.id, { t: 'say', s: 'Leave the fight before taking a wind road.' }); return; }
    this.place(p, t.x, t.z + 5); p.inv = 2; this.emit(p.id, { t: 'say', s: `The wind road brings you to ${t.name}.` });
  }

  /* ---------- combat ---------- */
  friendly(a, b) { return !this.pvp || a.team === b.team; }
  /** The closest a target has been in the last fifth of a second, so hits feel fair with delay. */
  reach(p, o) { let d = Math.hypot(o.x - p.x, o.z - p.z); for (const h of o.hist) if (this.t - h.t < .22) d = Math.min(d, Math.hypot(h.x - p.x, h.z - p.z)); return d; }
  /** Strings (strings.mjs): may this kind of strike start now? */
  may(p, kind) { return p.stun <= 0 && canStrike(p.cd, p.link > this.t, p.used, kind); }
  /** A strike starts. True when it grew out of one that landed. */
  chain(p, kind) { const on = p.link > this.t && !p.used.has(kind); if (!on) { p.used = new Set(); p.links = 0; } else p.links++; p.used.add(kind); p.link = 0; p.struck = kind === 'end' ? -9 : this.t; return on; }
  /** A strike landed, which opens the way to the next. */
  open(p) { if (this.t - p.struck > LINK.recent || p.stun > 0) return; p.link = this.t + (this.has(p, 'f0') ? PERK.open : LINK.open); this.emit(p.id, { t: 'link', n: p.links + 1, u: [...p.used], ...(this.has(p, 'f0') ? { o: PERK.open } : {}) }); }
  soft(p) { return this.pvp ? LINK.fade ** p.links : this.has(p, 'f2') ? 1 + PERK.climb * p.links : 1; }
  /** Skill trees (skills.mjs): one list for each fighter. Never between people. */
  get trained() { return !this.pvp && this.mode !== 'raid'; }
  have() { return points(this.progress); }
  has(p, id) { return this.trained && !!p.trees[p.style]?.includes(id); }
  learn(p, l) { if (!this.trained || !Array.isArray(l)) return; p.trees = STYLES.map((_, i) => cleanSkills(l[i], this.have(p))); this.emit(p.id, { t: 'skills', l: p.trees }); }
  art(p, i, h) {
    const a = ARTS[p.style][i]; if (!a || !this.has(p, i ? 'f1' : 's1') || p.a === 3 || p.artAt[i] > this.t || !this.may(p, 'art')) return false; const up = !i && this.has(p, 's2'); this.chain(p, 'art');
    p.artAt[i] = this.t + a.wait * (up ? PERK.artWait : 1) - .06; p.cd = a.cd - .04; p.combo = 0; p.comboT = this.t; p.inv = Math.min(p.inv, .1); p.h = h; p.chargeAt = 0; p.guard = false; this.emit(null, { t: 'swing', id: p.id, k: a.k, h: r2(h) });
    a.hits.forEach((at, n) => { const last = n === a.hits.length - 1; this.swings.push({ p, k: a.k, h, dmg: a.dmg * this.soft(p) * (up ? PERK.art : 1), range: a.range, at: this.t + at, arc: a.arc, push: last ? a.push : 2, soft: a.hits.length, last, batter: a.batter }); }); return true;
  }
  melee(p, plunge, h, aim) {
    if (!this.may(p, plunge ? 'air' : 'light')) return false; this.chain(p, plunge ? 'air' : 'light'); const S = STYLES[p.style]; p.inv = Math.min(p.inv, .1); p.h = h; p.chargeAt = 0; p.guard = false;
    if (plunge) p.combo = p.lit = 0; else { p.lit = this.t - p.comboT < .95 ? Math.min(3, p.lit + 1) : 1; p.combo = this.t - p.comboT < .95 ? (p.combo + 1) % S.chain.length : 0; p.comboT = this.t; }
    const ember = !this.pvp && this.progress.beacons.includes('emberwatch'), k = plunge ? 3 : S.chain[p.combo], dmg = plunge ? MELEE.plunge : (k === 2 && ember ? 44 : S.dmg[k]) * (this.has(p, 's0') ? PERK.edge : 1); p.cd = plunge ? .6 : S.rest[k] - .05;
    this.emit(null, { t: 'swing', id: p.id, k, h: r2(h) }); const s = { p, k, h, dmg: dmg * this.soft(p), aim, range: plunge ? MELEE.plungeRange : S.range + (k === 2 ? S.last : 0), at: this.t + (plunge ? 0 : S.hit[k]) };
    if (plunge) this.land(s); else this.swings.push(s); return true;
  }
  /** A combo finisher: one light strike opens the first, two or more the second. */
  end(p, h, aim) {
    if (!this.may(p, 'end') || !p.lit || this.t - p.comboT > 1.15 || p.a === 3) return false; this.chain(p, 'end'); const e = ENDS[p.style][p.lit > 1 ? 1 : 0]; p.lit = p.combo = 0; p.comboT = -9; p.cd = e.cd - .04; p.inv = Math.min(p.inv, .1); p.h = h; p.chargeAt = 0; p.guard = false;
    this.emit(null, { t: 'swing', id: p.id, k: e.k, h: r2(h) }); e.hits.forEach((at, i) => this.swings.push({ p, k: e.k, h, aim, dmg: e.dmg * this.soft(p), range: e.range, at: this.t + at, arc: e.arc, push: i === e.hits.length - 1 ? e.push : 2, soft: e.soft || 1, last: i === e.hits.length - 1 })); return true;
  }
  /** Relics are for the island and the hearth, never against each other. */
  owns(p, id) { return !this.pvp && (this.progress.relics?.includes(id) || p.own.includes(id)); }
  relic(p, i, h) {
    const R = RELICS[i]; if (!R || !this.owns(p, R.id) || p.cd > 0 || (p.relicAt[R.id] || 0) > this.t) return false; p.relicAt[R.id] = this.t + R.wait - .06; p.cd = R.cd - .04; p.lit = p.combo = 0; p.comboT = -9; p.inv = R.safe ? Math.max(p.inv, R.safe) : Math.min(p.inv, .1); p.h = h; p.chargeAt = 0; p.guard = false;
    this.emit(null, { t: 'relic', id: p.id, i, h: r2(h) }); for (const at of R.hits) this.swings.push({ p, k: 30 + i, h, dmg: R.dmg, range: R.range, at: this.t + at, relic: R }); return true;
  }
  unleash({ p, h, dmg, relic: R }) {
    const S = Math.sin(h), C = Math.cos(h); if (R.id === 'horn') for (const q of this.players.values()) if (q.alive && dist(q, p) < R.range) { q.hp = Math.min(this.hpOf(q), q.hp + 15); this.emit(null, { t: 'heal', id: q.id, by: 'horn' }); }
    for (const f of [...this.foes]) { if (f.dead || !f.on && dist(f, p) > 8) continue; const x = f.x - p.x, z = f.z - p.z, d = Math.hypot(x, z), fwd = x * S + z * C, off = Math.abs(x * C - z * S), up = Math.abs(f.y - p.y) < (f.boss ? 10 : 5);
      if (!up || !(R.shape === 'ring' ? d < R.range + f.r : R.shape === 'line' ? fwd > -f.r && fwd < R.range + f.r && off < R.wide + f.r : d < R.range + f.r && (d < 1.2 + f.r || fwd / (d || 1) > R.arc))) continue;
      const open = f.daze > 0 && !f.struck, crit = open && f.broke; if (open) f.struck = true; this.hurtFoe(f, Math.round(dmg * (crit ? STANCE.crit : open ? GUARD.riposte : 1)), p, 'relic', R.push, crit); if (crit) f.broke = false; if (f.dead) continue; if (!this.batter(f, R.batter, p)) { if (R.hold && !f.boss) this.daze(f, R.hold); else this.flinch(f, true); } }
  }
  /** Were you really sprinting, rolling or in the air? */
  flows(p, k) { return k === 'rush' ? this.t - p.ranAt < .4 : k === 'rise' ? this.t - p.rolledAt < .8 : k.startsWith('low') ? this.t - (p.lowAt ?? -9) < .35 : p.a === 3; }
  flow(p, name, h, aim) {
    const kind = kindOf(name); if (!this.may(p, kind)) return false; const on = this.chain(p, kind), f = STYLES[p.style].flow[name]; p.cd = f.cd - .04; p.inv = Math.min(p.inv, .1); p.h = h; p.chargeAt = 0; p.guard = false; p.combo = 0; p.lit = on ? Math.min(3, p.lit + 1) : 0; p.comboT = this.t;
    this.emit(null, { t: 'swing', id: p.id, k: f.k, h: r2(h) }); this.swings.push({ p, k: f.k, h, aim, dmg: f.dmg * this.soft(p), range: f.range, at: this.t + f.hit }); return true;
  }
  charge(p) { if (p.chargeAt || !(p.cd <= .06 && p.stun <= 0) && !this.may(p, 'heavy')) return; p.chargeAt = this.t; p.guard = false; }
  /** Let go of a wound-up strike. The longer it was held, the harder it lands. */
  heavy(p, h, aim) {
    const HEAVY = STYLES[p.style].heavy;
    const held = p.chargeAt ? this.t - p.chargeAt : 0; p.chargeAt = 0; if (held < HEAVY.wind - .12 || p.stun > 0) return false;
    this.chain(p, 'heavy'); p.cd = HEAVY.cd - .04; p.combo = p.lit = 0; p.comboT = -9; p.inv = Math.min(p.inv, .1); p.h = h; p.guard = false; const u = clamp((held - HEAVY.wind) / (HEAVY.full - HEAVY.wind), 0, 1);
    this.emit(null, { t: 'swing', id: p.id, k: 4, h: r2(h) }); this.swings.push({ p, k: 4, h, aim, dmg: HEAVY.dmg[0] + (HEAVY.dmg[1] - HEAVY.dmg[0]) * u, range: HEAVY.range, at: this.t + HEAVY.hit }); return true;
  }
  /** Forget whatever strike was on its way. */
  drop(p) { p.chargeAt = 0; if (this.swings.some(s => s.p === p)) this.swings = this.swings.filter(s => s.p !== p); }
  rest0(p) { const want = p.want; Object.assign(p, rested(), { want }); this.drop(p); }
  /** The guard is up only while your hands are free. */
  settle(p) { p.guard = p.want && p.alive && !p.away && !p.fly && p.stun <= 0 && !p.chargeAt && p.cd <= .06 && p.inv <= DODGE.inv && p.poise > 0 && p.a < 4 && !this.swings.some(s => s.p === p); }
  /** Knocked off balance: no striking, guarding or dodging until it passes. Not twice in a row, unless it was your own mistake. */
  stagger(p, d, why) {
    if (!p.alive) return; const own = why === 'parry' || why === 'break', firm = own || why === 'recoil'; if (!firm && p.calm > this.t) return; this.drop(p); p.stun = Math.max(p.stun, d); p.calm = this.t + d + GUARD.calm; p.open = own; p.guard = false; p.combo = p.lit = 0; p.comboT = -9;
    this.emit(null, { t: 'stun', id: p.id, d: r2(d), k: why });
  }
  daze(f, d) { if (f.dead || f.locked) return; f.daze = Math.max(f.daze || 0, d); this.drops(f); f.cool = Math.max(f.cool, .5); this.emit(null, { t: 'fstun', i: f.i, d: r2(d) }); }
  /** Whatever it was doing, it stops. */
  drops(f) { f.mv = f.to = null; f.wind = f.charge = f.lift = 0; }
  /** Wears down a creature's stance. True when that breaks it, which leaves it open to one great blow. */
  batter(f, n, p) {
    if (f.dead || f.locked || f.daze > 0 || !n) return false; f.stance -= n; f.stanceT = this.t; if (f.stance > 0) return false;
    f.stance = STANCE[f.kind]; f.broke = true; f.struck = false; this.daze(f, f.boss ? STANCE.boss : STANCE.broken); this.emit(null, { t: 'fbreak', i: f.i, by: p?.id }); return true;
  }
  /** What a raised blade does about a blow: false (nothing), 'parry', 'block' or 'break'. */
  defend(p, by, kind, from, third) {
    if (!p.guard || !from || !(kind === 'heavy' || GUARD.cost[kind]) || Math.hypot(from.x - p.x, from.z - p.z) > .5 && Math.cos(Math.atan2(from.x - p.x, from.z - p.z) - p.h) < GUARD.arc) return false;
    const say = (t, o = {}) => this.emit(null, { t, id: p.id, by: by?.id, k: kind, ...(from.kind ? { i: from.i } : {}), ...o });
    if (p.fresh && this.t - p.wantAt <= STYLES[p.style].parry && kind !== 'heavy' && kind !== 'plunge' && kind !== 'charge' && kind !== 'slam') {
      p.poise = Math.min(GUARD.max, p.poise + 25); p.cd = 0; say('parry'); if ((kind === 'blade' || kind === 'hook') && by) this.stagger(by, GUARD.open, 'parry'); else if (kind === 'swipe') { if (from.boss) { if (!this.batter(from, 45, p)) this.daze(from, 1.1); } else { from.broke = true; this.daze(from, 1.8); } } return 'parry';
    }
    p.poise -= kind === 'heavy' ? GUARD.max : (third ? GUARD.third : GUARD.cost[kind]) * (from.boss ? GUARD.boss : 1) * STYLES[p.style].brace; p.poiseT = this.t; p.fresh = false;
    if (p.poise <= 0) { p.poise = 0; say('break'); this.stagger(p, GUARD.broken, 'break'); return 'break'; }
    if (kind === 'charge') p.inv = Math.max(p.inv, .5); const n = Math.hypot(p.x - from.x, p.z - from.z) || 1, k = third || kind === 'charge' ? 6 : 3; if (kind === 'blade' && by) { by.cd += GUARD.bounce; if (third) this.stagger(by, GUARD.recoil, 'recoil'); } say('block', { kx: r2((p.x - from.x) / n * k), kz: r2((p.z - from.z) / n * k) }); return 'block';
  }
  /** Small things lose their nerve when hit, unless the blow is already on its way. */
  flinch(f, heavy) { if (f.boss || f.dead || f.daze > 0 || f.steady > this.t || STANCE[f.kind] > (heavy ? 48 : 30) || f.mv && f.wind < .3) return; f.steady = this.t + 1.8; if (f.mv) this.emit(null, { t: 'flinch', i: f.i }); this.drops(f); f.cool = Math.max(f.cool, heavy ? .8 : .45); }
  might(p) { return PACE[this.mode].sword * POWER[p.style]; }
  /** The blade arrives. */
  land(s) {
    if (s.relic) return this.unleash(s); const { p, k, h, dmg, range, aim } = s, S = STYLES[p.style]; if (S.cast?.[k]) return this.cast(p, S, k, h, dmg, aim); if (S.storm && k === 4) return this.call(p, S, h, dmg, aim);
    const plunge = k === 3, how = k === 3 ? 'plunge' : k === 4 ? (S.hook ? 'hook' : 'heavy') : 'blade', push = s.push ?? S.push[k], round = ROUND.has(k), heavyish = WEIGHTY.has(k) || k > 20 && s.last, arc = s.arc ?? S.arc[k] ?? (how === 'hook' ? .96 : .2), full = dmg * this.beat(p); let met = 0;
    const hit = (o, d, ry) => {
      if (d > range + (o.r || 0) || o.y - p.y > (LIFTS.has(k) ? 5.6 : 3.4) + ry || p.y - o.y > (k === WAYS.airD ? 5 : 3.4) + ry) return false;
      if (round || d < 1.2 + (o.r || 0)) return true;  const a = Math.atan2(o.x - p.x, o.z - p.z) - h; return Math.cos(a) > arc;
    };
    if (how === 'hook') return this.reel(p, S, h, dmg, hit);
    const at = d => full * (d < S.near && !round && k < 20 ? .55 : 1);
    for (const o of this.players.values()) if (o !== p && o.alive && !this.friendly(p, o) && hit(o, this.reach(p, o), 0)) met += this.hurt(o, at(dist(o, p)) * this.might(p), p, how, push, p, heavyish, k) === true;
    if (S.quake && k === 4) for (const o of this.players.values()) if (o !== p && o.alive && !this.friendly(p, o) && !hit(o, this.reach(p, o), 0) && dist(o, p) < S.quake && o.y - terrain(o.x, o.z) < .4) this.hurt(o, dmg * .35 * this.might(p), p, 'blade', 6, p, true, 2);
    for (const f of this.foes) if (!f.dead && (f.on || dist(f, p) < 6) && hit(f, dist(f, p), f.boss ? 7 : 2)) { met++; const open = f.daze > 0 && !f.struck, crit = open && f.broke; if (open) f.struck = true; this.hurtFoe(f, Math.round(at(Math.max(S.near && f.r > 2 ? 9 : 0, dist(f, p) - f.r)) * (crit ? STANCE.crit : open ? GUARD.riposte : 1)), p, how, push, crit); if (crit) f.broke = false; const heavy = k === 4 || heavyish || LIFTS.has(k) || k === WAYS.lowD; if (!this.batter(f, (s.batter ?? BATTER[k] ?? 12) * HEFT[p.style] / (s.soft || 1), p)) this.flinch(f, heavy); }
    if (S.beat && met) { p.beat = Math.min(5, (this.t < p.beatT ? p.beat : 0) + 1); p.beatT = this.t + S.calm; this.emit(p.id, { t: 'beat', n: p.beat, d: S.calm }); }
  }
  /** How much a boxer's rhythm adds to the blow. */
  beat(p) { const S = STYLES[p.style]; return S.beat && this.t < p.beatT ? 1 + S.beat * p.beat : 1; }
  /** Magic leaves the hand: aimed where the caster was looking. */
  cast(p, S, k, h, dmg, aim) {
    const [n, fan] = S.cast[k], x = aim ? aim.x : Math.sin(h), y = aim ? aim.y : 0, z = aim ? aim.z : Math.cos(h), l = Math.hypot(x, y, z) || 1, flat = Math.hypot(x, z) / l, a = Math.atan2(x, z), v = S.bolt.speed;
    for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * fan; this.shoot(p.x + Math.sin(b) * .8, p.y + 1.35, p.z + Math.cos(b) * .8, Math.sin(b) * flat * v, y / l * v, Math.cos(b) * flat * v, S.bolt.life, p, null, false, { dmg, push: S.push[k] }); }
  }
  /** Lightning on a marked spot, a moment later: walk out of the ring. */
  call(p, S, h, dmg, aim) {
    const T = S.storm; let x = aim ? aim.x : Math.sin(h) * 8, z = aim ? aim.z : Math.cos(h) * 8; const l = Math.hypot(x, z), q = l > T.far ? T.far / l : 1; x = p.x + x * q; z = p.z + z * q;
    this.storms.push({ p, x, z, dmg, r: T.r, at: this.t + T.wait }); this.emit(null, { t: 'mark', x: r2(x), z: r2(z), r: T.r, d: T.wait, by: p.id });
  }
  bang(w) {
    this.emit(null, { t: 'strike', x: r2(w.x), z: r2(w.z), by: w.p.id }); const S = STYLES[w.p.style], from = { x: w.x, z: w.z, id: w.p.id };
    for (const o of this.players.values()) if (o !== w.p && o.alive && !this.friendly(w.p, o) && Math.hypot(o.x - w.x, o.z - w.z) < w.r && o.y < terrain(w.x, w.z) + 5) this.hurt(o, w.dmg * this.might(w.p), w.p, 'heavy', S.push[4] || 13, from, false, 4);
    for (const f of this.foes) if (!f.dead && f.on && Math.hypot(f.x - w.x, f.z - w.z) < w.r + f.r) { this.hurtFoe(f, Math.round(w.dmg), w.p, 'heavy', 13); if (!f.boss && !(f.steady > this.t)) { f.steady = this.t + 2.2; this.daze(f, .9); } }
  }
  /** Something left on the ground: a blow that is on its way, or one that waits for a footstep. */
  lay(p, h) {
    const C = CRAFT[p.style]; if (!p.alive || p.craftCd > 0 || p.stun > 0 || p.fly || p.chargeAt || p.y > terrain(p.x, p.z) + 1.5 && C.arm || p.y < -.9) return false; p.craftCd = C.cd * (this.has(p, 'g0') ? PERK.craftCd : 1) - .05; this.drop(p); p.guard = false; p.cd = Math.max(p.cd, .4);
    const q = resolve(p.x + Math.sin(h) * C.out, p.z + Math.cos(h) * C.out, p.y), w = { id: this.nextId++, p, k: p.style, team: p.team, x: q.x, z: q.z, y: ground(q.x, q.z, p.y + 1), at: this.t + (C.wait || C.arm), end: this.t + (C.life || C.wait) };
    if (C.most) { const mine = this.traps.filter(o => o.p === p && !CRAFT[o.k].wait); while (mine.length >= C.most) this.lift(mine.shift()); } this.traps.push(w); this.emit(null, this.trapCard(w, true)); return true;
  }
  trapCard(w, fresh) { return { t: 'lay', id: w.id, by: w.p.id, k: w.k, x: r2(w.x), y: r2(w.y), z: r2(w.z), h: r2(w.p.h), ...(fresh ? { n: 1 } : {}) }; }
  lift(w) { this.traps = this.traps.filter(o => o !== w); this.emit(null, { t: 'lift', id: w.id }); }
  sweep(p) { for (const w of [...this.traps]) if (!p || w.p === p) this.lift(w); }
  trapStep() {
    for (const w of [...this.traps]) {
      const B = CRAFT[w.k], C = { ...B, r: B.r * (this.has(w.p, 'g1') ? PERK.craftR : 1), dmg: B.dmg * (this.has(w.p, 'g2') ? PERK.craftDmg : 1) }, n = o => Math.hypot(o.x - w.x, o.z - w.z), level = o => Math.abs(o.y - w.y) < 1.6; if (this.t < w.at) continue; if (!C.wait && this.t > w.end) { this.lift(w); continue; }
      if (!C.wait && ![...this.players.values()].some(o => o !== w.p && o.alive && o.inv <= 0 && !this.friendly(w.p, o) && level(o) && n(o) < C.trig) && !this.foes.some(f => !f.dead && f.on && !f.locked && (f.fly || 0) < 3 && n(f) < C.trig + f.r)) continue;
      this.traps = this.traps.filter(o => o !== w); this.emit(null, { t: 'spring', id: w.id, by: w.p.id, k: w.k, x: r2(w.x), y: r2(w.y), z: r2(w.z), h: r2(w.p.h) });
      for (const o of this.players.values()) if (o !== w.p && o.alive && !this.friendly(w.p, o) && n(o) < C.r && Math.abs(o.y - w.y) < 2.6) { const got = this.hurt(o, C.dmg * this.might(w.p), w.p, 'trap', C.push, { x: w.x, z: w.z, id: w.p.id }); if (got === true && C.hold) this.stagger(o, C.hold, 'snare'); }
      for (const f of this.foes) if (!f.dead && f.on && n(f) < C.r + f.r) { this.hurtFoe(f, Math.round(C.dmg), w.p, 'trap', C.push); if (!f.boss && !(f.steady > this.t)) { f.steady = this.t + 2.2; this.daze(f, C.hold ? 1.8 : .5); } }
    }
  }
  /** The thrown scythe catches the first thing in its path and brings it back. */
  reel(p, S, h, dmg, hit) {
    let o = null, d = 1e9; for (const q of this.players.values()) if (q !== p && q.alive && !this.friendly(p, q) && hit(q, this.reach(p, q), 0) && dist(q, p) < d) { d = dist(q, p); o = q; }
    let f = null; for (const q of this.foes) if (!q.dead && (q.on || dist(q, p) < 9) && hit(q, dist(q, p), q.boss ? 7 : 2) && dist(q, p) - q.r < d) { d = dist(q, p) - q.r; f = q; o = null; }
    if (o) { const got = this.hurt(o, dmg * this.might(p), p, 'hook', 0, p, false, 4); if (got === true) this.emit(null, { t: 'hook', id: p.id, to: o.id }); }
    else if (f) { this.hurtFoe(f, Math.round(dmg), p, 'hook', 0); this.emit(null, { t: 'hook', id: p.id, i: f.i }); if (!f.boss && !f.dead && !f.locked) { const n = dist(f, p) || 1, to = S.hook + f.r, q = resolve(p.x + (f.x - p.x) / n * to, p.z + (f.z - p.z) / n * to, f.y); if (n > to) { f.x = q.x; f.z = q.z; f.y = terrain(f.x, f.z) + f.fly; } this.daze(f, .8); } }
  }
  bolt(p, dx, dy, dz) {
    if (p.boltCd > 0 || p.stun > 0 || (!this.pvp && !this.progress.beacons.includes('dawnspire'))) return; const n = Math.hypot(dx, dy, dz); if (n < .01) return;
    p.boltCd = BOLT.cd - .05; p.inv = Math.min(p.inv, .1); this.shoot(p.x + dx / n * .8, p.y + 1.35, p.z + dz / n * .8, dx / n * BOLT.speed, dy / n * BOLT.speed, dz / n * BOLT.speed, BOLT.life, p, null);
  }
  shoot(x, y, z, vx, vy, vz, life, by, foe, chill, own) {
    const s = { id: this.nextId++, x, y, z, vx, vy, vz, life, by, foe, chill, dmg: foe ? foe.dmg * .8 : own ? own.dmg : BOLT.dmg, push: own?.push ?? 4, own: own && by ? by.style + 1 : 0 }; this.shots.push(s);
    this.emit(null, { t: 'shot', id: s.id, x: r2(x), y: r2(y), z: r2(z), vx: r2(vx), vy: r2(vy), vz: r2(vz), l: life, by: by?.id, team: by && this.pvp ? by.team : -1, k: foe ? (chill ? 2 : 1) : own ? (STYLES[by.style].id === 'bow' ? 4 : 3) : 0 });
  }
  hurt(p, dmg, by, kind, push = 0, from = by, third = false, k = -1) {
    if (!p.alive || this.phase === 'over' || p.inv > 0 && kind !== 'storm') return false;
    const kept = this.defend(p, by, kind, from, third); if (kept === 'parry' || kept === 'block' || kept === 'break' && kind !== 'heavy') return kept; if (kept) dmg *= .5;
    const rip = !kept && p.stun > 0 && p.open && !!by && kind !== 'bolt', G = STYLES[p.style].grit, tough = !!G && !!by && (kind === 'bolt' || kind === 'blade' && (k < 2 || k === WAYS.low)) && (p.chargeAt > 0 || this.swings.some(s => s.p === p)), wound = !tough && p.chargeAt > 0 && !!by && (kind === 'blade' || kind === 'hook'); if (tough) push *= G; if (rip) { dmg *= GUARD.riposte; p.open = false; }
    dmg = Math.round(dmg); if (this.pvp) p.pct = Math.min(999, p.pct + dmg); else p.hp -= dmg; if (by) p.credit = { id: by.id, t: this.t }; if (!this.pvp) p.inv = Math.max(p.inv, .55); p.lastHurt = this.t; this.spill(p);
    let kx = 0, kz = 0, vy = 0, fly = false, doom = false; if (this.pvp && push) { push = Math.min(FLING.most, flung(push, p.pct, PACE[this.mode]) / STYLES[p.style].weight) * (kept ? .5 : 1); fly = push >= FLING.loose || LIFTS.has(k) && !kept; doom = push >= PACE[this.mode].gone; if (fly) vy = LIFTS.has(k) ? clamp(9 + push * .2, 10, 16) : clamp(push * .38, 6, 14); if (LIFTS.has(k)) push *= .7; if (k === WAYS.airD && !kept && p.a === 3 && !doom) { fly = true; vy = -18; } }
    if (from && push) { const d = Math.hypot(p.x - from.x, p.z - from.z) || 1; kx = (p.x - from.x) / d * push; kz = (p.z - from.z) / d * push; }
    if (kind === 'hook' && !tough) { const n = dist(p, by) || 1, go = Math.max(0, n - STYLES[by.style].hook), sp = Math.min(46, go * 6); kx = (by.x - p.x) / n * sp; kz = (by.z - p.z) / n * sp; if (p.bot) { const q = resolve(p.x + kx / 6, p.z + kz / 6, p.y); p.x = q.x; p.z = q.z; } }
    this.emit(null, { t: 'hit', id: p.id, by: by?.id, d: dmg, hp: this.pvp ? p.pct : Math.max(0, p.hp), k: kind, ...(k >= 0 ? { s: k } : {}), ...(fly ? { vy: r2(vy) } : {}), ...(doom ? { o: 1 } : {}), kx: r2(kx), kz: r2(kz), ...(rip ? { r: 1 } : {}) });
    if (by && by !== p && !kept && kind !== 'trap') this.open(by); p.link = 0;
    if (fly) { this.drop(p); p.guard = false; p.stun = 0; p.fly = this.t + 2.6; p.flew = this.t; p.inv = Math.max(p.inv, .3); p.doom = doom ? this.t + .75 : 0; p.last = Math.min(p.last, this.t); p.sent = kind; if (p.bot) { p.kv = { x: kx, y: vy, z: kz, save: !doom && this.random() < .55 ? this.t + FLING.save + this.random() * .3 : 1e9 }; p.y += .1; } return kept || true; }
    if (p.bot && push) { const q = resolve(p.x + kx * .12, p.z + kz * .12, p.y); p.x = q.x; p.z = q.z; }
    if (!this.pvp && p.hp > 0 && !kept && from?.boss && (kind === 'slam' || kind === 'charge')) { this.stagger(p, 1.05, 'floor'); p.inv = Math.max(p.inv, 1.5); }
    if (p.hp <= 0) this.fall(p, by, kind); else if (by && !kept) { if (kind === 'heavy') this.stagger(p, .6, 'heavy'); else if (kind === 'hook') this.stagger(p, .5, 'hit'); else if (kind === 'plunge') this.stagger(p, .4, 'hit'); else if (wound) this.stagger(p, .35, 'stop'); else if (k === WAYS.lowD) this.stagger(p, .42, 'hit'); else if (third) this.stagger(p, .3, 'hit'); }
    return kept || true;
  }
  fall(p, by, kind) {
    p.alive = false; p.hp = 0; p.fly = p.doom = 0; p.kv = null; this.rest0(p); p.falls++; p.fellAt = { x: p.x, z: p.z }; p.respawn = this.t + (this.mode === 'war' ? 4.5 : 3);
    if (!by && p.credit && this.t - p.credit.t < 6) by = this.players.get(p.credit.id);
    if (by && by !== p) by.kos++;
    this.emit(null, { t: 'ko', id: p.id, by: by && by !== p ? by.id : null, k: kind, r: r2(p.respawn - this.t) });
    if (this.pvp && this.phase === 'play') {
      if (this.mode === 'war') this.score[1 - p.team] += 5;
      else { this.score[1 - p.team]++; if (this.score[1 - p.team] < this.rule.score) this.reset = this.t + 2.6; }
    }
  }

  /* ---------- matches ---------- */
  newRound() {
    this.phase = 'ready'; this.phaseEnd = this.t + 5; this.score = [0, 0]; this.reset = 0; this.shots.length = this.storms.length = 0; this.sweep();
    for (const o of this.points) { o.owner = -1; o.by = -1; o.hold = 0; }
    for (const p of this.players.values()) { p.kos = p.falls = p.caps = 0; this.toSpawn(p); }
    this.emit(null, { t: 'phase', ...this.phaseCard() });
  }
  phaseCard() { return { phase: this.phase, left: r2(this.phaseEnd - this.t), score: this.score.map(Math.floor), win: this.win ?? -1, cards: [...this.players.values()].map(p => this.card(p)) }; }
  match(dt) {
    if (this.phase === 'ready' && this.t >= this.phaseEnd) { this.phase = 'play'; this.phaseEnd = this.t + this.rule.time; this.emit(null, { t: 'phase', ...this.phaseCard() }); }
    if (this.phase === 'over') { if (this.t >= this.phaseEnd) { this.win = -1; this.newRound(); } return; }
    if (this.phase !== 'play') return;
    for (const o of this.points) {
      const n = [0, 0]; for (const p of this.players.values()) if (p.alive && Math.hypot(p.x - o.x, p.z - o.z) < WAR.radius && Math.abs(p.y - terrain(o.x, o.z)) < 6) n[p.team]++;
      const lead = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1;
      if (lead >= 0 && lead !== o.owner) {
        if (o.by !== lead) { o.hold -= dt * 1.4; if (o.hold <= 0) { o.hold = 0; o.by = lead; } } else o.hold += dt * (.75 + .25 * n[lead]) / 4;
        if (o.hold >= 1) {
          o.owner = lead; o.hold = 1; for (const p of this.players.values()) if (p.team === lead && p.alive && Math.hypot(p.x - o.x, p.z - o.z) < WAR.radius) p.caps++;
          this.emit(null, { t: 'cap', id: o.id, team: lead });
        }
      } else if (lead < 0 && !n[0] && !n[1] && o.owner < 0) o.hold = Math.max(0, o.hold - dt * .15);
      else if (lead === o.owner && o.by !== lead) { o.by = lead; o.hold = 1; }
      if (o.owner >= 0) this.score[o.owner] += dt * .8;
    }
    for (const p of this.players.values()) if (p.alive) { // thrown through the storm wall, or right off the island
      const out = Math.hypot(p.x - this.rule.center.x, p.z - this.rule.center.z) - this.rule.storm;
      if (p.doom && this.t >= p.doom) { this.fall(p, null, 'sky'); continue; }
      if (out <= 0) continue; if (p.fly || this.mode === 'duel' && out > 5) { this.fall(p, null, 'ring'); continue; }
      p.stormT = (p.stormT || 0) + dt; if (p.stormT > .5) { p.stormT = 0; this.hurt(p, 6, null, 'storm'); if (p.pct >= PACE[this.mode].storm) this.fall(p, null, 'storm'); }
    }
    if (this.reset && this.t > this.reset) { this.reset = 0; for (const p of this.players.values()) this.toSpawn(p); this.shots.length = this.storms.length = 0; this.sweep(); }
    const [a, b] = this.score, done = a >= this.rule.score || b >= this.rule.score || this.t >= this.phaseEnd;
    if (done) {
      this.phase = 'over'; this.win = Math.floor(a) === Math.floor(b) ? -1 : a > b ? 0 : 1; this.phaseEnd = this.t + 12; this.reset = 0;
      for (const p of this.players.values()) if (p.team === this.win) p.wins++;
      this.emit(null, { t: 'phase', ...this.phaseCard() });
    }
  }

  /* ---------- creatures ---------- */
  addFoe(kind, x, z, boss) {
    const k = KINDS[kind], f = { i: this.foes.length, kind, boss: boss || null, name: boss?.name || k.name, max: boss?.hp || k.hp, hp: boss?.hp || k.hp, stance: STANCE[kind], stanceT: -9, mv: null, mt: 0, mi: 0, lift: 0, last: '', hx: x, hz: z, x, z, y: terrain(x, z), h: 0, r: k.r, dmg: k.dmg, speed: k.speed, fly: k.fly || 0, cool: 1.4, wind: 0, act: '', charge: 0, cycle: 0, phase: 1, on: false, dead: false, back: 0, hist: [] };
    this.foes.push(f); return f;
  }
  hurtFoe(f, d, p, how, push = 0, crit = false) {
    if (f.locked || f.dead) return; if (!f.on) this.wake(f); f.hp -= d;
    if (!f.boss && p) { const n = dist(f, p) || 1; const go = .7 + (push >= 9 ? 2.2 : .8) * (1 - clamp(f.hp / f.max, 0, 1)), q = resolve(f.x + (f.x - p.x) / n * go, f.z + (f.z - p.z) / n * go, f.y); f.x = q.x; f.z = q.z; }
    this.emit(null, { t: 'fhit', i: f.i, by: p?.id, d, hp: Math.max(0, f.hp), s: r2(clamp(f.stance / STANCE[f.kind], 0, 1)), ...(crit ? { r: 1 } : {}) }); if (p?.used && ['blade', 'heavy', 'hook', 'plunge', 'bolt'].includes(how)) this.open(p);
    if (f.hp > 0) return;
    f.dead = true; f.on = false; this.drops(f); f.back = f.boss || f.guard ? Infinity : this.t + 200; this.shots = this.shots.filter(s => s.foe !== f); this.waves = this.waves.filter(w => w.foe !== f); this.strikes = this.strikes.filter(w => w.foe !== f);
    this.emit(null, { t: 'fdead', i: f.i });
    this.won(f);
  }
  /** What beating a creature gives everyone. */
  won(f) {
    const g = this.progress;
    if (f.boss) { if (!g.bosses.includes(f.boss.id)) g.bosses.push(f.boss.id); for (const q of this.players.values()) if (q.alive) q.hp = this.hpOf(q); this.emit(null, { t: 'boss', id: f.boss.id }); this.sync('boss'); }
    else { g.fruit = Math.min(99, g.fruit + 1); this.sync(); }
  }
  wake(f) {
    f.on = true; f.cool = 1.5; const n = Math.max(1, this.humans());
    if (f.boss) { f.max = Math.round(f.boss.hp * (1 + .6 * (n - 1))); f.hp = f.max; }
    this.emit(null, { t: 'fwake', i: f.i, max: f.max, hp: f.hp });
  }
  rest(f) { f.on = false; f.hp = f.max; f.x = f.hx; f.z = f.hz; f.y = terrain(f.x, f.z) + f.fly; this.drops(f); f.daze = 0; f.stance = STANCE[f.kind]; f.phase = 1; this.shots = this.shots.filter(s => s.foe !== f); this.waves = this.waves.filter(w => w.foe !== f); this.strikes = this.strikes.filter(w => w.foe !== f); this.emit(null, { t: 'frest', i: f.i }); }
  /** Starts one of its attacks (MOVES in beasts.mjs) at someone or something. */
  begin(f, m, aim) { f.mv = m; f.mt = 0; f.mi = 0; f.aim = aim; f.last = m.n; f.to = null; f.lift = 0; f.wind = m.hits[0].at; f.met = new Set(); this.emit(null, { t: 'tell', i: f.i, k: m.n, d: m.hits[0].at }); }
  face(f, o, dt, rate) { const a = Math.atan2(o.x - f.x, o.z - f.z) - f.h, d = Math.atan2(Math.sin(a), Math.cos(a)); f.h += clamp(d, -rate * dt, rate * dt); return Math.abs(d); }
  /** One step of an attack. go(vx, vz) moves it and hands back a wall it ran into, if any. */
  run(f, dt, go) {
    const m = f.mv, h = m.hits[f.mi]; f.mt += dt; if (f.aim?.alive === false) f.aim = null; const a = f.aim, who = a && a.alive !== undefined && a.k === undefined;
    if (h) {
      f.wind = Math.max(0, h.at - f.mt); if (a && !f.charge && f.wind > (h.lock ?? .3) && !h.aft) this.face(f, a, dt, f.boss ? 3.6 : 7); f.dx = Math.sin(f.h); f.dz = Math.cos(f.h);
      if (h.go && who && f.wind < .22 && dist(a, f) > f.r + .9) go(f.dx * h.go, f.dz * h.go);
      if (h.leap && f.wind < h.leap) { if (!f.to) { const n = who ? clamp(dist(a, f) - .4, 0, m.far + f.r) : 0; f.to = { x: f.dx * n / h.leap, z: f.dz * n / h.leap }; } if (f.wind > 0) go(f.to.x, f.to.z); const u = 1 - f.wind / h.leap; f.lift = (f.boss ? 5.5 : 2.2) * 4 * u * (1 - u); }
      if (h.dash && f.mt >= h.at) {
        if (!f.charge) { f.met.clear(); this.emit(null, { t: 'dash', i: f.i }); } f.charge = 1; const w = go(f.dx * h.dash, f.dz * h.dash);
        for (const q of this.players.values()) if (q.alive && !f.met.has(q.id) && dist(q, f) < f.r + .9 && Math.abs(q.y - f.y) < 4 + (f.boss ? f.fly : 0)) { const k = this.hurt(q, f.dmg * (h.m || 1), null, 'charge', 14, f); if (k) f.met.add(q.id); }
        if (w) this.bump(f, w); if (w || f.mt >= h.at + h.for || f.boss && !this.hold && Math.hypot(f.x - f.hx, f.z - f.hz) > 27) { f.charge = 0; f.mi++; this.emit(null, { t: 'spent', i: f.i }); if (w) f.mt = Math.max(f.mt, h.at + h.for); }
      } else if (f.mt >= h.at - 1e-6) { f.lift = 0; f.to = null; this.deal(f, h, a); f.mi++; }
    }
    if (f.mt >= m.end) { this.drops(f); f.cool = f.boss ? .25 + this.random() * (.95 - f.phase * .2) : .4 + this.random() * .9; f.beat = (f.beat || 0) + 1; }
  }
  bump() {}
  /** The blow itself. */
  deal(f, h, a) {
    const x = f.x + f.dx * (h.out || 0), z = f.z + f.dz * (h.out || 0), dmg = f.dmg * (h.m || 1), kind = h.red ? 'slam' : 'swipe'; this.emit(null, { t: 'swipe', i: f.i, n: f.mi, ...(h.slam ? { x: r2(x), z: r2(z), r: h.slam } : {}) });
    if (h.arc || h.slam) for (const q of this.players.values()) {
      if (!q.alive || q.y - terrain(q.x, q.z) > (h.slam ? 1.3 : 4.5 + (f.boss ? f.fly : 0))) continue; const n = h.slam ? Math.hypot(q.x - x, q.z - z) : dist(q, f); if (n > (h.slam ? h.slam : f.r + h.arc)) continue;
      if (h.arc && n > f.r * .6 && Math.cos(Math.atan2(q.x - f.x, q.z - f.z) - f.h + (h.aft ? Math.PI : 0)) < (h.cos ?? .1)) continue; this.hurt(q, dmg, null, h.chill ? 'chill' : kind, h.push || 10, f);
    }
    if (h.ring) { const n = f.phase > 1 && (f.kind === 'sovereign' || f.kind === 'basalt' && f.phase > 2) ? 2 : 1; for (let i = 0; i < n; i++) this.waves.push({ foe: f, x, z, r: 1 - i * 8, hit: new Set() }); this.emit(null, { t: 'wave', x: r2(x), z: r2(z), n, k: f.kind }); }
    if (h.marks) for (const q of this.players.values()) if (q.alive && dist(q, f) < 60) for (let i = 0; i < h.marks - 1 + f.phase; i++) {
      const b = this.random() * 6.283, s = i ? 3 + this.random() * 6 : 0, w = { foe: f, x: q.x + Math.sin(b) * s, z: q.z + Math.cos(b) * s, at: this.t + 1.05 + i * .22, r: 3 }; this.strikes.push(w); this.emit(null, { t: 'mark', x: r2(w.x), z: r2(w.z), r: w.r, d: r2(w.at - this.t), k: f.kind });
    }
    if (h.shots) {
      const p = a || { x: f.x + f.dx * 9, y: f.y, z: f.z + f.dz * 9 }, n = h.shots + (f.boss ? (f.phase - 1) * 2 : 0), sy = f.y + (f.boss ? 2 : 1), sp = f.boss ? 17 + f.phase : 15, L = Math.hypot(p.x - f.x, p.y + 1 - sy, p.z - f.z) || 1, base = Math.atan2(p.x - f.x, p.z - f.z), flat = Math.hypot(p.x - f.x, p.z - f.z) / L;
      for (let i = 0; i < n; i++) { const b = base + (i - (n - 1) / 2) * h.fan; this.shoot(f.x, sy, f.z, Math.sin(b) * flat * sp, (p.y + 1 - sy) / L * sp, Math.cos(b) * flat * sp, 3, null, f, f.kind === 'wisp' || f.kind === 'tidecaller'); }
    }
  }
  /** Only so many may come at one person at once; the rest prowl. Bosses do not wait. */
  turnFor(f, p) { if (f.boss) return true; const far = RANGED.has(f.kind); let n = 0, on = 0; for (const o of this.foes) if (o !== f && o.on && !o.dead) { if (dist(o, p) < 20) on++; if (o.mv && o.aim === p && RANGED.has(o.kind) === far) n++; } return n < (far ? 2 : on > 4 ? 2 : 1); }
  /** Picks and starts an attack if it has one for this distance. */
  attack(f, p, d) { if (f.cool > 0 || !this.turnFor(f, p)) return false; const a = Math.atan2(p.x - f.x, p.z - f.z) - f.h, m = pick(f, Math.max(0, d - f.r), Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > FLANK, !!p.sip, () => this.random()); if (!m) return false; this.begin(f, m, p); return true; }
  foeStep(f, dt) {
    if (f.dead) { if (this.t > f.back && ![...this.players.values()].some(p => dist(p, f) < 90)) { f.dead = false; f.hp = f.max; f.stance = STANCE[f.kind]; f.x = f.hx; f.z = f.hz; this.emit(null, { t: 'fback', i: f.i }); } return; }
    let p = null, d = 1e9; for (const q of this.players.values()) if (q.alive && !q.away) { const n = dist(q, f); if (n < d) { d = n; p = q; } }
    if (!p) { if (f.on) this.rest(f); return; }
    const home = Math.hypot(p.x - f.hx, p.z - f.hz), dy = Math.abs(p.y - f.y + f.fly);
    if (f.kind === 'sovereign') f.locked = seals(this.progress) < 4;
    if (!f.on) {
      if (f.locked) { if (home < 34 && (f.said || 0) < this.t) { f.said = this.t + 14; this.emit(p.id, { t: 'say', s: 'Four storm seals bind the Sovereign. Break them first.' }); } return; }
      if (home < (f.boss ? 24 : f.guard ? 17 : 21) && dy < (f.boss ? 14 : 9)) this.wake(f); else return;
    }
    if (home > (f.boss ? 62 : 48) || !f.boss && !f.guard && TOWNS.some(t => dist(t, p) < 38)) { this.rest(f); return; }
    if (f.boss) { const ph = f.hp / f.max < .33 ? 3 : f.hp / f.max < .66 ? 2 : 1; if (ph > f.phase) { f.phase = ph; this.emit(null, { t: 'rage', i: f.i, n: ph }); } }
    if (this.t - f.stanceT > STANCE.wait) f.stance = Math.min(STANCE[f.kind], f.stance + STANCE.regen * dt);
    const go = (vx, vz) => { const q = resolve(f.x + vx * dt, f.z + vz * dt, terrain(f.x, f.z), f.r * .6); if (terrain(q.x, q.z) > .2 || f.fly) { f.x = q.x; f.z = q.z; } return null; }, floor = () => { f.y = terrain(f.x, f.z) + f.fly + (f.lift || 0); };
    if (f.mv) { this.run(f, dt, go); floor(); return; }
    f.cool -= dt; if (this.attack(f, p, d)) { floor(); return; } this.prowl(f, p, d, dt, go); floor();
  }
  /** Between attacks: close in when it is its turn, otherwise circle and watch. */
  prowl(f, p, d, dt, go) {
    const tx = (p.x - f.x) / (d || 1), tz = (p.z - f.z) / (d || 1), far = RANGED.has(f.kind), wait = f.cool > .25 || !this.turnFor(f, p); this.face(f, p, dt, f.boss ? 2.8 : 6);
    const want = f.boss ? (far && (f.beat || 0) % 5 < 3 ? 13 : f.r + (wait ? 2.6 : 1.4)) : far ? 11 : f.r + (wait ? 3.4 : 1.2), gap = d - want;
    if (gap > .3) { const w = !f.boss && steer(f, p, this.t) || { x: tx, z: tz }, v = f.speed * Math.min(1, .35 + gap * .4) * (gap > 9 ? 1.25 : 1); go(w.x * v, w.z * v); } else if (gap < (far ? -4 : -1.2)) go(-tx * f.speed * .55, -tz * f.speed * .55);
    if (gap < 3) { const s = (f.i % 2 ? 1 : -1) * (Math.sin(this.t * .23 + f.i * 1.7) > -.55 ? 1 : -1) * f.speed * (f.boss ? .28 : .42); go(tz * s, -tx * s); }
    if (!f.boss) for (const o of this.foes) if (o !== f && o.on && !o.dead) { const n = dist(o, f), m = o.r + f.r + .5; if (n < m && n > .01) go((f.x - o.x) / n * 2.4, (f.z - o.z) / n * 2.4); }
  }

  /* ---------- bots ---------- */
  botFly(p, dt) {
    const v = p.kv, n = 3, h = dt / n; if (this.t >= v.save) { v.save = 1e9; v.x *= .35; v.z *= .35; v.y = Math.max(v.y, 4); p.fly = 0; p.rolledAt = this.t; p.inv = Math.max(p.inv, .25); this.emit(null, { t: 'roll', id: p.id }); }
    for (let i = 0; i < n; i++) { const d = Math.exp(-FLING.drag * h), x = p.x + v.x * h, z = p.z + v.z * h, q = resolve(x, z, p.y); if (Math.hypot(q.x - x, q.z - z) > .05) { v.x *= -.35; v.z *= -.35; } p.x = q.x; p.z = q.z; v.x *= d; v.z *= d; v.y -= 25 * h; p.y += v.y * h; const g = Math.max(ground(p.x, p.z, p.y + .2), -1.15); if (p.y <= g && v.y < 0) { p.y = g; const slam = p.fly > 0; p.kv = null; p.fly = 0; p.a = 0; if (slam && !p.doom) { p.inv = Math.max(p.inv, .5); p.stun = Math.max(p.stun, .45); p.calm = this.t + .45 + GUARD.calm; } return; } }
    p.a = p.fly ? 8 : 3;
  }
  /** Where a bot throws: at where you are heading, and not perfectly. */
  guess(p, foe, lead, e) { const q = foe.hist.length > 4 ? foe.hist[0] : foe, w = this.random; return { x: foe.x + (foe.x - q.x) * 3 * lead - p.x + (w() - .5) * e * 2, y: foe.y - p.y - .2 + (w() - .5) * e * .5, z: foe.z + (foe.z - q.z) * 3 * lead - p.z + (w() - .5) * e * 2 }; }
  /** Who a bot has its eye on, and whether it cares to fight them. */
  prey(p) { let foe = null, fd = 1e9; for (const q of this.players.values()) if (q.alive && q.team !== p.team) { const d = dist(q, p) * (q.inv > 0 ? 1.5 : 1); if (d < fd) { fd = d; foe = q; } } return [foe, fd]; }
  wants() { return true; }
  /** Bots string strikes together too, though not every time. */
  string(p, foe, fd, dt) {
    if (this.random() > dt * 5) return false; if (p.lit > 1 && p.a !== 3 && !p.fallV && this.random() < .5) return this.end(p, p.h, null);
    const n = p.fallV ? (foe.y - p.y > 1.2 ? 'airU' : 'air') : this.random() < .5 ? 'lowU' : 'low'; if (!p.fallV) p.duck = .3; return this.may(p, kindOf(n)) && this.flow(p, n, p.h, null);
  }
  botStep(p, dt) {
    const S = STYLES[p.style], HEAVY = S.heavy, K = S.keep, B = S.bite, far = !!S.cast;
    if (!p.alive || this.phase === 'over' || this.phase === 'ready') { p.a = 0; p.want = false; p.chargeAt = 0; return; } if (p.kv) { this.botFly(p, dt); return; } const held = p.stun > 0;
    const [foe, fd] = this.prey(p);
    if (!(p.think > this.t)) {
      p.think = this.t + .4 + this.random() * .5; p.side = this.random() < .5 ? -1 : 1; p.sees = foe && fd < 45 && clear(p.x, p.y + 1.5, p.z, foe.x, foe.y + 1.2, foe.z);
      if (this.mode === 'war' && (!p.goal || this.random() < .2 || p.goal.owner === p.team)) { const open = this.points.filter(o => o.owner !== p.team); p.goal = (open.length ? open : this.points).slice().sort((a, b) => dist(a, p) * (.7 + this.random() * .7) - dist(b, p) * (.7 + this.random() * .7))[0]; }
      const r = this.random(), close = foe && fd < (STYLES[foe.style].cast ? 14 : Math.max(5, STYLES[foe.style].bite)); p.dodge = close && r < .2; p.spot = this.random() < .35; if (close && !p.chargeAt && !p.fallV && this.random() < .16) p.fallV = -9.4; const up = close && r > .55 && !p.chargeAt; if (up !== p.want) { p.want = up; if (up) { p.fresh = this.t - p.wantOff > GUARD.rearm; p.wantAt = this.t; } else p.wantOff = this.t; }
      p.smash = foe && fd < Math.max(5, HEAVY.range - 1) && (foe.guard && !S.hook ? this.random() < .75 : this.random() < (S.hook || far ? .3 : .12)); p.wary = this.random() < .6;
    }
    const goal = this.mode === 'duel' ? this.rule.center : p.goal, near = foe && fd < (this.mode === 'duel' ? 80 : 20) && p.sees && this.wants(p, foe, fd); let tx = 0, tz = 0, run = 7.6 * S.run;
    if (near) {
      const dx = (foe.x - p.x) / fd, dz = (foe.z - p.z) / fd; p.h = Math.atan2(foe.x - p.x, foe.z - p.z); const press = p.pct < 95 || this.mode === 'duel' || fd < 3;
      if (K > 3.5 && fd < K * .6 && !p.chargeAt) { tx = -dx * .5 + dz * p.side * .4; tz = -dz * .5 - dx * p.side * .4; } else if (fd > K) { tx = dx * (press ? 1 : -.7) + dz * p.side * .55; tz = dz * (press ? 1 : -.7) - dx * p.side * .55; } else { tx = dz * p.side * .6; tz = -dx * p.side * .6; }
      if (!held) {
        if (p.chargeAt) { const n = this.t - p.chargeAt; if (n > HEAVY.wind + .1 && (fd < HEAVY.range - .4 || n > HEAVY.full + .2)) this.heavy(p, p.h, far ? this.guess(p, foe, S.storm ? S.storm.wait + .2 : fd / S.bolt.speed + .2, S.storm ? 1.6 : fd * .05) : null); }
        else if (p.smash && !p.want && fd < Math.max(5, HEAVY.range - 1) && p.cd <= 0) { p.smash = false; this.charge(p); }
        else if (p.link > this.t && !p.want && fd < Math.max(B, 3.6) && this.string(p, foe, fd, dt)) { /* flowed on */ }
        else if (foe.chargeAt && p.wary && this.t - foe.chargeAt > .4 && fd > 3.2) p.dodge = true;
        else if (far && fd < 3.6 && p.cd <= 0 && !p.want && this.random() < dt * 3) this.flow(p, 'rise', p.h);
        else if (!far && fd < 3.8 && p.cd <= 0 && !p.want && this.t - p.rolledAt < .7 && this.t - p.rolledAt > .3) this.flow(p, 'rise', p.h);
        else if (!far && fd > B && fd < B + 1.8 && p.cd <= 0 && !p.want && p.wary && this.random() < dt * 3) { p.lunge = .22; this.flow(p, 'rush', p.h); }
        else if (p.craftCd <= 0 && p.cd <= 0 && !p.want && !p.fallV && !p.chargeAt && (CRAFT[p.style].wait ? fd < CRAFT[p.style].out + CRAFT[p.style].r - .6 : fd < (STYLES[p.style].cast ? 17 : 11)) && this.random() < dt * 1.4) { p.duck = .5; this.lay(p, p.h); }
        else if (p.fallV && p.cd <= 0 && fd < (far ? 12 : S.flow.airF.range - .3) && this.random() < dt * 7) { const up = foe.y - p.y, n = up > 1.2 && fd < 3.4 ? 'airU' : up < -1.1 && fd < 3 ? 'airD' : fd < 3.2 && this.random() < .4 ? 'air' : 'airF'; if (n === 'airF' || !far || fd < 3.4) this.flow(p, n, p.h, far ? this.guess(p, foe, fd / S.bolt.speed + .16, fd * .05) : null); }
        else if (foe.a === 3 && foe.y - p.y > .8 && fd < 3.4 && p.cd <= 0 && !p.want && p.wary && this.random() < dt * 6) { p.duck = .5; this.flow(p, 'lowU', p.h); }
        else if (!p.fallV && p.cd <= 0 && !p.want && fd < 3.2 && this.random() < dt * 1.3) { p.duck = .45; const r = this.random(); this.flow(p, r < .4 ? 'low' : r < .7 ? 'lowD' : 'lowU', p.h); }
        else if (!p.fallV && p.cd <= 0 && !p.want && fd > 3 && fd < (far ? 11 : S.flow.lowF.range - .2) && this.random() < dt * .8) { p.duck = .5; this.flow(p, 'lowF', p.h, far ? this.guess(p, foe, fd / S.bolt.speed + .2, fd * .05) : null); }
        else if (p.lit > 0 && p.cd <= 0 && !p.want && !p.fallV && fd < ENDS[p.style][p.lit > 1 ? 1 : 0].range - .3 && this.t - p.comboT < 1.1 && this.random() < dt * 2.4) this.end(p, p.h);
        else if (fd < B && p.cd <= 0 && !p.want && this.random() < dt * (foe.stun > 0 || foe.chargeAt ? 12 : 5)) this.melee(p, false, p.h, far ? this.guess(p, foe, fd / S.bolt.speed + .16, fd * .05) : null);
      }
      if (!held && !p.chargeAt && fd > 6 && fd < 34 && p.boltCd <= 0 && this.random() < dt * 1.1) { const e = fd * .05, lead = fd / BOLT.speed; const v = foe.hist.length > 4 ? { x: (foe.x - foe.hist[0].x) * 3, z: (foe.z - foe.hist[0].z) * 3 } : { x: 0, z: 0 }; this.bolt(p, foe.x + v.x * lead - p.x + (this.random() - .5) * e * 2, foe.y - p.y - .2 + (this.random() - .5) * e, foe.z + v.z * lead - p.z + (this.random() - .5) * e * 2); }
      if (!held && p.dodge && p.dodgeCd <= 0) { p.dodge = false; this.drop(p); p.dodgeCd = 1.4; const R = p.spot ? SPOT : S.roll, v = p.spot ? 0 : R.len / R.time / 7.6; p.inv = Math.max(p.inv, R.inv); p.roll = R.time; p.rolledAt = this.t; p.rx = dz * p.side * v; p.rz = -dx * p.side * v; this.emit(null, { t: 'roll', id: p.id, ...(p.spot ? { k: 'spot' } : {}) }); }
    } else if (goal) {
      const d = Math.hypot(goal.x - p.x, goal.z - p.z); if (d > (this.mode === 'duel' ? 6 : 4)) { const w = steer(p, goal, this.t); tx = w ? w.x : (goal.x - p.x) / d; tz = w ? w.z : (goal.z - p.z) / d; run = d > 25 ? 11 : 7.6; } else { tx = Math.cos(this.t * .6 + p.think) * .4; tz = Math.sin(this.t * .6) * .4; }
      if (p.stuck > .5) { const a = p.side * 1.2, c = Math.cos(a), s = Math.sin(a); [tx, tz] = [tx * c - tz * s, tx * s + tz * c]; if (p.stuck > 2.2) p.stuck = 0; }
      if (tx || tz) p.h = Math.atan2(tx, tz);
    }
    { const c = this.rule.center, ox = p.x - c.x, oz = p.z - c.z, o = Math.hypot(ox, oz); if (o > this.rule.storm - 3 && !(p.roll > 0)) { tx = tx * .3 - ox / o; tz = tz * .3 - oz / o; } }
    if (p.wary) for (const w of this.traps) if (!this.friendly(p, w.p) && w.p !== p) { const ox = p.x - w.x, oz = p.z - w.z, o = Math.hypot(ox, oz), r = CRAFT[w.k].wait ? CRAFT[w.k].r : CRAFT[w.k].trig + .8; if (o < r && o > .1) { tx = tx * .4 + ox / o * .9; tz = tz * .4 + oz / o * .9; } }
    if (held) tx = tz = 0; else if (p.guard || p.chargeAt) run = 3.4; if (!near && p.want) { p.want = false; p.wantOff = this.t; } if (p.roll > 0) { p.roll -= dt; tx = p.rx; tz = p.rz; } else if (p.lunge > 0) { p.lunge -= dt; tx = Math.sin(p.h) * 1.3; tz = Math.cos(p.h) * 1.3; }
    const n = Math.hypot(tx, tz); if (n > 1 && !(p.roll > 0) && !(p.lunge > 0)) { tx /= n; tz /= n; }
    const h0 = terrain(p.x, p.z), climb = terrain(p.x + tx, p.z + tz) - h0 > .95, wet = h0 < -.9, sp = (climb ? 4.4 : wet ? 4.6 : run) * (p.haste || 1), nx = p.x + tx * sp * dt, nz = p.z + tz * sp * dt, q = resolve(nx, nz, p.y), moved = Math.hypot(q.x - p.x, q.z - p.z);
    p.stuck = n > .3 && moved < sp * dt * n * .35 ? (p.stuck || 0) + dt * 2 : Math.max(0, (p.stuck || 0) - dt * .5);
    p.x = q.x; p.z = q.z; const g = Math.max(ground(p.x, p.z, p.y + .8), -1.15); p.duck = Math.max(0, (p.duck || 0) - dt); p.fallV = p.fallV < 0 || p.y > g + .3 ? Math.min(20, (p.fallV || 0) + 24 * dt) || .001 : 0; p.y = p.fallV ? Math.max(g, p.y - p.fallV * dt) : g;
    p.a = p.fallV ? 3 : wet ? 6 : climb ? 5 : p.duck > 0 ? 9 : moved < .02 ? 0 : sp > 9 ? 2 : 1;
  }

  /* ---------- the clock ---------- */
  tick(dt = TICK) {
    this.t += dt; if (this.pvp) this.match(dt);
    for (const p of this.players.values()) {
      p.cd = Math.max(0, p.cd - dt); p.boltCd = Math.max(0, p.boltCd - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt); p.craftCd = Math.max(0, p.craftCd - dt); p.inv = Math.max(0, p.inv - dt); p.buff = Math.max(0, p.buff - dt); p.stun = Math.max(0, p.stun - dt); if (p.stun <= 0) p.open = false;
      if (this.t - p.poiseT > GUARD.wait) p.poise = Math.min(GUARD.max, p.poise + GUARD.regen * dt); if (p.chargeAt && (p.away || this.t - p.chargeAt > STYLES[p.style].heavy.max + 1.5)) p.chargeAt = 0; this.settle(p);
      if (!p.alive && !this.reset && this.phase !== 'over' && this.t >= p.respawn) { if (!this.pvp) for (const f of this.foes) if (f.on && ![...this.players.values()].some(q => q.alive)) this.rest(f); this.toSpawn(p); }
      if (this.mode === 'war' && p.alive && this.t - (p.lastHurt || 0) > 7 && p.pct > 0) p.pct = Math.max(0, p.pct - 6 * dt); if (p.fly && this.t > p.fly) p.fly = 0;
      if (p.sip && this.t >= p.sip.at) { if (p.alive) this.swallow(p); else p.sip = null; }
      if (p.bot) this.botStep(p, dt);
      p.hist.push({ t: this.t, x: p.x, z: p.z }); if (p.hist.length > 7) p.hist.shift();
    }
    const due = this.swings.filter(s => this.t >= s.at - 1e-6); if (due.length) { this.swings = this.swings.filter(s => !due.includes(s)); for (const s of due) if (s.p.alive && s.p.stun <= 0) this.land(s); }
    if (this.traps.length) this.trapStep();
    if (this.storms.length) { const now = this.storms.filter(w => this.t >= w.at); this.storms = this.storms.filter(w => this.t < w.at); for (const w of now) if (this.players.has(w.p.id)) this.bang(w); }
    if (!this.pvp) { for (const f of this.foes) if (f.daze > 0 && !f.dead) f.daze -= dt; else { f.struck = f.broke = false; this.foeStep(f, dt); } this.discover(); }
    for (const [i, t] of this.taken) if (this.t >= t) { this.taken.delete(i); this.emit(null, { t: 'fruit', i, on: true }); }
    const flying = this.shots; this.shots = []; const still = flying.filter(s => this.shotStep(s, dt)); this.shots = still.concat(this.shots);
    this.waves = this.waves.filter(w => { w.r += dt * 13; for (const p of this.players.values()) if (p.alive && !w.hit.has(p.id) && Math.abs(Math.hypot(p.x - w.x, p.z - w.z) - w.r) < 1 && p.y < terrain(p.x, p.z) + 1) { w.hit.add(p.id); this.hurt(p, 18, null, 'wave', 9, w); } return w.r < 32; });
    this.strikes = this.strikes.filter(w => { if (this.t < w.at) return true; this.emit(null, { t: 'strike', x: r2(w.x), z: r2(w.z), k: w.foe.kind }); for (const p of this.players.values()) if (p.alive && Math.hypot(p.x - w.x, p.z - w.z) < w.r) this.hurt(p, 24, null, 'strike', 8, w); return false; });
  }
  shotStep(s, dt) {
    s.life -= dt; const n = 3;
    for (let k = 0; k < n; k++) {
      s.x += s.vx * dt / n; s.y += s.vy * dt / n; s.z += s.vz * dt / n; let hit = blocked(s.x, s.y, s.z);
      if (!hit) for (const p of this.players.values()) {
        if (!p.alive || s.tower || s.by && (p === s.by || this.friendly(s.by, p))) continue;
        if (Math.hypot(p.x - s.x, p.y + 1 - s.y, p.z - s.z) < (s.foe ? 1.05 : 1.2)) { if (this.hurt(p, this.pvp ? s.dmg * PACE[this.mode].bolt * (s.own ? POWER[s.own - 1] : 1) : s.dmg, s.by, s.chill ? 'chill' : 'bolt', s.push, s.by || s.foe) === 'parry') this.turn(s, p); hit = true; break; }
      }
      if (!hit && (s.by || s.tower)) for (const f of this.foes) if (!f.dead && !f.locked && Math.hypot(f.x - s.x, f.z - s.z) < f.r + .5 && s.y > f.y - 1.5 && s.y < f.y + (f.boss ? 9 : 2.6)) { this.hurtFoe(f, s.dmg, s.by, 'bolt'); if (s.by) this.batter(f, s.own ? 9 : 6, s.by); hit = true; break; }
      if (hit) { this.emit(null, { t: 'pop', id: s.id, x: r2(s.x), y: r2(s.y), z: r2(s.z) }); return false; }
    }
    return s.life > 0;
  }
  /** A parried bolt goes back where it came from. */
  turn(s, p) { const o = s.by || s.foe, y = (s.foe ? o.y : o.y + 1.1) - p.y - 1.35, n = Math.hypot(o.x - p.x, y, o.z - p.z) || 1, v = BOLT.speed; this.shoot(p.x + (o.x - p.x) / n * .8, p.y + 1.35, p.z + (o.z - p.z) / n * .8, (o.x - p.x) / n * v, y / n * v, (o.z - p.z) / n * v, BOLT.life, p, null); }
  discover() {
    const g = this.progress;
    for (const p of this.players.values()) {
      for (const t of TOWNS) if (!g.towns.includes(t.id) && dist(t, p) < 38) { g.towns.push(t.id); g.home = t.id; this.emit(null, { t: 'found', id: t.id, name: t.name, town: true }); this.sync('town'); }
      for (const l of LANDMARKS) if (!g.finds.includes(l.id) && dist(l, p) < 24) { g.finds.push(l.id); this.emit(null, { t: 'found', id: l.id, name: l.name }); this.sync(); }
    }
  }
  /** Everything a newcomer needs. */
  hello(id) { return { t: 'welcome', id, mode: this.mode, players: [...this.players.values()].map(p => this.card(p)), progress: this.progress, taken: [...this.taken.keys()], traps: this.traps.map(w => this.trapCard(w)), dead: this.foes.filter(f => f.dead).map(f => f.i), on: this.foes.filter(f => f.on).map(f => [f.i, f.max, f.hp]), ...(this.pvp ? { match: this.phaseCard() } : {}) }; }
  snapshot() {
    const s = { t: 's', n: r2(this.t), p: [], f: [] };
    for (const p of this.players.values()) s.p.push([p.id, r2(p.x), r2(p.y), r2(p.z), r2(p.h), p.a, Math.ceil(this.pvp ? p.pct : p.hp), (p.alive ? 1 : 0) | (p.inv > 0 ? 2 : 0) | (p.away ? 4 : 0) | (p.buff > 0 ? 8 : 0) | (p.guard ? 16 : 0) | (p.chargeAt ? 32 : 0) | (p.stun > 0 ? 64 : 0) | Math.ceil(p.poise / GUARD.max * 20) << 8]);
    for (const f of this.foes) if (f.on) s.f.push([f.i, r2(f.x), r2(f.y), r2(f.z), r2(f.h), Math.ceil(f.hp), f.daze > 0 ? 3 : f.charge > 0 ? 2 : f.wind > 0 ? 1 : 0]);
    if (this.pvp) { s.m = [this.score[0] | 0, this.score[1] | 0, Math.max(0, Math.ceil(this.phaseEnd - this.t))]; s.o = this.points.map(o => [o.owner, o.by, r2(o.hold)]); }
    return s;
  }
}
