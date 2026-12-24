const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), P = require('../peicon');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-pe-')), put = (n, b) => { const f = path.join(dir, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); return f; };
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
// bitmapa ikony jednego koloru, z maska: pierwszy piksel u gory przezroczysty
function dib(w, bpp, [r, g, b, a]) {
  const st = ((w * bpp + 31) >> 5) << 2, ms = ((w + 31) >> 5) << 2, pal = bpp <= 8 ? 4 << bpp : 0, d = Buffer.alloc(40 + pal + (st + ms) * w); d.writeUInt32LE(40, 0); d.writeInt32LE(w, 4); d.writeInt32LE(w * 2, 8); d.writeUInt16LE(1, 12); d.writeUInt16LE(bpp, 14);
  if (pal) d.set([b, g, r, 0], 40); else for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) d.set([b, g, r, a].slice(0, bpp / 8), 40 + y * st + x * bpp / 8); d[40 + pal + st * w + ms * (w - 1)] = 0x80; return d;
}
const red = p => { const w = p.readUInt32BE(16); let at = 8, z = []; while (at < p.length) { const n = p.readUInt32BE(at); if (p.toString('latin1', at + 4, at + 8) === 'IDAT') z.push(p.subarray(at + 8, at + 8 + n)); at += 12 + n; } const r = zlib.inflateSync(Buffer.concat(z)); return { w, first: [...r.subarray(1, 5)], next: [...r.subarray(5, 9)] }; };
const icoOf = l => { let at = 6 + l.length * 16; const h = Buffer.alloc(at); h.writeUInt16LE(1, 2); h.writeUInt16LE(l.length, 4); l.forEach(([w, bpp, d], i) => { const o = 6 + i * 16; h[o] = h[o + 1] = w & 255; h.writeUInt16LE(bpp, o + 6); h.writeUInt32LE(d.length, o + 8); h.writeUInt32LE(at, o + 12); at += d.length; }); return Buffer.concat([h, ...l.map(x => x[2])]); };
// najmniejszy plik exe z zasobami: kazda grupa ikon ma jeden obraz
function exe(groups, plus) {
  const va = 0x1000, raw = 0x200, res = Buffer.alloc(65536); let end = 0; const take = n => { const o = end; end += n; return o; }, table = l => { const o = take(16 + l.length * 8); res.writeUInt16LE(l.length, o + 14); return o; }, set = (o, i, id, to, sub) => { res.writeUInt32LE(id, o + 16 + i * 8); res.writeUInt32LE((to | (sub ? 0x80000000 : 0)) >>> 0, o + 20 + i * 8); };
  const root = table([3, 14]); [[3, groups.map((g, i) => [i + 1, g.d])], [14, groups.map((g, i) => { const d = Buffer.alloc(20); d.writeUInt16LE(1, 2); d.writeUInt16LE(1, 4); d[6] = d[7] = g.w; d.writeUInt16LE(g.bpp, 12); d.writeUInt32LE(g.d.length, 14); d.writeUInt16LE(i + 1, 18); return [g.id, d]; })]].forEach(([type, l], ti) => {
    const t = table(l); set(root, ti, type, t, true); l.forEach(([id, d], i) => { const n = table([0]); set(t, i, id, n, true); const q = take(16); set(n, 0, 1045, q, false); const at = take(d.length); d.copy(res, at); res.writeUInt32LE(va + at, q); res.writeUInt32LE(d.length, q + 4); });
  });
  const os_ = plus ? 240 : 224, h = Buffer.alloc(raw); h.write('MZ'); h.writeUInt32LE(0x40, 0x3c); h.write('PE', 0x40); h.writeUInt16LE(1, 0x46); h.writeUInt16LE(os_, 0x54); h.writeUInt16LE(plus ? 0x20b : 0x10b, 0x58); h.writeUInt32LE(va, 0x58 + (plus ? 112 : 96) + 16);
  const s = 0x58 + os_; h.writeUInt32LE(end, s + 8); h.writeUInt32LE(va, s + 12); h.writeUInt32LE(end, s + 16); h.writeUInt32LE(raw, s + 20); return Buffer.concat([h, res.subarray(0, end)]);
}
const R = [200, 10, 20, 255], G = [10, 200, 20, 255], two = [{ id: 5, w: 16, bpp: 32, d: dib(16, 32, R) }, { id: 9, w: 16, bpp: 24, d: dib(16, 24, G) }];
test('ikona z pliku exe 32 i 64 bit: kolejnosc, numer zasobu, brak ikony', () => {
  for (const plus of [false, true]) { const f = put('a' + plus + '.exe', exe(two, plus)); assert.deepEqual(red(P.iconOf(f)), { w: 16, first: R, next: R }); assert.deepEqual(red(P.iconOf(f, 1)).next, G); assert.deepEqual(red(P.iconOf(f, -9)).next, G); assert.equal(P.iconOf(f, -7), null); assert.equal(P.iconOf(f, 5), null); }
});
test('plik .ico bez rozszerzenia (Tailscale), rozmiary, palety i maska', () => {
  assert.deepEqual(red(P.iconOf(put('Tailscale', icoOf([[16, 32, dib(16, 32, R)], [64, 32, dib(64, 32, G)], [128, 32, dib(128, 32, R)]])))), { w: 64, first: G, next: G });
  for (const bpp of [1, 4, 8, 24]) { const r = red(P.ico(icoOf([[32, bpp, dib(32, bpp, R)]]))); assert.equal(r.first[3], 0, 'maska ' + bpp); assert.deepEqual(r.next, R); }
  const p = P.png(2, 2, Buffer.alloc(16, 255)); assert.deepEqual(P.ico(icoOf([[0, 32, p]])), p);
});
test('zly plik nigdy nie wywraca programu', () => {
  const good = exe(two, true); let n = 0; for (let i = 0; i < good.length; i += 7) { const b = Buffer.from(good); b[i] ^= 0xff; P.iconOf(put('zly.exe', b)); if (i % 70 === 0) P.iconOf(put('uciety.exe', good.subarray(0, i))); n++; } assert.ok(n > 100);
  assert.equal(P.iconOf(put('pusty.exe', '')), null); assert.equal(P.iconOf(path.join(dir, 'nie-ma.exe')), null); assert.equal(P.iconOf(dir), null); assert.equal(P.iconOf(put('tekst', 'zwykly tekst')), null);
});
test('exe bez ikony: plik .ico z tego samego folderu, a w systemie plik .mun', () => {
  const e = put('ol/ollama app.exe', exe([], true)); assert.equal(P.iconOf(e), null); put('ol/app.ico', icoOf([[16, 32, dib(16, 32, G)]])); assert.deepEqual(red(P.iconOf(e)).next, G);
  assert.equal(P.mun('C:\\Windows\\System32\\osk.exe'), 'C:\\Windows\\SystemResources\\osk.exe.mun'); assert.equal(P.mun('C:\\Windows\\regedit.exe'), 'C:\\Windows\\SystemResources\\regedit.exe.mun'); assert.equal(P.mun('D:\\x\\a.exe'), '');
});
