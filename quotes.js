// Zmiana ceny z odpowiedzi Yahoo i CoinGecko. Czysta matematyka, testy na prawdziwych odpowiedziach w test/quotes.test.js.
// Ostatnia swieca dzienna Yahoo to juz dzisiejsza cena. Doklejanie do niej ceny biezacej dawalo porownanie ceny z nia sama, czyli zawsze 0,00%.
const num = v => typeof v === 'number' && isFinite(v) && v > 0;
const res = j => j && j.chart && j.chart.result && j.chart.result[0] || null;
function rows(r) { const c = r && r.indicators && r.indicators.quote && r.indicators.quote[0] && r.indicators.quote[0].close || []; return (r && r.timestamp || []).map((t, i) => [t, c[i]]).filter(x => num(x[1])); }
// ostatni kurs z dnia wczesniejszego niz dzien biezacej ceny, liczac wedlug czasu gieldy
function before(r) {
  const l = rows(r), m = r && r.meta || {}, g = m.gmtoffset || 0, day = t => Math.floor((t + g) / 86400); if (!l.length) return null;
  const now = day(num(m.regularMarketTime) ? m.regularMarketTime : l[l.length - 1][0]); for (let i = l.length - 1; i >= 0; i--) if (day(l[i][0]) < now) return l[i][1]; return null;
}
const isFx = sym => /=X$/i.test(sym);
// Waluty: swiece dzienne Yahoo sa przesuniete o dzien, wiec zamkniecie bierzemy z danych 15-minutowych. Indeksy odwrotnie: tam pole previousClose bywa o dzien stare.
const needIntra = (sym, daily) => isFx(sym) || before(res(daily)) === null || rows(res(daily)).length < 3;
function yahoo(sym, daily, intra) {
  const d = res(daily), i = res(intra), m = d && d.meta || i && i.meta || {}, dl = rows(d), il = rows(i);
  const last = num(m.regularMarketPrice) ? m.regularMarketPrice : (dl[dl.length - 1] || il[il.length - 1] || [0, null])[1]; if (!num(last)) return null;
  const pc = i && i.meta && num(i.meta.previousClose) ? i.meta.previousClose : null, prev = isFx(sym) ? pc || before(i) : before(d) || before(i) || pc;
  let pts = (dl.length > 2 ? dl : il.length > 2 ? il : dl).map(x => x[1]); if (pts.length) pts = [...pts.slice(0, -1), last];
  return pack(last, prev, pts, m.currency || '');
}
function gecko(j) {
  const l = (j && j.prices || []).filter(x => x && num(x[1])); if (!l.length) return null; const [t, last] = l[l.length - 1], at = t - 864e5;
  let p = null; for (const x of l) if (!p || Math.abs(x[0] - at) < Math.abs(p[0] - at)) p = x;   // cena sprzed doby, nie sprzed kilku godzin
  return pack(last, p && Math.abs(p[0] - at) < 3 * 36e5 ? p[1] : null, [...l.filter((_, i) => i % 6 === 0 && i < l.length - 1).map(x => x[1]), last], 'USD');
}
const pack = (last, prev, pts, ccy) => ({ last, chg: num(prev) ? (last - prev) / prev * 100 : null, rng: pts.length > 1 ? (last - pts[0]) / pts[0] * 100 : null, pts, ccy });
module.exports = { yahoo, gecko, needIntra, before, isFx };
