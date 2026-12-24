// Ikona wprost z pliku .exe, .dll albo .ico, bez pytania Windows. app.getFileIcon dla czesci programow oddaje domyslna ikone, choc plik ma wlasna.
// Czyta tylko naglowki i jedna ikone, nie caly plik. Wynik to PNG. Testy w test/peicon.test.js.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const part = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', ih), part('IDAT', zlib.deflateSync(raw)), part('IEND', Buffer.alloc(0))]);
}
// jeden obraz ikony: gotowy PNG albo bitmapa od dolu do gory z maska przezroczystosci
function image(d) {
  if (d.length > 8 && d.readUInt32BE(0) === 0x89504e47) return Buffer.from(d);
  const hs = d.readUInt32LE(0), w = d.readInt32LE(4), h = Math.abs(d.readInt32LE(8)) >> 1, bpp = d.readUInt16LE(14), used = d.readUInt32LE(32); if (hs < 40 || w < 1 || h < 1 || w > 1024 || h > 1024 || ![1, 4, 8, 16, 24, 32].includes(bpp)) return null;
  const pal = hs, n = bpp <= 8 ? used || 1 << bpp : 0, at = pal + n * 4, st = ((w * bpp + 31) >> 5) << 2, ms = ((w + 31) >> 5) << 2, mask = at + st * h, out = Buffer.alloc(w * h * 4); if (d.length < mask) return null;
  let alpha = false; if (bpp === 32) for (let i = at + 3; i < mask; i += 4) if (d[i]) { alpha = true; break; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = at + (h - 1 - y) * st, o = (y * w + x) * 4; let p;
    if (bpp >= 24) { p = r + x * (bpp / 8); out[o] = d[p + 2]; out[o + 1] = d[p + 1]; out[o + 2] = d[p]; }
    else if (bpp === 16) { const v = d.readUInt16LE(r + x * 2); out[o] = (v >> 10 & 31) * 255 / 31; out[o + 1] = (v >> 5 & 31) * 255 / 31; out[o + 2] = (v & 31) * 255 / 31; }
    else { const v = bpp === 8 ? d[r + x] : bpp === 4 ? d[r + (x >> 1)] >> (x & 1 ? 0 : 4) & 15 : d[r + (x >> 3)] >> (7 - (x & 7)) & 1; p = pal + Math.min(v, n - 1) * 4; out[o] = d[p + 2]; out[o + 1] = d[p + 1]; out[o + 2] = d[p]; }
    const m = mask + (h - 1 - y) * ms + (x >> 3); out[o + 3] = alpha ? d[r + x * 4 + 3] : m < d.length && d[m] >> (7 - (x & 7)) & 1 ? 0 : 255;
  }
  return png(w, h, out);
}
// najmniejsza od 64 px w gore, a gdy takiej nie ma, najwieksza; potem najwiecej kolorow
const best = l => [...l].sort((a, b) => { const s = x => x.w >= 64 ? x.w : 10000 - x.w; return s(a) - s(b) || b.bpp - a.bpp; });
const first = (l, get) => { for (const e of best(l)) try { const r = image(get(e)); if (r) return r; } catch {} return null; };
function ico(b) {
  if (b.length < 22 || b.readUInt32LE(0) !== 0x10000) return null; const l = []; for (let i = 0, n = b.readUInt16LE(4); i < n && 22 + i * 16 <= b.length; i++) { const o = 6 + i * 16; l.push({ w: b[o] || 256, bpp: b.readUInt16LE(o + 6), len: b.readUInt32LE(o + 8), at: b.readUInt32LE(o + 12) }); }
  return first(l, e => b.subarray(e.at, e.at + e.len));
}
// idx jak w skrotach Windows: od zera = ktora z kolei, ujemny = numer zasobu
function pe(fd, idx = 0) {
  const at = (o, n) => { if (n > 1 << 24) throw new Error('za duzo'); const b = Buffer.alloc(n), r = fs.readSync(fd, b, 0, n, o); if (r < n) throw new Error('koniec pliku'); return b; };
  const pos = at(0x3c, 4).readUInt32LE(0), h = at(pos, 24); if (h.readUInt32LE(0) !== 0x4550) return null; const os = h.readUInt16LE(20), op = at(pos + 24, os), dd = op.readUInt16LE(0) === 0x20b ? 112 : 96; if (os < dd + 24) return null;
  const rva = op.readUInt32LE(dd + 16); if (!rva) return null; const sn = h.readUInt16LE(6), sc = at(pos + 24 + os, sn * 40);
  const off = v => { for (let i = 0; i < sn; i++) { const o = i * 40, va = sc.readUInt32LE(o + 12); if (v >= va && v < va + Math.max(sc.readUInt32LE(o + 8), sc.readUInt32LE(o + 16))) return v - va + sc.readUInt32LE(o + 20); } throw new Error('poza sekcjami'); };
  const base = off(rva), dir = o => { const q = at(base + o, 16), n = q.readUInt16LE(12) + q.readUInt16LE(14), e = at(base + o + 16, n * 8); return Array.from({ length: n }, (_, i) => ({ id: e.readUInt32LE(i * 8), to: e.readUInt32LE(i * 8 + 4) })); };
  const leaf = e => { let k = 0; while (e.to & 0x80000000 && k++ < 4) { e = dir(e.to & 0x7fffffff)[0]; if (!e) throw new Error('pusty'); } const q = at(base + e.to, 8); return at(off(q.readUInt32LE(0)), q.readUInt32LE(4)); };
  const root = dir(0), sub = t => { const e = root.find(x => x.id === t); return e ? dir(e.to & 0x7fffffff) : []; }, groups = sub(14), g = idx < 0 ? groups.find(x => x.id === -idx) : groups[idx]; if (!g) return null;
  const d = leaf(g), icons = sub(3), l = []; for (let i = 0, n = d.readUInt16LE(4); i < n && 20 + i * 14 <= d.length; i++) { const o = 6 + i * 14; l.push({ w: d[o] || 256, bpp: d.readUInt16LE(o + 6), id: d.readUInt16LE(o + 12) }); }
  return first(l, e => leaf(icons.find(x => x.id === e.id)));
}
function one(f, idx) {
  let fd; try { fd = fs.openSync(f, 'r'); } catch { return null; }
  try { const m = Buffer.alloc(4); if (fs.readSync(fd, m, 0, 4, 0) < 4) return null; if (m.readUInt16LE(0) === 0x5a4d) return pe(fd, idx); return m.readUInt32LE(0) === 0x10000 ? ico(fs.readFileSync(f)) : null; } catch { return null; } finally { fs.closeSync(fd); }
}
// Programy systemowe Windows 10 i 11 trzymaja ikony w osobnym pliku SystemResources\nazwa.exe.mun
const mun = f => { const m = /^([a-z]:\\windows)\\.*?([^\\]+)$/i.exec(f); return m ? m[1] + '\\SystemResources\\' + m[2] + '.mun' : ''; };
// niektore programy nie maja ikony w exe, tylko obok w pliku .ico (np. "ollama app.exe" i app.ico)
const beside = f => { const m = /^(.*[\\/])([^\\/]+)\.exe$/i.exec(f); return m ? [...new Set([m[2], m[2].split(/[ _-]/)[0], 'app', 'icon'])].map(n => m[1] + n + '.ico') : []; };
function iconOf(f, idx = 0) { const r = one(f, idx) || (mun(f) && one(mun(f), idx)); if (r) return r; if (!idx) for (const x of beside(f)) { const b = one(x, 0); if (b) return b; } return null; }
module.exports = { iconOf, ico, image, png, mun, beside };
