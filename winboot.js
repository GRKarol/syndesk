// Windows: pomocnik startowy SynDeskBoot.exe (zrodlo: native/boot.c). Zaslona od razu po zalogowaniu, pilnowanie paska i ikon,
// start ponowny po awarii, tryb "SynDesk zamiast Eksploratora". Gdy pliku brakuje (np. zjadl go antywirus), program wraca do skryptow PowerShell.
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const { execFile, spawn } = require('child_process');
const TASK = 'SynDesk start', EXE = 'SynDeskBoot.exe';
const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// zadanie przy logowaniu: zwykly priorytet (domyslny 7 oznacza wolny procesor i dysk), dziala tez na baterii, bez limitu czasu
const taskXml = (exe, user) => `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
<RegistrationInfo><Description>SynDesk</Description></RegistrationInfo>
<Triggers><LogonTrigger><Enabled>true</Enabled><UserId>${xmlEsc(user)}</UserId></LogonTrigger></Triggers>
<Principals><Principal id="Author"><UserId>${xmlEsc(user)}</UserId><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
<Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><AllowHardTerminate>false</AllowHardTerminate><StartWhenAvailable>false</StartWhenAvailable><IdleSettings><StopOnIdleEnd>false</StopOnIdleEnd><RestartOnIdle>false</RestartOnIdle></IdleSettings><AllowStartOnDemand>true</AllowStartOnDemand><Enabled>true</Enabled><Hidden>false</Hidden><ExecutionTimeLimit>PT0S</ExecutionTimeLimit><Priority>4</Priority></Settings>
<Actions Context="Author"><Exec><Command>${xmlEsc(exe)}</Command><Arguments>--boot</Arguments></Exec></Actions>
</Task>`;
const ini = v => '\ufeff[boot]\r\n' + Object.entries(v).map(([k, x]) => k + '=' + (typeof x === 'boolean' ? +x : x)).join('\r\n') + '\r\n';

class WinBoot {
  // src = plik z paczki; kopia lezy w folderze danych, bo wpis startu i powloki nie moze zniknac przy aktualizacji programu
  constructor({ data, src, log, exe, app }) { this.data = data; this.dir = path.join(data, 'boot'); this.src = src; this.log = log; this.exe = exe; this.app = app; this.file = ''; this.last = ''; this.guarded = false; }
  prepare() {
    const mock = process.env.SYNDESK_BOOT_EXE; if (mock) { this.file = mock; return true; }
    try {
      if (!fs.existsSync(this.src)) return false; fs.mkdirSync(this.dir, { recursive: true }); const dst = path.join(this.dir, EXE), want = fs.readFileSync(this.src); let have = null; try { have = fs.readFileSync(dst); } catch {}
      if (!have || !have.equals(want)) {
        // dzialajacego pliku nie da sie nadpisac, ale da sie zmienic mu nazwe
        for (const f of fs.readdirSync(this.dir)) if (/\.old$/.test(f)) try { fs.unlinkSync(path.join(this.dir, f)); } catch {}
        if (have) try { fs.renameSync(dst, path.join(this.dir, `${EXE}.${Date.now()}.old`)); } catch {}
        fs.writeFileSync(dst, want); this.log('pomocnik startu: ' + (have ? 'podmieniony' : 'wgrany'));
      }
      this.file = dst; return true;
    } catch (e) { this.log('pomocnik startu: ' + e.message); this.file = fs.existsSync(this.src) ? this.src : ''; return !!this.file; }
  }
  get cover() { return path.join(this.data, 'boot', 'cover.jpg'); }
  writeIni(v) { const t = ini({ exe: this.exe, app: this.app, cover: this.cover, ...v }); if (t === this.last) return false; const f = path.join(this.data, 'boot.ini'); fs.mkdirSync(this.data, { recursive: true }); fs.writeFileSync(f + '.tmp', Buffer.from(t, 'utf16le')); fs.renameSync(f + '.tmp', f); this.last = t; return true; }
  spawn(args) { try { const c = spawn(this.file, args, { detached: true, stdio: 'ignore', windowsHide: true }); c.on('error', e => { this.log('pomocnik ' + args[0] + ': ' + e.message); if (args[0] === '--guard') this.failed && this.failed(e); }); c.unref(); } catch (e) { this.log('pomocnik ' + args[0] + ': ' + e.message); } }
  ask(args) { return new Promise(r => execFile(this.file, args, { timeout: 15000, windowsHide: true }, (e, out) => r(e && !out ? 'error' : String(out).trim()))); }
  guard(v, force) { const ch = this.writeIni(v), want = v.hide || v.icons; if (!want && !this.guarded) return; if (ch || force || !this.guarded) this.spawn(['--guard', String(process.pid)]); this.guarded = true; }
  release() { this.spawn(['--restore']); }
  async autostart(on, setRun) {
    const mark = path.join(this.dir, 'autostart.json'), key = on ? crypto.createHash('md5').update(taskXml(this.file, '')).digest('hex') : 'off'; let was = {}; try { was = JSON.parse(fs.readFileSync(mark, 'utf8')); } catch {}
    if (was.key === key) return was.way; let way = 'off'; const st = a => new Promise(r => execFile('schtasks.exe', a, { timeout: 15000, windowsHide: true }, e => r(!e)));
    if (on) {
      const x = path.join(this.dir, 'start.xml'), user = [process.env.USERDOMAIN, process.env.USERNAME].filter(Boolean).join('\\'); fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(x, Buffer.from('\ufeff' + taskXml(this.file, user), 'utf16le'));
      way = await st(['/create', '/tn', TASK, '/xml', x, '/f']) ? 'task' : 'run'; try { fs.unlinkSync(x); } catch {}
    } else if (was.way === 'task') await st(['/delete', '/tn', TASK, '/f']);
    setRun(way === 'run', this.file); fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(mark, JSON.stringify({ key, way })); this.log('autostart: ' + way); return way;
  }
  async shell(v) { if (v === undefined) return this.ask(['--shell-status']); return v ? this.ask(['--shell-on', String(v)]) : this.ask(['--shell-off']); }
}
module.exports = { WinBoot, taskXml, ini, TASK };
