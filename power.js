// Zasilanie komputera: jedna tabela polecen na system i jedno miejsce, ktore je uruchamia.
// SYNDESK_POWER_DRY=1 = tryb testowy: polecenie trafia tylko do logu, komputer zostaje wlaczony.
const { execFile } = require('child_process');
const osa = verb => ['osascript', ['-e', `tell application "System Events" to ${verb}`]];
// Uspienie w Windows. SetSuspendState (rundll32 albo PowerShell) na laptopie z Modern Standby (S0, bez S3)
// hibernuje: kernel nie ma S3, wiec bierze S4 (dziennik: zdarzenie 42 TargetState=5, wznowienie "Resume from Hibernate").
// Dlatego czytamy GetPwrCapabilities: bajt 5 = SystemS3, bajt 20 = AoAc (Modern Standby).
// Modern Standby albo brak S3 -> gasimy ekran (SC_MONITORPOWER 2), jak przycisk zasilania; Windows sam wchodzi w S0.
// Tylko przy S3 wolamy SetSuspendState z hibernacja = false. SYNDESK_SLEEP_PROBE=1 wypisuje decyzje i nic nie robi.
const WIN_SLEEP = [
  "$p = Add-Type -Name P -Namespace SynDeskPower -PassThru -MemberDefinition '[DllImport(\"powrprof.dll\")] public static extern bool GetPwrCapabilities(byte[] c); [DllImport(\"powrprof.dll\")] public static extern bool SetSuspendState(bool h, bool f, bool w); [DllImport(\"user32.dll\")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);'",
  "$c = New-Object byte[] 128; $ok = $p::GetPwrCapabilities($c)",
  "$mode = if ($ok -and $c[5] -and -not $c[20]) { 'suspend' } else { 'screenoff' }",
  "if ($env:SYNDESK_SLEEP_PROBE) { $mode; exit 0 }",
  "if ($mode -eq 'suspend') { [void]$p::SetSuspendState($false, $false, $false) } else { [void]$p::PostMessage([IntPtr]0xFFFF, 0x0112, [IntPtr]0xF170, [IntPtr]2) }"
].join('; ');
const TABLE = {
  // bez /f: program z niezapisanym plikiem moze jeszcze zatrzymac zamykanie i zapytac o zapis
  win32: { lock: ['rundll32.exe', ['user32.dll,LockWorkStation']], sleep: ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', WIN_SLEEP]], restart: ['shutdown.exe', ['/r', '/t', '0']], shutdown: ['shutdown.exe', ['/s', '/t', '0']], logoff: ['shutdown.exe', ['/l']] },
  linux: { lock: ['loginctl', ['lock-session']], sleep: ['systemctl', ['suspend']], restart: ['systemctl', ['reboot']], shutdown: ['systemctl', ['poweroff']], logoff: ['loginctl', ['terminate-session', '$XDG_SESSION_ID']] },
  // macOS nie ma publicznego polecenia "zablokuj": gasimy ekran, a blokada wlacza sie wedlug ustawien systemu
  darwin: { lock: ['pmset', ['displaysleepnow']], sleep: ['pmset', ['sleepnow']], restart: osa('restart'), shutdown: osa('shut down'), logoff: osa('log out') }
};
function command(plat, id, env = process.env) {
  const c = (TABLE[plat] || {})[id]; if (!c) return null;
  const args = c[1].map(a => a === '$XDG_SESSION_ID' ? env.XDG_SESSION_ID || '' : a); return args.includes('') ? null : [c[0], args];
}
function run(plat, id, { log = () => {}, env = process.env, exec = execFile } = {}) {
  return new Promise(res => {
    const c = command(plat, id, env); if (!c) { log('zasilanie: brak polecenia ' + id); res({ ok: false }); return; }
    if (env.SYNDESK_POWER_DRY) { log('zasilanie DRY: ' + c[0] + ' ' + c[1].join(' ')); res({ ok: true, dry: true }); return; }
    log('zasilanie: ' + c[0] + ' ' + c[1].join(' '));
    exec(c[0], c[1], { windowsHide: true }, e => { if (e) log('zasilanie blad: ' + (e.code || e.message)); res({ ok: !e }); });
  });
}
module.exports = { TABLE, command, run };
