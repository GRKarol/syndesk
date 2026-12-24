const test = require('node:test'), assert = require('node:assert'), Q = require('../quotes'), L = require('../lists'), D = require('./dane/rynki.json');   // prawdziwe odpowiedzi z 24.12.2026
const near = (a, b, d = .01) => assert.ok(Math.abs(a - b) < d, a + ' zamiast ' + b);
test('rynki: zmiana to biezaca cena do poprzedniego zamkniecia, nie do samej siebie', () => {
  near(Q.yahoo('^GSPC', D.gspc1mo, null).chg, .825); near(Q.yahoo('CDR.WA', D.cdr1mo, null).chg, .816);
  const c = D.gspc1mo.chart.result[0], cl = c.indicators.quote[0].close, last = c.meta.regularMarketPrice; assert.ok(Math.abs(cl[cl.length - 1] - last) < .01, 'ostatnia swieca to juz biezaca cena, stad bralo sie 0,00%');
});
test('rynki: waluta i indeks bez historii dziennej licza sie z danych 15-minutowych', () => {
  assert.ok(Q.needIntra('EURPLN=X', D.eurpln1mo)); near(Q.yahoo('EURPLN=X', D.eurpln1mo, D.eurpln5d).chg, .036); assert.ok(Q.needIntra('WIG20.WA', D.wig1mo)); near(Q.yahoo('WIG20.WA', D.wig1mo, D.wig5d).chg, 1); assert.ok(Q.yahoo('WIG20.WA', D.wig1mo, D.wig5d).pts.length > 2); assert.ok(!Q.needIntra('^GSPC', D.gspc1mo));
});
test('rynki: kryptowaluta liczy sie z pelnej doby', () => near(Q.gecko(D.btc).chg, 2.19, .02));
test('rynki: dziura w danych, sesja przed otwarciem, brak poprzedniego dnia', () => {
  const j = (ts, close, meta) => ({ chart: { result: [{ meta: { gmtoffset: 0, currency: 'USD', ...meta }, timestamp: ts, indicators: { quote: [{ close }] } }] } }), d = 86400, t = 20000 * d;
  near(Q.yahoo('X', j([t, t + d, t + 2 * d], [100, null, 102.46], { regularMarketPrice: 102.46, regularMarketTime: t + 2 * d + 50000 }), null).chg, 2.46);
  near(Q.yahoo('X', j([t, t + d, t + 2 * d], [90, 100, null], { regularMarketPrice: 98.89, regularMarketTime: t + 2 * d + 50 }), null).chg, -1.11);
  assert.equal(Q.yahoo('X', j([t], [100], { regularMarketPrice: 100, regularMarketTime: t }), null).chg, null); assert.equal(Q.yahoo('X', null, null), null); assert.equal(Q.gecko({ prices: [[t, 5]] }).chg, null); assert.equal(Q.gecko({}), null);
});
test('rynki: brak danych to kreska, znak zgadza sie z zaokragleniem', () => {
  assert.equal(L.pct(null), '–'); assert.equal(L.pct(undefined), '–'); assert.equal(L.pct(NaN), '–'); assert.equal(L.price(null, '$'), '–'); assert.equal(L.pct(2.456), '+2,46%'); assert.equal(L.pct(-1.11), '-1,11%'); assert.equal(L.pct(-.001), '0,00%'); assert.equal(L.pct(.001), '0,00%'); assert.equal(L.cls(-.001), ''); assert.equal(L.line([1], 9, 9), '');
});
test('pasek programow: jeden program ze Sklepu to jedna pozycja, rozne programy zostaja osobno', () => {
  const w = (h, exe, name, aid = '') => ({ type: 'win', h, sub: exe, name, aid }), n = h => L.dock(h).map(x => x.name);
  assert.deepEqual(n({ wins: [w(1, 'ChatGPT', 'ChatGPT', 'OpenAI.Codex_x!App'), w(2, 'Codex', 'ChatGPT', 'openai.codex_x!App'), w(3, 'opera', 'a'), w(4, 'opera', 'b')], apps: [{ name: 'Codex', appId: 'OpenAI.Codex_x!App' }, { name: 'Discord', appId: 'd' }] }), ['ChatGPT', 'opera', 'Discord']);
  assert.deepEqual(n({ wins: [w(1, '', 'Kalkulator', 'P_x!Calc'), w(2, '', 'Zegar', 'P_x!Clock')] }), ['Kalkulator', 'Zegar']); assert.deepEqual(L.dock(null), []);
});
