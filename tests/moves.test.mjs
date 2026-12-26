// Nothing ships without its own film, particles and sound.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLES, WAYS } from '../shared/sim.mjs';
import { BLOWS, STRUCK, EVADE, SPOT, LEAP, SPRING, LOUD } from '../js/blows.js';
import fs from 'node:fs';
const KS = [0, 1, 2, 3, 4, 5, 6, 7, 8, ...Object.values(WAYS)], src = fs.readFileSync(new URL('../js/flair.js', import.meta.url), 'utf8');
test('every move of every fighter has its own sound', () => { const seen = new Set(); STYLES.forEach((s, i) => { for (const k of KS) { assert.equal(typeof BLOWS[i][k], 'function', s.id + ' ' + k); seen.add(String(BLOWS[i][k])); } }); assert.equal(seen.size, KS.length * STYLES.length); for (const set of [STRUCK, EVADE, SPOT, LEAP, SPRING, LOUD]) assert.equal(set.length, STYLES.length); });
test('every move of every fighter has its own particles', async () => { const { FLAIR } = await import(moduleOf(src)); const seen = new Set(); STYLES.forEach((s, i) => { for (const k of KS) { assert.ok(FLAIR[i][k]?.length, s.id + ' ' + k); seen.add(JSON.stringify(FLAIR[i][k])); } }); assert.equal(seen.size, KS.length * STYLES.length); });
const moduleOf = s => 'data:text/javascript,' + encodeURIComponent(s.replace('../shared/world.mjs', new URL('../shared/world.mjs', import.meta.url).href));
