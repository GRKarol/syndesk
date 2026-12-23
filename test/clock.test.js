const test = require('node:test'), assert = require('node:assert'), C = require('../clock'), A = require('../apply'), PR = require('../presets');
test('zegary: kazdy styl ma nazwy, rozmiar, czcionke z listy i rysuje sie ze wszystkimi dodatkami', () => {
  assert.ok(C.LIST.length >= 30); assert.equal(new Set(C.LIST.map(s => s.id)).size, C.LIST.length);
  for (const s of C.LIST) { assert.ok(s.pl && s.en && s.w > 50 && s.h > 50 && C.FONTS[s.font], s.id); assert.ok(C.CATS.some(c => c[0] === s.cat), s.id); assert.deepEqual(PR.sizeOf({ type: 'clock', o: { style: s.id } }).slice(0, 2), [s.w, s.h]);
    for (const o of [{}, { sec: true, date: false, wx: false }, { lay: 'stack', al: 'right', grad: true, w: 800 }]) assert.match(C.html({ o: { ...o, style: s.id } }), /class="[^"]*\bck\b/, s.id); }
  assert.equal(C.st({ style: 'cos' }), 'skew'); assert.equal(C.st({}), 'skew');
});
test('zegary: godzina slowami', () => {
  assert.deepEqual(C.words(21, 35, false), ['dwudziesta pierwsza', 'trzydzieści pięć']); assert.deepEqual(C.words(0, 0, false), ['północ', '']); assert.deepEqual(C.words(16, 5, true), ['four', 'oh five']); assert.deepEqual(C.words(12, 42, true), ['twelve', 'forty-two']);
});
test('zegary: plik apply.json przyjmuje nowe ustawienia i odrzuca zle', () => {
  const r = A.clean({ layout: [{ type: 'clock', x: 5, y: 5, o: { style: 'flip', color: '#ff7d92', c2: '#00ff00', op: 60, w: 700, lay: 'stack', grad: true, wx: false } }, { type: 'clock', x: 5, y: 50, o: { style: 'nie', color: 'red;}', c2: 'acc', op: 5, w: 650 } }] }, { isImage: () => false });
  assert.deepEqual(r.patch.layout[0].o, { style: 'flip', color: '#ff7d92', c2: '#00ff00', op: 60, w: 700, lay: 'stack', grad: true, wx: false }); assert.deepEqual(r.patch.layout[1].o, {}); assert.equal(r.bad.length, 5);
});
test('zegary: karta zawsze stoi przed tapeta, reszta wedlug ustawienia', () => { assert.equal(C.DEPTH_OK({ style: 'tick' }, true), false); assert.equal(C.DEPTH_OK({ style: 'over' }, true), true); assert.equal(C.DEPTH_OK({ style: 'over', depth: false }, true), false); assert.equal(C.DEPTH_OK({}, false), false); assert.equal(C.DEPTH_OK({ style: 'giant', depth: true }, false), false); });
