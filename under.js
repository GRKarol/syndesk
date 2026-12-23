// Co lezy pod okienkiem SynDeska. Czysta logika na liscie okien od gory do dolu, bez wywolan systemu (testy: test/under.test.js).
const DESK = /^(Progman|WorkerW|Shell_TrayWnd|Shell_SecondaryTrayWnd)$/;
const cut = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
// key = '' gdy pod spodem jest sam pulpit. Zmiana klucza (inne okno, polozenie, tytul karty) znaczy, ze obraz pod szklem jest nieaktualny
function under(list, rect) {
  const area = Math.max(1, (rect.r - rect.l) * (rect.b - rect.t)), hit = [];
  for (const w of list) { const c = cut(w, rect); if (DESK.test(w.cls) || c < area * .04) continue; hit.push(w); if (c >= area * .98) break; }
  return { any: hit.length > 0, key: hit.map(w => [w.h, w.l, w.t, w.r, w.b, w.title].join(':')).join('|') };
}

// Dziennik okien: tylko nazwa programu, klasa i stan. Tytulow nie zapisujemy, bo bywaja prywatne.
const exeN = w => String(w.exe || '').split(/[\\/]/).pop() || w.cls;
class WinTrack {
  constructor() { this.prev = null; this.hung = new Set(); this.gone = new Map(); }
  // probe(h) -> { alive, vis, hung, cloaked, ... }
  step(list, probe) {
    const out = [], now = new Map(list.map(w => [w.h, w]));
    if (this.prev) {
      for (const [h, w] of this.prev) if (!now.has(h)) { const s = probe(h), hid = s.alive; out.push({ ev: hid ? 'schowane, ale zyje' : 'zamkniete', h, n: exeN(w), s }); this.hung.delete(h); if (hid) this.gone.set(h, exeN(w)); }
      for (const [h, w] of now) if (!this.prev.has(h)) { if (this.gone.delete(h)) out.push({ ev: 'wrocilo', h, n: exeN(w), s: probe(h) }); else if (w.cls === 'Ghost') out.push({ ev: 'zastepcze okno Windows (program nie odpowiada)', h, n: exeN(w), s: probe(h) }); }
    }
    for (const [h, w] of now) { const s = probe(h); if (s.hung && !this.hung.has(h)) { this.hung.add(h); out.push({ ev: 'nie odpowiada', h, n: exeN(w), s }); } else if (!s.hung && this.hung.delete(h)) out.push({ ev: 'znowu odpowiada', h, n: exeN(w), s }); }
    if (this.gone.size > 100) this.gone = new Map([...this.gone].slice(-50));
    this.prev = now; return out;
  }
}
module.exports = { under, WinTrack, exeN };
