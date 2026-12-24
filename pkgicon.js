// Skad wziac ikone programu Windows: pakiety ze Sklepu (manifest), skroty .lnk i .url. Tylko czytanie plikow i tekstu, testy w test/icons.test.js.
const fs = require('fs'), path = require('path');
const parts = s => String(s || '').split(/[\\/]+/).filter(Boolean), base = s => parts(s).pop() || '';
// C:\Program Files\WindowsApps\Nazwa_wersja_procesor_zasob_wydawca\... -> folder pakietu i jego rodzina (Nazwa_wydawca)
function pkgOf(exe) {
  let m = /^(.*[\\/]WindowsApps[\\/]([^\\/_]+)_[^\\/_]*_[^\\/_]*_[^\\/_]*_([a-z0-9]{13}))[\\/]/i.exec(exe || ''); if (m) return { dir: m[1], pfn: (m[2] + '_' + m[3]).toLowerCase() };
  m = /^(.*[\\/]SystemApps[\\/]([^\\/_]+_[a-z0-9]{13}))[\\/]/i.exec(exe || ''); return m ? { dir: m[1], pfn: m[2].toLowerCase() } : null;
}
// jeden pakiet miewa kilka programow, kazdy z wlasna ikona: najpierw ten o danym Id, potem ten o danym pliku exe, na koncu pierwszy
function logoOf(xml, appId, exe) {
  const apps = [...String(xml).matchAll(/<Application\b([^>]*)>([\s\S]*?)<\/Application>/g)].map(m => ({ id: (/\bId="([^"]+)"/.exec(m[1]) || [])[1] || '', exe: base((/\bExecutable="([^"]+)"/.exec(m[1]) || [])[1]), body: m[2] }));
  const low = s => String(s || '').toLowerCase(), a = (appId && apps.find(x => low(x.id) === low(appId))) || (exe && apps.find(x => low(x.exe) === low(base(exe)))) || apps[0], g = (t, n) => (new RegExp('\\b' + n + '="([^"]+)"').exec(t) || [])[1];
  for (const t of [a && a.body, xml]) if (t) { const l = g(t, 'Square44x44Logo') || g(t, 'Square150x150Logo'); if (l) return l; }
  return (/<Logo>([^<]+)<\/Logo>/.exec(xml) || [])[1] || '';
}
const score = f => {
  const n = f.toLowerCase(), t = +(/targetsize-(\d+)/.exec(n) || [])[1] || 0, s = +(/scale-(\d+)/.exec(n) || [])[1] || 0;
  let v = t ? (t >= 44 && t <= 64 ? 100 : t > 64 ? 90 : t >= 32 ? 60 : 20) : s ? (s >= 200 ? 80 : s >= 125 ? 70 : 65) : 50; if (/altform/.test(n)) v -= t ? 25 : 40; if (/lightunplated/.test(n)) v -= 5; if (/contrast/.test(n)) v -= 200; return v;
};
function logoFile(dir, rel) {
  const p = parts(rel), name = p.pop() || '', ext = path.extname(name).toLowerCase(), stem = name.slice(0, name.length - ext.length).toLowerCase(), at = path.join(dir, ...p), hit = [];
  const scan = (d, pre) => { let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of l) { const n = e.name.toLowerCase(); if (e.isDirectory()) { if (!pre && /^(scale|targetsize|contrast|altform|theme|lang)-|^[a-z]{2}(-[a-z]{2,4})?$/.test(n)) scan(path.join(d, e.name), n + '.'); } else if (n === stem + ext || (n.startsWith(stem + '.') && n.endsWith(ext))) hit.push([score(pre + n), path.join(d, e.name)]); } };
  if (stem) scan(at, ''); return hit.sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
function pkgLogo(dir, appId, exe) { try { return logoFile(dir, logoOf(fs.readFileSync(path.join(dir, 'AppxManifest.xml'), 'utf8'), appId, exe)); } catch { return []; } }

const envOf = (s, env) => String(s || '').replace(/%([^%]+)%/g, (m, k) => { const n = Object.keys(env).find(x => x.toLowerCase() === k.toLowerCase()); return n ? env[n] : m; });
// Kolejne zrodla ikony skrotu. shell = zapytaj Windows o ikone samego skrotu (numer ikony w pliku, skroty instalatora, cele, ktorych nie widac)
function lnkPlan(sl, exists, env = process.env) {
  const out = [], icon = envOf(sl && sl.icon, env).replace(/^"|"$/g, ''), target = envOf(sl && sl.target, env), m = /shell:AppsFolder\\([^\s"]+![^\s"]+)/i.exec((sl && sl.args) || '');
  if (m) out.push({ aid: m[1] }); if (icon && exists(icon)) out.push(...(sl.iconIndex && !/\.ico$/i.test(icon) ? [{ file: icon, idx: sl.iconIndex }, { shell: true }] : [{ file: icon }]));
  if (/\.msc$/i.test(target) && !out.some(x => x.shell)) out.push({ shell: true }); if (target && exists(target) && target !== icon) out.push({ file: target }); if (!out.some(x => x.shell)) out.push({ shell: true }); return out;
}
// Czy skrot znaleziony po nazwie prowadzi do programu o tym identyfikatorze (juz ze sciezka zamiast {GUID}). Identyfikator bez sciezki nic nie mowi o celu: wtedy tylko nazwa, ktora sie nie powtarza
const isUrl = s => /^[a-z][a-z0-9+.-]+:/i.test(s || ''), same = (a, b) => parts(a).join('\\').toLowerCase() === parts(b).join('\\').toLowerCase();
function lnkFits(sl, id, n = 1, env = process.env) { const t = envOf(sl && sl.target, env); if (/^[A-Za-z]:\\/.test(id || '')) return t ? same(t, id) : n < 2; return isUrl(id) ? !t && n < 2 : n < 2; }
const urlFits = (txt, id, n = 1) => { if (/^[A-Za-z]:\\/.test(id || '')) return false; const u = ((/^URL=(.+)$/mi.exec(txt) || [])[1] || '').trim(); return isUrl(id) && u ? u.replace(/\/$/, '').toLowerCase() === id.replace(/\/$/, '').toLowerCase() : n < 2; };
// skrot internetowy (gry Steam i Epic w menu Start): ikona jest w srodku pliku
const urlPlan = (txt, exists, env = process.env) => { const f = envOf((/^IconFile=(.+)$/mi.exec(txt) || [])[1], env).trim(), i = +(/^IconIndex=(-?\d+)/mi.exec(txt) || [])[1] || 0; return f && exists(f) && (/\.ico$/i.test(f) || !i) ? [{ file: f }, { shell: true }] : [{ shell: true }]; };
// sciezka do dziennika: bez nazwy uzytkownika
const shortPath = (p, home) => { let s = String(p || ''); if (home && s.toLowerCase().startsWith(home.toLowerCase())) s = '~' + s.slice(home.length); return s.replace(/([\\/](?:Users|home)[\\/])[^\\/]+/gi, '$1*').slice(0, 200); };
// po nieudanej probie: szybko kilka razy (system dopiero wstaje), potem coraz rzadziej. Nieudanej ikony nigdy nie zapamietujemy na stale
const retryIn = n => n < 5 ? 2000 : Math.min(600000, 30000 * 2 ** (n - 5));
// dwa male obrazy (BGRA, ten sam rozmiar) wygladaja tak samo: srednia roznica do 5 na 255
const near = (a, b) => { if (!a || !b || a.length !== b.length || !a.length) return false; let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length <= 5; };
module.exports = { near, pkgOf, logoOf, logoFile, pkgLogo, lnkPlan, lnkFits, urlPlan, urlFits, envOf, shortPath, retryIn };
