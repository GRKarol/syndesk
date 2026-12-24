// Ktore skroty z menu Start sa martwe i skad wziac ikone, gdy zwykle zrodla nic nie daly. Sama logika na sciezkach i tekscie
// (dostep do plikow i rejestru podaje main.js), zeby dalo sie ja sprawdzic testami bez Windows. Testy w test/iconsrc.test.js.
const W = require('path').win32;
const low = s => String(s || '').toLowerCase();
const envOf = (s, env) => String(s || '').replace(/%([^%]+)%/g, (m, k) => { const n = Object.keys(env).find(x => low(x) === low(k)); return n ? env[n] : m; });
const webUrl = s => /^https?:\/\//i.test(String(s || '').trim());
// skrot "reklamowany" instalatora MSI (flaga HasDarwinID w naglowku .lnk): cel wyglada na brakujacy, a program dziala
const advertised = head => !!head && head.length >= 24 && head.readUInt32LE(0) === 0x4c && !!(head.readUInt32LE(20) & 0x1000);

// czy tego pliku NA PEWNO nie ma. Kazda watpliwosc = false: dysk sieciowy albo wymienny, niepodstawiona zmienna, folder Sklepu, brak dostepu
// io: { fixed: ['c:'], stat(sciezka) rzuca jak fs.statSync, env }
function missing(p, io) {
  const f = envOf(p, io.env || {}).replace(/^"|"$/g, '');
  if (!/^[a-z]:\\/i.test(f) || /%[^%\\]+%/.test(f) || /\\WindowsApps\\/i.test(f)) return false;
  const drive = f.slice(0, 2).toLowerCase(); if (!(io.fixed || []).includes(drive)) return false;
  try { io.stat(drive + '\\'); } catch { return false; }
  try { io.stat(f); return false; } catch (e) { return e.code === 'ENOENT'; }
}
// links: skroty o tej nazwie [{ target, args, advertised }], null = nie dalo sie odczytac. id: identyfikator z Get-StartApps (juz bez {GUID})
function isDead(id, links, io) {
  if (webUrl(id) || (/!/.test(id || '') && !/^[a-z]:\\/i.test(id))) return false;
  const alive = l => !l || l.advertised || /shell:/i.test(l.args || '') || !l.target || !missing(l.target, io);
  if (/^[a-z]:\\/i.test(id || '')) return missing(id, io) && !(links || []).some(alive);
  return !!(links && links.length) && !links.some(alive);
}

// "C:\Program\a.exe,0" albo "\"C:\x\i.ico\"" -> { file, idx }
function iconRef(s, env = {}) {
  const m = /^\s*"?(.*?)"?\s*(?:,\s*(-?\d+))?\s*$/.exec(envOf(s, env)); const file = m ? m[1].replace(/"/g, '') : '';
  return /^[a-z]:\\/i.test(file) && !/msiexec\.exe$/i.test(file) ? { file, idx: m[2] ? +m[2] : 0 } : null;
}
// nazwa bez wersji i dopiskow: "Tesseract-OCR - open source OCR engine 5.3.1 (x64)" i "Tesseract-OCR" maja sie spotkac
const key = s => low(s).replace(/\([^)]*\)/g, ' ').replace(/\s-\s.*$/, ' ').replace(/\b(version|wersja|v)?\s*\d+(\.\d+)+\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// folder, ktory nalezy do jednego programu (nie "C:\Program Files" ani katalog Windows)
const SHARED = /^[a-z]:(\\(program files( \(x86\))?|programdata|users(\\[^\\]+(\\(desktop|documents|downloads|appdata(\\(local|roaming)(\\programs)?)?))?)?|windows(\\.*)?))?\\?$/i;
const own = d => !!d && !SHARED.test(d);
const inside = (p, d) => low(p).startsWith(low(d).replace(/\\+$/, '') + '\\');
// wpisy "Odinstaluj programy": najpierw po folderze programu, potem po nazwie
function uninstallRefs(entries, name, targets, env = {}) {
  const k = key(name), dirs = targets.filter(Boolean).map(t => W.dirname(t)).filter(own), byDir = [], byName = [];
  for (const e of entries || []) {
    const ref = iconRef(e.DisplayIcon, env); if (!ref || /unins/i.test(W.basename(ref.file))) continue;   // bez ikon deinstalatorow
    const loc = envOf(e.InstallLocation, env).replace(/^"|"$/g, '').replace(/\\+$/, '');
    if (targets.some(t => t && own(loc) && inside(t, loc)) || dirs.some(d => low(d) === low(W.dirname(ref.file)))) byDir.push(ref);
    else if (k && key(e.DisplayName) === k) byName.push(ref);
  }
  return [...byDir, ...byName];
}
const HELPER = /unins|uninst|setup|install|update|crash|report|helper|elevat|redist|vc_/i;
// ikona obok celu: plik .ico albo glowny program z tego samego folderu (o nazwie jak skrot lub folder, albo jedyny)
function folderRefs(target, name, list) {
  const dir = target ? W.dirname(target) : ''; if (!own(dir)) return [];
  let files = []; try { files = list(dir); } catch { return []; }
  const want = [key(name), key(W.basename(target).replace(/\.[^.]+$/, '')), key(W.basename(dir))].filter(Boolean);
  const stem = f => key(f.replace(/\.[^.]+$/, '')), pick = (ext, extra) => { const l = files.filter(f => low(f).endsWith(ext) && !HELPER.test(f)); const hit = want.map(w => l.find(f => stem(f) === w)).filter(Boolean); return [...hit, ...(extra(l))]; };
  const out = [...pick('.ico', l => l.length === 1 ? l : l.filter(f => /^(app|icon|logo)\.ico$/i.test(f))), ...pick('.exe', l => l.length === 1 ? l : [])];
  return [...new Set(out)].filter(f => low(f) !== low(W.basename(target))).map(f => ({ file: W.join(dir, f), idx: 0 }));
}
// plik do wyslania: programy bez wlasnej ikony i ukryte martwe skroty
function report(version, rows, hidden, total, when) {
  const line = r => [r.name, r.where || '-', r.what, r.why || ''].join(' | ');
  return [`SynDesk ${version} - ikony, ${when}`, `Programy bez wlasnej ikony: ${rows.length} z ${total}`, 'nazwa | skrot albo plik | co widac | dlaczego', ...rows.map(line),
    '', `Ukryte, bo celu skrotu nie ma na dysku: ${hidden.length}`, ...hidden.map(line), ''].join('\r\n');
}
module.exports = { envOf, webUrl, advertised, missing, isDead, iconRef, key, own, uninstallRefs, folderRefs, report };
