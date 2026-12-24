// Czy na GitHubie jest nowsze wydanie. Jedno zapytanie GET o ostatnie wydanie, nic o komputerze ani uzytkowniku nie wychodzi,
// nic sie samo nie pobiera. Blad albo brak sieci = cisza. Testy w test/update.test.js.
const API = 'https://api.github.com/repos/GRKarol/syndesk/releases/latest', PAGE = 'https://github.com/GRKarol/syndesk/releases/';
const nums = v => { const m = /^v?(\d+)\.(\d+)\.(\d+)(-[\w.-]+)?$/i.exec(String(v || '').trim()); return m ? [+m[1], +m[2], +m[3], m[4] ? 0 : 1] : null; };
// czy a jest nowsze niz b (semver: 1.7.0-beta jest starsze niz 1.7.0)
function newer(a, b) { const x = nums(a), y = nums(b); if (!x || !y) return false; for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; }
// { version, url } | null (nie ma nowszego) | undefined (nie dalo sie sprawdzic)
async function check(current, get = fetch) {
  try {
    const r = await get(API, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'SynDesk' }, signal: AbortSignal.timeout(10000) }); if (!r.ok) return undefined;
    const j = await r.json(); if (!j || !nums(j.tag_name)) return undefined; if (j.draft || j.prerelease || !newer(j.tag_name, current)) return null;
    const url = String(j.html_url || ''); return { version: j.tag_name.replace(/^v/i, ''), url: url.startsWith(PAGE) ? url : PAGE + 'latest' };
  } catch { return undefined; }
}
module.exports = { newer, check, API };
