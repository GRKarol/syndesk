// taskbar.ps1 z podstawiona klasa TB: udawany Explorer z opoznieniem i odmowami. Dziala tylko tam, gdzie jest Windows PowerShell; prawdziwego paska nie rusza.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync, spawn } = require('child_process');
const skip = process.platform !== 'win32' && 'tylko Windows', PS = 'powershell.exe', A = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File'];
const FAKE = `Add-Type @"
using System; using System.IO; using System.Threading;
public class TB { static string D = Environment.GetEnvironmentVariable("FAKE");
  static int I(string f, int d) { for (int i = 0; i < 20; i++) { try { return int.Parse(File.ReadAllText(Path.Combine(D, f)).Trim()); } catch (FileNotFoundException) { return d; } catch { Thread.Sleep(5); } } return d; }
  static void W(string f, int v) { for (int i = 0; i < 20; i++) { try { File.WriteAllText(Path.Combine(D, f), v.ToString()); return; } catch { Thread.Sleep(5); } } }
  public static IntPtr FindWindow(string c, string t) { return c == "Shell_TrayWnd" ? (IntPtr)7 : IntPtr.Zero; }
  public static bool ShowWindow(IntPtr h, int c) { W("vis", c); return true; } public static bool IsWindowVisible(IntPtr h) { return I("vis", 5) != 0; }
  public static void SetWork(int a, int b, int c, int d) {}
  public static int GetState() { return I("state", 0); }
  public static void SetState(int s) { int n = I("ign", 0); File.AppendAllText(Path.Combine(D, "sets"), s + "\\n"); if (n > 0) { W("ign", n - 1); return; } int lag = I("lag", 0); if (lag == 0) W("state", s); else { new Thread(delegate() { Thread.Sleep(lag); W("state", s); }).Start(); } } }
"@
`;
const tmp = skip ? '' : fs.mkdtempSync(path.join(os.tmpdir(), 'tb-')), ps1 = path.join(tmp, 'taskbar.ps1'); let n = 0;
if (!skip) {
  const s = fs.readFileSync(path.join(__dirname, '../taskbar.ps1'), 'utf8').replace(/\r\n/g, '\n'), a = s.indexOf('Add-Type @"'), b = s.indexOf('\n"@', a) + 3;
  // rejestr tez udawany: test nie moze dotknac prawdziwych ustawien paska
  fs.writeFileSync(ps1, (s.slice(0, a) + FAKE + s.slice(b))  // muteksy z wlasna nazwa: dzialajacy na tym komputerze SynDesk trzyma prawdziwe i testowy demon od razu by sie konczyl
    .replace(/Local\\SynDeskTaskbar(State|Daemon)/g, '$&' + process.pid).replace(/HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StuckRects3/, 'HKCU:\\Software\\SynDeskTestNieIstnieje'));
}
const mk = o => { const d = path.join(tmp, 'd' + ++n); fs.mkdirSync(d); for (const k in o) fs.writeFileSync(path.join(d, k), String(o[k])); return d; };
const rd = (d, f) => { try { return fs.readFileSync(path.join(d, f), 'utf8').trim(); } catch { return null; } };
const restore = d => execFileSync(PS, [...A, ps1, '-DataDir', d, '-Mode', 'restore'], { env: { ...process.env, FAKE: d } });
const sleep = ms => new Promise(r => setTimeout(r, ms));
test('pasek: oddanie sprawdzone odczytem, ponawiane, znacznik kasowany dopiero po sukcesie', { skip }, () => {
  let d = mk({ state: 1, 'autohide.mem': 'x' }); restore(d); assert.equal(rd(d, 'state'), '0'); assert.equal(rd(d, 'autohide.mem'), null);
  d = mk({ state: 1, 'autohide.mem': 'x', ign: 2 }); restore(d); assert.equal(rd(d, 'state'), '0'); assert.equal(rd(d, 'autohide.mem'), null);
  d = mk({ state: 1, 'autohide.mem': 'x', lag: 650 }); restore(d); assert.equal(rd(d, 'state'), '0');
  d = mk({ state: 3, 'autohide.mem': 'x', ign: 99 }); const t0 = Date.now(); restore(d); assert.ok(Date.now() - t0 < 12000); assert.equal(rd(d, 'state'), '3'); assert.notEqual(rd(d, 'autohide.mem'), null); assert.equal(rd(d, 'vis'), '5');
  fs.writeFileSync(path.join(d, 'ign'), '0'); restore(d); assert.equal(rd(d, 'state'), '2'); assert.equal(rd(d, 'autohide.mem'), null);
  d = mk({ state: 1 }); restore(d); assert.equal(rd(d, 'state'), '1'); assert.equal(rd(d, 'sets'), null);
});
test('pasek: demon i restore naraz', { skip }, async () => {
  for (let i = 0; i < 4; i++) {
    const d = mk({ state: 0, lag: i % 2 ? 250 : 0 }), p = spawn(PS, [...A, ps1, '-DataDir', d, '-ParentPid', String(process.pid)], { env: { ...process.env, FAKE: d }, stdio: 'ignore' }), ex = new Promise(r => p.on('exit', r));
    for (let k = 0; k < 150 && rd(d, 'taskbar.hb') === null; k++) await sleep(100);
    assert.equal(rd(d, 'state'), '1'); assert.equal(rd(d, 'vis'), '0'); assert.notEqual(rd(d, 'autohide.mem'), null);
    await sleep(i * 300); fs.writeFileSync(path.join(d, 'taskbar.off'), '1'); restore(d); await ex; await sleep(400);
    assert.equal(rd(d, 'state'), '0'); assert.equal(rd(d, 'vis'), '5'); assert.equal(rd(d, 'autohide.mem'), null);
  }
});
test('skladnia wszystkich skryptow PowerShell', { skip }, () => {
  for (const f of fs.readdirSync(path.join(__dirname, '..')).filter(f => f.endsWith('.ps1'))) assert.equal(execFileSync(PS, ['-NoProfile', '-Command', `$e=$null;$t=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('${path.join(__dirname, '..', f)}',[ref]$t,[ref]$e);$e.Count`], { encoding: 'utf8' }).trim(), '0', f);
});
test.after(() => { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); });
