// Zasilanie komputera: jedna tabela polecen na system i jedno miejsce, ktore je uruchamia.
// SYNDESK_POWER_DRY=1 = tryb testowy: polecenie trafia tylko do logu, komputer zostaje wlaczony.
const { execFile } = require('child_process');
const osa = verb => ['osascript', ['-e', `tell application "System Events" to ${verb}`]];
const TABLE = {
  // uspienie nie przez rundll32: nie przekazuje argumentow i komputer hibernowal (wygladalo jak wylaczenie)
  // bez /f: program z niezapisanym plikiem moze jeszcze zatrzymac zamykanie i zapytac o zapis
  win32: { lock: ['rundll32.exe', ['user32.dll,LockWorkStation']], sleep: ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)"]], restart: ['shutdown.exe', ['/r', '/t', '0']], shutdown: ['shutdown.exe', ['/s', '/t', '0']], logoff: ['shutdown.exe', ['/l']] },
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
