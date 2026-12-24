/* Wspolne dla pulpitu, panelu i gornego paska: skladanie paska programow i karty rynkow. Czesc bez DOM ma testy w test/lists.test.js. */
(function (root) {
  const low = s => String(s || '').toLowerCase();
  // Jeden program = jedna pozycja. Programy ze Sklepu maja wspolny identyfikator (aid) nawet wtedy, gdy ich okna naleza do roznych plikow exe.
  function dock(h) {
    const seen = new Set(), out = []; h = h || {};
    for (const w of h.wins || []) { const ks = [w.aid ? 'id:' + low(w.aid) : 'n:' + low(w.sub || w.name)]; if (ks.some(k => seen.has(k))) continue; ks.forEach(k => seen.add(k)); seen.add('n:' + low(w.sub || w.name)); out.push({ ...w, active: true, name: w.sub || w.name, title: w.name }); }
    for (const a of h.apps || []) { const n = 'n:' + low(a.name), id = 'id:' + low(a.appId); if (seen.has(n) || a.appId && seen.has(id)) continue; seen.add(n); if (a.appId) seen.add(id); out.push(a); }
    return out;
  }
  const ok = v => typeof v === 'number' && isFinite(v);
  // brak danych = kreska, nigdy zero; znak dopiero po zaokragleniu, zeby nie bylo "-0,00%"
  function pct(v, d = 2) { if (!ok(v)) return '–'; const s = v.toFixed(d), z = !Number(s); return (z ? '' : v > 0 ? '+' : '-') + s.replace('-', '').replace('.', ',') + '%'; }
  const cls = v => !ok(v) || !Number(v.toFixed(2)) ? '' : v > 0 ? 'up' : 'dn', col = v => cls(v) === 'dn' ? '#ff8a8a' : cls(v) ? '#7dffa8' : '#c9ccd6';
  const price = (v, cur) => !ok(v) ? '–' : (cur || '') + (v >= 1000 ? Math.round(v).toLocaleString('pl-PL') : v.toFixed(v < 10 ? 3 : 2).replace('.', ','));
  function line(pts, w, h, pad = 2) { if (!pts || pts.length < 2) return ''; const mn = Math.min(...pts), mx = Math.max(...pts), r = mx - mn || 1; return pts.map((v, i) => `${(i / (pts.length - 1) * w).toFixed(1)},${(h - pad - (v - mn) / r * (h - pad * 2)).toFixed(1)}`).join(' '); }
  const api = { dock, pct, cls, col, price, line };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* karty rynkow: klik rozwija instrument w miejscu (wykres, zakresy, najwyzej i najnizej), drugi klik zwija */
  const R = [['1d', '1D'], ['5d', '5D'], ['1m', '1M'], ['6m', '6M'], ['1y', '1R', '1Y'], ['5y', '5L', '5Y']];
  api.Markets = class {
    constructor(o) { this.o = o; this.list = []; this.open = ''; this.rng = '1m'; this.data = {}; }
    set(l) { this.list = l || []; if (this.open && !this.list.some(m => m.id === this.open)) this.open = ''; this.paint(); }
    html() { return this.list.map(m => {
      const on = m.id === this.open; return `<div class="mkc${on ? ' on' : ''}" data-mk="${esc(m.id)}"><div class="n"><span>${esc(m.n)}</span><span class="${cls(m.chg)}">${pct(m.chg)}</span></div><div class="v">${price(m.last, m.cur)}</div>${on ? this.detail(m) : `<svg viewBox="0 0 100 26" preserveAspectRatio="none"><polyline points="${line(m.pts, 100, 26)}" fill="none" stroke="${col(m.rng)}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`}</div>`; }).join(''); }
    detail(m) {
      const d = this.data[m.id + '|' + this.rng], p = d && d.pts ? d.pts.map(x => x[1]) : null, tabs = `<div class="mkt">${R.map(r => `<b data-rg="${r[0]}" class="${r[0] === this.rng ? 'on' : ''}">${T(r[1], r[2] || r[1])}</b>`).join('')}</div>`;
      if (!p || p.length < 2) return tabs + `<div class="mkl">${d === undefined ? T('Ładuję wykres…', 'Loading the chart…') : T('Brak danych dla tego okresu', 'No data for this period')}</div>`;
      const hi = Math.max(...p), lo = Math.min(...p), first = ok(d.base) ? d.base : p[0], last = p[p.length - 1], ch = (last - first) / first * 100, L = line(p, 100, 60, 3), c = col(ch);
      const t = x => new Date(x).toLocaleString(LANG === 'en' ? 'en-GB' : 'pl-PL', this.rng === '1d' ? { hour: '2-digit', minute: '2-digit' } : /y$/.test(this.rng) ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
      return tabs + `<svg class="lg" viewBox="0 0 100 60" preserveAspectRatio="none"><polygon points="0,60 ${L} 100,60" fill="${c}" opacity=".14"/><polyline points="${L}" fill="none" stroke="${c}" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><div class="mkx2"><span>${t(d.pts[0][0])}</span><span>${t(d.pts[d.pts.length - 1][0])}</span></div>
        <div class="mks"><div><span>${T('Zmiana w okresie', 'Change in period')}</span><b class="${cls(ch)}">${pct(ch)}</b></div><div><span>${T('Najwyżej', 'High')}</span><b>${price(hi, m.cur)}</b></div><div><span>${T('Najniżej', 'Low')}</span><b>${price(lo, m.cur)}</b></div></div>`;
    }
    paint() {
      const e = this.o.el(); if (!e) return; e.innerHTML = this.list.length ? this.html() : `<div class="empty">${T('Brak danych (offline?)', 'No data (offline?)')}</div>`;
      e.querySelectorAll('[data-rg]').forEach(b => b.onclick = ev => { ev.stopPropagation(); this.rng = b.dataset.rg; this.paint(); this.load(); });
      e.querySelectorAll('[data-mk]').forEach(b => b.onclick = ev => { if (ev.target.closest('.lg,.mks,.mkt,.mkl,.mkx2')) return; this.open = this.open === b.dataset.mk ? '' : b.dataset.mk; this.paint(); this.load(true); });
      if (this.o.done) this.o.done();
    }
    async load(show) {
      const id = this.open, k = id + '|' + this.rng; if (!id) return;
      if (show) { const c = this.o.el() && this.o.el().querySelector('.mkc.on'); if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      if (this.data[k] && Date.now() - this.data[k].at < 300000) return; let v = null; try { v = await root.api.marketHist(id, this.rng); } catch {}
      this.data[k] = v ? { ...v, at: Date.now() } : null; if (this.open === id) { this.paint(); if (show) { const c = this.o.el() && this.o.el().querySelector('.mkc.on'); if (c) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
    }
  };
  root.SynLists = api;
})(typeof window !== 'undefined' ? window : globalThis);
