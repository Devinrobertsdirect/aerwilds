// Combo finishers, and the relics hidden around the island. Pure numbers: the rules (sim.mjs) and the pictures (js/clips.js, js/relics.js) both read them.
/** After one light strike the first, after two or more the second. k is the animation; hits: seconds until each blow lands; go: [how long, how fast] the step in; soft: divides what each blow takes from a stance. */
export const ENDS = [
  [{ name: 'Galecut', k: 20, dmg: 25, range: 4.6, hits: [.24], cd: .66, push: 10, arc: .35, go: [.2, 13] }, { name: 'Dawnfall', k: 21, dmg: 38, range: 4.3, hits: [.36], cd: 1, push: 13, arc: .1, go: [.26, 8] }],
  [{ name: 'Haft Breaker', k: 20, dmg: 31, range: 4.2, hits: [.3], cd: .9, push: 12, arc: .3, go: [.14, 7] }, { name: 'Landslide', k: 21, dmg: 50, range: 4.9, hits: [.5], cd: 1.45, push: 17, arc: .3, go: [.2, 7] }],
  [{ name: 'Loose Sickle', k: 20, dmg: 20, range: 8.2, hits: [.28], cd: .76, push: 9, arc: .9, go: [0, 0] }, { name: 'Reaping Wheel', k: 21, dmg: 29, range: 6, hits: [.36], cd: 1.05, push: 12, arc: -1.1, go: [0, 0] }],
  [{ name: 'Thunder Palm', k: 20, dmg: 19, range: 3.8, hits: [.18], cd: .62, push: 14, arc: .3, go: [.12, 10] }, { name: 'Storm Claw', k: 21, dmg: 34, range: 5.4, hits: [.38], cd: 1.05, push: 12, arc: .45, go: [.12, 6] }],
  [{ name: 'Fishhook', k: 20, dmg: 18, range: 3.4, hits: [.18], cd: .46, push: 9, arc: .2, go: [.12, 13] }, { name: 'Three Petals', k: 21, dmg: 12, range: 3.4, hits: [.16, .36, .62], cd: .95, push: 10, arc: .1, go: [.5, 5], soft: 2.6 }],
  [{ name: 'Rising Bell', k: 20, dmg: 19, range: 3.3, hits: [.2], cd: .56, push: 13, arc: .2, go: [.14, 11] }, { name: 'Hundred Bells', k: 21, dmg: 9.5, range: 3.4, hits: [.16, .36, .54, .9], cd: 1.25, push: 12, arc: .1, go: [.7, 4], soft: 3 }],
  [{ name: 'Long Reach', k: 20, dmg: 24, range: 6.6, hits: [.26], cd: .72, push: 9, arc: .85, go: [.16, 9] }, { name: 'Wolf Turn', k: 21, dmg: 31, range: 5.4, hits: [.36], cd: 1.05, push: 13, arc: -1.1, go: [0, 0] }],
  [{ name: 'Heel Turn', k: 20, dmg: 17, range: 3.6, hits: [.2], cd: .62, push: 14, arc: .2, go: [.1, 8] }, { name: 'Falcon Fan', k: 21, dmg: 29, range: 9, hits: [.38], cd: 1, push: 11, arc: .6, go: [0, 0] }],
];
/** shape: cone (range, arc), line (range long, wide each side) or ring (range). hold: how long small creatures are helpless. batter: what it takes from a stance. wait: before it can be used again. chest: whose map scrap shows the way. */
export const RELICS = [
  { id: 'pillar', name: 'Gate Pillar', note: 'A whole stone pillar, swung once', x: 151, z: -74, chest: 'bones', shape: 'cone', range: 6.6, arc: -.35, dmg: 62, hits: [.42], batter: 62, push: 14, cd: 1.15, wait: 10, go: [.16, 6] },
  { id: 'glaive', name: 'Moonglaive', note: 'Flies out, and cuts again on its way home', x: 46, z: -410, chest: 'steps', shape: 'line', range: 15, wide: 1.5, dmg: 27, hits: [.5, 1.02], batter: 20, push: 5, cd: .95, wait: 7, go: [0, 0] },
  { id: 'ram', name: 'Warden’s Ram', note: 'Charge behind a shield nothing gets through', x: -457, z: 21, chest: 'lake', shape: 'cone', range: 2.9, arc: -.1, dmg: 20, hits: [.14, .34], batter: 30, push: 14, cd: .8, wait: 8, go: [.4, 16], safe: .6 },
  { id: 'star', name: 'Fallen Star', note: 'Leap, and bring the sky down with you', x: 404, z: -428, chest: 'observatory', shape: 'ring', range: 6, dmg: 72, hits: [.74], batter: 72, push: 16, cd: 1.35, wait: 13, go: [.7, 8], up: 9 },
  { id: 'horn', name: 'Winterhorn', note: 'One note, and small creatures freeze where they stand', x: -314, z: 430, chest: 'garden', shape: 'ring', range: 11, dmg: 10, hits: [.5], batter: 34, push: 0, cd: 1.05, wait: 17, go: [0, 0], hold: 2.6 },
  { id: 'step', name: 'Wildstep Greaves', note: 'Slide low and take their legs away', x: 286, z: 348, chest: 'arch', shape: 'cone', range: 2.7, arc: -.3, dmg: 17, hits: [.15, .32], batter: 17, push: 6, cd: .62, wait: 5, go: [.42, 15], safe: .42, hold: 1.2 },
];
export const relicAt = id => RELICS.findIndex(r => r.id === id);
