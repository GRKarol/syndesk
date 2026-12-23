// Uklad na roznych ekranach: nic na siebie nie nachodzi, wszystko sie miesci, zmiana ekranu w te i z powrotem niczego nie psuje.
const test = require('node:test'), assert = require('node:assert'), F = require('../fit'), P = require('../presets');
const SCR = [[1920, 1080], [1536, 864], [1366, 768], [1280, 720], [911, 512], [853, 480], [1280, 800], [2560, 1440], [3440, 1440], [3840, 2160], [1280, 1024], [1024, 768], [1080, 1920]];
const items = (l, sh) => l.map(w => ({ w, n: F.size0(P.sizeOf, w, sh) }));
const check = (R, sw, sh, msg) => R.forEach((a, i) => { assert.ok(a.x >= -1 && a.y >= -1 && a.x + a.w <= sw + 1 && a.y + a.h <= sh + 1, `${msg}: ${i} poza ekranem ${JSON.stringify(a)}`); R.slice(i + 1).forEach((b, j) => assert.ok(!F.hit(a, b), `${msg}: ${i} na ${i + 1 + j}`)); });

test('kazdy uklad z kazdego ekranu na kazdym innym: nic nie nachodzi', () => {
  for (const id in P.PRESETS) for (const [aw, ah] of SCR) { const l = P.layoutFor(id, aw, ah); for (const [sw, sh] of SCR) check(F.solve(items(l, sh), { w: aw, h: ah }, sw, sh), sw, sh, `${id} ${aw}x${ah} -> ${sw}x${sh}`); }
});
test('te same proporcje ekranu = to samo zdjecie, tylko mniejsze', () => {
  for (const id in P.PRESETS) { if (P.PRESETS[id].fixed) continue; const l = P.layoutFor(id, 1920, 1080), at = { w: 1920, h: 1080 }, A = F.solve(items(l, 1080), at, 1920, 1080), B = F.solve(items(l, 720), at, 1280, 720); A.forEach((a, i) => { for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(a[k] / 1.5 - B[i][k]) < .6, `${id} ${i} ${k} ${a[k] / 1.5} ${B[i][k]}`); }); }
});
test('miejsce zapisane na malym ekranie wraca w to samo miejsce, a liczby zrodlowe sie nie rozjezdzaja', () => {
  const at = { w: 1920, h: 1080 };
  for (const type of ['clock', 'music']) for (const [sw, sh] of SCR) { const w = { type, x: 40, y: 50, s: 1, o: {} }, n = F.size0(P.sizeOf, w, sh), S = F.viewS(type, 1, at, sw, sh), X = (sw - n.w * S) * .3, Y = (sh - n.h * S) * .8; for (let i = 0; i < 20; i++) Object.assign(w, F.store(w, n, at, sw, sh, X, Y)); const v = F.view(w, n, at, sw, sh); assert.ok(Math.abs(v.x - X) < .1 && Math.abs(v.y - Y) < .1, `${type} ${sw}x${sh}`); assert.ok(Math.abs(F.viewS(type, F.refS(type, .7, at, sw, sh), at, sw, sh) - .7) < 1e-9); }
});
test('widgety polozone jeden na drugim rozchodza sie, takze losowy balagan', () => {
  let z = 7; const rnd = () => (z = z * 16807 % 2147483647) / 2147483647, T = ['clock', 'music', 'perf', 'market', 'cal', 'weather', 'note', 'world', 'claude'];
  for (let q = 0; q < 300; q++) { const l = T.slice(0, 2 + q % 7).map(type => ({ type, x: rnd() * 98, y: rnd() * 97, s: .6 + rnd() * .8, o: {} })), [sw, sh] = SCR[q % SCR.length]; check(F.solve(items(l, sh), { w: 1920, h: 1080 }, sw, sh), sw, sh, 'balagan ' + q); }
});
test('stary uklad bez rozmiaru ekranu: rozpoznany po gotowym ukladzie albo po nachodzeniu', () => {
  for (const id of ['flow', 'kosmos', 'miasto', 'trader']) for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720]]) assert.deepEqual(F.guess(P.layoutFor(id, w, h), 1280, 720, P.sizeOf, (a, b) => P.layoutFor(id, a, b)), { w, h }, id + w);
  const own = [{ type: 'music', x: 5, y: 80, s: 1, o: {} }, { type: 'dock', x: 29.7, y: 83, s: 1, o: {} }, { type: 'market', x: 79, y: 10, s: 1, o: {} }, { type: 'cal', x: 62, y: 10, s: 1, o: {} }];
  assert.deepEqual(F.guess(own, 1280, 720, P.sizeOf, null), { w: 1920, h: 1080 }); assert.deepEqual(F.guess([], 1280, 720, P.sizeOf, null), { w: 1280, h: 720 });
});
