const test = require('node:test'), assert = require('node:assert'), W = require('../wave');
const spec = v => new Uint8Array(512).fill(v), sum = a => a.reduce((x, y) => x + y, 0);
test('fala: cisza = zero, glosniej = wyzej, 56 slupkow w zakresie', () => {
  assert.equal(sum(W.levels(spec(0), 56)), 0);
  const a = W.levels(spec(100), 56), b = W.levels(spec(220), 56); assert.equal(a.length, 56); assert.ok(sum(b) > sum(a) * 2); assert.ok(b.every(v => v >= 0 && v <= 1));
});
test('fala: bas jest w srodku', () => { const d = spec(0); d[1] = d[2] = 255; const l = W.levels(d, 56); assert.ok(l[27] > .9 && l[28] > .9 && l[0] === 0 && l[55] === 0); });
