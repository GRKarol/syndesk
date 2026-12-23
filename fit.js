/* Dopasowanie ukladu do ekranu. Uklad (x, y w procentach, s) zawsze nalezy do ekranu, na ktorym powstal: cfg.layoutAt = {w,h}.
   Na innym ekranie caly uklad skaluje sie proporcjonalnie tylko do wyswietlania; zapisane liczby zostaja, wiec powrot na wiekszy ekran niczego nie psuje.
   Czysta matematyka bez DOM, testy w test/fit.test.js. */
(function (root) {
  const VH = { clock: 1, weather: 1 };   // ich napisy sa w vh, wiec rosna z wysokoscia ekranu same
  const okAt = a => !!a && a.w >= 200 && a.h >= 200 && a.w < 20000 && a.h < 20000;
  const uiScale = (sw, sh) => Math.max(.44, Math.min(1, sw / 1920, sh / 1080));   // panel, pasek, wyspa, okienka edycji
  const factor = (at, sw, sh) => Math.min(sw / at.w, sh / at.h);
  const viewS = (type, s, at, sw, sh) => { const f = factor(at, sw, sh); return s * (VH[type] ? f * at.h / sh : f); };
  const refS = (type, S, at, sw, sh) => S / viewS(type, 1, at, sw, sh);
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // Prostokat widgetu lezy zawsze wewnatrz swojego prostokata z ekranu zrodlowego (w procentach), a wolne miejsce dzieli tak samo:
  // lewy zostaje przy lewej, prawy przy prawej. Dlatego samo skalowanie nigdy nie tworzy nowego nachodzenia.
  // n = rozmiar w px na biezacym ekranie przy skali 1
  const refPct = (w, n, at, sw, sh) => { const q = VH[w.type] ? at.h / sh : 1, s = w.s || 1; return [n.w * q * s / at.w * 100, n.h * q * s / at.h * 100]; };
  const move = (p, a, b) => a >= 99.9 ? 0 : cl(p / (100 - a), 0, 1) * Math.max(0, 100 - b);
  function view(w, n, at, sw, sh) {
    const S = viewS(w.type, w.s || 1, at, sw, sh), [W, H] = refPct(w, n, at, sw, sh), pw = n.w * S, ph = n.h * S;
    return { x: move(w.x, W, pw / sw * 100) * sw / 100, y: move(w.y, H, ph / sh * 100) * sh / 100, w: pw, h: ph, S };
  }
  // odwrotnie: miejsce na ekranie (px) -> procenty zapisane w ukladzie
  function store(w, n, at, sw, sh, X, Y) {
    const S = viewS(w.type, w.s || 1, at, sw, sh), [W, H] = refPct(w, n, at, sw, sh), r = v => Math.round(v * 1000) / 1000;
    return { x: r(move(X / sw * 100, n.w * S / sw * 100, W)), y: r(move(Y / sh * 100, n.h * S / sh * 100, H)) };
  }
  const hit = (a, b, t = 1) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > t && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > t;
  // najblizsze miejsce, w ktorym prostokat na nic nie nachodzi i miesci sie na ekranie; null = nie ma
  function spot(r, others, sw, sh, max = 1e9, gap = 6) {
    const mx = sw - r.w, my = sh - r.h; if (mx < -1 || my < -1) return null;
    const xs = [cl(r.x, 0, mx), 0, mx], ys = [cl(r.y, 0, my), 0, my];
    for (const o of others) { xs.push(o.x - r.w - gap, o.x + o.w + gap); ys.push(o.y - r.h - gap, o.y + o.h + gap); }
    let best = null;
    for (const x of xs) if (x >= 0 && x <= mx + .5) for (const y of ys) if (y >= 0 && y <= my + .5) {
      const d = Math.hypot(x - r.x, y - r.y); if (d > max || (best && d >= best.d)) continue;
      if (!others.some(o => hit({ ...r, x, y }, o))) best = { x, y, d };
    }
    return best;
  }
  // list = [{w: widget, n: {w,h}}] -> prostokaty w px bez nachodzenia, w tej samej kolejnosci
  function solve(list, at, sw, sh) {
    const base = list.map(({ w, n }) => view(w, n, at, sw, sh)), g = base.map(b => Math.min(1, sw * .98 / (b.w || 1), sh * .98 / (b.h || 1)));
    const mk = i => { const b = base[i], q = g[i], W = b.w * q, H = b.h * q, k = (p, a, c, t) => t - a < 1 ? cl(p, 0, Math.max(0, t - c)) : cl(p / (t - a), 0, 1) * (t - c); return { x: k(b.x, b.w, W, sw), y: k(b.y, b.h, H, sh), w: W, h: H, S: b.S * q }; };
    const R = base.map((_, i) => mk(i)), n = R.length, bad = () => { const s = new Set(); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (hit(R[i], R[j])) { s.add(i); s.add(j); } return s; };
    let b = bad(); if (!b.size) return R;
    const rest = i => R.filter((_, j) => j !== i), tryMove = max => { for (const i of [...b].reverse()) { if (!rest(i).some(o => hit(R[i], o))) continue; const p = spot(R[i], rest(i), sw, sh, max); if (p) { R[i].x = p.x; R[i].y = p.y; } } b = bad(); };
    tryMove(sh * .04);                                   // drobne nachodzenie: wystarczy odsunac
    for (let k = 0; b.size && k < 7; k++) { for (const i of b) { g[i] *= .94; R[i] = mk(i); } b = bad(); }   // wieksze: zmniejszyc te, ktore sie stykaja
    if (b.size) tryMove(1e9);                            // dalej za ciasno: najblizsze wolne miejsce
    for (let k = 0; b.size && k < 24; k++) { for (const i of b) { g[i] *= .9; const c = R[i], z = mk(i); R[i] = { ...z, x: cl(c.x, 0, sw - z.w), y: cl(c.y, 0, sh - z.h) }; } b = bad(); if (b.size) tryMove(1e9); }
    return R;
  }
  const size0 = (sizeOf, w, sh) => { const [a, b, u] = sizeOf(w), q = u === 'vh' ? sh / 1080 : 1; return { w: a * q, h: b * q }; };
  // Uklad zapisany przed 1.5.1 nie mowi, na jakim ekranie powstal. Najpierw porownanie z gotowym ukladem, potem ekran, na ktorym nic na siebie nie nachodzi.
  const SCREENS = [[1920, 1080], [1536, 864], [2560, 1440], [1920, 1200], [1366, 768], [1280, 720], [3840, 2160], [3440, 1440]];
  function guess(layout, sw, sh, sizeOf, preset) {
    const c = [[sw, sh], ...SCREENS], px = (layout || []).filter(w => w && w.type); if (!px.length) return { w: sw, h: sh };
    if (preset) for (const [w, h] of c) { const p = preset(w, h); if (p.length && px.filter(a => p.some(b => b.type === a.type && Math.abs(b.x - a.x) < .3 && Math.abs(b.y - a.y) < .3 && Math.abs(b.s - (a.s || 1)) < .015)).length > p.length / 2) return { w, h }; }
    let best = null; for (const [w, h] of c) {
      const r = px.map(q => { const n = size0(sizeOf, q, h), s = q.s || 1; return { x: q.x / 100 * w, y: q.y / 100 * h, w: n.w * s, h: n.h * s }; }); let v = 0;
      r.forEach((a, i) => { v += (Math.max(0, a.x + a.w - w) * a.h + Math.max(0, a.y + a.h - h) * a.w) / (w * h); for (const o of r.slice(i + 1)) { const X = Math.min(a.x + a.w, o.x + o.w) - Math.max(a.x, o.x), Y = Math.min(a.y + a.h, o.y + o.h) - Math.max(a.y, o.y); if (X > 0 && Y > 0) v += X * Y / (w * h); } });
      if (!best || v < best.v - .004) best = { v, w, h };
    }
    return { w: best.w, h: best.h };
  }
  const api = { VH, okAt, uiScale, factor, viewS, refS, view, store, hit, spot, solve, size0, guess };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SynFit = api;
})(typeof window !== 'undefined' ? window : globalThis);
