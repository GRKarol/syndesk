// Czy Windows ma program do tego pliku albo adresu. Gdy nie ma, otwarcie go pokazuje okno "Wybierz aplikacje" (OpenWith.exe).
const OPENWITH = /(^|\\)openwith\.exe$/i, SYSEXE = /^[a-z]:\\windows\\(system32|syswow64|systemapps|immersivecontrolpanel)\\|^[a-z]:\\windows\\explorer\.exe$/i;
// typy, ktore otwiera sama powloka Windows, bez programu w rejestrze
const SHELL_EXT = /^\.(lnk|url|website|appref-ms|library-ms|search-ms|searchconnector-ms|scf|exe|com|bat|cmd|msc|cpl)$/i;
const extOf = p => { const b = String(p).split(/[\\/]/).pop(), i = b.lastIndexOf('.'); return i < 0 ? '' : b.slice(i).toLowerCase(); };
const schemeOf = u => { const m = /^([a-z][a-z0-9+.-]+):/i.exec(String(u)); return m ? m[1].toLowerCase() : ''; };
// ask(klucz, protokol) = czy jest program. Gdy pytanie sie nie uda, otwieramy: lepsze okno Windows niz zablokowany dobry plik
class Assoc {
  constructor(ask) { this.ask = ask; this.sane = [null, null]; }
  // .txt, .html i http ma kazdy Windows: gdy odpowiedz brzmi "brak" takze dla nich, to pytanie nie dziala i nie blokujemy niczego
  works(proto) { if (this.sane[+proto] === null) this.sane[+proto] = proto ? this.ask('http', true) : this.ask('.txt', false) || this.ask('.html', false); return this.sane[+proto]; }
  hit(k, proto) { try { return this.ask(k, proto) !== false || !this.works(proto); } catch { return true; } }
  file(p) { const e = extOf(p); return SHELL_EXT.test(e) || e.length > 1 && this.hit(e, false); }
  uri(u) { const s = schemeOf(u); return !s || /^(https?|file|shell|ms-settings)$/.test(s) || this.hit(s, true); }
}
function winAsk(koffi) {
  const q = koffi.load('shlwapi.dll').func('__stdcall', 'AssocQueryStringW', 'int32', ['uint32', 'int', 'str16', 'str16', 'void *', 'void *']), b = Buffer.alloc(4096), n = Buffer.alloc(4);
  // po kolei: polecenie, plik programu, DropTarget, DelegateExecute, program ze Sklepu
  return (k, proto) => [1, 2, 17, 18, 21].some(what => { n.writeUInt32LE(2048); if (q(0x400 | (proto ? 0x1000 : 0), what, k, null, b, n)) return false; const s = b.toString('utf16le', 0, Math.max(0, n.readUInt32LE() - 1) * 2); return !!s && !/openwith\.exe/i.test(s); });
}
// linia polecen do dziennika bez nazw plikow i adresow: zostaja przelaczniki, rozszerzenie i rodzaj adresu
function redact(cmd) {
  const a = String(cmd || '').match(/"[^"]*"|\S+/g) || []; if (!a.length) return 'nieznana';
  const out = []; let rest = [];
  for (const x of a.slice(1)) if (/^[-/][a-z]+$/i.test(x)) out.push(x); else rest.push(x.replace(/"/g, ''));
  if (rest.length) { const s = rest.join(' '), u = schemeOf(s); out.push(u ? 'adres ' + u + ':' : 'plik ' + (/^\.[a-z0-9]{1,12}$/i.test(extOf(s)) ? extOf(s) : 'bez rozszerzenia')); }
  return out.join(' ') || 'bez argumentow';
}
module.exports = { Assoc, winAsk, OPENWITH, SYSEXE, extOf, schemeOf, redact };
