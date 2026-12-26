import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
// Anything read off the clip that is playing has to allow for there being none: most people, most of the time, have none.
test('a body with no special move playing never reads one', () => {
  const s = fs.readFileSync(new URL('../js/motion.js', import.meta.url), 'utf8'), line = s.split('\n').find(l => l.includes('playClip(o, dt,')); assert.ok(line);
  const arg = line.match(/playClip\(o, dt, (.*?)\)[;,]/)[1], f = new Function('cl', 'now', 'return ' + arg);
  for (const now of [0, 1, 2, 3]) assert.equal(f(undefined, now), 0); assert.equal(f({ t: .9, end: 1 }, 1), 1); assert.equal(f({ t: .1, end: 1 }, 1), 0);
});
