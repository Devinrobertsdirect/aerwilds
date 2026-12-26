// Skill trees: three branches of three for every fighter. Points come from what you have found and beaten, and every fighter may spend the same points.
// Only for the island and the hearth: matches between people never read any of this.
/** New strikes the trees open, two for each fighter. k is the animation; the rest reads like ENDS in relics.mjs. wait: before it can be used again. */
export const ARTS = [
  [{ name: 'Wild Hunt', note: 'two running cuts that carry you forward', k: 22, dmg: 24, range: 4.6, hits: [.3, .66], cd: 1.05, wait: 7, push: 10, arc: .1, go: [.6, 7] }, { name: 'Skybreak', note: 'leap up and bring the blade down', k: 23, dmg: 46, range: 4.8, hits: [.5], cd: 1.05, wait: 9, push: 14, arc: -.2, go: [.45, 9] }],
  [{ name: 'Avalanche', note: 'three great swings, each heavier', k: 22, dmg: 30, range: 5, hits: [.4, .95, 1.5], cd: 2, wait: 12, push: 15, arc: -.1, go: [1.4, 3] }, { name: 'Gatekick', note: 'a kick that wrecks a stance', k: 23, dmg: 18, range: 3.4, hits: [.28], cd: .7, wait: 6, push: 18, arc: .4, go: [.2, 9], batter: 55 }],
  [{ name: 'Low Harvest', note: 'one wide reap at the ankles', k: 22, dmg: 34, range: 6.4, hits: [.4], cd: .95, wait: 7, push: 9, arc: -.4, go: [0, 0] }, { name: 'Twister', note: 'spin the chain twice around you', k: 23, dmg: 20, range: 5.6, hits: [.28, .58], cd: 1, wait: 8, push: 11, arc: -1.1, go: [0, 0] }],
  [{ name: 'Meteor', note: 'call a falling star just ahead', k: 22, dmg: 48, range: 7.5, hits: [.6], cd: 1.2, wait: 11, push: 14, arc: .4, go: [0, 0] }, { name: 'Storm Lance', note: 'a long, narrow spear of lightning', k: 23, dmg: 36, range: 15, hits: [.36], cd: .9, wait: 7, push: 8, arc: .97, go: [0, 0] }],
  [{ name: 'Last Word', note: 'two deep stabs, close in', k: 22, dmg: 22, range: 3.4, hits: [.22, .4], cd: .75, wait: 6, push: 8, arc: .2, go: [.2, 14] }, { name: 'Pounce', note: 'spring onto them from out of reach', k: 23, dmg: 30, range: 3.8, hits: [.42], cd: .85, wait: 7, push: 9, arc: 0, go: [.38, 15] }],
  [{ name: 'Cartwheel', note: 'over on one hand and down with both heels', k: 22, dmg: 33, range: 3.8, hits: [.46], cd: .95, wait: 6, push: 12, arc: 0, go: [.4, 11] }, { name: 'Thunder Knuckle', note: 'a rising blow that wrecks a stance', k: 23, dmg: 25, range: 3.4, hits: [.4], cd: .85, wait: 8, push: 16, arc: .3, go: [.3, 8], batter: 50 }],
  [{ name: 'Furious Leap', note: 'spring in spear first from far away', k: 22, dmg: 38, range: 4.8, hits: [.46], cd: 1, wait: 8, push: 12, arc: .3, go: [.42, 15] }, { name: 'Earthrend', note: 'a furrow of stone in a long, straight line', k: 23, dmg: 32, range: 11, hits: [.38], cd: .95, wait: 8, push: 10, arc: .95, go: [0, 0] }],
  [{ name: 'Arrow Storm', note: 'three volleys over everything ahead', k: 22, dmg: 15, range: 11, hits: [.4, .75, 1.1], cd: 1.45, wait: 11, push: 6, arc: .55, go: [0, 0], soft: 2 }, { name: 'Tumble Shot', note: 'roll through and loose at the end of it', k: 23, dmg: 35, range: 15, hits: [.7], cd: 1.1, wait: 7, push: 10, arc: .96, go: [.4, 9] }],
];
export const BRANCHES = ['Strikes', 'Strings', 'Ground'], COST = [1, 2, 3];
/** What the skills do. id is the branch and the step. */
export const PERK = { edge: 1.15, art: 1.25, artWait: .65, open: .9, climb: .1, craftCd: .75, craftR: 1.3, craftDmg: 1.4 };
const LAID = ['Dawn ring', 'Fault', 'Snare', 'Storm glyph', 'Thorn seeds', 'Drumbeat', 'Stake row', 'Gust arrow'];
export const TREES = ARTS.map(([a, b], i) => [
  [{ id: 's0', name: 'Keen edge', note: 'Light strikes hit 15% harder' }, { id: 's1', name: a.name, note: `New strike, key 1: ${a.note}`, art: 0 }, { id: 's2', name: `${a.name} II`, note: `${a.name} hits 25% harder and is ready sooner` }],
  [{ id: 'f0', name: 'Open hand', note: 'More time to flow from a landed strike into the next' }, { id: 'f1', name: b.name, note: `New strike, key 2: ${b.note}`, art: 1 }, { id: 'f2', name: 'Rising tide', note: 'Every link in a string hits 10% harder than the last' }],
  [{ id: 'g0', name: 'Quick hands', note: `${LAID[i]} is ready 25% sooner` }, { id: 'g1', name: 'Wide ground', note: `${LAID[i]} reaches 30% farther` }, { id: 'g2', name: 'Deep roots', note: `${LAID[i]} hits 40% harder` }],
]);
const IDS = ['s', 'f', 'g'].flatMap(b => [0, 1, 2].map(n => b + n));
export const points = g => (g?.beacons?.length || 0) + 2 * (g?.bosses?.length || 0) + (g?.relics?.length || 0) + (g?.chimes?.length || 0) + (g?.chests?.length || 0);
export const spent = l => l.reduce((n, id) => n + COST[id[1]], 0);
/** Keeps only what is real, in order, and paid for. */
export function cleanSkills(l, have = Infinity) { const out = []; for (const id of IDS.slice().sort((a, b) => a[1] - b[1])) if (Array.isArray(l) && l.includes(id) && (id[1] === '0' || out.includes(id[0] + (id[1] - 1))) && spent(out) + COST[id[1]] <= have) out.push(id); return out; }
export const canLearn = (l, id, have) => IDS.includes(id) && !l.includes(id) && (id[1] === '0' || l.includes(id[0] + (id[1] - 1))) && spent(l) + COST[id[1]] <= have;
