const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { Saver, simApi, guid } = require('../saver'), { Assoc, extOf, schemeOf, redact, OPENWITH, SYSEXE } = require('../assoc');
function rig(txt) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-saver-')), file = path.join(dir, 'energy.json'), api = simApi(txt); let t = 1e6; const mk = () => new Saver({ api, file, now: () => t }); return { api, file, mk, s: mk(), go: ms => { t += ms; }, dc: () => api.T[api.g][0], ac: () => api.T[api.g][1] }; }

test('oszczedzanie: wlaczenie i wylaczenie oddaje poprzednie progi', () => {
  const r = rig('dc=30,acv=5'); assert.deepEqual(r.s.view(), { on: false, note: '' }); assert.ok(r.s.set(true).ok); assert.equal(r.dc(), 100); assert.equal(r.ac(), 100); r.go(6000); assert.equal(r.s.view().on, true);
  assert.ok(r.s.set(true).ok); assert.ok(r.s.set(false).ok); assert.equal(r.dc(), 30); assert.equal(r.ac(), 5); r.go(6000); assert.equal(r.s.view().on, false); assert.ok(!fs.existsSync(r.file));
});
test('oszczedzanie: ponizej progu uzytkownika tez da sie wylaczyc, a prog wraca po naladowaniu', () => {
  const r = rig('pct=20,dc=30'); r.go(9e5); assert.equal(r.s.view().on, true); r.s.set(false); assert.equal(r.dc(), 0); r.go(6000); assert.equal(r.s.view().on, false);
  r.s.tick(); assert.equal(r.dc(), 0); r.api.o.pct = 31; r.s.tick(); assert.equal(r.dc(), 30);
  const q = rig('pct=20,dc=30'); q.s.set(false); q.api.o.ac = 1; q.s.tick(); assert.equal(q.dc(), 30);
});
test('oszczedzanie: na zasilaczu mowi prawde, starszego Windowsa nie rusza po stronie zasilacza', () => {
  const r = rig('ac=1,build=22631,acv=7'); r.s.set(true); assert.equal(r.ac(), 7); r.go(6000); assert.deepEqual(r.s.view(), { on: true, note: 'ac' }); r.api.o.ac = 0; assert.deepEqual(r.s.view(), { on: true, note: '' });
  const q = rig('ac=1,dead=1'); q.s.set(true); q.go(6000); assert.equal(q.s.view().note, 'acnew'); q.api.o.ac = 0; assert.deepEqual(q.s.view(), { on: false, note: 'ignored' });
});
test('oszczedzanie: brak baterii = brak przelacznika, zasady firmy = powod, odmowa nic nie zostawia', () => {
  assert.equal(rig('batt=0').s.view(), null); const b = rig('blocked=1'); assert.equal(b.s.view().blocked, true); assert.equal(b.s.set(true).ok, false); assert.equal(b.dc(), 20);
  const d = rig('deny=1'); assert.equal(d.s.set(true).ok, false); assert.equal(d.s.view().note, 'refused'); assert.equal(d.dc(), 20); assert.ok(!fs.existsSync(d.file));
});
test('oszczedzanie: awaria, wyjscie, zamkniecie Windows i zmiana planu nie gubia progu uzytkownika', () => {
  const r = rig('dc=30'); r.s.set(true); const n = r.mk(); n.begin(); assert.equal(n.view().on, true); n.end(false); assert.equal(r.dc(), 30); assert.ok(!fs.existsSync(r.file));
  const q = rig('dc=30'); q.s.set(true); q.s.end(true); assert.equal(q.dc(), 30); const m = q.mk(); m.begin(); assert.equal(q.dc(), 100); m.set(false); assert.equal(q.dc(), 30); q.mk().begin(); assert.equal(q.dc(), 30);
  const p = rig('dc=30'), b2 = 'b'.repeat(32); p.s.set(true); p.api.T[b2] = [15, 0]; const a = p.api.g; p.api.g = b2; p.s.tick(); assert.equal(p.api.T[a][0], 30); assert.equal(p.api.T[b2][0], 100); p.s.set(false); assert.equal(p.api.T[b2][0], 15);
  const u = rig('dc=30'); u.s.set(true); u.api.T[u.api.g][0] = 50; u.s.set(false); assert.equal(u.dc(), 50);   // prog zmieniony w ustawieniach Windows wygrywa
});
test('oszczedzanie: uszkodzony plik nie przeszkadza, GUID ma uklad pamieci Windows', () => {
  const r = rig(''); fs.writeFileSync(r.file, '{zle'); assert.equal(r.mk().saved, null); assert.equal(guid('e69653ca-cf7f-4f05-aa73-cb833fa90ad4').toString('hex'), 'ca5396e67fcf054faa73cb833fa90ad4');
});
test('skojarzenia: pytamy tylko tam, gdzie Windows pokazalby "Wybierz aplikacje"', () => {
  const asked = [], a = new Assoc((k, p) => { asked.push(k + (p ? ':' : '')); return ['.txt', 'http', 'spotify'].includes(k); });
  for (const f of ['C:\\a\\b.TXT', 'C:\\x.lnk', 'C:\\x.exe', 'C:\\x.url']) assert.ok(a.file(f), f); for (const f of ['C:\\a.b\\plik', 'C:\\x.qqq', 'C:\\x.']) assert.ok(!a.file(f), f);
  for (const u of ['https://a.pl', 'ms-settings:display', 'spotify:', 'spotify:track:1']) assert.ok(a.uri(u), u); assert.ok(!a.uri('nieznany://x')); assert.deepEqual(asked, ['.txt', '.qqq', '.txt', 'spotify:', 'spotify:', 'nieznany:', 'http:']); assert.ok(new Assoc(() => false).file('C:\\x.qqq'));
  assert.ok(new Assoc(() => { throw new Error('x'); }).file('C:\\x.qqq')); assert.equal(extOf('C:\\a.b\\c'), ''); assert.equal(schemeOf('C:\\a'), '');
});
test('OpenWith: rozpoznanie i linia polecen bez nazw plikow', () => {
  assert.ok(OPENWITH.test('C:\\Windows\\System32\\OpenWith.exe')); for (const f of ['C:\\Windows\\System32\\OpenWith.exe', 'C:\\WINDOWS\\explorer.exe']) assert.ok(SYSEXE.test(f)); assert.ok(!SYSEXE.test('C:\\Program Files\\Discord\\Discord.exe'));
  assert.equal(redact('"C:\\Windows\\system32\\OpenWith.exe" "C:\\Users\\jan\\moje tajne.abc"'), 'plik .abc'); assert.equal(redact('C:\\Windows\\system32\\OpenWith.exe -Embedding'), '-Embedding'); assert.equal(redact('OpenWith.exe C:\\Users\\jan\\moje tajne'), 'plik bez rozszerzenia');
  assert.equal(redact('OpenWith.exe foo://sekret/1'), 'adres foo:'); assert.equal(redact(''), 'nieznana'); assert.equal(redact('OpenWith.exe'), 'bez argumentow');
});
