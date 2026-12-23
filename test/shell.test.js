// shell.ps1 na udawanym kluczu rejestru i z atrapami programu i Eksploratora. Prawdziwego wpisu Winlogon ten test nie dotyka. Tylko Windows.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync, spawnSync } = require('child_process');
const skip = process.platform !== 'win32' && 'tylko Windows', PS1 = path.join(__dirname, '../shell.ps1'), KEY = 'HKCU:\\Software\\SynDeskTest' + process.pid;
const tmp = skip ? '' : fs.mkdtempSync(path.join(os.tmpdir(), 'sh-')); let n = 0;
const ps = (...a) => execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', ...a], { encoding: 'utf8', timeout: 90000 }).trim();
const setup = body => { const d = path.join(tmp, 'd' + ++n); fs.mkdirSync(d); const exe = path.join(d, 'app.cmd'), ex = path.join(d, 'explorer.cmd'); fs.writeFileSync(exe, '@echo off\r\n' + body.replace(/DATA/g, d) + '\r\n'); fs.writeFileSync(ex, `@echo off\r\necho x>>"${d}\\explorer.txt"\r\n`);
  const run = (mode, ...a) => ps('-File', PS1, '-Mode', mode, '-DataDir', d, '-Reg', KEY, '-Explorer', ex, ...a); return { d, exe, run, on: () => run('enable', '-Exe', exe), // prawdziwy pasek zadan juz tu jest, wiec skrypt konczy, zanim atrapa Eksploratora zdazy cos zapisac: czekamy na jej slad
    back: async () => { for (let i = 0; i < 100; i++) { if (fs.existsSync(path.join(d, 'explorer.txt'))) return true; await new Promise(r => setTimeout(r, 100)); } return false; } }; };
test('pulpit domyslny: wlacz, wylacz, cudzy wpis zostaje', { skip }, () => {
  const t = setup('exit'); assert.equal(t.run('status'), 'off'); assert.equal(t.on(), 'on'); assert.equal(t.run('status'), 'on'); assert.equal(t.run('disable'), 'off'); assert.equal(t.run('status'), 'off'); assert.equal(t.run('enable', '-Exe', path.join(t.d, 'brak.exe')), 'path');
  ps('-Command', `New-ItemProperty -Path '${KEY}' -Name Shell -Value 'inny.exe' -Force | Out-Null`); assert.equal(t.run('status'), 'other'); assert.equal(t.on(), 'other'); t.run('disable'); assert.equal(ps('-Command', `(Get-ItemProperty '${KEY}').Shell`), 'inny.exe'); ps('-Command', `Remove-ItemProperty '${KEY}' -Name Shell`);
});
test('pulpit domyslny: kazda awaria oddaje Eksplorator i wylacza wariant', { skip }, async () => {
  let t = setup('exit'); t.on(); t.run('launch', '-WaitSec', '5'); assert.ok(await t.back()); assert.equal(t.run('status'), 'off');
  t = setup('ping -n 30 127.0.0.1 >nul'); t.on(); t.run('launch', '-WaitSec', '3'); assert.ok(await t.back()); assert.equal(t.run('status'), 'off');
  t = setup('echo 1>"DATA\\ready.flag"\r\nping -n 3 127.0.0.1 >nul\r\necho 1>"DATA\\quit.flag"'); t.on(); t.run('launch', '-WaitSec', '10'); assert.ok(await t.back()); assert.match(fs.readFileSync(path.join(t.d, 'shell.log'), 'utf8'), /SynDesk gotowy[\s\S]*SynDesk wylaczony/); assert.equal(t.run('status'), 'off');
  t = setup('exit'); t.on(); fs.writeFileSync(path.join(t.d, 'shell.try'), 'x'); t.run('launch'); assert.ok(await t.back()); assert.match(fs.readFileSync(path.join(t.d, 'shell.log'), 'utf8'), /poprzedni start/);
});
test.after(() => { if (!tmp) return; spawnSync('powershell.exe', ['-NoProfile', '-Command', `Remove-Item '${KEY}' -Recurse -Force -ErrorAction SilentlyContinue`]); fs.rmSync(tmp, { recursive: true, force: true }); });
