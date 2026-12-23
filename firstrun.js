// Pierwszy start: co ustawic nowemu uzytkownikowi na podstawie jego komputera. Czysta logika (testy: test/firstrun.test.js).
const { fold } = require('./search');
const POPULAR = [
  { g: 'web', re: /^(google chrome|chrome)$/ }, { g: 'web', re: /^(mozilla )?firefox$/ }, { g: 'web', re: /^brave( browser)?$/ }, { g: 'web', re: /^(opera|przegladarka opera).*$/ }, { g: 'web', re: /^vivaldi$/ },
  { re: /^spotify$/ }, { re: /^discord$/ }, { re: /^steam$/ }, { re: /^whatsapp$/ }, { re: /^telegram( desktop)?$/ }, { re: /^visual studio code$/ }, { re: /^epic games launcher$/ },
  { re: /^obs studio$/ }, { re: /^davinci resolve$/ }, { re: /^(adobe )?photoshop( \d{4})?$/ }, { re: /^word( \d{4})?$/ }, { re: /^excel( \d{4})?$/ }, { re: /^outlook.*$/ }, { g: 'web', re: /^microsoft edge$/ }
];
function suggestShortcuts(apps, max = 6) {
  const out = []; let web = 0;
  for (const p of POPULAR) {
    if (out.length >= max) break; if (p.g === 'web' && web >= 1) continue;
    const a = (apps || []).find(x => p.re.test(fold(x.n))); if (!a) continue; if (p.g === 'web') web++;
    out.push({ id: 'auto' + out.length + fold(a.n).replace(/[^a-z0-9]/g, '').slice(0, 10), name: a.n, steps: 'app ' + a.n, icon: { t: 'app', id: a.appId } });
  }
  return out;
}
const pickLang = langs => /^pl\b/i.test(((langs || []).find(Boolean)) || '') ? 'pl' : 'en';
const defaultMarkets = lang => lang === 'pl' ? ['btc', 'eth', '^spx', 'xauusd', 'usdpln', 'eurpln'] : ['btc', 'eth', '^spx', '^ndq', 'xauusd', 'eurusd'];
module.exports = { suggestShortcuts, pickLang, defaultMarkets };
