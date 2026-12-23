// macOS: programy z folderow Applications, "okna" = uruchomione programy (tytuly okien wymagalyby zgody na nagrywanie ekranu), glosnosc i muzyka przez osascript.
const fs = require('fs'), path = require('path'), os = require('os'), { execFile, spawn } = require('child_process');
// program z Findera dostaje PATH bez Homebrew, wiec dokladamy oba jego foldery
const PATHS = [...new Set([...(process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin').split(':'), '/opt/homebrew/bin', '/usr/local/bin'])].join(':');
const sh = (f, a, ms = 4000) => new Promise(r => execFile(f, a, { timeout: ms, maxBuffer: 8e6, env: { ...process.env, PATH: PATHS } }, (e, out) => r(e ? null : String(out))));
const osa = (s, ms) => sh('osascript', ['-e', s], ms), jxa = (s, ms) => sh('osascript', ['-l', 'JavaScript', '-e', s], ms || 6000);
const js = o => { try { return JSON.parse(o); } catch { return null; } };
function parseBatt(t) { t = String(t || ''); const m = /(\d+)%;\s*([^;]+);\s*(?:(\d+):(\d+))?/.exec(t), ac = /AC Power/.test(t); return { hasBatt: !!m, batt: m ? +m[1] : 0, charging: m ? ac : true, mins: m && !ac && m[3] ? (+m[3] * 60 + +m[4]) * 60 : 0 }; }
function parseVol(t) { const v = /output volume:(\d+)/.exec(t || ''), m = /output muted:(true|false)/.exec(t || ''); return { vol: v ? +v[1] : 0, mute: m ? m[1] === 'true' : !v }; }
// aktywny program porownuje po pid z frontmostApplication: pole active w procesie osascript bywa nieodswiezone
const LIST = `ObjC.import('AppKit');var fr=$.NSWorkspace.sharedWorkspace.frontmostApplication,fp=fr.isNil()?-1:fr.processIdentifier;JSON.stringify(ObjC.unwrap($.NSWorkspace.sharedWorkspace.runningApplications).filter(a=>a.activationPolicy==0).map(a=>({pid:a.processIdentifier,title:ObjC.unwrap(a.localizedName)||'',exe:a.bundleURL.isNil()?'':ObjC.unwrap(a.bundleURL.path),act:a.processIdentifier==fp})))`;
// nazwy tak, jak pokazuje je Finder w jezyku systemu (Kalkulator, Notatki), jedno wywolanie dla calej listy
const NAMES = l => `ObjC.import('Foundation');var m=$.NSFileManager.defaultManager;JSON.stringify(${JSON.stringify(l)}.map(p=>ObjC.unwrap(m.displayNameAtPath(p))||''))`;
// czy najwyzsze zwykle okno zajmuje caly ekran (gra, film): same prostokaty okien, bez tytulow, wiec bez zgody na nagrywanie ekranu
const FULL = `ObjC.import('AppKit');ObjC.import('CoreGraphics');var s=$.NSScreen.mainScreen.frame.size,l=ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(17,0)))||[],fr=$.NSWorkspace.sharedWorkspace.frontmostApplication,fp=fr.isNil()?-1:fr.processIdentifier;var w=l.filter(x=>x.kCGWindowOwnerPID==fp&&x.kCGWindowLayer==0)[0];JSON.stringify(!!w&&w.kCGWindowBounds.X<=0&&w.kCGWindowBounds.Y<=0&&w.kCGWindowBounds.Width>=s.width&&w.kCGWindowBounds.Height>=s.height)`;
const APP = (pid, call) => `ObjC.import('AppKit');var a=$.NSRunningApplication.runningApplicationWithProcessIdentifier(${Number(pid) | 0});if(!a.isNil())a.${call};`;
// pytane dopiero, gdy pgrep widzi odtwarzacz: AppleScript z nazwa nieznanego programu otwiera okno "Gdzie jest Spotify?". Samo zapytanie nie moze uruchamiac programow ani prosic o zgody bez powodu
const TRACK = n => `if application "${n}" is running then
tell application "${n}"
if player state is stopped then return ""
set t to current track
set s to (character id 31)
return "${n}" & s & (name of t) & s & (artist of t) & s & ((player state is playing) as text) & s & (player position as text) & s & ((duration of t) as text)
end tell
end if
return ""`;
function parseTrack(o) { const p = String(o || '').replace(/\n$/, '').split('\x1f'); if (p.length < 6 || !p[1]) return null; const n = s => parseFloat(String(s).replace(',', '.')) || 0, spot = p[0] === 'Spotify'; return { ok: true, player: p[0], title: p[1], artist: p[2], playing: p[3] === 'true', pos: n(p[4]), dur: spot ? n(p[5]) / 1000 : n(p[5]) }; }

module.exports = function mac({ fold, log, electron }) {
  let btn = null; try { const koffi = require('koffi'), l = koffi.load('/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices'); btn = l.func('CGEventSourceButtonState', 'bool', ['int', 'uint32']); } catch (e) { log('koffi mac: ' + e.message); }
  const go = (f, a) => { try { const c = spawn(f, a, { detached: true, stdio: 'ignore' }); c.on('error', e => log('start: ' + (e.code || e.message))); c.unref(); } catch (e) { log('start: ' + e.message); } };
  async function apps() {
    const out = [], seen = new Set(), walk = (d, n) => { let es; try { es = fs.readdirSync(d); } catch { return; } for (const e of es) { if (e.startsWith('.')) continue; const f = path.join(d, e); if (/\.app$/i.test(e)) { const nm = e.slice(0, -4), k = fold(nm); if (seen.has(k) || k === 'syndesk') continue; seen.add(k); out.push({ n: nm, f: k, appId: f, p: f, sub: 'Program' }); } else if (n < 2 && !e.startsWith('.')) { try { if (fs.statSync(f).isDirectory()) walk(f, n + 1); } catch {} } } };
    for (const d of ['/Applications', path.join(os.homedir(), 'Applications'), '/System/Applications', '/System/Library/CoreServices/Applications']) walk(d, 0);
    const nm = out.length ? js(await jxa(NAMES(out.map(a => a.p)), 15000)) : null;
    if (Array.isArray(nm) && nm.length === out.length) out.forEach((a, i) => { const n = String(nm[i] || '').replace(/\.app$/i, '').trim(); if (n && n !== a.n) { a.f = fold(n) + ' ' + a.f; a.n = n; } });
    return out;
  }
  let wifiDev; const wifi = async () => { if (wifiDev === undefined) wifiDev = (/Hardware Port: (?:Wi-Fi|AirPort)\nDevice: (\w+)/.exec(await sh('networksetup', ['-listallhardwareports']) || '') || [])[1] || ''; return wifiDev; };
  let lastApps = [], fullAt = 0, fullV = false;
  const isFull = async () => { if (Date.now() - fullAt > 3000) { fullV = js(await jxa(FULL, 1500)) === true; fullAt = Date.now(); } return fullV; };
  async function req(cmd) {
    const a = cmd.split(' ');
    switch (a[0]) {
      case 'status': { const d = await wifi(); const [v, b, w, i] = await Promise.all([osa('get volume settings'), sh('pmset', ['-g', 'batt']), d ? sh('networksetup', ['-getairportpower', d]) : null, d ? sh('ipconfig', ['getifaddr', d]) : null]);
        return { ...parseVol(v), bright: -1, ...parseBatt(b), wifiOk: !!d, wifi: /: On/.test(w || '') ? 'On' : 'Off', wifiConn: !!(i || '').trim(), eth: false, btOk: false, bt: 'Off' }; }
      case 'vol': { const n = Math.max(0, Math.min(100, +a[1] || 0)); await osa(`set volume output volume ${n}${n ? ' without output muted' : ''}`); return { ok: true }; }
      case 'mute': await osa('set volume output muted (not (output muted of (get volume settings)))'); return { ok: true };
      case 'radio': { const d = a[1] === 'wifi' && await wifi(); if (d) await sh('networksetup', ['-setairportpower', d, String(a[2]).toLowerCase()], 8000); return { status: d ? 'Allowed' : 'none' }; }
      case 'wins': { const l = js(await jxa(LIST)) || []; lastApps = l; return l.filter(w => w.title).map(w => ({ h: w.pid, pid: w.pid, title: w.title, exe: w.exe, cls: '' })); }
      // od macOS 14 program w tle nie moze sam przelaczyc aktywnego programu; "open" na jego pakiecie robi to zawsze
      case 'act': { const t = lastApps.find(w => w.pid === +a[1]); if (t && /\.app$/i.test(t.exe)) go('open', [t.exe]); else await jxa(APP(a[1], 'activateWithOptions(3)')); return { ok: true }; }
      case 'close': await jxa(APP(a[1], 'terminate')); return { ok: true };   // jak Cmd+Q: program moze zapytac o zapis
      case 'guard': return { down: !!btn && [0, 1, 2].some(b => btn(0, b)), full: await isFull(), desk: !lastApps.some(w => w.act) };
      case 'claude': { const o = (await sh('ps', ['-Ac', '-o', 'time=', '-o', 'comm=']) || '').split('\n').map(l => /^\s*(?:(\d+):)?(\d+):([\d.]+)\s+(.+)$/.exec(l)).filter(m => m && m[4].trim().toLowerCase() === 'claude'); return { cpu: o.reduce((s, m) => s + (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3], 0), n: o.length }; }
      case 'gpu': return { gpu: 0 };
      default: return [];
    }
  }
  let mt = null, player = '';
  const media = {
    start(cb) { if (mt) return; let last = '', busy = false; const tick = async () => { if (busy) return; busy = true; try { let m = null; for (const n of ['Spotify', 'Music']) { if (!(await sh('pgrep', ['-x', n], 1500))) continue; m = parseTrack(await osa(TRACK(n), 3000)); if (m) break; } player = m ? m.player : ''; const v = m || { ok: false }, k = JSON.stringify(v); if (k !== last) { last = k; cb(v); } } finally { busy = false; } }; mt = setInterval(tick, 2500); tick(); },
    stop() { clearInterval(mt); mt = null; },
    async cmd(c) { if (!player) return; const M = { playpause: 'playpause', next: 'next track', prev: 'previous track' }[c]; await osa(`tell application "${player}" to ${M || 'set player position to ' + (parseFloat(c.slice(5)) || 0)}`); }
  };
  const PANES = { wifi: 'com.apple.wifi-settings-extension', bluetooth: 'com.apple.BluetoothSettings', sound: 'com.apple.Sound-Settings.extension', notifications: 'com.apple.Notifications-Settings.extension', power: 'com.apple.Battery-Settings.extension', display: 'com.apple.Displays-Settings.extension', personalization: 'com.apple.Wallpaper-Settings.extension' };
  return {
    name: () => 'macOS ' + (process.getSystemVersion ? process.getSystemVersion() : os.release()), shell: process.env.SHELL || '/bin/zsh',
    env: () => ({ ...process.env, PATH: PATHS }), apps, req, media,
    launch: id => go('open', path.isAbsolute(id) ? [id] : ['-a', id]),
    async icon(it) { const p = it.exe || it.appId || it.path; if (!p || !path.isAbsolute(p)) return ''; for (const f of [() => electron.nativeImage.createThumbnailFromPath(p, { width: 96, height: 96 }), () => electron.app.getFileIcon(p, { size: 'normal' })]) try { const i = await f(); if (i && !i.isEmpty()) return i.toDataURL(); } catch {} return ''; },
    async wallpaper() { const o = js(await jxa(`ObjC.import('AppKit');var u=$.NSWorkspace.sharedWorkspace.desktopImageURLForScreen($.NSScreen.mainScreen);JSON.stringify(u.isNil()?'':ObjC.unwrap(u.path))`)); if (!o || !fs.existsSync(o)) return '';
      if (!/\.(heic|heif|tiff?)$/i.test(o)) return o;   // domyslne tapety macOS sa w HEIC, ktorego okna SynDeska nie pokaza: zamiana na JPG systemowym narzedziem sips
      const out = path.join(os.tmpdir(), 'syndesk-tapeta.jpg'); await sh('sips', ['-s', 'format', 'jpeg', '-Z', '3840', o, '--out', out], 15000); return fs.existsSync(out) ? out : ''; },
    settings: k => go('open', [PANES[k] ? 'x-apple.systempreferences:' + PANES[k] : 'x-apple.systempreferences:']),
    taskmgr: () => go('open', ['-a', 'Activity Monitor']), trash: path.join(os.homedir(), '.Trash'), openTrash: () => go('open', [path.join(os.homedir(), '.Trash')]),
    autostart(on) { if (electron.app.isPackaged) electron.app.setLoginItemSettings({ openAtLogin: !!on }); else log('autostart: tylko w zainstalowanym programie'); }
  };
};
Object.assign(module.exports, { parseBatt, parseVol, parseTrack });
