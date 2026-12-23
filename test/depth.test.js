const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), DM = require('../depthmap'), { Depth } = require('../depth');
const W = 200, H = 112, map = f => { const d = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[y * W + x] = f(x, y); return d; };
test('glebia: ostry pierwszy plan daje warstwe o wlasciwym polu', () => {
  const L = DM.levels(map((x, y) => (y > 60 + 15 * Math.sin(x / 20) ? 5 + y / 60 : .2)), W, H); assert.ok(L.length >= 1); assert.ok(Math.abs(L[0].area - .46) < .06, String(L[0].area)); assert.ok(L[0].sharp > .9);
});
test('glebia: lagodne przejscie, plaska sciana i plamki to brak pierwszego planu', () => {
  assert.equal(DM.levels(map((x, y) => y / H), W, H).length, 0); assert.equal(DM.levels(map(() => 1), W, H).length, 0);
  assert.equal(DM.levels(map((x, y) => (x % 40 < 2 && y % 40 < 2 ? 5 : 0)), W, H).length, 0);
});
test('glebia: krawedz maski idzie za kolorem zdjecia', () => {
  const m = new Uint8Array(W * H), px = (w, h, k) => { const a = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = x >= 103 * k ? 230 : 20, i = (y * w + x) * 4; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; } return a; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = x >= 102 ? 1 : 0;   // siec pomylila sie o piksel
  const o = DM.refine(m, W, H, px(400, 224, 2), 400, 224, px(800, 448, 4), 800, 448), row = 224 * 800; assert.ok(o[row + 408] < 110, String(o[row + 408])); assert.ok(o[row + 418] > 200, String(o[row + 418]));
});
test('glebia: wynik z pamieci podrecznej, zmiana pliku go uniewaznia, dwie awarie koncza proby', () => {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-')), f = path.join(t, 'a.jpg'), dir = path.join(t, 'c'), d = new Depth({ dir, pkg: t }); fs.writeFileSync(f, 'x'); fs.mkdirSync(dir); assert.equal(d.get(f), null);
  const k = d.id(f); fs.writeFileSync(path.join(dir, k + '.json'), '{"v":2,"levels":[]}'); assert.deepEqual(d.get(f), []); fs.writeFileSync(f, 'xy'); assert.equal(d.get(f), null); d.bad[d.id(f)] = 2; assert.deepEqual(d.get(f), []); fs.rmSync(t, { recursive: true });
});
test('glebia: domkniecie zasypuje male dziury, a prosta krawedz zostaje na miejscu', () => {
  const a = new Uint8ClampedArray(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = y > 60 ? 255 : y === 60 ? 120 : 0; a[70 * W + 50] = 0; a[70 * W + 51] = 0;
  const o = DM.close(a, W, H, 3); assert.equal(o[70 * W + 50], 255); for (let x = 0; x < W; x++) { assert.equal(o[59 * W + x], 0); assert.equal(o[60 * W + x], 120); }
});
