// Linux: programy z plikow .desktop, okna przez X11 (x11.js), glosnosc wpctl/pactl/amixer, Wi-Fi nmcli, Bluetooth bluetoothctl, muzyka przez MPRIS (busctl).
// Brak ktoregos programu = dana funkcja znika, reszta dziala.
const fs = require('fs'), path = require('path'), os = require('os'), { execFile, spawn } = require('child_process');
const { pathToFileURL } = require('url');
const x11 = require('./x11');
const sh = (f, a, ms = 3000) => new Promise(r => execFile(f, a, { timeout: ms, env: { ...cleanEnv(), LC_ALL: 'C' }, maxBuffer: 8e6 }, (e, out) => r(e ? null : String(out))));
const rd = f => { try { return fs.readFileSync(f, 'utf8').trim(); } catch { return ''; } };
const has = n => (process.env.PATH || '').split(':').some(d => { try { fs.accessSync(path.join(d, n), fs.constants.X_OK); return true; } catch { return false; } });
// programy uruchamiane z AppImage nie moga dziedziczyc jego bibliotek
function cleanEnv() { const e = { ...process.env }, d = e.APPDIR; for (const k of ['APPDIR', 'APPIMAGE', 'ARGV0', 'OWD', 'ELECTRON_RUN_AS_NODE', 'SYNDESK_DATA', 'SYNDESK_DATA_DIR']) delete e[k]; if (d) for (const k of ['LD_LIBRARY_PATH', 'PATH', 'XDG_DATA_DIRS', 'GSETTINGS_SCHEMA_DIR']) if (e[k]) { e[k] = e[k].split(':').filter(x => x && !x.startsWith(d)).join(':'); if (!e[k]) delete e[k]; } return e; }

/* .desktop */
function parseDesktop(txt) {
  const o = {}; let on = false;
  for (const l of String(txt).split(/\r?\n/)) { if (/^\s*\[/.test(l)) { on = /^\s*\[Desktop Entry\]/.test(l); continue; } if (!on) continue; const m = /^([A-Za-z][\w-]*(?:\[[^\]]+\])?)\s*=\s*(.*)$/.exec(l); if (m && !(m[1] in o)) o[m[1]] = m[2].trim(); }
  return o;
}
// Exec wedlug specyfikacji: cudzyslowy, ukosnik jako znak ucieczki, pola %f %U itd. wycinamy
function splitExec(s) {
  const out = []; let cur = '', q = false, any = false; s = String(s || '');
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (c === '\\' && i + 1 < s.length) { cur += s[++i]; any = true; } else if (c === '"') { q = !q; any = true; } else if (/\s/.test(c) && !q) { if (any) out.push(cur); cur = ''; any = false; } else { cur += c; any = true; } }
  if (any) out.push(cur);
  return out.filter(a => !/^%[a-zA-Z]$/.test(a)).map(a => a.replace(/%[fFuUdDnNickvm]/g, '').replace(/%%/g, '%'));
}
const dataDirs = () => [...new Set([process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), ...(process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':'), path.join(os.homedir(), '.local/share/flatpak/exports/share'), '/var/lib/flatpak/exports/share', '/var/lib/snapd/desktop'].filter(Boolean))];

module.exports = function linux({ fold, lang, log, ourPids }) {
  let X; const x = () => { if (X === undefined) { try { X = x11(); } catch (e) { X = null; log('x11: ' + e.message); } log('x11: ' + (X ? 'ok' : 'brak')); } return X && X.alive() ? X : null; };
  const entries = new Map(), bins = {}; const bin = n => bins[n] === undefined ? (bins[n] = has(n)) : bins[n];
  const desktops = () => (process.env.XDG_CURRENT_DESKTOP || '').toLowerCase();
  async function apps() {
    const l = lang(), seen = new Set(), out = []; entries.clear();
    for (const d of dataDirs()) { const base = path.join(d, 'applications');
      const walk = (dir, pre, n) => { let es; try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const e of es) { const f = path.join(dir, e.name); if (e.isDirectory()) { if (n < 3) walk(f, pre + e.name + '-', n + 1); continue; } if (!e.name.endsWith('.desktop')) continue;
          const id = pre + e.name; if (seen.has(id)) continue; seen.add(id); let o; try { o = parseDesktop(fs.readFileSync(f, 'utf8')); } catch { continue; }
          if ((o.Type && o.Type !== 'Application') || o.NoDisplay === 'true' || o.Hidden === 'true' || !o.Exec || /syndesk/i.test(id)) continue;
          const cur = desktops().split(':').filter(Boolean); if (o.OnlyShowIn && !o.OnlyShowIn.toLowerCase().split(';').some(v => cur.includes(v))) continue; if (o.NotShowIn && o.NotShowIn.toLowerCase().split(';').some(v => v && cur.includes(v))) continue;
          const n = o[`Name[${l}]`] || o.Name; if (!n) continue; entries.set(id, o); out.push({ n, f: fold(n + ' ' + (o.Name || '')), appId: id, p: '', sub: 'Program' }); } };
      walk(base, '', 0); }
    return out;
  }
  function launch(id) {
    const o = entries.get(id); if (!o) { if (path.isAbsolute(id) && fs.existsSync(id)) go(id, []); return; }
    let a = splitExec(o.Exec); if (!a.length) return; if (o.Terminal === 'true') { const t = ['x-terminal-emulator', 'gnome-terminal', 'konsole', 'xfce4-terminal', 'kitty', 'alacritty', 'xterm'].find(bin); if (!t) return; a = [t, t === 'gnome-terminal' ? '--' : '-e', ...a]; }
    go(a[0], a.slice(1), o.Path);
  }
  function go(f, a, cwd) { try { const c = spawn(f, a, { detached: true, stdio: 'ignore', env: cleanEnv(), cwd: cwd && fs.existsSync(cwd) ? cwd : os.homedir() }); c.on('error', e => log('start: ' + (e.code || e.message))); c.unref(); } catch (e) { log('start: ' + e.message); } }
  /* ikony: sciezka albo nazwa z motywu */
  let themes = null;
  function iconPath(n) {
    if (!n) return ''; if (path.isAbsolute(n)) return fs.existsSync(n) ? n : '';
    if (!themes) { themes = []; for (const d of dataDirs()) for (const t of ['hicolor', 'Adwaita', 'breeze', 'Papirus', 'Yaru']) { const b = path.join(d, 'icons', t); let s = []; try { s = fs.readdirSync(b); } catch { continue; }
      const px = z => z === 'scalable' ? 1000 : Math.min(256, parseInt(z) || 0); for (const z of s.filter(z => z === 'scalable' || /^\d+(x\d+)?$/.test(z)).sort((a, b) => px(b) - px(a))) themes.push(path.join(b, z, 'apps')); themes.push(path.join(b, 'apps', '48')); }
      for (const d of dataDirs()) themes.push(path.join(d, 'pixmaps')); }
    const stem = n.replace(/\.(png|svg|xpm)$/i, ''); for (const d of themes) for (const e of ['.svg', '.png']) { const f = path.join(d, stem + e); if (fs.existsSync(f)) return f; }
    return '';
  }
  const winEntry = it => { const e = path.basename(it.exe || ''), c = fold(it.cls || ''); for (const [id, o] of entries) if (fold(o.StartupWMClass || '') === c && c) return id; for (const [id, o] of entries) if (fold(id.replace(/\.desktop$/, '')) === c || (e && path.basename(splitExec(o.Exec)[0] || '') === e)) return id; return ''; };
  function icon(it) {
    const id = it.type === 'win' ? winEntry(it) : it.appId, o = entries.get(id); const f = o && iconPath(o.Icon); if (!f) return '';
    try { return `data:image/${/\.svg$/i.test(f) ? 'svg+xml' : 'png'};base64,` + fs.readFileSync(f).toString('base64'); } catch { return ''; }
  }
  /* stan systemu */
  async function audio(set) {
    if (bin('wpctl')) { const T = '@DEFAULT_AUDIO_SINK@'; if (set === 'mute') await sh('wpctl', ['set-mute', T, 'toggle']); else if (set != null) { await sh('wpctl', ['set-volume', T, set + '%']); if (set > 0) await sh('wpctl', ['set-mute', T, '0']); }
      const m = /Volume:\s*([\d.]+)(.*)/.exec(await sh('wpctl', ['get-volume', T]) || ''); if (m) return { vol: Math.min(100, Math.round(m[1] * 100)), mute: /MUTED/.test(m[2]) }; }
    if (bin('pactl')) { const T = '@DEFAULT_SINK@'; if (set === 'mute') await sh('pactl', ['set-sink-mute', T, 'toggle']); else if (set != null) { await sh('pactl', ['set-sink-volume', T, set + '%']); if (set > 0) await sh('pactl', ['set-sink-mute', T, '0']); }
      const v = /(\d+)%/.exec(await sh('pactl', ['get-sink-volume', T]) || ''), m = await sh('pactl', ['get-sink-mute', T]); if (v) return { vol: Math.min(100, +v[1]), mute: /yes/.test(m || '') }; }
    if (bin('amixer')) { if (set === 'mute') await sh('amixer', ['-q', 'set', 'Master', 'toggle']); else if (set != null) await sh('amixer', ['-q', 'set', 'Master', set + '%', ...(set > 0 ? ['unmute'] : [])]);
      const m = /\[(\d+)%\].*\[(on|off)\]/.exec(await sh('amixer', ['get', 'Master']) || ''); if (m) return { vol: +m[1], mute: m[2] === 'off' }; }
    return { vol: 0, mute: true };
  }
  const PS = '/sys/class/power_supply', BL = '/sys/class/backlight';
  function battery() {
    let hasB = false, pct = 0, st = '', mins = 0, ac = false;
    try { for (const n of fs.readdirSync(PS)) { const d = path.join(PS, n), t = rd(path.join(d, 'type')); if (t === 'Mains' && rd(path.join(d, 'online')) === '1') ac = true; if (t !== 'Battery' || rd(path.join(d, 'scope')) === 'Device' || hasB) continue;
      hasB = true; pct = +rd(path.join(d, 'capacity')) || 0; st = rd(path.join(d, 'status')); const e = +rd(path.join(d, 'energy_now')) || +rd(path.join(d, 'charge_now')), p = +rd(path.join(d, 'power_now')) || +rd(path.join(d, 'current_now')); if (st === 'Discharging' && e && p) mins = Math.round(e / p * 3600); } } catch {}
    return { hasBatt: hasB, batt: pct, charging: hasB ? ac || /^(Charging|Full|Not charging)$/.test(st) : true, mins };
  }
  const light = () => { try { const n = fs.readdirSync(BL)[0]; return n ? { n, cur: +rd(path.join(BL, n, 'brightness')), max: +rd(path.join(BL, n, 'max_brightness')) || 1 } : null; } catch { return null; } };
  async function status() {
    const b = battery(), [a, sv, nw, nd, bt] = await Promise.all([audio(), saver(b.hasBatt), bin('nmcli') ? sh('nmcli', ['radio', 'wifi']) : null, bin('nmcli') ? sh('nmcli', ['-t', '-f', 'TYPE,STATE', 'device']) : null, bin('bluetoothctl') ? sh('bluetoothctl', ['show'], 1500) : null]);
    const dev = String(nd || '').split('\n'), l = light();
    return { ...a, bright: l ? Math.round(l.cur / l.max * 100) : -1, ...b, saver: sv, wifiOk: dev.some(d => d.startsWith('wifi:')), wifi: /enabled/.test(nw || '') ? 'On' : 'Off', wifiConn: dev.includes('wifi:connected'), eth: dev.includes('ethernet:connected'), btOk: /Controller/.test(bt || ''), bt: /Powered: yes/.test(bt || '') ? 'On' : 'Off' };
  }
  // oszczedzanie energii: power-profiles-daemon przelacza profil bez hasla. Gdy go nie ma, przelacznika tez nie ma
  let profs = null, profWas = 'balanced';
  async function saver(has) {
    if (!has || !bin('powerprofilesctl')) return null; if (profs === null) profs = /^\s*\*?\s*power-saver:/m.test(await sh('powerprofilesctl', ['list']) || ''); if (!profs) return null;
    const p = String(await sh('powerprofilesctl', ['get']) || '').trim(); if (p && p !== 'power-saver') profWas = p; return { on: p === 'power-saver', note: '' };
  }
  const exeOf = pid => { try { return fs.readlinkSync(`/proc/${pid}/exe`).replace(/ \(deleted\)$/, ''); } catch { return ''; } };
  async function req(cmd) {
    const a = cmd.split(' ');
    switch (a[0]) {
      case 'status': return status();
      case 'vol': await audio(Math.max(0, Math.min(100, +a[1] || 0))); return { ok: true };
      case 'mute': await audio('mute'); return { ok: true };
      case 'bright': { const l = light(); if (!l) return { ok: false }; const v = Math.max(1, Math.round(l.max * Math.min(100, +a[1]) / 100)); if (bin('brightnessctl')) await sh('brightnessctl', ['set', String(v)]); else await sh('busctl', ['call', 'org.freedesktop.login1', '/org/freedesktop/login1/session/auto', 'org.freedesktop.login1.Session', 'SetBrightness', 'ssu', 'backlight', l.n, String(v)]); return { ok: true }; }
      case 'saver': return { ok: await sh('powerprofilesctl', ['set', a[1] === 'on' ? 'power-saver' : profWas]) !== null };
      case 'radio': return { status: (a[1] === 'wifi' ? await sh('nmcli', ['radio', 'wifi', a[2]], 8000) : await sh('bluetoothctl', ['power', a[2]], 8000)) === null ? 'Denied' : 'Allowed' };
      case 'wins': { const c = x(); return c ? c.list().map(w => ({ ...w, exe: exeOf(w.pid) })) : []; }
      case 'act': { const c = x(); if (c) c.activate(+a[1]); return { ok: !!c }; }
      case 'close': { const c = x(); if (c) c.close(+a[1]); return { ok: !!c }; }
      case 'guard': { const c = x(); if (!c) return { down: false, full: false, desk: true }; const w = c.active(), own = !w || ourPids().has(c.pid(w)) || c.desktopType(w); return { down: c.down(), full: !own && c.full(w), desk: own }; }
      case 'claude': { const o = (await sh('ps', ['-C', 'claude', '-o', 'cputimes=']) || '').trim().split(/\s+/).filter(Boolean).map(Number); return { cpu: o.reduce((s, v) => s + v, 0), n: o.length }; }
      case 'gpu': { for (const c of ['card0', 'card1']) { const v = rd(`/sys/class/drm/${c}/device/gpu_busy_percent`); if (v) return { gpu: +v }; } if (bin('nvidia-smi')) return { gpu: parseInt(await sh('nvidia-smi', ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits']) || '0') || 0 }; return { gpu: 0 }; }
      default: return [];
    }
  }
  /* muzyka: MPRIS */
  let mt = null, player = '';
  const bus = (...a) => sh('busctl', ['--user', '--json=short', ...a], 2500).then(o => { try { return JSON.parse(o).data; } catch { return null; } });
  const own = n => { const m = /\.instance(\d+)$/.exec(n); return !!m && ourPids().has(+m[1]); };
  async function mediaRead() {
    const names = ((await bus('call', 'org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus', 'ListNames')) || [[]])[0].filter(n => /^org\.mpris\.MediaPlayer2\./.test(n) && !own(n)); let best = null;
    for (const n of names.slice(0, 6)) { const d = await bus('call', n, '/org/mpris/MediaPlayer2', 'org.freedesktop.DBus.Properties', 'GetAll', 's', 'org.mpris.MediaPlayer2.Player'); const p = d && d[0]; if (!p) continue; const v = k => p[k] && p[k].data, M = v('Metadata') || {}, g = k => M[k] && M[k].data, playing = v('PlaybackStatus') === 'Playing';
      const o = { n, ok: !!g('xesam:title'), title: g('xesam:title') || '', artist: [].concat(g('xesam:artist') || []).join(', '), playing, pos: (v('Position') || 0) / 1e6, dur: (g('mpris:length') || 0) / 1e6, art: g('mpris:artUrl') || '', id: g('mpris:trackid') || '' }; if (o.ok && (!best || (playing && !best.playing))) best = o; }
    player = best ? best : ''; return best || { ok: false };
  }
  const media = {
    start(cb) { if (mt || !bin('busctl')) return; let last = '', busy = false; const go = async () => { if (busy) return; busy = true; try { const m = await mediaRead(), k = JSON.stringify(m); if (k !== last) { last = k; cb(m); } } finally { busy = false; } }; mt = setInterval(go, 1500); go(); },
    stop() { clearInterval(mt); mt = null; },
    async cmd(c) { if (!player) return; const M = { playpause: 'PlayPause', next: 'Next', prev: 'Previous' }[c], P = [player.n, '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player']; if (M) await sh('busctl', ['--user', 'call', ...P, M]); else if (/^seek:/.test(c) && player.id) await sh('busctl', ['--user', 'call', ...P, 'SetPosition', 'ox', player.id, String(Math.round(+c.slice(5) * 1e6))]); }
  };
  async function wallpaper() {
    if (bin('gsettings')) for (const [s, k] of [['org.gnome.desktop.background', 'picture-uri-dark'], ['org.gnome.desktop.background', 'picture-uri'], ['org.cinnamon.desktop.background', 'picture-uri']]) { const m = /^'(file:\/\/)?(\/.+)'$/.exec((await sh('gsettings', ['get', s, k]) || '').trim()); if (m) { let p = m[2]; if (m[1]) try { p = decodeURIComponent(p); } catch {} if (fs.existsSync(p)) return p; } }
    const k = /^Image=(?:file:\/\/)?(\/.+)$/m.exec(rd(path.join(os.homedir(), '.config/plasma-org.kde.plasma.desktop-appletsrc'))); return k && fs.existsSync(k[1]) ? k[1] : '';
  }
  const PANES = { wifi: ['wifi', 'kcm_networkmanagement'], bluetooth: ['bluetooth', 'kcm_bluetooth'], sound: ['sound', 'kcm_pulseaudio'], notifications: ['notifications', 'kcm_notifications'], power: ['power', 'kcm_powerdevilprofilesconfig'], display: ['display', 'kcm_kscreen'], personalization: ['background', 'kcm_lookandfeel'], '': ['', ''] };
  function settings(k) { const p = PANES[k] || PANES['']; if (bin('gnome-control-center') && !/kde/.test(desktops())) return go('gnome-control-center', p[0] ? [p[0]] : []); if (bin('systemsettings')) return go('systemsettings', p[1] ? [p[1]] : []); const f = ['xfce4-settings-manager', 'cinnamon-settings', 'mate-control-center', 'lxqt-config'].find(bin); if (f) go(f, []); else log('ustawienia systemu: brak znanego programu'); }
  const AUTO = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', 'syndesk.desktop'), q = s => '"' + String(s).replace(/(["\\`$])/g, '\\$1').replace(/%/g, '%%') + '"';
  return {
    name: () => (/^PRETTY_NAME="?([^"\n]+)/m.exec(rd('/etc/os-release')) || [])[1] || 'Linux', shell: process.env.SHELL || '/bin/sh',
    env: cleanEnv, apps, launch, icon, req, media, wallpaper, settings,
    taskmgr() { const f = ['gnome-system-monitor', 'plasma-systemmonitor', 'xfce4-taskmanager', 'mate-system-monitor', 'ksysguard'].find(bin); if (f) go(f, []); else log('monitor systemu: brak programu'); },
    trash: 'trash:///', openTrash() { go(bin('gio') ? 'gio' : 'xdg-open', bin('gio') ? ['open', 'trash:///'] : ['trash:///']); },
    autostart(on, exec, args) { try { if (!on) { fs.rmSync(AUTO, { force: true }); return; } fs.mkdirSync(path.dirname(AUTO), { recursive: true }); fs.writeFileSync(AUTO, `[Desktop Entry]\nType=Application\nName=SynDesk\nExec=${[process.env.APPIMAGE || exec, ...args].map(q).join(' ')}\nX-GNOME-Autostart-enabled=true\n`); } catch (e) { log('autostart: ' + e.message); } }
  };
};
module.exports.parseDesktop = parseDesktop; module.exports.splitExec = splitExec; module.exports.cleanEnv = cleanEnv;
