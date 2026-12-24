const test = require('node:test'), assert = require('node:assert'), S = require('../iconsrc');
const HAVE = ['c:\\', 'c:\\apps\\ok\\ok.exe', 'd:\\'];
const io = { fixed: ['c:'], env: { ProgramFiles: 'C:\\Program Files' }, stat: p => { if (/locked/i.test(p)) throw Object.assign(new Error('x'), { code: 'EPERM' }); if (!HAVE.includes(p.toLowerCase())) throw Object.assign(new Error('x'), { code: 'ENOENT' }); } };
const L = (target, more) => ({ target, args: '', ...more });
test('martwe: tylko brakujacy cel na stalym dysku', () => {
  assert.equal(S.isDead('C:\\Daslight4\\Daslight4.exe', [L('C:\\Daslight4\\Daslight4.exe')], io), true);
  assert.equal(S.isDead('com.wispr.flow', [L('C:\\Users\\k\\AppData\\Local\\WisprFlow\\Wispr Flow.exe')], io), true);
  assert.equal(S.isDead('C:\\Apps\\OK\\ok.exe', [], io), false);
  assert.equal(S.isDead('Unity', [L('C:\\brak.exe'), L('C:\\Apps\\OK\\ok.exe')], io), false, 'drugi skrot o tej nazwie dziala');
});
test('martwe: przy watpliwosci nic nie chowam', () => {
  for (const t of ['\\\\nas\\prog\\a.exe', 'Z:\\a.exe', 'D:\\gry\\a.exe', '%NIEZNANA%\\a.exe', 'C:\\Program Files\\WindowsApps\\x\\a.exe', 'C:\\locked\\a.exe', '']) assert.equal(S.isDead('App.Id', [L(t)], io), false, t);
  assert.equal(S.isDead('App.Id', [L('C:\\brak.exe', { advertised: true })], io), false, 'MSI');
  assert.equal(S.isDead('App.Id', [L('C:\\brak.exe', { args: 'shell:AppsFolder\\A_1!App' })], io), false);
  assert.equal(S.isDead('Microsoft.App_8wekyb!App', [L('C:\\brak.exe')], io), false, 'Sklep');
  assert.equal(S.isDead('https://github.com/x', [L('C:\\brak.exe')], io), false);
  assert.equal(S.isDead('App.Id', [null], io), false); assert.equal(S.isDead('App.Id', [], io), false);
  assert.equal(S.isDead('App.Id', [L('%ProgramFiles%\\brak.exe')], io), true, 'znana zmienna jest rozwijana');
});
test('martwe: flaga MSI w naglowku .lnk', () => { const h = Buffer.alloc(24); h.writeUInt32LE(0x4c, 0); assert.equal(S.advertised(h), false); h.writeUInt32LE(0x1081, 20); assert.equal(S.advertised(h), true); });
test('ikona z listy odinstalowywania: po folderze i po nazwie', () => {
  const E = [{ DisplayName: 'Tesseract-OCR - open source OCR engine 5.3.1', DisplayIcon: '"C:\\Program Files\\Tesseract-OCR\\tesseract-uninstall.exe",0', InstallLocation: 'C:\\Program Files\\Tesseract-OCR' },
    { DisplayName: 'Inny', DisplayIcon: 'C:\\Program Files\\Inny\\i.ico', InstallLocation: 'C:\\Program Files' }, { DisplayName: 'MSI', DisplayIcon: 'C:\\Windows\\System32\\msiexec.exe,0' }];
  assert.deepEqual(S.uninstallRefs(E, 'Console', ['C:\\Program Files\\Tesseract-OCR\\winpath.exe']), [], 'ikona deinstalatora nie przechodzi');
  const E2 = [{ DisplayName: 'T', DisplayIcon: 'C:\\Program Files\\Tesseract-OCR\\t.ico', InstallLocation: 'C:\\Program Files\\Tesseract-OCR' }];
  assert.equal(S.uninstallRefs(E2, 'Console', ['C:\\Program Files\\Tesseract-OCR\\winpath.exe'])[0].file, 'C:\\Program Files\\Tesseract-OCR\\t.ico');
  assert.equal(S.uninstallRefs(E, 'Inny 2.0', [])[0].file, 'C:\\Program Files\\Inny\\i.ico');
  assert.deepEqual(S.uninstallRefs(E, 'Cos', ['C:\\Program Files\\Cos\\a.exe']), [], 'wspolny folder to nie dopasowanie');
  assert.deepEqual(S.iconRef('C:\\a.dll,-12'), { file: 'C:\\a.dll', idx: -12 }); assert.equal(S.iconRef('brak'), null);
});
test('ikona z folderu celu: .ico i glowny exe, nie deinstalator, nie katalog wspolny', () => {
  const list = () => ['winpath.exe', 'tesseract-ocr.exe', 'uninstall.exe', 'tessdata', 'logo.ico', 'x.ico'];
  assert.deepEqual(S.folderRefs('C:\\Program Files\\Tesseract-OCR\\winpath.exe', 'Console', list).map(r => r.file.split('\\').pop()), ['logo.ico', 'tesseract-ocr.exe']);
  assert.deepEqual(S.folderRefs('C:\\Windows\\System32\\cmd.exe', 'Cmd', list), []);
  assert.deepEqual(S.folderRefs('C:\\Users\\k\\Desktop\\a.exe', 'A', list), []);
});
test('raport: nazwy, powody i ukryte', () => {
  const t = S.report('1.6.9', [{ name: 'Console', where: '~\\a.lnk', what: 'znak zastepczy', why: 'skrot: domyslna' }], [{ name: 'Daslight 4', where: 'C:\\x.exe', what: 'ukryty' }], 217, 'dzis');
  assert.match(t, /1 z 217/); assert.match(t, /Console \| ~\\a\.lnk \| znak zastepczy \| skrot: domyslna/); assert.match(t, /Ukryte.*: 1\r\nDaslight 4/);
});
