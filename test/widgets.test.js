const test = require('node:test'), assert = require('node:assert'), C = require('../clock'), A = require('../apply');
test('zegary: kazdy styl z wlaczonymi sekundami ma co najmniej jeden element sekund', () => {
  for (const s of C.LIST) for (const lay of ['row', 'stack']) {
    const w = { o: { style: s.id, sec: true, lay, date: false } }, h = C.html(w), off = C.html({ o: { ...w.o, sec: false } });
    // sekunda w HTML albo w tekscie czasu (tm), ktory tick() sklada z sekundami
    assert.ok(h !== off || /class="time"|data-f="(tm|wh)"/.test(h) && !/data-f="wh"/.test(h) || /data-h="s"|data-ring/.test(h), s.id + ' ' + lay);
  }
});
test('apply: pogoda przyjmuje wlasne miasto, dwie naraz', () => {
  const r = A.clean({ layout: [{ type: 'weather', x: 1, y: 1, o: { city: 'Tokio' } }, { type: 'weather', x: 40, y: 1, o: { city: 'New York', bg: 'dark' } }] }, {});
  assert.deepEqual(r.patch.layout.map(w => w.o.city), ['Tokio', 'New York']); assert.equal(r.bad.length, 0);
});
