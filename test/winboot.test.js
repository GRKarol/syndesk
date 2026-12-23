// Pomocnik startowy: tresc zadania i pliku ustawien (wszedzie), prawdziwy SynDeskBoot.exe i stan systemu bez urzadzen (tylko Windows; wpis powloki na udawanym kluczu).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync, spawnSync } = require('child_process');
const { taskXml, ini, WinBoot } = require('../winboot'), skip = process.platform !== 'win32' && 'tylko Windows';
test('zadanie przy logowaniu: zwykly priorytet, bateria, znaki specjalne', () => {
  const x = taskXml('C:\\Users\\A&B\\SynDeskBoot.exe', 'PC\\Jan <x>'); assert.match(x, /<Priority>4</); assert.match(x, /<DisallowStartIfOnBatteries>false</); assert.match(x, /<ExecutionTimeLimit>PT0S</); assert.match(x, /A&amp;B/); assert.match(x, /Jan &lt;x&gt;/); assert.match(x, /<Arguments>--boot</); assert.ok(!/<Delay>/.test(x));
});
test('plik ustawien: logiczne jako 0/1, zapis tylko przy zmianie, polskie znaki', () => {
  assert.equal(ini({ hide: true, icons: false, a: 'ż' }), '\ufeff[boot]\r\nhide=1\r\nicons=0\r\na=ż\r\n');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-')), b = new WinBoot({ data: d, src: path.join(d, 'brak.exe'), log() {}, exe: 'C:\\Żółw\\e.exe', app: '' });
  assert.equal(b.writeIni({ hide: true }), true); assert.equal(b.writeIni({ hide: true }), false); assert.match(fs.readFileSync(path.join(d, 'boot.ini'), 'utf16le'), /exe=C:\\Żółw\\e\.exe/); assert.equal(process.env.SYNDESK_BOOT_EXE ? true : b.prepare(), !!process.env.SYNDESK_BOOT_EXE); fs.rmSync(d, { recursive: true, force: true });
});
test('kopia pomocnika w folderze danych: wgranie i podmiana', () => {
  if (process.env.SYNDESK_BOOT_EXE) return; const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-')), src = path.join(d, 'a.exe'); fs.writeFileSync(src, 'jeden'); const mk = () => new WinBoot({ data: d, src, log() {}, exe: 'x', app: '' });
  let b = mk(); assert.ok(b.prepare()); assert.equal(fs.readFileSync(b.file, 'utf8'), 'jeden'); fs.writeFileSync(src, 'dwa'); b = mk(); assert.ok(b.prepare()); assert.equal(fs.readFileSync(b.file, 'utf8'), 'dwa'); fs.rmSync(d, { recursive: true, force: true });
});
test('SynDeskBoot.exe: wpis powloki na udawanym kluczu', { skip }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-')), exe = path.join(d, 'SynDeskBoot.exe'), key = 'Software\\SynDeskTestBoot' + process.pid; fs.copyFileSync(path.join(__dirname, '../bin/SynDeskBoot.exe'), exe);
  fs.writeFileSync(path.join(d, 'boot.ini'), Buffer.from(ini({ exe: process.execPath, app: '', cover: '', hide: false, icons: false }), 'utf16le')); const run = (...a) => execFileSync(exe, [...a, '--data', d, '--test-key', key], { encoding: 'utf8', timeout: 20000 }).trim();
  try { assert.equal(run('--shell-status'), 'off'); assert.equal(run('--shell-on', '1'), 'on'); assert.equal(run('--shell-status'), 'on1'); assert.equal(run('--shell-on', '2'), 'on'); assert.equal(run('--shell-status'), 'on2'); assert.equal(run('--shell-off'), 'off'); assert.equal(run('--shell-status'), 'off');
    spawnSync('reg.exe', ['add', 'HKCU\\' + key, '/v', 'Shell', '/d', 'inny.exe', '/f']); assert.equal(run('--shell-on', '1'), 'other'); run('--shell-off'); assert.equal(run('--shell-status'), 'other');
  } finally { spawnSync('reg.exe', ['delete', 'HKCU\\' + key, '/f']); fs.rmSync(d, { recursive: true, force: true }); }
});
test('sysd: komputer bez glosnika dalej podaje reszte stanu', { skip }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-')), f = path.join(d, 'sysd.ps1'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../sysd.ps1'), 'utf8').replace('public static int Get() {', 'public static int Get() { if (1 > 0) throw new Exception("Element not found");'));
  const o = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f], { input: '1\tstatus\n', encoding: 'utf8', timeout: 60000 }), s = JSON.parse(o.slice(o.indexOf('\t') + 1)); fs.rmSync(d, { recursive: true, force: true });
  assert.equal(s.vol, -1); assert.equal(s.mute, false); assert.equal(typeof s.batt, 'number'); assert.equal(typeof s.wifi, 'string');
});
