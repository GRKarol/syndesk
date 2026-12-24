const MK = { main: Math.round(process.uptime() * 1000) }, mark = n => { if (MK[n] === undefined) MK[n] = Math.round(process.uptime() * 1000); };   // os czasu startu, ms od utworzenia procesu (start.log)
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = '1';
process.env.UV_THREADPOOL_SIZE = process.env.UV_THREADPOOL_SIZE || '16';
const {
  app, BrowserWindow, Tray, Menu, ipcMain, screen, globalShortcut,
  dialog, session, desktopCapturer, nativeImage, shell, clipboard, powerMonitor, webContents
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn, execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { Index, search, fold } = require('./search');
const { inPanelZone, LeaveTimer, inRect } = require('./hover');
const { CurtainGate } = require('./curtain-gate');
const HK = require('./hotkeys');
const PR = require('./presets');
const NT = require('./notify');
const POWER = require('./power');
const APPLY = require('./apply');
const { under, WinTrack, exeN } = require('./under');
const { Assoc, winAsk, OPENWITH, SYSEXE, extOf, schemeOf, redact } = require('./assoc'), { Saver, winApi, simApi } = require('./saver');
const { WinBoot } = require('./winboot'), { Depth } = require('./depth');
// SYNDESK_PLATFORM tylko do testow: udaje inny system na atrapach
const PLAT = process.env.SYNDESK_PLATFORM || process.platform, WIN = PLAT === 'win32';
const PB = WIN ? path.win32 : path;   // sciezki programow maja zapis systemu
const PLATFORM = require('./plat'), CAPS = PLATFORM.capsOf(PLAT);
// Wayland nie pozwala programowi ustawic okna w tle ani czytac polozenia myszy, wiec na Linuksie idziemy przez X11 / XWayland.
// Wybor musi byc w argumentach juz przy starcie, stad jednorazowe ponowne uruchomienie.
const REEXEC = PLAT === 'linux' && process.platform === 'linux' && !!process.env.WAYLAND_DISPLAY && !!process.env.DISPLAY && !process.argv.some(a => a.startsWith('--ozone-platform'));
if (REEXEC) { app.relaunch({ ...(process.env.APPIMAGE ? { execPath: process.env.APPIMAGE } : {}), args: ['--ozone-platform=x11', ...process.argv.slice(1)] }); app.exit(0); }
const PKG = require('./pkgicon'), PE = require('./peicon'), QT = require('./quotes'), PR0 = require('./procs');
const { suggestShortcuts, DEFAULT_LANG, defaultMarkets } = require('./firstrun');

let W = null;
if (WIN) try {
  const koffi = require('koffi'); const u = koffi.load('user32.dll'), k32 = koffi.load('kernel32.dll');
  const f = (lib, ret, name, args) => lib.func('__stdcall', name, ret, args), H = 'intptr';
  W = {
    fg: f(u, H, 'GetForegroundWindow', []), setFg: f(u, 'bool', 'SetForegroundWindow', [H]), show: f(u, 'bool', 'ShowWindow', [H, 'int']),
    iconic: f(u, 'bool', 'IsIconic', [H]), visible: f(u, 'bool', 'IsWindowVisible', [H]), toTop: f(u, 'bool', 'BringWindowToTop', [H]),
    pos: f(u, 'bool', 'SetWindowPos', [H, H, 'int', 'int', 'int', 'int', 'uint32']), getL: f(u, 'int32', 'GetWindowLongW', [H, 'int']),
    setL: f(u, 'int32', 'SetWindowLongW', [H, 'int', 'int32']), tid: f(u, 'uint32', 'GetWindowThreadProcessId', [H, 'void *']),
    attach: f(u, 'bool', 'AttachThreadInput', ['uint32', 'uint32', 'bool']), find: f(u, H, 'FindWindowW', ['str16', 'void *']),
    rect: f(u, 'bool', 'GetWindowRect', [H, 'void *']), cls: f(u, 'int', 'GetClassNameW', [H, 'void *', 'int']),
    key: f(u, 'void', 'keybd_event', ['uint8', 'uint8', 'uint32', 'uintptr']), me: f(k32, 'uint32', 'GetCurrentThreadId', []),
    power: f(k32, 'bool', 'GetSystemPowerStatus', ['void *']), root: f(u, H, 'GetAncestor', [H, 'uint32']), spi: f(u, 'bool', 'SystemParametersInfoW', ['uint32', 'uint32', 'void *', 'uint32']), sm: f(u, 'int', 'GetSystemMetrics', ['int']), aks: f(u, 'int16', 'GetAsyncKeyState', ['int']), zoomed: f(u, 'bool', 'IsZoomed', [H]), koffi
  };
  try { W.list = require('./winlist')(koffi); } catch (e) { global.__werr = 'winlist ' + e.message; }
  try { W.assoc = new Assoc(winAsk(koffi)); } catch (e) { global.__werr = 'assoc ' + e.message; }
  try { W.quns = f(koffi.load('shell32.dll'), 'int32', 'SHQueryUserNotificationState', ['void *']); } catch {}
} catch (e) { W = null; global.__werr = String(e && e.stack || e); }
// Chromium zjada klikniecie w oknie, ktore nie moze dostac fokusu (MA_NOACTIVATEANDEAT). Pulpit odpowiada sam: klik tak, aktywacja nie.
let deskSub = null, subSet = null; const subbed = new Set();
function subclassDesk(h) {
  if (!W || !h || subbed.has(h)) return;
  try {
    if (deskSub) { subbed.add(h); dlog('subclass ' + subSet(h, deskSub, 7, 0)); return; }
    const k = W.koffi, cc = k.load('comctl32.dll');
    const PROTO = k.proto('__stdcall', 'SynSubProc', 'intptr', ['intptr', 'uint32', 'uintptr', 'intptr', 'uintptr', 'uintptr']);
    const set = cc.func('__stdcall', 'SetWindowSubclass', 'bool', ['intptr', k.pointer(PROTO), 'uintptr', 'uintptr']);
    const def = cc.func('__stdcall', 'DefSubclassProc', 'intptr', ['intptr', 'uint32', 'uintptr', 'intptr']);
    deskSub = k.register((hw, msg, wp, lp) => msg === 0x21 ? 3 : def(hw, msg, wp, lp), k.pointer(PROTO));
    subSet = set; subbed.add(h); dlog('subclass ' + set(h, deskSub, 7, 0));
  } catch (e) { dlog('subclass err ' + e); }
}
const hwndOf = w => { try { return Number(w.getNativeWindowHandle().readBigUInt64LE(0)); } catch { return 0; } };
function wClass(h) { if (!W || !h) return ''; const b = Buffer.alloc(512); const n = W.cls(h, b, 256); return b.toString('utf16le', 0, n * 2); }
function wRect(h) { const b = Buffer.alloc(16); if (!W || !W.rect(h, b)) return null; return { l: b.readInt32LE(0), t: b.readInt32LE(4), r: b.readInt32LE(8), b: b.readInt32LE(12) }; }
// okno wysuwa sie na wierzch z fokusem klawiatury; wolane z procesu, ktory wlasnie dostal klikniecie, wiec Windows na to pozwala
function nativeActivate(h) {
  h = Number(h); if (!W || !h) { if (h) sysReq('act ' + h); return !!h; }
  const L = W.list, own = BrowserWindow.getAllWindows().some(w => !w.isDestroyed() && hwndOf(w) === h);
  if (L && !L.isWin(h)) { winLog('klik w okno, ktorego juz nie ma', h); refreshWins(); return false; }
  // Program, ktory po X chowa sie do zasobnika, ma okno niewidoczne i nie rysuje go. Pokazane na sile zostaje szara plansza i nie reaguje na X.
  if (!W.visible(h) && !own) { winLog('klik w okno schowane przez program, nie pokazuje go na sile', h); refreshWins(); return false; }
  try {
    if (W.iconic(h)) W.show(h, 9); else if (!W.visible(h)) W.show(h, 5);
    // zawieszony program nie moze pociagnac SynDeska za soba, wiec nie laczymy z nim kolejki klawiatury
    const bad = t => !!(L && t && L.hung(t)), fg = W.fg(), me = W.me(), ft = fg && !bad(fg) ? W.tid(fg, null) : 0, tt = bad(h) ? 0 : W.tid(h, null), on = [];
    let ok = false;
    try {
      for (const t of new Set([ft, tt])) if (t && t !== me && W.attach(me, t, true)) on.push(t);
      if (tt) W.toTop(h); ok = W.setFg(h);
      if (!ok) { W.key(0xFC, 0, 0, 0); W.key(0xFC, 0, 2, 0); ok = W.setFg(h); }
    } finally { for (const t of on) W.attach(me, t, false); }
    if (!ok) sysReq('act ' + h);
  } catch (e) { dlog('activate ' + e); sysReq('act ' + h); }
  return true;
}
/* ---------- dziennik okien (okna.log): kto zniknal, kto sie schowal, kto wisi. Bez tytulow. ---------- */
const wlog = () => path.join(DATA, 'okna.log'), track = new WinTrack();
const winSt = s => !s.alive ? 'nie istnieje' : `widoczne=${+s.vis} zwiniete=${+s.iconic} pelne=${+s.zoomed} wisi=${+s.hung} cloaked=${s.cloaked} klasa=${s.cls} rect=${s.rect} ex=${s.ex}`;
function winWrite(l) { try { fs.mkdirSync(DATA, { recursive: true }); if (fs.existsSync(wlog()) && fs.statSync(wlog()).size > 300000) fs.renameSync(wlog(), wlog() + '.1'); fs.appendFileSync(wlog(), new Date().toLocaleDateString('sv') + ' ' + lt() + ' ' + l + '\n'); } catch {} }
function winLog(what, h) { if (W && W.list) try { const w = winSeen.get(Number(h)); winWrite(`${what} | ${w ? exeN(w) : '?'} #${h} | ${winSt(W.list.probe(h))}`); } catch (e) { dlog('okna.log ' + e.message); } }
function winWatch() { if (!W || !W.list) return; try { for (const e of track.step(W.list.list().filter(w => w.pid !== process.pid), W.list.probe)) winWrite(`${e.ev} | ${e.n} #${e.h} | ${winSt(e.s)}`); owWatch(); } catch (e) { dlog('okna.log ' + e.message); } }
// Okno "Wybierz aplikacje": zapis, kto je wywolal, bo po zamknieciu juz sie tego nie odczyta. Bez nazw plikow i adresow.
const owSeen = new Set(); let lastOpen = null;
function owWatch() {
  const now = new Set(); for (const w of [...W.list.odd(), ...W.list.list()]) if (OPENWITH.test(w.exe || '')) now.add(w.pid);
  for (const pid of now) if (!owSeen.has(pid)) { const p = W.list.who(pid); winWrite(`okno "Wybierz aplikacje" | OpenWith.exe pid=${pid} | argumenty: ${redact(p.cmd)} | rodzic: ${PB.basename(p.parent || '') || '?'} pid=${p.ppid} | SynDesk otwieral ostatnio: ${lastOpen ? lastOpen.what + ', ' + Math.round((Date.now() - lastOpen.t) / 1000) + ' s temu' : 'nic'}`); }
  owSeen.clear(); for (const pid of now) owSeen.add(pid);
}
function winDump(why) { if (!W || !W.list) return; try { winWrite('--- ' + why + ', okno z przodu #' + W.fg()); for (const w of W.list.stack(-1).slice(0, 40)) winWrite(`    #${w.h} | ${winSt(W.list.probe(w.h))}`); } catch (e) { dlog('okna.log ' + e.message); } }
// zamkniecie z listy SynDeska: stan przed i po, bo wtedy wlasnie znika "szary ekran"
function winClose(h) {
  winLog('zamykam z SynDeska', h); sysReq('close ' + h); setTimeout(refreshWins, 500);
  setTimeout(() => { winLog('po 2,5 s od zamkniecia', h); refreshWins(); }, 2500);
}
// okno zniknelo albo program je schowal: program z jedna kopia sam pokaze swoje okno, gdy uruchomic go jeszcze raz
function reopenApp(w) {
  if (!w || !w.exe) return; if (WIN && (SYSEXE.test(w.exe) || !/\.exe$/i.test(w.exe))) { winWrite('okno systemowe, nie uruchamiam ponownie | ' + exeN(w)); refreshWins(); return; } winWrite('uruchamiam ponownie | ' + exeN(w)); const n = fold(PB.basename(w.exe).replace(/\.exe$/i, '')), a = apps.find(x => fold(x.n) === n || x.appId.toLowerCase() === w.exe.toLowerCase());
  if (a) launchApp(a.appId); else if (!/\\WindowsApps\\/i.test(w.exe) && fs.existsSync(w.exe)) openFile(w.exe);
}
// Otwieranie plikow i adresow. Bez skojarzonego programu Windows pokazalby okno "Wybierz aplikacje", wiec mowimy to sami i pokazujemy plik w folderze.
function noApp(what) { dlog('brak programu: ' + what); islePush([{ kind: 'self', key: 'noapp' + Date.now(), app: 'SynDesk', title: tl('Brak programu do otwarcia', 'No app to open this'), body: tl(`Windows nie ma programu dla: ${what}.`, `Windows has no app for: ${what}.`), t: Date.now() }]); }
function openFile(p) {
  p = String(p || ''); if (!p) return Promise.resolve(''); let dir = false, there = false; try { dir = fs.statSync(p).isDirectory(); there = true; } catch {}
  const what = dir ? 'folder' : extOf(p) || tl('plik bez rozszerzenia', 'a file with no extension'); lastOpen = { what, t: Date.now() };
  if (W && W.assoc && there && !dir) { let q = p; if (/\.lnk$/i.test(p)) try { const t = shell.readShortcutLink(p).target; if (t && fs.statSync(t).isFile()) q = t; } catch {} if (!W.assoc.file(q)) { noApp(extOf(q) || what); shell.showItemInFolder(q); return Promise.resolve(''); } }
  return shell.openPath(p);
}
async function openUri(u) {
  const s = schemeOf(u); lastOpen = { what: s + ':', t: Date.now() }; if (W && W.assoc && !W.assoc.uri(u)) { noApp(s + ':'); return false; }
  try { await shell.openExternal(u); return true; } catch (e) { dlog('adres ' + s + ': ' + e.message); return false; }
}
const winSeen = new Map();   // ostatnio widziane okna: ikona na pulpicie bywa o chwile starsza niz lista
function actWin(h) { h = Number(h); const w = winSeen.get(h); if (!nativeActivate(h) && W && W.list && W.list.isWin(h)) reopenApp(w); }
function fgIsFull() {
  if (!W) return false; const h = W.fg(); if (!h) return false; const c = wClass(h);
  if (/^(Progman|WorkerW|Shell_TrayWnd)$/.test(c)) return false;
  if ([desk, panel, top, settings, isle, bw].some(w => w && !w.isDestroyed() && hwndOf(w) === h)) return false;
  if (W.zoomed(h)) return false;
  const r = wRect(h); if (!r) return false; const d = screen.getDisplayNearestPoint({ x: r.l + 10, y: r.t + 10 }).bounds, sf = screen.getPrimaryDisplay().scaleFactor || 1;
  return r.l <= d.x * sf && r.t <= d.y * sf && r.r >= (d.x + d.width) * sf && r.b >= (d.y + d.height) * sf;
}

// SYNDESK_DATA = osobny folder danych (kopia testowa obok glownej): wlasne ustawienia, wlasna blokada jednej instancji
const DATA = process.env.SYNDESK_DATA ? path.resolve(process.env.SYNDESK_DATA) : path.join(app.getPath('appData'), 'SynDesk');
if (process.env.SYNDESK_DATA) app.setPath('userData', DATA);
process.env.SYNDESK_DATA_DIR = DATA;   // skrypty PowerShell biora sciezke stad
const BOOT = process.argv.includes('--boot');   // start razem z logowaniem do Windows
const SHELL = WIN && process.argv.includes('--shell');   // uruchomiony przez shell.ps1 zamiast Eksploratora: nie ma paska ani ikon do chowania
const T0 = Date.now();
const COVERED = WIN && process.argv.includes('--covered');   // zaslone pokazuje juz SynDeskBoot.exe, druga nie jest potrzebna
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=160 --optimize-for-size');
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,CalculateNativeWinOcclusion');
const CFG_FILE = path.join(DATA, 'config.json');
const USAGE_FILE = path.join(DATA, 'usage.json');
// foldery uzytkownika pytamy o system: na polskim Linuksie to ~/Pobrane i ~/Obrazy, a na Windows OneDrive potrafi przeniesc Pulpit i Dokumenty
function userDir(k, f) { const h = os.homedir(); let p = ''; try { p = app.getPath(k); } catch {} return p && path.resolve(p) !== path.resolve(h) ? p : path.join(h, f); }
const DIRS = { desktop: userDir('desktop', 'Desktop'), documents: userDir('documents', 'Documents'), downloads: userDir('downloads', 'Downloads'), pictures: userDir('pictures', 'Pictures'), videos: userDir('videos', 'Videos'), music: userDir('music', 'Music') };
const OLD_WALLS = path.join(os.homedir(), 'Pictures', 'SynDesk'), WALLS = fs.existsSync(OLD_WALLS) ? OLD_WALLS : path.join(DIRS.pictures, 'SynDesk');
const BUILTIN = path.join(__dirname, 'assets', 'walls'), MASKS = path.join(__dirname, 'assets', 'masks');
const PS = (f) => path.join(__dirname, f);
const IMG_RE = /\.(jpe?g|png|webp|bmp|gif)$/i;
const FIT = require('./fit'), PANEL_W = 460;
const NAT = PLATFORM.load(PLAT, { fold, lang: () => cfg.lang, log: m => dlog(m), ourPids: () => ourPids(), electron: require('electron') });   // null na Windows

// widget Claude trafia do ukladu tylko u kogos, kto Claude naprawde ma
const hasClaude = () => fs.existsSync(path.join(os.homedir(), '.claude')) || apps.some(a => fold(a.n) === 'claude');
// layoutAt = ekran, dla ktorego zapisano uklad (fit.js). Starsze ustawienia go nie maja, wiec trzeba go odgadnac
const here = () => { const b = deskBounds(); return { w: b.width, h: b.height }; };
const layoutHome = c => FIT.okAt(c.layoutAt) ? c.layoutAt : FIT.guess(c.layout, here().w, here().h, PR.sizeOf, PR.PRESETS[c.preset] ? (w, h) => PR.layoutFor(c.preset, w, h) : null);
function fixLayout(c) { if (!Array.isArray(c.layout)) { c.layout = presetLayout(c.preset); c.layoutAt = here(); } else if (!FIT.okAt(c.layoutAt)) c.layoutAt = layoutHome(c); }
const presetLayout = id => { const b = deskBounds(); return PR.layoutFor(PR.PRESETS[id] ? id : PR.DEFAULT_PRESET, b.width, b.height, { claude: hasClaude() }); };

const DEFAULT_UI = { font: 'system', glass: { alpha: 40, blur: 6, sheen: 70, lens: 100, sat: 150 }, accent: { mode: 'wall', color: '#8ab4ff' }, speed: 100, text: 'auto', glassApp: true, cover: 'tone' };
const DEFAULT_ANIM = { panel: { delay: 250, close: 900, type: 'slide', dur: 260 }, top: { delay: 400, close: 450, type: 'drop', dur: 260 }, pad: 60 };
const DEFAULTS = {
  enabled: true, preset: PR.DEFAULT_PRESET, wallpaper: '', dim: 0.25, blur: 0, position: 'center',
  lang: DEFAULT_LANG, city: '', hideIcons: true, hideTaskbar: true, edgeOpen: true, autostart: false, lockSync: false, shortcuts: [],
  show: { weather: true, visualizer: false, bar: true, sysinfo: false, player: true, claude: true, dock: true },
  ui: DEFAULT_UI, anim: DEFAULT_ANIM, layout: null, layoutAt: null, markets: ['btc', 'eth', '^spx', 'xauusd', 'usdpln', 'eurpln'], notifHidden: [], notifClear: 0, notify: NT.DEFAULT, lockWall: '', cursor: 'win',
  h12: false, tempF: false, weekSun: false, note: '', wallsV: 0, updateCheck: true, updateSeen: '', cursorLook: false,
  keys: HK.DEFAULTS, places: [], placesOff: [], iconOver: {}, curtain: true, setupDone: true, perf: 'auto', depthAuto: true
};

const LOG = path.join(DATA, 'debug.log'), lt = d => { d = d || new Date(); const p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
function dlog(m) { try { fs.mkdirSync(DATA, { recursive: true }); const st = fs.existsSync(LOG) ? fs.statSync(LOG).size : 0; if (st > 400000) fs.writeFileSync(LOG, ''); fs.appendFileSync(LOG, lt() + ' ' + m + '\n'); } catch {} }
process.on('uncaughtException', e => dlog('MAIN ' + (e && e.stack || e)));
process.on('unhandledRejection', e => dlog('REJ ' + (e && e.stack || e)));
function watch(w, name) {
  w.webContents.on('console-message', (...a) => {
    const d = a[0] && a[0].message !== undefined ? a[0] : { level: a[1], message: a[2], lineNumber: a[3], sourceId: a[4] };
    const lv = d.level; if (lv === 'error' || lv === 'warning' || lv >= 2) dlog(`${name}: ${d.message} (${String(d.sourceId || '').split(/[\\/]/).pop()}:${d.lineNumber})`);
  });
  w.webContents.on('render-process-gone', (_e, r) => dlog(name + ' gone: ' + r.reason));
}
let cfg = { ...DEFAULTS };
let desk = null, settings = null, panel = null, tray = null;
let panelOpen = false, panelLock = 0, edgeArmed = true, tbDaemon = null;
let usage = {};
let apps = [], wins = [];
const index = new Index();
let lnkMap = new Map(), urlMap = new Map(), lnkAll = new Map(), lnkOk = false, dead = new Set();
let idxCount = 0, idxDone = false;

/* ---------- config ---------- */
// swiadome zamkniecie: flaga mowi straznikowi (zadanie 'SynDesk watchdog'), zeby nie odpalal programu z powrotem
function userQuit() { try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, 'quit.flag'), String(Date.now())); } catch {} dlog('wylaczenie na zyczenie'); app.quit(); }
let firstRun = false;
function loadCfg() {
  try {
    const j = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8'));
    cfg = { ...DEFAULTS, ...j, show: { ...DEFAULTS.show, ...(j.show || {}) } };
  } catch (e) {
    firstRun = e.code === 'ENOENT' && !snapIds().length;
    const s = firstRun ? null : snapLatest();   // plik uszkodzony albo skasowany: bierzemy ostatnia kopie zamiast zaczynac od zera
    if (!firstRun) dlog('config nie do odczytania (' + e.message + '), kopia: ' + !!s);
    cfg = { ...DEFAULTS, ...((s && s.cfg) || {}), show: { ...DEFAULTS.show, ...((s && s.cfg && s.cfg.show) || {}) } };
    if (firstRun) firstRunDefaults();
  }
  cfg.keys = HK.merge(cfg.keys); if (!Array.isArray(cfg.places)) cfg.places = []; if (!Array.isArray(cfg.placesOff)) cfg.placesOff = []; if (!Array.isArray(cfg.shortcuts)) cfg.shortcuts = []; if (!cfg.iconOver || typeof cfg.iconOver !== 'object') cfg.iconOver = {};
  cfg.ui = mergeUi(DEFAULT_UI, cfg.ui); cfg.anim = mergeAnim(DEFAULT_ANIM, cfg.anim); cfg.notify = NT.merge(NT.DEFAULT, cfg.notify); cfg.notifHidden = NT.cleanHidden(cfg.notifHidden);
  // wylaczenie pulpitu (F11, tray, ustawienia) dziala tylko do konca sesji programu: po kazdym starcie SynDesk jest wlaczony
  if (cfg.enabled === false) dlog('start: enabled=false w configu, wymuszam true'); cfg.enabled = true;
  fixLayout(cfg);
  try { usage = JSON.parse(fs.readFileSync(USAGE_FILE, 'utf8')); } catch { usage = {}; }
}
function mergeUi(a, b) { b = b || {}; return { ...a, ...b, glass: { ...a.glass, ...(b.glass || {}) }, accent: { ...a.accent, ...(b.accent || {}) } }; }
function mergeAnim(a, b) { b = b || {}; return { ...a, ...b, panel: { ...a.panel, ...(b.panel || {}) }, top: { ...a.top, ...(b.top || {}) } }; }
// zapis przez plik tymczasowy: twarde wylaczenie w trakcie nie zostawi urwanego pliku
function saveCfg() { fs.mkdirSync(DATA, { recursive: true }); const t = CFG_FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(cfg, null, 2)); try { fs.renameSync(t, CFG_FILE); } catch { fs.writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 2)); } }

/* ---------- pierwszy start ---------- */
function firstRunDefaults() {
  const lang = DEFAULT_LANG;
  // pasek Windows chowamy dopiero po kreatorze: nikt nie ma stracic go z oczu bez uprzedzenia
  Object.assign(cfg, { lang, markets: defaultMarkets(lang), preset: PR.FIRST_LOOK, dim: PR.PRESETS[PR.FIRST_LOOK].dim, ui: mergeUi(DEFAULT_UI, lookUi(PR.FIRST_LOOK)), hideTaskbar: false, hideIcons: false, autostart: false, setupDone: false, layout: null, layoutAt: null });
}
function copyBuiltinWalls(all = true) {
  cfg.wallsV = 2; saveCfg();   // aktualizacja doklada raz tylko nowe tapety; skasowane przez uzytkownika nie wracaja
  try { fs.mkdirSync(WALLS, { recursive: true }); for (const f of fs.readdirSync(BUILTIN)) { const d = path.join(WALLS, f); if (IMG_RE.test(f) && (all || !/^syndesk-\d/.test(f)) && !fs.existsSync(d)) fs.copyFileSync(path.join(BUILTIN, f), d); } } catch (e) { dlog('tapety: ' + e.message); }
}
// gotowy wyglad: tapeta z pakietu trafia do folderu uzytkownika (takze u kogos, kto zaktualizowal starsza wersje albo ja skasowal)
function lookWall(id) {
  const P = PR.PRESETS[id]; if (!P || !P.wall) return '';
  const d = path.join(WALLS, P.wall); try { if (!fs.existsSync(d)) { fs.mkdirSync(WALLS, { recursive: true }); fs.copyFileSync(path.join(BUILTIN, P.wall), d); } return d; } catch (e) { dlog('tapeta wygladu: ' + e.message); const q = path.join(BUILTIN, P.wall); return fs.existsSync(q) ? q : ''; }
}
function lookUi(id) { const P = PR.PRESETS[id] || {}; return P.look ? { ...P.ui, accent: { ...P.ui.accent, look: id } } : P.ui; }
// maska pierwszego planu (gora, wiezowce) pasuje tylko do niezmienionej tapety z pakietu; data: bo CSS nie przyjmuje maski z file://
// zegar moze wejsc za pierwszy plan: osobno dla kazdego zegara (o.depth) albo ogolnie (cfg.depthAuto). Styl "Szklo" zostaje z przodu
const deepCk = w => w.type === 'clock' && require('./clock').DEPTH_OK(w.o, cfg.depthAuto);
let depth = null;
function wallMask() {
  const hand = handMask(); if (hand) return { hand: true, levels: [{ u: hand }] };
  const f = cfg.wallpaper; if (!f || !(cfg.layout || []).some(deepCk)) return { levels: [] };
  if (!depth) depth = new Depth({ dir: path.join(DATA, 'depth'), pkg: path.join(MASKS, 'auto'), log: dlog, busy: () => sleepy && sleepWhy !== 'idle',
    open: () => new BrowserWindow({ show: false, width: 200, height: 100, skipTaskbar: true, webPreferences: { partition: 'glebia', contextIsolation: true, sandbox: true, backgroundThrottling: false, spellcheck: false } }),
    low: pid => { try { if (pid && pid !== process.pid) os.setPriority(pid, os.constants.priority.PRIORITY_LOW); } catch {} } });
  let same = false; try { const n = path.basename(f); same = /^syndesk-[a-z0-9-]+\.jpg$/.test(n) && fs.statSync(f).size === fs.statSync(path.join(BUILTIN, n)).size; } catch {}
  const v = depth.get(f, same); if (v) return { levels: v };
  // nigdy przy starcie: dopiero gdy pulpit stoi od 25 s; po zmianie tapety chwile po przejsciu
  deskReady.then(() => { if (!restored) depth.want(f, Math.max(1800, 25000 - (Date.now() - deskAt)), x => { if (x === cfg.wallpaper && desk && !desk.isDestroyed()) desk.webContents.send('wall:mask'); }); }); return { levels: [], wait: true };
}
function handMask() {
  const n = path.basename(cfg.wallpaper || ''), m = path.join(MASKS, n.replace(/\.jpg$/i, '.png'));
  try { return /^syndesk-[a-z-]+\.jpg$/.test(n) && fs.statSync(cfg.wallpaper).size === fs.statSync(path.join(BUILTIN, n)).size && fs.existsSync(m) ? 'data:image/png;base64,' + fs.readFileSync(m).toString('base64') : ''; } catch { return ''; }
}
let setupWin = null;
function openSetup() {
  if (setupWin && !setupWin.isDestroyed()) { setupWin.show(); setupWin.focus(); return; }
  const wa = screen.getPrimaryDisplay().workArea;
  setupWin = new BrowserWindow({ width: Math.min(1000, wa.width - 40), height: Math.min(720, wa.height - 40), center: true, title: 'SynDesk', backgroundColor: '#0b0b0e', autoHideMenuBar: true, resizable: false, maximizable: false,
    icon: path.join(__dirname, 'assets', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true } });
  setupWin.setMenu(null); watch(setupWin, 'setup'); setupWin.loadFile(path.join(__dirname, 'setup.html'));
  // zamkniecie krzyzykiem = zostaja ustawienia domyslne, program i tak ma dzialac
  setupWin.on('closed', () => { setupWin = null; if (!cfg.setupDone && !restored) finishSetup({}); });
}
function finishSetup(o) {
  const first = !cfg.setupDone, pt = { setupDone: true };
  if (typeof o.notify === 'boolean') pt.notify = { on: o.notify };
  for (const k of ['hideTaskbar', 'hideIcons', 'autostart', 'edgeOpen']) if (typeof o[k] === 'boolean') pt[k] = o[k]; else if (first && k.startsWith('hide')) pt[k] = true;
  setCfg(pt); if (setupWin && !setupWin.isDestroyed()) setupWin.close();
}


/* ---------- kopie ustawien (snapshoty): reczne i automatyczne, z mozliwoscia przywrocenia ---------- */
const SNAP_DIR = path.join(DATA, 'snapshots');
let lastAutoSnap = 0;
function snapIds() { try { return fs.readdirSync(SNAP_DIR).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)); } catch { return []; } }
function snapRead(id) { try { return JSON.parse(fs.readFileSync(path.join(SNAP_DIR, String(id).replace(/[^\w-]/g, '') + '.json'), 'utf8')); } catch { return null; } }
function snapLatest() { const ids = snapIds().sort(); return ids.length ? snapRead(ids[ids.length - 1]) : null; }
function snapWrite(c, name, auto) {
  try {
    fs.mkdirSync(SNAP_DIR, { recursive: true });
    let ts = Date.now(), id; do { id = ts + (auto ? '-a' : '-m'); ts++; } while (fs.existsSync(path.join(SNAP_DIR, id + '.json')));
    const rec = { ts: Date.now(), name: name || '', auto: !!auto, cfg: JSON.parse(JSON.stringify(c)) };
    fs.writeFileSync(path.join(SNAP_DIR, id + '.json'), JSON.stringify(rec));
    const autos = snapIds().filter(i => i.endsWith('-a')).sort();
    autos.slice(0, Math.max(0, autos.length - 40)).forEach(i => { try { fs.unlinkSync(path.join(SNAP_DIR, i + '.json')); } catch {} });
    return id;
  } catch (e) { dlog('snap blad: ' + e.message); return null; }
}
// automatyczna kopia STANU SPRZED zmiany, nie czesciej niz co 3 min i tylko gdy cos sie realnie rozni od ostatniej kopii
function autoSnap(before, name) {
  if (Date.now() - lastAutoSnap < 180000) return;
  const last = snapLatest();
  if (last && JSON.stringify(last.cfg) === JSON.stringify(before)) { lastAutoSnap = Date.now(); return; }
  snapWrite(before, name || 'Automatyczna', true); lastAutoSnap = Date.now();
}
function snapList() {
  return snapIds().sort().reverse().map(id => { const r = snapRead(id); if (!r) return null;
    const L = r.cfg && Array.isArray(r.cfg.layout) ? r.cfg.layout : [];
    return { id, ts: r.ts, name: r.name || '', auto: !!r.auto, preset: r.cfg && r.cfg.preset, widgets: L.length }; }).filter(Boolean);
}
function snapRestore(id) {
  const r = snapRead(id); if (!r || !r.cfg) return false;
  snapWrite(cfg, 'Przed przywróceniem', true); lastAutoSnap = Date.now();
  const prev = JSON.parse(JSON.stringify(cfg)), j = r.cfg;
  cfg = { ...DEFAULTS, ...j, show: { ...DEFAULTS.show, ...(j.show || {}) }, enabled: prev.enabled };
  cfg.ui = mergeUi(DEFAULT_UI, cfg.ui); cfg.anim = mergeAnim(DEFAULT_ANIM, cfg.anim); cfg.notify = NT.merge(NT.DEFAULT, cfg.notify); cfg.notifHidden = NT.cleanHidden(cfg.notifHidden);
  fixLayout(cfg);
  cfg.keys = HK.merge(cfg.keys);
  saveCfg(); applyEffects(prev); broadcast(); return true;
}
let usageTimer = null;
function saveUsageNow() { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(USAGE_FILE, JSON.stringify(usage)); }
function saveUsageSoon() { clearTimeout(usageTimer); usageTimer = setTimeout(() => { try { saveUsageNow(); } catch {} }, 1500); }
function broadcast() {
  for (const w of [desk, settings, panel, top, conWin, setupWin, helpWin, isle, bw]) if (w && !w.isDestroyed()) w.webContents.send('config', cfgOut());
  refreshTray();
}

/* ---------- tapety ---------- */
function listWalls() {
  try {
    fs.mkdirSync(WALLS, { recursive: true });
    return fs.readdirSync(WALLS).filter(f => IMG_RE.test(f)).map(f => {
      const p = path.join(WALLS, f); return { path: p, name: f, url: pathToFileURL(p).href };
    });
  } catch { return []; }
}
function wallUrl() { return cfg.wallpaper && fs.existsSync(cfg.wallpaper) ? pathToFileURL(cfg.wallpaper).href : ''; }
function nextWall(step = 1) {
  const l = listWalls(); if (!l.length) return;
  const i = l.findIndex(x => x.path === cfg.wallpaper);
  setCfg({ wallpaper: l[(i + step + l.length) % l.length].path });
}
async function importNatWallpaper() {   // Linux, macOS: tapeta systemu, jesli da sie ja odczytac
  if (cfg.wallpaper && fs.existsSync(cfg.wallpaper)) return; const have = listWalls(); if (have.length) { cfg.wallpaper = have[0].path; return; }
  try { const p = await Promise.race([NAT.wallpaper(), new Promise(r => setTimeout(() => r(''), 5000))]); if (p && IMG_RE.test(p)) { fs.mkdirSync(WALLS, { recursive: true }); const d = path.join(WALLS, 'system-tapeta' + path.extname(p)); fs.copyFileSync(p, d); cfg.wallpaper = d; } } catch (e) { dlog('tapeta systemu: ' + e.message); }
}
function importCurrentWindowsWallpaper() {
  if (cfg.wallpaper && fs.existsSync(cfg.wallpaper)) return;
  fs.mkdirSync(WALLS, { recursive: true });
  const existing = listWalls();
  if (existing.length) { cfg.wallpaper = existing[0].path; return; }
  const cands = [];
  try {
    const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', "(Get-ItemProperty 'HKCU:\\Control Panel\\Desktop').WallPaper"], { encoding: 'utf8', timeout: 8000 }).trim();
    if (out) cands.push(out);
  } catch {}
  cands.push(path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper'));
  for (const c of cands) {
    try {
      if (c && fs.existsSync(c)) {
        const dst = path.join(WALLS, 'windows-tapeta' + (IMG_RE.test(c) ? path.extname(c) : '.jpg'));
        fs.copyFileSync(c, dst); cfg.wallpaper = dst; return;
      }
    } catch {}
  }
}

/* ---------- efekty ustawien ---------- */
function bootAuto() { if (boot && boot.file && !process.env.SYNDESK_DATA) boot.autostart(!!cfg.autostart, (run, exe) => app.setLoginItemSettings({ openAtLogin: run, path: exe, args: ['--boot'] })).catch(e => dlog('autostart: ' + e.message)); }
function applyEffects(prev) {
  if (restored) return;   // program sie zamyka: nic juz nie wolno chowac
  if (!prev || prev.enabled !== cfg.enabled) applyEnabled();
  if (!prev || prev.hideIcons !== cfg.hideIcons) applyIcons();
  if (!prev || prev.hideTaskbar !== cfg.hideTaskbar) applyTaskbar();
  if (!prev || prev.autostart !== cfg.autostart) {
    // kopia testowa (SYNDESK_DATA) nigdy nie rusza autostartu; przy starcie bez zgody tez nic nie wpisujemy
    if (!process.env.SYNDESK_DATA && (prev || cfg.autostart)) try { if (NAT) NAT.autostart(!!cfg.autostart, process.execPath, app.isPackaged ? ['--boot'] : [app.getAppPath(), '--boot']); else if (boot) bootAuto(); else app.setLoginItemSettings({ openAtLogin: !!cfg.autostart, path: process.execPath, args: app.isPackaged ? ['--boot'] : [app.getAppPath(), '--boot'] }); } catch {}
  }
  if (prev && (prev.wallpaper !== cfg.wallpaper || prev.dim !== cfg.dim || prev.blur !== cfg.blur)) coverSoon();
  if (prev && prev.curtain !== cfg.curtain) syncGuard();
  if (prev && (prev.perf !== cfg.perf || JSON.stringify(prev.layout) !== JSON.stringify(cfg.layout))) loadChanged();
  if (prev && (prev.wallpaper !== cfg.wallpaper || prev.lockWall !== cfg.lockWall || (!prev.lockSync && cfg.lockSync))) lockSoon();
  if (prev ? prev.cursor !== cfg.cursor : cfg.cursor && cfg.cursor !== 'win') applyCursor(cfg.cursor);
  if (!prev || JSON.stringify(prev.keys) !== JSON.stringify(cfg.keys)) registerKeys();
  if (prev && JSON.stringify(prev.notify) !== JSON.stringify(cfg.notify)) notifyChanged(NT.merge(NT.DEFAULT, prev.notify));
  if (prev && prev.enabled !== cfg.enabled) { isleEnv(); battSync(); }
}
// uklad tak, jak wyglada na podanym ekranie (miniatury, opis dla AI)
function shownLayout(c, sw, sh) { const at = layoutHome(c); return (c.layout || []).map(w => { const v = FIT.view(w, FIT.size0(PR.sizeOf, w, sh), at, sw, sh), r = q => Math.round(q * 100) / 100; return { ...w, x: r(v.x / sw * 100), y: r(v.y / sh * 100), s: r(v.S) }; }); }
// czcionka SynDeska w kazdym oknie programu, takze w tych, ktore nie laduja common.js (ustawienia, kreator, pomoc, edycja)
const UI_FONTS = { outfit: 'Syn Outfit', manrope: 'Syn Manrope', barlow: 'Syn Barlow', jetbrains: 'Syn JetBrains' };
function uiFont(wc) {
  if (wc.isDestroyed() || !wc.getURL().startsWith('file:')) return;
  const f = UI_FONTS[cfg && cfg.ui && cfg.ui.font];
  wc.executeJavaScript(f ? `document.documentElement.style.setProperty('--uf', '"${f}"')` : "document.documentElement.style.removeProperty('--uf')").catch(() => {});
}
app.on('web-contents-created', (_e, wc) => wc.on('did-finish-load', () => uiFont(wc)));
function setCfg(patch) {
  if (patch.ui && 'font' in patch.ui) setImmediate(() => webContents.getAllWebContents().forEach(uiFont));
  const prev = JSON.parse(JSON.stringify(cfg));
  // zmiana presetu podmienia caly wyglad, wiec kopia robi sie zawsze, bez limitu 3 minut
  const LK = patch.preset && PR.PRESETS[patch.preset] && PR.PRESETS[patch.preset].look, newPreset = patch.preset && (patch.preset !== cfg.preset || LK) && PR.PRESETS[patch.preset] && !patch.layout;
  if (newPreset || patch.layoutReset) { snapWrite(prev, 'Przed zmianą presetu', true); lastAutoSnap = Date.now(); } else autoSnap(prev);
  if (patch.layoutReset) { delete patch.layoutReset; const own = upRead().find(x => x.id === cfg.preset); if (own && !patch.preset) { patch.layout = JSON.parse(JSON.stringify(own.cfg.layout)); patch.layoutAt = layoutHome(own.cfg); } else patch.layout = presetLayout(patch.preset || cfg.preset); }
  if (newPreset) { const P = PR.PRESETS[patch.preset]; patch.layout = presetLayout(patch.preset); delete patch.layoutAt; patch.position = 'center'; if (P.ui && !patch.ui) patch.ui = lookUi(patch.preset); else if (LK) patch.ui = mergeUi(lookUi(patch.preset), patch.ui); if (P.dim != null && patch.dim == null) patch.dim = P.dim;
    if (LK) { patch.blur = patch.blur || 0; if (!patch.wallpaper) { const w = lookWall(patch.preset); if (w) patch.wallpaper = w; }
      // kursor wybrany recznie (np. bardzo duzy) zostaje; wyglad podmienia tylko zwykly albo ustawiony przez inny wyglad
      if (CAPS.cursor && !patch.cursor && (!cfg.cursor || cfg.cursor === 'win' || cfg.cursorLook)) { patch.cursor = P.cursor || 'win'; patch.cursorLook = patch.cursor !== 'win'; } } }
  else {
    if (patch.cursor) patch.cursorLook = false;
    // wlasna tapeta albo kolor po wybraniu wygladu: kolor i jasnosc napisow znowu licza sie z tapety, chyba ze uzytkownik podal swoje
    const own = cfg.ui.accent.look, u = patch.ui || {};
    if (own && patch.wallpaper && patch.wallpaper !== cfg.wallpaper && !(u.accent && u.accent.look)) patch.ui = { ...u, accent: { mode: 'wall', ...(u.accent || {}), look: '' }, ...(u.text ? {} : { text: 'auto' }) };
    else if (own && u.accent && u.accent.look === undefined) patch.ui = { ...u, accent: { ...u.accent, look: '' } };
  }
  if (patch.updateCheck === true && cfg.updateCheck === false) setTimeout(() => updateTick(true), 0);
  if (patch.updateCheck === false) upd = null;
  if (patch.keys) patch.keys = HK.merge({ ...cfg.keys, ...patch.keys });
  if (patch.show) patch.show = { ...cfg.show, ...patch.show };
  if (patch.ui) patch.ui = mergeUi(cfg.ui, patch.ui);
  if (patch.anim) patch.anim = mergeAnim(cfg.anim, patch.anim);
  if (patch.notify) patch.notify = NT.merge(cfg.notify, patch.notify);
  if (patch.layout && !FIT.okAt(patch.layoutAt)) patch.layoutAt = here(); else if (!patch.layout) delete patch.layoutAt;
  cfg = { ...cfg, ...patch };
  saveCfg(); applyEffects(prev); broadcast();
}
// apply.json w folderze danych: uklad zapisany przez czlowieka albo jego AI. Przed zmiana zawsze powstaje kopia, wynik laduje w apply-result.json
const APPLY_FILE = path.join(DATA, 'apply.json'), APPLY_OUT = path.join(DATA, 'apply-result.json'); let applyBusy = false, applySeen = 0;
function pollApply() {
  if (applyBusy || restored) return; let st; try { st = fs.lstatSync(APPLY_FILE); } catch { applySeen = 0; return; }
  if (applySeen !== st.mtimeMs) { applySeen = st.mtimeMs; return; }   // czekamy, az zapis sie skonczy
  applyBusy = true; let p = null, err = '';
  try { if (!st.isFile() || st.size > 262144) throw new Error('za duzy albo nie jest plikiem'); p = JSON.parse(fs.readFileSync(APPLY_FILE, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { err = 'apply.json: ' + e.message; }
  const r = err ? { patch: {}, bad: [err] } : APPLY.clean(p, { isImage: f => path.isAbsolute(f) && IMG_RE.test(f) && fs.existsSync(f), shortcuts: cfg.shortcuts, keys: cfg.keys }), changed = Object.keys(r.patch);
  try { fs.rmSync(APPLY_FILE, { force: true }); } catch {}
  if (changed.length) { snapWrite(JSON.parse(JSON.stringify(cfg)), 'Przed apply.json', true); lastAutoSnap = Date.now(); const { preset, ...rest } = r.patch; if (preset) setCfg({ preset, ...(preset === cfg.preset ? { layoutReset: 1 } : {}) }); if (Object.keys(rest).length) setCfg(rest); }
  const d = screen.getPrimaryDisplay().bounds;
  const out = { ok: !err, changed, problems: r.bad, info: { platform: PLAT, screen: { width: d.width, height: d.height }, presets: Object.keys(PR.PRESETS), widgets: APPLY.WIDGETS, apps: apps.map(a => a.n).slice(0, 500), wallpapers: listWalls().map(w => w.path),
    current: { preset: cfg.preset, wallpaper: cfg.wallpaper, dim: cfg.dim, lang: cfg.lang, ui: cfg.ui, anim: cfg.anim, markets: cfg.markets, keys: cfg.keys, layout: shownLayout(cfg, d.width, d.height).map(({ type, x, y, s, o }) => ({ type, x, y, s, o })), shortcuts: (cfg.shortcuts || []).map(s => ({ name: s.name, steps: s.steps })) } } };
  try { fs.writeFileSync(APPLY_OUT + '.tmp', JSON.stringify(out, null, 2)); fs.renameSync(APPLY_OUT + '.tmp', APPLY_OUT); } catch (e) { dlog('apply: ' + e.message); }
  dlog('apply.json: zmienione [' + changed.join(',') + '], uwag: ' + r.bad.length); applyBusy = false;
}
function runPs(file, args) {
  return new Promise(res => execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS(file), ...args],
    { timeout: 15000, windowsHide: true }, (e, out) => res((out || '').trim())));
}
/* ---------- pomocnik startowy (winboot.js): zaslona przy logowaniu, pasek, ikony ---------- */
let boot = null;
if (CAPS.taskbar && (process.platform === 'win32' || process.env.SYNDESK_BOOT_EXE)) {
  boot = new WinBoot({ data: DATA, src: path.join(__dirname, 'bin', 'SynDeskBoot.exe'), log: m => dlog(m), exe: process.execPath, app: app.isPackaged ? '' : app.getAppPath() });
  boot.failed = () => { boot = null; applyIcons(); applyTaskbar(); };   // antywirus zablokowal plik: wracamy do skryptow
}
const bootVals = () => ({ hide: !!(cfg.enabled && cfg.hideTaskbar && !SHELL), icons: !!(cfg.enabled && cfg.hideIcons && !SHELL), curtain: cfg.curtain !== false });
let guardT = null;
function syncGuard(force) { clearTimeout(guardT); guardT = setTimeout(() => { if (boot && !restored) try { boot.guard(bootVals(), force); } catch (e) { dlog('pomocnik: ' + e.message); } }, 40); }
// obraz zaslony = ta sama tapeta, przyciemnienie i rozmycie co na pulpicie, w rozmiarze ekranu; robiony w spokojnej chwili, zeby przy logowaniu byl gotowy
let coverT = null, coverBusy = false;
function coverSoon(ms = 6000) { if (!boot || process.env.SYNDESK_NOCOVER) return; clearTimeout(coverT); coverT = setTimeout(buildCover, ms); }
async function buildCover() {
  if (!boot || coverBusy || restored || !desk || desk.isDestroyed()) return; const u = wallUrl(); if (!u) return;
  const b = deskBounds(), sf = screen.getPrimaryDisplay().scaleFactor, sigF = boot.cover + '.sig'; let mt = 0; try { mt = fs.statSync(cfg.wallpaper).mtimeMs; } catch {}
  const sig = [cfg.wallpaper, mt, cfg.dim, cfg.blur, b.width, b.height, sf].join('|'); try { if (fs.readFileSync(sigF, 'utf8') === sig && fs.existsSync(boot.cover)) return; } catch {}
  coverBusy = true; const w = new BrowserWindow({ x: b.x, y: b.y, width: b.width, height: b.height, show: false, frame: false, enableLargerThanScreen: true, focusable: false, skipTaskbar: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true } });
  try {
    await w.loadFile(path.join(__dirname, 'cover.html'), { query: { u, d: String(Math.min(.6, cfg.dim)), b: String(cfg.blur || 0) } });
    await w.webContents.executeJavaScript('window.done'); const img = await w.webContents.capturePage(); if (img.isEmpty()) throw new Error('pusty obraz');
    fs.mkdirSync(path.dirname(boot.cover), { recursive: true }); fs.writeFileSync(boot.cover + '.tmp', img.toJPEG(90)); fs.renameSync(boot.cover + '.tmp', boot.cover); fs.writeFileSync(sigF, sig); dlog('zaslona: obraz ' + img.getSize().width + 'x' + img.getSize().height);
  } catch (e) { dlog('zaslona: ' + e.message); } finally { coverBusy = false; if (!w.isDestroyed()) w.destroy(); }
}
function applyIcons() { if (boot) { syncGuard(); return; } if (CAPS.icons && !SHELL) runPs('attach.ps1', ['-Icons', cfg.enabled && cfg.hideIcons ? 'hide' : 'show']); }

/* ---------- pasek zadan Windows ---------- */
function startTaskbarDaemon() {
  if (tbDaemon) return;
  // Daemon startuje jako osobne zadanie, poza drzewem procesow SynDesk: gdy SynDesk padnie, sam przywroci pasek.
  try { fs.mkdirSync(DATA, { recursive: true }); fs.rmSync(path.join(DATA, 'taskbar.off'), { force: true }); fs.writeFileSync(path.join(DATA, 'syndesk.pid'), String(process.pid)); } catch {}
  tbDaemon = { task: true, t: Date.now() }; runDaemon();
}
// Bez zadania w Harmonogramie (nowy uzytkownik, kopia testowa) demona odpala wscript: wychodzi poza drzewo i "job" procesow SynDeska,
// wiec po awarii programu dalej zyje i oddaje pasek.
function runDaemon() {
  const direct = () => { try { const c = spawn('wscript.exe', [PS('SynDesk taskbar.vbs'), DATA, String(process.pid)], { detached: true, stdio: 'ignore' }); c.on('error', e => dlog('demon paska: ' + e.message)); c.unref(); } catch (e) { dlog('demon paska: ' + e.message); } };
  if (app.isPackaged || process.env.SYNDESK_DATA) { direct(); return; }
  execFile('schtasks.exe', ['/run', '/tn', 'SynDesk taskbar'], { windowsHide: true, timeout: 8000 }, err => { if (err) { dlog('brak zadania paska, uruchamiam wprost'); direct(); } });
}
function stopTaskbarDaemon() {
  const ran = !!tbDaemon || fs.existsSync(path.join(DATA, 'autohide.mem')) || fs.existsSync(path.join(DATA, 'taskbar.state'));
  tbDaemon = null;
  if (!ran) return;   // paska nikt nie ruszal, nie ma czego oddawac
  try { fs.writeFileSync(path.join(DATA, 'taskbar.off'), String(Date.now())); } catch {}   // demon konczy sie sam i nie chowa paska z powrotem
  try { const pf = path.join(DATA, 'syndesk.pid'); if (String(fs.readFileSync(pf, 'utf8')).trim() === String(process.pid)) fs.rmSync(pf, { force: true }); } catch {}
  try { execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS('taskbar.ps1'), '-Mode', 'restore'], { timeout: 12000, windowsHide: true }); } catch {}   // skrypt sam ponawia, gdy Explorer nie zdazy
}
let beatN = 0;
function tbBeat() {
  if (boot) { if (++beatN % 30 === 0 && (cfg.hideTaskbar || cfg.hideIcons) && cfg.enabled) syncGuard(true); return; }   // co 5 min: gdyby ktos zakonczyl pomocnika, wstaje nowy; dzialajacy tylko odczyta ustawienia
  if (!cfg.enabled || !cfg.hideTaskbar || !tbDaemon) return;
  // swiezo uruchomiony demon potrzebuje kilku sekund (kompilacja Add-Type), zanim zapisze pierwszy znak zycia
  if (Date.now() - (tbDaemon.t || 0) < 20000) return;
  let age = 1e9; try { age = Date.now() - fs.statSync(path.join(DATA, 'taskbar.hb')).mtimeMs; } catch {}
  if (age > 15000) { dlog('daemon paska milczy (' + Math.round(age / 1000) + ' s): uruchamiam ponownie'); try { fs.writeFileSync(path.join(DATA, 'syndesk.pid'), String(process.pid)); } catch {} tbDaemon.t = Date.now(); runDaemon(); }
}
function applyTaskbar() {
  if (!CAPS.taskbar || SHELL) return; if (boot) { syncGuard(); return; }
  if (cfg.enabled && cfg.hideTaskbar) startTaskbarDaemon(); else stopTaskbarDaemon();
}

/* ---------- okno pulpitu ---------- */
function deskBounds() { return screen.getPrimaryDisplay().bounds; }
function createDesk() {
  const b = deskBounds();
  desk = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    frame: false, skipTaskbar: true, focusable: false, resizable: false, movable: false,
    minimizable: false, maximizable: false, fullscreenable: false, thickFrame: false,
    show: false, hasShadow: false, backgroundColor: '#000000', ...MACWIN, ...(PLAT === 'linux' ? { type: 'desktop', focusable: true } : {}),   // Linux: menedzer okien trzyma okno typu "desktop" pod innymi, ale z focusable:false w ogole by go nie zarzadzal i pulpit lezalby na wierzchu
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false }
  });
  // macOS: okno typu "desktop" nie dostaje klikniec, wiec zwykle okno o jeden poziom nizej niz programy
  if (PLAT === 'darwin') { desk.setAlwaysOnTop(true, 'normal', -1); allSpaces(desk); }
  desk.setMenu(null); watch(desk, 'desk');
  desk.loadFile(path.join(__dirname, 'desk.html'), { query: { sw: String(b.width), sh: String(b.height), ox: String(b.x), oy: String(b.y) } });
  desk.once('ready-to-show', () => { desk.setBounds(deskBounds()); if (cfg.enabled) desk.showInactive(); applyIcons(); pinDesk(); });
  desk.on('show', () => setTimeout(pinDesk, 60));
  desk.on('minimize', () => { if (cfg.enabled) setTimeout(() => desk && !desk.isDestroyed() && desk.showInactive(), 50); });
  desk.on('closed', () => { desk = null; });
  desk.webContents.on('unresponsive', () => { dlog('desk unresponsive'); setTimeout(() => { try { if (desk && !desk.isDestroyed()) desk.webContents.reloadIgnoringCache(); } catch {} }, 4000); });
  desk.webContents.on('render-process-gone', (_e, d) => { dlog('desk renderer gone ' + (d && d.reason)); setTimeout(() => { try { if (desk && !desk.isDestroyed()) desk.webContents.reload(); } catch {} }, 1000); });
}
function deskHwnd() { try { return String(desk.getNativeWindowHandle().readBigUInt64LE(0)); } catch { return ''; } }
let sleepy = false, sleepWhy = '';
/* ---------- tryb lekki: slabszy komputer dostaje mniej efektow i rzadsze sprawdzanie ---------- */
const WEAK = os.cpus().length <= 4 || os.totalmem() < 7.6 * 2 ** 30;
let softGpu = false; const PERF_ENV = process.env.SYNDESK_PERF;   // tylko proby
const lite = () => PERF_ENV ? PERF_ENV === 'light' : cfg.perf === 'light' || (cfg.perf !== 'full' && (WEAK || softGpu));
const cfgOut = () => ({ ...cfg, lite: lite() });
const hasW = (...t) => (cfg.layout || []).some(w => t.includes(w.type));
// pulpit calkiem zasloniety oknem na caly ekran: nie ma po co niczego tam odswiezac
let covered = false; function checkCovered() { if (!W || !cfg.enabled) return; const h = W.fg(), v = !!h && ((W.zoomed(h) && screen.getAllDisplays().length === 1) || fgIsFull()); if (v === covered) return; covered = v; if (desk && !desk.isDestroyed()) desk.webContents.send('covered', v); }
function loadChanged() { mediaSync(); if (!lite() && deskShown && !restored) needPanel(); clearTimeout(ovT); overlayIdle(); }
function setSleepy(v, why) {
  if (v) sleepWhy = why; if (v === sleepy) return; sleepy = v; setTimeout(isleEnv, v ? 0 : 400); dlog('sleepy ' + v + ' ' + why);
  for (const w of [desk, panel, top]) if (w && !w.isDestroyed()) { try { w.webContents.setBackgroundThrottling(v); if (v) w.webContents.send('sleepy', true); else w.webContents.send('sleepy', false); } catch {} }
  if (v) { closePanel(true); closeTop(true); if (conWin && !conWin.isDestroyed()) conWin.destroy(); stopMedia(); trimMem(); }
  else { mediaSync(); refreshWins(); for (const w of [desk, panel, top]) if (w && !w.isDestroyed()) { try { w.webContents.invalidate(); } catch {} } }
}
function trimMem() {
  try { for (const w of [desk, panel, top, settings]) if (w && !w.isDestroyed()) w.webContents.session.clearCache().catch(() => {}); } catch {}
  if (!W) return;
  try {
    const k = W.koffi, k32 = k.load('kernel32.dll'), ps = k.load('psapi.dll');
    const open = k32.func('__stdcall', 'OpenProcess', 'intptr', ['uint32', 'bool', 'uint32']), close = k32.func('__stdcall', 'CloseHandle', 'bool', ['intptr']), empty = ps.func('__stdcall', 'EmptyWorkingSet', 'bool', ['intptr']);
    const pids = app.getAppMetrics().map(m => m.pid).concat([sysProc && sysProc.pid].filter(Boolean));
    for (const pid of pids) { const h = open(0x0500 | 0x0100, false, pid); if (h) { empty(h); close(h); } }
  } catch (e) { dlog('trim ' + e); }
}
function pinDesk() {
  if (sleepy) return; checkCovered(); winWatch();
  if (!cfg.enabled || !desk || desk.isDestroyed()) return; const h = hwndOf(desk); if (!h) return; subclassDesk(h);
  if (NAT) return;
  if (!W) { sysReq('pin ' + h, 3000); return; }
  try {
    const ex = W.getL(h, -20), want = ex | 0x80 | 0x08000000; if (want !== ex) W.setL(h, -20, want);
    if (W.iconic(h) || !W.visible(h)) W.show(h, 4);
    W.pos(h, 1, 0, 0, 0, 0, 0x0013);
    const pm = W.find('Progman', null); if (pm) W.pos(pm, 1, 0, 0, 0, 0, 0x0013);
  } catch (e) { dlog('pin ' + e); }
}
setInterval(pinDesk, 2500);
function applyEnabled() {
  if (desk) { if (cfg.enabled) desk.showInactive(); else desk.hide(); }
  if (!cfg.enabled) closePanel();
  applyIcons(); applyTaskbar();
}

/* ---------- panel boczny, gorny pasek, konsola: okna ukryte gdy zamkniete (zero kosztu), tresc wsuwa sie CSS-em ---------- */
const TOP_W = 920, TOP_H = 520;
// panel, pasek i wyspa maleja razem z ekranem (common.js ustawia ten sam zoom w srodku okna)
const uiZ = () => { const b = deskBounds(); return FIT.uiScale(b.width, b.height); };
const topW = () => { const b = deskBounds(), z = uiZ(), w = Math.min(b.width, Math.round(TOP_W * z)); return { x: b.x + Math.round((b.width - w) / 2), y: topY(), width: w, height: Math.min(b.height, Math.round(TOP_H * z)) }; };
let top = null, topOpen = false, topLeave = 0, topGrace = 0, conWin = null;
const PANEL_ZONE = 470, panelTimer = new LeaveTimer(); let topPop = false, topLock = 0, topKey = false;
const dwell = { l: 0, t: 0 }; let guardBusy = false, edgeCool = 0;
function overlay(file, bounds) {
  const w = new BrowserWindow({
    ...bounds, ...MACWIN, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, thickFrame: false,
    skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    alwaysOnTop: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false }
  });
  w.setAlwaysOnTop(true, 'screen-saver'); allSpaces(w); w.setMenu(null); watch(w, file);
  w.loadFile(path.join(__dirname, file), { query: { sw: String(bounds.sw), sh: String(bounds.sh), ox: String(bounds.x), oy: String(bounds.y) } });
  return w;
}
// zmiana rozdzielczosci, skali albo monitora: kazde okno zna rozmiar ekranu z adresu (szklo jest wycinkiem tapety), wiec dostaje nowe wymiary i wczytuje sie od nowa
let relayT = null, lastGeo = ''; const geoKey = () => { const b = deskBounds(); return [b.x, b.y, b.width, b.height, topY()].join(); };
function relayout() {
  if (restored || geoKey() === lastGeo) return; lastGeo = geoKey(); const b = deskBounds(), q = (w, r, file) => { if (!w || w.isDestroyed()) return; w.setBounds({ x: r.x, y: r.y, width: r.width, height: r.height }); w.loadFile(path.join(__dirname, file), { query: { sw: String(b.width), sh: String(b.height), ox: String(r.x), oy: String(r.y) } }); };
  dlog('ekran: ' + lastGeo); closePanel(true); closeTop(true);
  q(desk, b, 'desk.html'); q(panel, { x: b.x, y: topY(), width: Math.round(PANEL_W * uiZ()), height: b.y + b.height - topY() }, 'panel.html'); q(top, topW(), 'topbar.html');
  if (isle && !isle.isDestroyed()) { isle.destroy(); setTimeout(() => { isleKey = ''; isleSend(); }, 300); }
  setTimeout(pinDesk, 300);
}
// macOS: pasek menu (i wyciecie na kamere) zaslania gore ekranu, wiec panel, pasek i wyspa zaczynaja sie pod nim
function topY() { const d = screen.getPrimaryDisplay(); return PLAT === 'darwin' ? Math.max(d.bounds.y, d.workArea.y) : d.bounds.y; }
// macOS: prostokatne okna, ktore przyjmuja pierwsze klikniecie i moga lezec pod paskiem menu
const MACWIN = PLAT === 'darwin' ? { roundedCorners: false, enableLargerThanScreen: true, acceptFirstMouse: true, hiddenInMissionControl: true } : {};
function allSpaces(w) { if (PLAT === 'darwin') try { w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false, skipTransformProcessType: true }); } catch (e) { dlog('przestrzenie: ' + e.message); } }
let ovT = null, ovUsed = 0;
function needPanel() { ovUsed = Date.now(); if (!panel || panel.isDestroyed() || !top || top.isDestroyed()) createPanel(); }
function overlayIdle() { clearTimeout(ovT); if (!lite() || !panel) return; ovT = setTimeout(() => { if (lite() && !panelOpen && !topOpen && Date.now() - ovUsed > 110000) { dlog('panel zwolniony z pamieci'); for (const w of [panel, top]) if (w && !w.isDestroyed()) w.destroy(); panel = top = null; } else overlayIdle(); }, 60000); }
const loaded = w => w.webContents.isLoading() ? new Promise(r => { const t = setTimeout(r, 4000); w.webContents.once('did-finish-load', () => { clearTimeout(t); setTimeout(r, 60); }); w.once('closed', r); }) : null;
function createPanel() {
  if (panel && !panel.isDestroyed()) panel.destroy(); if (top && !top.isDestroyed()) top.destroy(); overlayIdle();
  const b = deskBounds();
  panel = overlay('panel.html', { x: b.x, y: topY(), width: Math.round(PANEL_W * uiZ()), height: b.y + b.height - topY(), sw: b.width, sh: b.height });
  panel.on('blur', () => { if (Date.now() > panelLock) closePanel(); });
  const pw = panel; panel.on('closed', () => { if (panel === pw) panel = null; });
  top = overlay('topbar.html', { ...topW(), sw: b.width, sh: b.height });
  top.on('blur', () => { if (topOpen && (topPop || topKey) && Date.now() > topLock) closeTop(); });
  const tw = top; top.on('closed', () => { if (top === tw) top = null; });
}
/* szkło pod panelem: gdy pod spodem jest inna aplikacja, panel bierze jej obraz zamiast tapety */
let capBusy = null, capAt = 0;
function fgIsDesk() {
  if (!W) return true; const h = W.fg(); if (!h) return true; const c = wClass(h);
  if (/^(Progman|WorkerW|Shell_TrayWnd)$/.test(c)) return true;
  return [desk, panel, top, isle, bw].some(w => w && !w.isDestroyed() && hwndOf(w) === h);
}
// widoczna czesc okienka w pikselach pulpitu (samo okno bywa duzo wieksze i przezroczyste)
function glassRect(w) {
  const b = w.getBounds(), z = uiZ();
  if (w === top) return { x: b.x, y: b.y, width: b.width, height: Math.min(b.height, Math.max(60, topOpen ? topBottom : 60)) };
  if (w === isle) return isleRect ? { x: b.x + isleRect.x, y: b.y + isleRect.y, width: isleRect.width, height: isleRect.height } : { x: b.x, y: b.y, width: b.width, height: Math.round(110 * z) };
  return b;
}
// liczy sie okno, ktore naprawde lezy pod okienkiem, a nie to z fokusem: po kliknieciu w pulpit fokus ma pulpit, choc programy dalej sa na ekranie
function underOf(w) {
  if (!W || !W.list) return { any: !fgIsDesk(), key: fgIsDesk() ? '' : 'fg' };
  const r = glassRect(w), p = screen.dipToScreenRect ? screen.dipToScreenRect(null, r) : r;
  return under(W.list.stack(process.pid), { l: p.x, t: p.y, r: p.x + p.width, b: p.y + p.height });
}
const glassKey = new WeakMap(), glassSeq = new WeakMap(); let capKey = '', capSlow = 0;
function captureUnder(w) {
  if (!CAPS.glassApp || !cfg.ui.glassApp || !w || w.isDestroyed()) return Promise.resolve('wall');
  let u; try { u = underOf(w); } catch (e) { dlog('szklo: ' + e.message); u = { any: !fgIsDesk(), key: 'fg' }; }
  glassKey.set(w, u.key); if (!u.any) return Promise.resolve('wall');
  // okienko juz na ekranie: samo siebie zaslania na zdjeciu, wiec common.js wypelnia to miejsce obrazem tuz obok
  const mask = w.isVisible() ? glassRect(w) : null, key = u.key + (mask ? JSON.stringify(mask) : '');
  if (capBusy && capKey === key && Date.now() - capAt < 1500) return capBusy;
  const t0 = capAt = Date.now(), k = lite() ? .5 : 1; capKey = key;
  return capBusy = desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 960 * k, height: 540 * k } })
    .then(src => {
      const d = screen.getPrimaryDisplay(), s0 = src.find(x => x.display_id === String(d.id)) || src[0], ms = Date.now() - t0;
      if (!s0 || s0.thumbnail.isEmpty()) { dlog('szklo: brak obrazu ekranu'); return 'wall'; }
      if (ms > capSlow * 1.5 + 100) { capSlow = ms; dlog('szklo: obraz ekranu ' + ms + ' ms'); }
      return { glass: 'data:image/jpeg;base64,' + s0.thumbnail.toJPEG(82).toString('base64'), mask };
    }).catch(e => { dlog('szklo: ' + e.message); return 'wall'; });
}
// spoznione zdjecie nie moze nadpisac nowszego
function glassTo(w, cap) { const n = (glassSeq.get(w) || 0) + 1; glassSeq.set(w, n); (cap || captureUnder(w)).then(s => { if (glassSeq.get(w) === n) sendGlass(w, s); }); }
function sendGlass(w, src) { if (w && !w.isDestroyed() && src) w.webContents.send('panel', typeof src === 'string' ? 'glass:' + src : src); }
// Otwarte okienko: tania lista okien (ok. 1 ms), a nowe zdjecie ekranu tylko wtedy, gdy pod spodem cos sie zmienilo. Zamkniete: zero kosztu.
function glassLive() {
  setTimeout(glassLive, lite() ? 1500 : 600); if (!W || !W.list || sleepy || restored || !CAPS.glassApp || !cfg.ui.glassApp) return;
  for (const [w, on] of [[panel, panelOpen], [top, topOpen], [isle, isleMode !== 'hidden']]) if (on && w && !w.isDestroyed() && w.isVisible() && glassKey.has(w)) try {
    if (Date.now() - capAt > capSlow * 6 && underOf(w).key !== glassKey.get(w)) glassTo(w);   // na wolnym komputerze rzadziej
  } catch (e) { dlog('szklo: ' + e.message); }
}
function prepPanel() { needPanel(); if (panel && !panel.isDestroyed() && !panelOpen) { panel.webContents.send('panel', 'prep'); glassTo(panel); } }
function prepTop() { needPanel(); if (top && !top.isDestroyed() && !topOpen) glassTo(top); }
async function openPanel() {
  freshApps();
  if (panelOpen || !cfg.enabled || restored) return; needPanel(); needIndex(); mediaSync(true); pollClaude(true);
  const wait = loaded(panel); if (wait) { const w = panel; await wait; if (w !== panel || !panel || panel.isDestroyed() || panelOpen) return; }
  closeTop(true); overlayIdle();
  panelOpen = true; panelLock = Date.now() + 500; panelTimer.reset();
  const cap = captureUnder(panel); const quick = await Promise.race([cap, new Promise(r => setTimeout(() => r(undefined), 220))]);
  if (!panelOpen) return;
  glassTo(panel, quick ? Promise.resolve(quick) : cap);
  panel.show(); panel.focus();
  panel.webContents.send('panel', 'open');
  refreshWins();
}
function closePanel(now) {
  if (!panel || panel.isDestroyed() || !panelOpen) return;
  panelOpen = false; edgeArmed = false;
  panel.webContents.send('panel', 'close');
  const d = now ? 0 : Math.round((cfg.anim.panel.dur || 260) * 0.7) + 20;
  if (!d) panel.hide(); else setTimeout(() => { if (!panelOpen && panel && !panel.isDestroyed()) panel.hide(); }, d);
}
function togglePanel() { panelOpen ? closePanel() : openPanel(); }
// klik w pusty pulpit: chowa pasek z okienkami, panel i okienka Windows (menu Start, szybkie ustawienia), ktorych pulpit bez fokusu sam nie zamyka
function deskDown() {
  if (Date.now() > topLock) closeTop();
  if (panelOpen && Date.now() > panelLock) closePanel();
  if (!W) return;
  try {
    const c = wClass(W.fg()); if (!FLYOUT.test(c)) return;
    // samo SetForegroundWindow z procesu bez fokusu Windows odrzuca; jak w nativeActivate: AttachThreadInput + Alt, a na koniec Esc do okienka
    const pm = W.find('Progman', null); if (pm) nativeActivate(pm);
    const left = wClass(W.fg());
    if (FLYOUT.test(left)) { W.key(0x1B, 0, 0, 0); W.key(0x1B, 0, 2, 0); }
    setTimeout(() => { try { dlog(`flyout ${c} -> ${wClass(W.fg())}`); } catch {} }, 300);
  } catch (e) { dlog('flyout ' + e); }
}
const FLYOUT = /^(ControlCenterWindow|Windows\.UI\.Core\.CoreWindow|XamlExplorerHostIslandWindow|NotifyIconOverflowWindow|TopLevelWindowForOverflowXamlIsland)$/;
function openTop(byKey) {
  if (topOpen || !cfg.enabled || restored) return; needPanel(); mediaSync(true);
  const wait = loaded(top); if (wait) { const w = top; wait.then(() => { if (w === top && top && !top.isDestroyed()) openTop(byKey); }); return; }
  overlayIdle();
  closePanel();
  topOpen = true; isleEnv(); topPop = false; topLeave = 0; topBottom = 60; topGrace = Date.now() + 1200; topKey = !!byKey; topLock = Date.now() + (byKey ? 700 : 300);
  if (W) { W.aks(1); W.aks(2); }   // zeruje pamiec wcisniec sprzed otwarcia
  glassTo(top);
  if (byKey) { top.show(); top.focus(); } else top.showInactive();   // skrotem: z fokusem, zeby dzialal Esc; po najechaniu: bez kradziezy fokusu
  top.webContents.send('panel', 'open');
}
function closeTop(now) {
  if (!top || top.isDestroyed() || !topOpen) return;
  topOpen = false; topPop = false; topKey = false; setTimeout(isleEnv, 350);
  top.webContents.send('panel', 'close');
  setTimeout(() => { if (!topOpen && top && !top.isDestroyed()) top.hide(); }, now ? 20 : Math.round((cfg.anim.top.dur || 260) * 0.7) + 30);
}
function toggleTop() { topOpen ? closeTop() : openTop(true); }
// przypadkowemu wyskoczeniu zapobiegaja: zwloka (dwell), wcisniety przycisk myszy (przeciaganie okna), pelny ekran (gra, film), blokada po zamknieciu
async function edgeConfirm(which) {
  if (guardBusy) return; guardBusy = true;
  try {
    let down = false, full = false;
    if (W) { full = fgIsFull(); const g = await sysReq('guard', 300); down = !!(g && g.down); }
    else { const g = await sysReq('guard', 700); down = !!(g && g.down); full = !!(g && g.full); }
    if (down || full) { dlog(`edge blocked down=${down} full=${full} fg=${W ? wClass(W.fg()) : ''}`); edgeCool = Date.now() + 1500; return; }
    const p = screen.getCursorScreenPoint(), b = deskBounds();
    if (which === 'l' && p.x <= b.x + 1) { edgeArmed = false; openPanel(); }
    if (which === 't' && p.y <= b.y + 1) openTop();
  } finally { guardBusy = false; }
}
function edgePoll() {
  let bAt = 0, b = null;
  const step = () => { let ms = 400; try { ms = edgeStep(); } catch (e) { dlog('krawedz ' + e.message); } setTimeout(step, ms); };
  const edgeStep = () => {
    if (!cfg.enabled || sleepy) return 400;
    if (!cfg.edgeOpen && !panelOpen && !topOpen) return 400;
    const now = Date.now(), A = cfg.anim, p = screen.getCursorScreenPoint(); if (!b || now - bAt > 1000) { b = deskBounds(); bAt = now; }
    const near = p.x < b.x + 260 && p.x >= b.x - 5 || p.y < b.y + 160 && p.y >= b.y - 5, busy = panelOpen || topOpen; if (near && !busy && lite()) needPanel();
    if (cfg.edgeOpen && !panelOpen && !topOpen && now > edgeCool) {
      const atL = p.x <= b.x && p.y > b.y + 30 && p.y < b.y + b.height - 30;
      if (p.x > b.x + 60) edgeArmed = true;
      if (atL && !edgeArmed && !dwell.l) { dlog('edge not armed'); dwell.l = -1; }
      if (atL && edgeArmed) { if (dwell.l < 0) dwell.l = 0; if (!dwell.l) { dwell.l = now; prepPanel(); } else if (now - dwell.l >= Math.max(0, A.panel.delay)) { dwell.l = 0; edgeConfirm('l'); } } else dwell.l = 0;
      const atT = p.y <= b.y && p.x >= b.x + b.width * 0.3 && p.x <= b.x + b.width * 0.7;
      if (atT) { if (!dwell.t) { dwell.t = now; prepTop(); } else if (now - dwell.t >= Math.max(0, A.top.delay)) { dwell.t = 0; edgeConfirm('t'); } } else dwell.t = 0;
    } else { dwell.l = 0; dwell.t = 0; }
    // panel zamyka sie tylko po zjechaniu w PRAWO; o wyjatkach (wpisany tekst, otwarty formularz) decyduje sam panel
    if (panelOpen && panel && !panel.isDestroyed() && panelTimer.update(inPanelZone(p, b, PANEL_ZONE * uiZ()), now, now > panelLock ? A.panel.close : 0)) panel.webContents.send('panel', 'leave');
    // klik poza oknem paska: lapany takze wtedy, gdy pasek nigdy nie dostal fokusu
    if (topOpen && W && top && !top.isDestroyed()) { const hit = (W.aks(1) | W.aks(2)) & 0x8001; if (hit && now > topLock && !inRect(p, top.getBounds())) { closeTop(); return 40; } }
    if (topOpen && now > topGrace && A.top.close > 0) {
      const tb = top.getBounds(), wait = topPop ? Math.max(4000, A.top.close) : A.top.close;   // otwarte okienko czeka na klik lub Esc, ale samo tez nie zostanie na zawsze
      const out = p.y > tb.y + (topBottom || 60) || p.y < b.y - 40 || p.x < tb.x - 30 || p.x > tb.x + tb.width + 30;
      if (!out) topKey = false;   // otwarty skrotem czeka, az mysz na niego wejdzie; bez tego znikal po 1,7 s, zanim ktokolwiek zdazyl po niego siegnac
      if (out && !topKey) { if (!topLeave) topLeave = now; if (now - topLeave > wait) { topLeave = 0; closeTop(); } } else topLeave = 0;
    }
    return near || busy ? 40 : 110;
  };
  step();
}
let topBottom = 60;
function createConsole() {
  if (conWin && !conWin.isDestroyed()) return conWin;
  const b = deskBounds();
  conWin = new BrowserWindow({
    x: b.x + Math.round(b.width * 0.04), y: b.y + Math.round(b.height * 0.06), width: Math.round(b.width * 0.92), height: Math.round(b.height * 0.86),
    frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, skipTaskbar: true, resizable: false, show: false, thickFrame: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  conWin.setMenu(null); watch(conWin, 'console');
  conWin.loadFile(path.join(__dirname, 'console.html'), { query: { sw: String(b.width), sh: String(b.height), ox: String(b.x + Math.round(b.width * 0.04)), oy: String(b.y + Math.round(b.height * 0.06)) } });
  conWin.on('closed', () => { conWin = null; });
  return conWin;
}
function toggleConsole() {
  const w = createConsole();
  if (w.isVisible()) { w.webContents.send('panel', 'close'); setTimeout(() => !w.isDestroyed() && w.destroy(), 220); }
  else { const go = async () => { const s = await Promise.race([captureUnder(w), new Promise(r => setTimeout(() => r(''), 400))]); if (w.isDestroyed()) return; sendGlass(w, s); w.show(); nativeActivate(hwndOf(w)); w.focus(); w.webContents.send('panel', 'open'); }; if (w.webContents.isLoading()) w.webContents.once('did-finish-load', go); else go(); }
}
// polecenia konsoli: kazde w osobnym ukrytym PowerShellu, katalog sledzimy sami
function runConsole(cmd, cwd) {
  return new Promise(res => {
    const MARK = '<<SD_CWD>>';
    const script = NAT ? `cd -- '${String(cwd).replace(/'/g, "'\\''")}' || exit 1\n${cmd}\nprintf '%s%s\\n' '${MARK}' "$PWD"` : `$ErrorActionPreference='Continue'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; Set-Location -LiteralPath '${String(cwd).replace(/'/g, "''")}'; ${cmd}\nWrite-Output "${MARK}$((Get-Location).Path)"`;
    const ps = NAT ? spawn('/bin/sh', ['-c', script], { stdio: ['ignore', 'pipe', 'pipe'], env: NAT.env() }) : spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true });
    let out = '', killed = false;
    const to = setTimeout(() => { killed = true; ps.kill(); }, 60000);
    ps.stdout.on('data', d => { out += d.toString('utf8'); }); ps.stderr.on('data', d => { out += d.toString('utf8'); });
    ps.on('close', () => {
      clearTimeout(to);
      let ncwd = cwd; const i = out.lastIndexOf(MARK);
      if (i >= 0) { const rest = out.slice(i + MARK.length), e = rest.search(/\r?\n|$/); ncwd = rest.slice(0, e).trim() || cwd; out = out.slice(0, i) + rest.slice(e).replace(/^\r?\n/, ''); }   // stderr potrafi dojsc po znaczniku
      res({ out: out.replace(/\s+$/, '') + (killed ? '\n' + tl('[przerwano po 60 s]', '[stopped after 60 s]') : ''), cwd: ncwd });
    });
  });
}

/* ---------- rynki (Yahoo + CoinGecko), cache 10 min; liczenie zmiany w quotes.js ---------- */
const MK_CAT = [
  { id: 'btc', n: 'BTC', cg: 'bitcoin', cur: '$' }, { id: 'eth', n: 'ETH', cg: 'ethereum', cur: '$' }, { id: 'sol', n: 'SOL', cg: 'solana', cur: '$' },
  { id: '^spx', n: 'S&P 500', y: '^GSPC' }, { id: '^ndq', n: 'Nasdaq', y: '^IXIC' }, { id: 'wig20', n: 'WIG20', y: 'WIG20.WA' }, { id: 'dax', n: 'DAX', y: '^GDAXI' },
  { id: 'xauusd', n: 'Złoto', y: 'GC=F', cur: '$' }, { id: 'silver', n: 'Srebro', y: 'SI=F', cur: '$' }, { id: 'oil', n: 'Ropa', y: 'CL=F', cur: '$' },
  { id: 'eurpln', n: 'EUR/PLN', y: 'EURPLN=X' }, { id: 'usdpln', n: 'USD/PLN', y: 'PLN=X' }, { id: 'eurusd', n: 'EUR/USD', y: 'EURUSD=X' },
  { id: 'nvda', n: 'Nvidia', y: 'NVDA', cur: '$' }, { id: 'aapl', n: 'Apple', y: 'AAPL', cur: '$' }, { id: 'tsla', n: 'Tesla', y: 'TSLA', cur: '$' }, { id: 'msft', n: 'Microsoft', y: 'MSFT', cur: '$' }
];
const mkDef = id => MK_CAT.find(m => m.id === id) || (String(id).startsWith('y:') ? { id, n: String(id).slice(2).toUpperCase(), y: String(id).slice(2).toUpperCase() } : null);
const mkCache = new Map();
async function fetchText(u) { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 SynDesk' }, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(r.status); return r.text(); }
const yUrl = (sym, range, iv) => `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${iv}`, yGet = async (...a) => JSON.parse(await fetchText(yUrl(...a)));
async function yQuote(sym) { const d = await yGet(sym, '1mo', '1d'), i = QT.needIntra(sym, d) ? await yGet(sym, '5d', '15m').catch(() => null) : null; return QT.yahoo(sym, d, i); }
async function mkOne(m) {
  const c = mkCache.get(m.id); if (c && Date.now() - c.t < 600000) return c.v;
  try {
    let q = null; if (m.cg) try { q = QT.gecko(JSON.parse(await fetchText(`https://api.coingecko.com/api/v3/coins/${m.cg}/market_chart?vs_currency=usd&days=7`))); } catch (e) { dlog('rynki ' + m.id + ': ' + e.message); }
    if (!q) q = await yQuote(m.y || m.n + '-USD'); if (!q) throw new Error('pusta odpowiedz');
    const v = { id: m.id, n: m.n, cur: m.cur || (q.ccy === 'USD' && !QT.isFx(m.y) ? '$' : ''), last: q.last, chg: q.chg, rng: q.rng, pts: q.pts }; mkCache.set(m.id, { t: Date.now(), v }); return v;
  } catch (e) { dlog('rynki ' + m.id + ': ' + e.message); return c ? c.v : { id: m.id, n: m.n, cur: '', last: null, chg: null, rng: null, pts: [] }; }   // bez danych: kreska w oknie, nie zero
}

const MK_RANGES = { '1d': ['1d', '5m'], '5d': ['5d', '15m'], '1m': ['1mo', '1d'], '6m': ['6mo', '1d'], '1y': ['1y', '1d'], '5y': ['5y', '1wk'] };
const mkHCache = new Map();
async function mkHist(id, rng) {
  const m = mkDef(id), R = MK_RANGES[rng] || MK_RANGES['1m']; if (!m) return null;
  const key = id + '|' + rng, c = mkHCache.get(key); if (c && Date.now() - c.t < 300000) return c.v;
  try {
    const sym = m.y || (m.n + '-USD');
    const j = JSON.parse(await fetchText(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${R[0]}&interval=${R[1]}`));
    let r = j.chart.result[0], ts = r.timestamp || [], cl = r.indicators.quote[0].close || [], pts = [];
    for (let i = 0; i < ts.length; i++) if (cl[i] != null && isFinite(cl[i])) pts.push([ts[i] * 1000, cl[i]]);
    if (pts.length < 2 && rng === '1d') {
      // rynek zamkniety (weekend, kontrakty): bierzemy ostatnie 24 h z danych 5-dniowych
      const j5 = JSON.parse(await fetchText(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=15m`));
      r = j5.chart.result[0]; ts = r.timestamp || []; cl = r.indicators.quote[0].close || []; const all = [];
      for (let i = 0; i < ts.length; i++) if (cl[i] != null && isFinite(cl[i])) all.push([ts[i] * 1000, cl[i]]);
      if (all.length) { const lim = all[all.length - 1][0] - 24 * 3600 * 1000; pts = all.filter(q => q[0] >= lim); }
    }
    if (pts.length < 2) return c ? c.v : null;
    const cur = m.cur || (r.meta && r.meta.currency === 'USD' && !/=X$/.test(sym) ? '$' : '');
    const pc = rng === '1d' && !m.cg && r.meta && r.meta.previousClose || 0, day = pc && mkCache.get(id), base = day && day.v.chg > -100 ? day.v.last / (1 + day.v.chg / 100) : pc || null;   // 1D liczy sie od wczorajszego zamkniecia, tak samo jak karta
    const v = { id, n: m.n, cur, pts, base }; mkHCache.set(key, { t: Date.now(), v }); return v;
  } catch { return c ? c.v : null; }
}
async function markets(ids) {
  const want = [...new Set((ids && ids.length ? ids : cfg.markets) || [])].map(mkDef).filter(Boolean);
  return (await Promise.all(want.map(mkOne))).filter(Boolean);
}

/* ---------- skroty / automatyzacje uzytkownika ---------- */
async function runShortcut(sc) {
  const steps = (sc.steps || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  for (const st of steps) {
    const m = st.match(/^(url|open|app|cmd|wait)\s+(.*)$/i); const kind = m ? m[1].toLowerCase() : (/^https?:\/\//i.test(st) ? 'url' : 'open'); const arg = m ? m[2] : st;
    if (kind === 'url') await openUri(/^[a-z]+:\/\//i.test(arg) ? arg : 'https://' + arg);
    else if (kind === 'open') await openFile(arg.replace(/^"|"$/g, ''));
    else if (kind === 'app') { const a = apps.find(x => fold(x.n) === fold(arg)) || apps.find(x => fold(x.n).includes(fold(arg))); if (a) launchApp(a.appId); }
    else if (kind === 'cmd' && NAT) { const c = spawn('/bin/sh', ['-c', arg], { detached: true, stdio: 'ignore', cwd: os.homedir(), env: NAT.env() }); c.on('error', e => dlog('cmd: ' + e.message)); c.unref(); }
    else if (kind === 'cmd') spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', arg], { windowsHide: true, detached: true, stdio: 'ignore' }).unref();
    else if (kind === 'wait') await new Promise(r => setTimeout(r, Math.min(60, parseFloat(arg) || 1) * 1000));
  }
}
async function openClaude() {
  await refreshWins(); if (findClaude()) return;
  const a = apps.find(x => fold(x.n) === 'claude'); if (a) launchApp(a.appId);
}
function findClaude() {
  const w = wins.find(x => /claude/i.test(PB.basename(x.exe || '')) || /Claude/.test(x.title));
  return !!w && nativeActivate(w.h);
}
async function openSpotify() {
  await refreshWins();
  const w = wins.find(x => /spotify/i.test(PB.basename(x.exe || '')));
  if (w && nativeActivate(w.h)) return;
  const a = apps.find(x => /spotify/i.test(x.appId) || fold(x.n) === 'spotify'); if (a) launchApp(a.appId); else openUri('spotify:');
}
/* ---------- obciazenie ---------- */
let cpuPrev2 = null;
async function perf(wantGpu) {
  let idle = 0, tot = 0; for (const c of os.cpus()) { for (const k in c.times) tot += c.times[k]; idle += c.times.idle; }
  let cpu = 0; if (cpuPrev2 && tot > cpuPrev2.t) cpu = Math.round(100 * (1 - (idle - cpuPrev2.i) / (tot - cpuPrev2.t))); cpuPrev2 = { i: idle, t: tot };
  const out = { cpu, ram: Math.round(100 * (1 - os.freemem() / os.totalmem())) };
  try { const s = await fs.promises.statfs(os.homedir()); out.disk = Math.round(100 * (1 - s.bavail / s.blocks)); } catch {}
  if (wantGpu) { const g = await sysReq('gpu', 4000); out.gpu = g && g.gpu != null ? g.gpu : 0; }
  return out;
}

/* ---------- co zuzywa procesor i pamiec (procs.js): tylko na prosbe otwartego panelu, nic nie dziala w tle ---------- */
let procs = null;
function procsOf() {
  if (procs) return procs; const read = process.platform === 'win32' ? PR0.winReader(require('koffi'), W && W.list ? W.list.exeOf : () => '') : process.platform === 'darwin' ? PR0.macReader : PR0.linuxReader;
  return procs = new PR0.Procs({ read, kill: pid => process.kill(pid, 'SIGKILL'), own: () => [...ourPids()], cores: os.cpus().length || 1, total: os.totalmem() });
}
async function procList() {
  try {
    const l = await procsOf().list(); if (Date.now() - winsAt > 2500) await refreshWins(true); const at = new Map(); for (const w of wins) if (w.exe && !at.has(w.exe.toLowerCase())) at.set(w.exe.toLowerCase(), w);
    const named = new Map(apps.map(a => [expandKF(a.appId).toLowerCase(), a.n])), top = k => [...l.items].sort((a, b) => (b[k] || 0) - (a[k] || 0)).slice(0, 40), items = [...new Set([...top('cpu'), ...top('mem')])];
    return { ok: true, total: l.total, used: os.totalmem() - os.freemem(), items: items.map(e => { const w = at.get(e.exe.toLowerCase()); return { ...e, name: named.get(e.exe.toLowerCase()) || e.name, win: !!w, h: w ? w.h : 0, aid: w ? w.aid : '' }; }) };
  } catch (e) { dlog('procesy: ' + e.message); return { ok: false }; }
}
async function procEnd(key, force) {
  try {
    const soft = async pids => { await refreshWins(true); const l = wins.filter(w => pids.has(w.pid)); for (const w of l) await sysReq('close ' + w.h); if (!l.length && NAT) { for (const p of pids) try { process.kill(p, 'SIGTERM'); } catch {} return 1; } return l.length; };
    const r = await procsOf().end(key, force ? null : soft); winWrite(`panel obciazenia: ${force ? 'wymuszam zakonczenie' : 'zamykam'} | ${PB.basename(key)} | ${r.ok ? 'ok' : r.err}`); setTimeout(refreshWins, 300); return r;
  } catch (e) { dlog('procesy: ' + e.message); return { ok: false, err: 'fail' }; }
}

/* ---------- telefon: Lacze z telefonem (Phone Link), bez kabla ---------- */
const phonePs = (args, ms) => new Promise(res => execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS('phone.ps1'), ...args],
  { timeout: ms || 15000, windowsHide: true, env: { ...process.env, SYN_NEW: args[2] || '' } }, (e, out) => { try { res(JSON.parse(String(out).trim().split(/\r?\n/).pop())); } catch { res(null); } }));
let phoneCache = { t: 0, v: null };
async function phoneStatus() { if (!CAPS.phone) return { run: false, open: false }; if (Date.now() - phoneCache.t < 8000 && phoneCache.v) return phoneCache.v; const v = await phonePs(['status'], 8000) || { run: false, open: false }; phoneCache = { t: Date.now(), v }; return v; }
const PH_TAB = { sms: 'MessagingNodeAutomationId', photos: 'MediaNodeAutomationId', apps: 'AppsNodeAutomationId', calls: 'CallingNodeAutomationId' };
async function trayApps() {
  const raw = await sysReq('bg', 6000); const out = []; const seen = new Set();
  for (const p of Array.isArray(raw) ? raw : []) {
    const k = fold(p.n); const a = apps.find(x => fold(x.n) === k) || apps.find(x => k.length > 3 && fold(x.n).startsWith(k));
    if (a && !seen.has(a.appId)) { seen.add(a.appId); out.push({ type: 'app', key: 'app:' + a.appId, name: a.n, appId: a.appId, path: p.p }); }
  }
  return out.slice(0, 14);
}

/* ---------- ustawienia ---------- */
let helpWin = null;
function openHelp() {
  if (helpWin && !helpWin.isDestroyed()) { helpWin.close(); return; }
  closePanel(); closeTop();
  const b = deskBounds(), w = Math.min(760, b.width - 40), h = Math.min(640, b.height - 40);
  helpWin = new BrowserWindow({ x: b.x + Math.round((b.width - w) / 2), y: b.y + Math.round((b.height - h) / 2), width: w, height: h, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, thickFrame: false, skipTaskbar: true, resizable: false, alwaysOnTop: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true } });
  helpWin.setMenu(null); watch(helpWin, 'help'); helpWin.loadFile(path.join(__dirname, 'help.html'));
  helpWin.once('ready-to-show', () => { if (!helpWin || helpWin.isDestroyed()) return; helpWin.show(); helpWin.focus(); const t = Date.now(); helpWin.on('blur', () => { if (Date.now() - t > 300 && helpWin && !helpWin.isDestroyed()) helpWin.close(); }); });
  helpWin.on('closed', () => { helpWin = null; });
}

/* ---------- skroty klawiszowe ---------- */
const KEY_FN = { panel: togglePanel, top: toggleTop, settings: () => openSettings(), toggle: () => setCfg({ enabled: !cfg.enabled }), wall: () => nextWall(1), console: toggleConsole, edge: () => setCfg({ edgeOpen: !cfg.edgeOpen }), help: openHelp };
let keyFail = {}, recT = null, recOn = false;
function registerKeys() {
  globalShortcut.unregisterAll(); keyFail = {}; if (recOn) return;
  for (const [id, fn] of Object.entries(KEY_FN)) { const a = cfg.keys[id]; if (!a) continue; let ok = false; try { ok = globalShortcut.register(a, fn); } catch {} if (!ok) { keyFail[id] = true; dlog('skrot zajety: ' + id + ' ' + a); } }
}
// na czas wciskania nowego skrotu stare sa zwolnione; wracaja same po 15 s, gdyby okno padlo w trakcie
function recordKeys(on) { clearTimeout(recT); recOn = !!on; registerKeys(); if (recOn) recT = setTimeout(() => recordKeys(false), 15000); }
function setKey(id, accel) {
  if (!KEY_FN[id]) return { ok: false, err: 'key' };
  if (accel === '') { setCfg({ keys: { [id]: '' } }); return { ok: true, accel: '' }; }
  const r = HK.check(accel, cfg.keys, id); if (!r.ok) return r;
  recordKeys(false);
  if (cfg.keys[id] !== r.accel) { let free = false; try { free = globalShortcut.register(r.accel, () => {}); } catch {} if (free) globalShortcut.unregister(r.accel); if (!free) return { ok: false, err: 'busy' }; }
  setCfg({ keys: { [id]: r.accel } }); return { ok: true, accel: r.accel };
}

/* ---------- ikony skrotow: wlasne pliki trzymam jako male PNG w folderze danych ---------- */
const ICONS = path.join(DATA, 'icons');
async function iconFromFile(f) {
  let img; if (/\.(exe|lnk)$/i.test(f)) { let p = f; if (/\.lnk$/i.test(f)) { try { const l = shell.readShortcutLink(f); p = (l.icon && fs.existsSync(l.icon) ? l.icon : l.target) || f; } catch {} } img = /\.ico$/i.test(p) ? nativeImage.createFromPath(p) : await app.getFileIcon(p, { size: 'large' }); }
  else img = nativeImage.createFromPath(f);
  if (!img || img.isEmpty()) { const png = icoPng(f); img = png ? nativeImage.createFromBuffer(png) : null; }
  if (!img || img.isEmpty()) return null;
  const s = img.getSize(), m = Math.max(s.width, s.height); if (m > 128) img = img.resize(s.width >= s.height ? { width: 128, quality: 'best' } : { height: 128, quality: 'best' });
  fs.mkdirSync(ICONS, { recursive: true }); const n = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) + '.png'; fs.writeFileSync(path.join(ICONS, n), img.toPNG()); return n;
}
// .ico z PNG w srodku: wyjmuje najwiekszy obraz sam, gdy system go nie odczyta
function icoPng(f) {
  try { const b = fs.readFileSync(f); if (b.readUInt32LE(0) !== 0x00010000) return null; let best = null;
    for (let i = 0, n = b.readUInt16LE(4); i < n; i++) { const o = 6 + i * 16, w = b[o] || 256, len = b.readUInt32LE(o + 8), at = b.readUInt32LE(o + 12); if (b.readUInt32BE(at) === 0x89504e47 && (!best || w > best.w)) best = { w, d: b.subarray(at, at + len) }; }
    return best && best.d; } catch { return null; }
}
async function pickIcon(from) {
  const parent = from === 'settings' && settings && !settings.isDestroyed() ? settings : from === 'panel' && panel && !panel.isDestroyed() ? panel : null;
  const o = { title: tl('Wybierz ikonę', 'Choose an icon'), properties: ['openFile'], filters: [{ name: tl('Obrazy i ikony', 'Images and icons'), extensions: ['png', 'ico', 'jpg', 'jpeg', 'webp', 'bmp'] }, { name: tl('Program (weź jego ikonę)', 'Program (use its icon)'), extensions: ['exe', 'lnk'] }] };
  panelLock = Date.now() + 180000; let r; try { r = await (parent ? dialog.showOpenDialog(parent, o) : dialog.showOpenDialog(o)); } finally { panelLock = Date.now() + 800; }
  if (r.canceled || !r.filePaths.length) return { cancel: true };
  const f = await iconFromFile(r.filePaths[0]).catch(e => { dlog('ikona: ' + e.message); return null; }); return f ? { f } : { err: true };
}
function iconFile(n) { if (!/^[\w-]+\.png$/.test(String(n))) return ''; try { return 'data:image/png;base64,' + fs.readFileSync(path.join(ICONS, n)).toString('base64'); } catch { return ''; } }
// domyslna ikona skrotu: program z pierwszego kroku "app"
function stepApp(steps) { const m = /^\s*app\s+(.+)$/im.exec(steps || ''); if (!m) return null; const q = fold(m[1].trim()); return apps.find(x => fold(x.n) === q) || apps.find(x => fold(x.n).includes(q)) || null; }

/* ---------- wlasne presety (osobny plik, zeby przywracanie kopii ustawien ich nie kasowalo) ---------- */
const UP_FILE = path.join(DATA, 'presets.json'), UP_KEYS = ['layout', 'layoutAt', 'ui', 'anim', 'dim', 'blur', 'position', 'wallpaper'];
function upRead() { try { const l = JSON.parse(fs.readFileSync(UP_FILE, 'utf8')); return Array.isArray(l) ? l.filter(x => x && x.id && x.cfg && Array.isArray(x.cfg.layout)) : []; } catch { return []; } }
function upWrite(l) { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(UP_FILE + '.tmp', JSON.stringify(l)); fs.renameSync(UP_FILE + '.tmp', UP_FILE); }
function upSave(name) {
  name = String(name || '').trim().slice(0, 40); if (!name) return null; const l = upRead(), c = JSON.parse(JSON.stringify(Object.fromEntries(UP_KEYS.map(k => [k, cfg[k]])))), old = l.find(x => fold(x.name) === fold(name));
  if (old) { old.cfg = c; old.ts = Date.now(); } else l.push({ id: 'u' + Date.now().toString(36), name, ts: Date.now(), cfg: c });
  upWrite(l); const id = (old || l[l.length - 1]).id; cfg.preset = id; saveCfg(); broadcast(); return id;
}
function upApply(id) { const x = upRead().find(q => q.id === id); if (!x) return false; const pt = JSON.parse(JSON.stringify(x.cfg)); if (pt.wallpaper && !fs.existsSync(pt.wallpaper)) delete pt.wallpaper; pt.layoutAt = layoutHome(pt); snapWrite(cfg, 'Przed zmianą presetu', true); lastAutoSnap = Date.now(); setCfg({ ...pt, preset: id }); return true; }

/* ---------- zaslona: odblokowanie i start razem z Windows ---------- */
const CURTAIN_MS = 6000, CURTAIN_BOOT_MS = 20000;
let curtainWin = null, curtainPoll = null;
const isLockedNow = () => { try { return powerMonitor.getSystemIdleState(3600) === 'locked'; } catch { return false; } };
const gate = new CurtainGate({
  show() {
    const b = deskBounds();
    const w = curtainWin = new BrowserWindow({ x: b.x, y: b.y, width: b.width, height: b.height, frame: false, skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, thickFrame: false, hasShadow: false, alwaysOnTop: true, show: false, backgroundColor: '#08080c',
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false } });
    w.setAlwaysOnTop(true, 'screen-saver'); w.setMenu(null); watch(w, 'curtain');
    const lock = path.join(DATA, 'lock.png'), img = cfg.lockSync && fs.existsSync(lock) ? pathToFileURL(lock).href : wallUrl();
    w.loadFile(path.join(__dirname, 'curtain.html'), { query: { u: img, l: cfg.lang, max: String(CURTAIN_BOOT_MS + 3000) } });
    w.webContents.on('render-process-gone', () => gate.abort('okno zaslony padlo'));
    w.once('ready-to-show', () => { if (curtainWin === w && gate.up && !w.isDestroyed()) { w.setBounds(deskBounds()); w.showInactive(); } });
    clearInterval(curtainPoll); curtainPoll = setInterval(() => {
      if (gate.poll(isLockedNow())) { dlog('zaslona: odblokowanie wykryte pytaniem'); onUnlock('poll'); }
      if (gate.state === 'waiting' && taskbarReady()) gate.signal('taskbar');
    }, 250);
  },
  hide(reason, ms, missing) {
    dlog(`zaslona: ${reason} po ${ms} ms` + (missing.length ? ', brak: ' + missing.join() : ''));
    clearInterval(curtainPoll); const w = curtainWin; curtainWin = null; if (!w || w.isDestroyed()) return;
    try { w.setIgnoreMouseEvents(true); w.webContents.send('panel', 'fade'); } catch {}
    setTimeout(() => { if (!w.isDestroyed()) w.destroy(); }, reason === 'klik' ? 120 : 420);
  }
});
function taskbarReady() { if (boot || SHELL || !cfg.enabled || !cfg.hideTaskbar) return true; try { return fs.statSync(path.join(DATA, 'taskbar.hb')).mtimeMs > T0; } catch { return false; } }
let readyTok = 0, deskShown = false;
function askDesk() { if (desk && !desk.isDestroyed()) desk.webContents.send('ready?', ++readyTok); }
function onLock() { if (CAPS.curtain && cfg.enabled && cfg.curtain !== false && !setupWin) gate.arm(); }
function onUnlock(why) { setSleepy(false, 'unlock'); if (gate.state !== 'armed') return; dlog('odblokowanie: ' + why); pinDesk(); gate.release(['desk', 'taskbar'], CURTAIN_MS); askDesk(); }

function openSettings(section) {
  closePanel();
  const go = () => { if (section && settings && !settings.isDestroyed()) settings.webContents.send('panel', 'goto:' + section); };
  if (settings && !settings.isDestroyed()) { settings.show(); settings.focus(); if (settings.webContents.isLoading()) settings.webContents.once('did-finish-load', () => setTimeout(go, 400)); else go(); return; }
  settings = new BrowserWindow({
    width: 980, height: 760, minWidth: 820, minHeight: 600, title: 'SynDesk', backgroundColor: '#0b0b0e', autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  settings.setMenu(null); watch(settings, 'settings');
  settings.loadFile(path.join(__dirname, 'settings.html'));
  settings.webContents.once('did-finish-load', () => setTimeout(go, 400));
  settings.on('closed', () => { settings = null; });
}

/* ---------- tray ---------- */
const tl = (pl, en) => cfg.lang === 'en' ? en : pl;
function refreshTray() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: tl('Otwórz panel boczny', 'Open side panel') + (cfg.keys.panel ? ` (${cfg.keys.panel})` : ''), click: openPanel },
    { label: cfg.enabled ? tl('Ukryj pulpit SynDesk (program działa dalej)', 'Hide the SynDesk desktop (keeps running)') : tl('Pokaż pulpit SynDesk', 'Show the SynDesk desktop'), click: () => setCfg({ enabled: !cfg.enabled }) },
    { label: tl('Ustawienia…', 'Settings…'), click: () => openSettings() },
    { label: tl('Skróty klawiszowe', 'Keyboard shortcuts'), click: openHelp },
    { label: tl('Następna tapeta', 'Next wallpaper'), click: () => nextWall(1) },
    { type: 'separator' },
    { label: tl('Wyłącz SynDesk (wraca zwykły pulpit)', 'Turn SynDesk off (back to the plain desktop)'), click: () => userQuit() }
  ]));
  tray.setToolTip(['SynDesk', cfg.keys.panel && cfg.keys.panel + ' panel', cfg.keys.help && cfg.keys.help + tl(' skróty', ' shortcuts')].filter(Boolean).join('  ·  '));
}
function createTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png')), ic = img.resize({ width: 16, height: 16 }); ic.addRepresentation({ scaleFactor: 2, buffer: img.resize({ width: 32, height: 32 }).toPNG() });
  tray = new Tray(ic);
  if (PLAT !== 'darwin') { tray.on('click', togglePanel); tray.on('double-click', () => openSettings()); }   // na macOS klik w ikone od razu otwiera jej menu, wiec panel nie moze wyskakiwac razem z nim
  refreshTray();
}

/* ---------- pogoda i system ---------- */
const WX = require('./weather').create(async u => (await fetch(u, { signal: AbortSignal.timeout(10000) })).json());
// bez argumentu = miasto z ustawien (puste = lokalizacja z IP); widget pogody moze podac wlasne
const getWeather = city => WX.weather((typeof city === 'string' && city.trim()) || cfg.city, cfg.lang);

/* ---------- okienko do pisania: pulpit nie przyjmuje klawiatury, wiec notatke i miasto wpisuje sie w malym oknie obok widgetu ---------- */
let editWin = null;
function openEdit(kind, id, r) {
  if (kind !== 'note' && kind !== 'city') return;
  if (editWin && !editWin.isDestroyed()) editWin.close();
  const W = 340, H = kind === 'note' ? 250 : 130, d = deskBounds(), n = v => Number.isFinite(v) ? v : 0;
  const x = Math.round(Math.max(d.x, Math.min(d.x + d.width - W, d.x + n(r && r.x)))), y = Math.round(Math.max(d.y, Math.min(d.y + d.height - H, d.y + n(r && r.y))));
  const w = editWin = new BrowserWindow({ x, y, width: W, height: H, frame: false, resizable: false, skipTaskbar: true, show: false, alwaysOnTop: true, backgroundColor: '#14161f', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true } });
  w.setMenu(null); watch(w, 'edit');
  w.loadFile(path.join(__dirname, 'edit.html'), { query: { kind, id: String(id || '') } });
  w.once('ready-to-show', () => { if (w.isDestroyed()) return; w.show(); if (app.focus) app.focus({ steal: true }); w.moveTop(); w.focus(); });
  w.on('closed', () => { if (editWin === w) editWin = null; });
}

/* ---------- wyszukiwanie: zrodla ---------- */
const COMMANDS = [
  { id: 'lock', n: 'Zablokuj komputer', en: 'Lock the computer', f: 'zablokuj komputer lock blokada' },
  { id: 'sleep', n: 'Uśpij komputer', en: 'Sleep', f: 'uspij komputer sleep' },
  { id: 'restart', n: 'Uruchom ponownie komputer', en: 'Restart the computer', f: 'restart uruchom ponownie komputer reboot', confirm: true },
  { id: 'shutdown', n: 'Wyłącz komputer', en: 'Shut down the computer', f: 'wylacz komputer zamknij system shutdown', confirm: true },
  { id: 'logoff', n: 'Wyloguj', en: 'Sign out', f: 'wyloguj logoff', confirm: true },
  { id: 'settings', n: 'Ustawienia SynDesk', en: 'SynDesk settings', f: 'ustawienia syndesk pasek boczny konfiguracja' },
  { id: 'toggle', n: 'Ukryj/pokaż pulpit SynDesk', en: 'Show/hide the SynDesk desktop', f: 'ukryj pokaz wylacz wlacz pulpit syndesk' },
  { id: 'quit', n: 'Zakończ SynDesk', en: 'Quit SynDesk', f: 'zakoncz syndesk wylacz syndesk zamknij syndesk wyjdz', confirm: true },
  { id: 'taskbar', n: 'Pokaż/ukryj pasek zadań Windows', en: 'Show/hide the Windows taskbar', f: 'pokaz ukryj pasek zadan windows taskbar' },
  { id: 'wall', n: 'Następna tapeta', en: 'Next wallpaper', f: 'nastepna tapeta zmien tapete wallpaper' },
  { id: 'wallfolder', n: 'Folder z tapetami', en: 'Wallpaper folder', f: 'folder tapety tapeta wallpapers' },
  { id: 'taskmgr', n: PLAT === 'darwin' ? 'Monitor aktywności' : WIN ? 'Menedżer zadań' : 'Monitor systemu', en: 'Task manager', f: 'menedzer zadan task manager procesy' },
  { id: 'winsettings', n: WIN ? 'Ustawienia Windows' : 'Ustawienia systemu', en: 'System settings', f: 'ustawienia windows settings' },
  { id: 'recycle', n: 'Kosz', en: 'Bin', f: 'kosz recycle bin smieci' },
  { id: 'reindex', n: 'Odśwież indeks plików', en: 'Refresh the file index', f: 'odswiez indeks plikow reindex' },
  { id: 'windiag', n: 'Zapisz stan okien', en: 'Save window state', f: 'zapisz stan okien diagnostyka szary ekran okno zostaje dziennik okna.log' },
  { id: 'keys', n: 'Skróty klawiszowe', en: 'Keyboard shortcuts', f: 'skroty klawiszowe klawisze sciagawka pomoc shortcuts help' }
].filter(c => (c.id !== 'taskbar' || CAPS.taskbar) && (c.id !== 'windiag' || WIN)).map(c => ({ ...c, f: c.f + ' ' + fold(c.en), sub: 'Komenda', p: '' }));
const cmds = () => cfg.lang === 'en' ? COMMANDS.map(c => ({ ...c, n: c.en, sub: 'Command' })) : COMMANDS;

function loadApps() {
  if (NAT) return NAT.apps().then(l => { apps = l; }).catch(e => dlog('programy: ' + e.message));
  return new Promise(res => execFile('powershell.exe', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress'],
    { timeout: 30000, windowsHide: true, maxBuffer: 20 * 1024 * 1024 }, (e, out) => {
      try {
        let j = JSON.parse(out); if (!Array.isArray(j)) j = [j];
        const seen = new Set();
        apps = j.filter(a => a && a.Name && a.AppID && !seen.has(a.Name + a.AppID) && seen.add(a.Name + a.AppID))
          .map(a => ({ n: a.Name, f: fold(a.Name), appId: a.AppID, p: '', sub: 'Program' }));
      } catch {}
      res();
    }));
}
function ourPids() { const set = new Set([process.pid]); try { for (const m of app.getAppMetrics()) set.add(m.pid); } catch {} return set; }
let winsAt = 0;
async function refreshWins(quiet) {
  winsAt = Date.now();
  try {
    const arr = await sysReq('wins', 4000);
    const mine = ourPids();
    wins = (Array.isArray(arr) ? arr : []).filter(w => !mine.has(w.pid) && !/^(Program Manager|Szukaj|Search|Ustawienia|Settings)$/i.test(w.title) || /Ustawienia|Settings/.test(w.title) && w.cls === 'ApplicationFrameWindow')
      .filter(w => !mine.has(w.pid))
      .map(w => ({ h: w.h, pid: w.pid, title: w.title, exe: w.exe, cls: w.cls, aid: w.aid || '' }));
    for (const w of wins) { winSeen.delete(w.h); winSeen.set(w.h, { exe: w.exe, cls: w.cls }); } for (const k of winSeen.keys()) { if (winSeen.size <= 200) break; winSeen.delete(k); }
  } catch {}
  if (!quiet && panel && !panel.isDestroyed()) panel.webContents.send('panel', 'wins');
  return wins;
}
function startIndex() {
  const h = os.homedir();
  const roots = [...new Set([...Object.values(DIRS), ...['Desktop', 'Documents', 'Downloads', 'Pictures', 'Videos', 'Music', 'Projects', 'OneDrive', 'Movies'].map(d => path.join(h, d))])];
  const prog = (n, done) => { idxCount = n; idxDone = !!done; if (panel && !panel.isDestroyed()) panel.webContents.send('idx', { n, done: !!done }); };
  idxDone = false;
  index.crawl(roots, prog).catch(() => {});
}

function bump(it, q) {
  if (!it || !it.key || it.key === 'calc' || it.key.startsWith('web:')) return;
  const u = usage[it.key] || (usage[it.key] = { n: 0, t: 0, q: {} });
  u.n++; u.t = Date.now();
  const nq = fold(q || '').split(/\s+/).filter(Boolean).join(' ');
  if (nq) u.q[nq] = (u.q[nq] || 0) + 1;
  saveUsageSoon();
}
// potwierdzenie robi okno (panel, gorny pasek, wyszukiwarka); tu tylko wykonanie i komunikat, gdy system odmowi
let powerAt = 0;
async function power(id) {
  if (Date.now() - powerAt < 3000) return { ok: false }; powerAt = Date.now();   // podwojny klik = jedno polecenie
  const r = await POWER.run(PLAT, id, { log: dlog });
  if (!r.ok) islePush([{ kind: 'self', key: 'power' + Date.now(), app: 'SynDesk', title: tl('System odrzucił polecenie', 'The system refused the command'), body: tl('Zrób to z menu systemu.', 'Use the system menu instead.'), t: Date.now() }]);
  return r;
}
function runCmd(id) {
  switch (id) {
    case 'lock': case 'sleep': case 'restart': case 'shutdown': case 'logoff': power(id); break;
    case 'settings': openSettings(); break;
    case 'toggle': setCfg({ enabled: !cfg.enabled }); break;
    case 'quit': userQuit(); break;
    case 'taskbar': setCfg({ hideTaskbar: !cfg.hideTaskbar }); break;
    case 'wall': nextWall(1); break;
    case 'wallfolder': fs.mkdirSync(WALLS, { recursive: true }); openFile(WALLS); break;
    case 'taskmgr': if (NAT) { NAT.taskmgr(); break; } spawn('taskmgr.exe', [], { detached: true, stdio: 'ignore' }).unref(); break;
    case 'winsettings': if (NAT) { NAT.settings(''); break; } openUri('ms-settings:'); break;
    case 'recycle': if (NAT) { NAT.openTrash(); break; } spawn('explorer.exe', ['shell:RecycleBinFolder'], { detached: true, stdio: 'ignore' }).unref(); break;
    case 'reindex': startIndex(); break;
    case 'windiag': winDump('stan na zyczenie'); if (fs.existsSync(wlog())) shell.showItemInFolder(wlog()); iconReport(); break;
    case 'keys': openHelp(); break;
  }
}
function launchApp(id) {
  if (NAT) { NAT.launch(id); return; }
  // menu Start ma tez skroty do dokumentow i stron, nie tylko programy: te sprawdzamy jak zwykly plik
  const full = expandKF(id); if (/^[A-Za-z]:\\/.test(full) && fs.existsSync(full) && (full === id || !/\.exe$/i.test(full))) { openFile(full); return; }
  if (/^[a-z][a-z0-9+.-]+:\/\//i.test(id)) { openUri(id); return; }
  lastOpen = { what: 'program', t: Date.now() };
  spawn('explorer.exe', ['shell:AppsFolder\\' + id], { detached: true, stdio: 'ignore' }).unref();
}
function activateWin(pid) {
  const n = Number(pid);
  const cmd = `$p=Get-Process -Id ${n} -ErrorAction SilentlyContinue; if($p){ Add-Type -Name W -Namespace S -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h,int c); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);'; if([S.W]::IsIconic($p.MainWindowHandle)){[void][S.W]::ShowWindowAsync($p.MainWindowHandle,9)}; (New-Object -ComObject WScript.Shell).AppActivate(${n}) | Out-Null }`;
  execFile('powershell.exe', ['-NoProfile', '-Command', cmd], { windowsHide: true });
}
function openItem(it, mode, q) {
  bump(it, q);
  switch (it.type) {
    case 'app': launchApp(it.appId); break;
    case 'file': case 'dir':
      if (NAT && it.path === NAT.trash) { NAT.openTrash(); break; }
      if (it.path && it.path.startsWith('shell:')) { spawn('explorer.exe', [it.path], { detached: true, stdio: 'ignore' }).unref(); break; }
      if (mode === 'reveal') shell.showItemInFolder(it.path);
      else if (mode === 'copy') clipboard.writeText(it.path);
      else openFile(it.path);
      break;
    case 'win': if (it.h) actWin(it.h); else activateWin(it.pid); break;
    case 'cmd': runCmd(it.id); break;
    case 'calc': clipboard.writeText(it.value); break;
    case 'web': openUri(it.url); break;
  }
  if (!(it.type === 'cmd' && it.id === 'settings')) closePanel(true);
}
function decay(u) { return u.n * Math.pow(0.5, (Date.now() - u.t) / 864e5 / 14); }
const KF = {
  '{6D809377-6AF0-444B-8957-A3773F02200E}': process.env['ProgramFiles'], '{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}': process.env['ProgramFiles(x86)'],
  '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}': 'C:\\Windows\\System32', '{F38BF404-1D43-42F2-9305-67DE0B28FC23}': 'C:\\Windows', '{D65231B0-B2F1-4857-A4CE-A8E7C6EA7D27}': 'C:\\Windows\\SysWOW64',
  '{A77F5D77-2E2B-44C3-A6A2-ABA601054A51}': path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
  '{0139D44E-6AFE-49F2-8690-3DAFCAE6FFB8}': path.join(process.env.ProgramData || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
  '{905E63B6-C1BF-494E-B29C-65B732D3D21A}': process.env['ProgramFiles'], '{5CD7AEE2-2219-4A67-B85D-6C9CE15660CB}': path.join(process.env.LOCALAPPDATA || '', 'Programs'),
  '{F1B32785-6FBA-4FCF-9D55-7B8E7F157091}': process.env.LOCALAPPDATA, '{3EB685DB-65F9-4CF6-A03A-E3EF65729F3D}': process.env.APPDATA, '{62AB5D82-FDC1-4DC3-A9DD-070D1D495D97}': process.env.ProgramData,
  '{5E6C858F-0E22-4760-9AFE-EA3317B67173}': os.homedir(), '{374DE290-123F-4565-9164-39C4925E467B}': DIRS.downloads, '{B4BFCC3A-DB2C-424C-B029-7FE99A87C641}': DIRS.desktop
};
function expandKF(n) { const m = n.match(/^(\{[0-9A-Fa-f-]{36}\})\\(.*)$/); if (m && KF[m[1].toUpperCase()]) return path.join(KF[m[1].toUpperCase()], m[2]); return n; }
function scanLnks() {
  if (NAT) return;
  const roots = [path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'), path.join(process.env.ProgramData || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs')];
  const map = new Map(), um = new Map(), all = new Map(), put = (m, n, f) => { const k = fold(n); m.set(k, f); all.set(k, [...(all.get(k) || []), f]); };
  const walk = (d, depth) => { try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory() && depth < 3) walk(f, depth + 1); else if (/\.lnk$/i.test(e.name)) put(map, e.name.replace(/\.lnk$/i, ''), f); else if (/\.url$/i.test(e.name)) put(um, e.name.replace(/\.url$/i, ''), f); } } catch {} };
  roots.forEach(r => walk(r, 0)); lnkMap = map; urlMap = um; lnkAll = all; lnkOk = true; icoBad.clear();
  findDead();
}
/* martwe skroty (celu nie ma na dysku) znikaja z A-Z i szukania. Plikow nie ruszam; przy kazdej watpliwosci program zostaje */
const ICS = require('./iconsrc'), deadKey = a => a.appId + '\n' + a.n, liveApps = () => dead.size ? apps.filter(a => !dead.has(deadKey(a))) : apps;
let drives = null;
function fixedDrives() {
  if (drives) return drives; const sys = String(process.env.SystemDrive || 'C:').toLowerCase();
  try { const type = require('koffi').load('kernel32.dll').func('uint32_t __stdcall GetDriveTypeW(str16 root)'); return drives = [...'cdefghijklmnopqrstuvwxyz'].filter(l => type(l + ':\\') === 3).map(l => l + ':'); } catch { return drives = [sys]; }
}
const deadIo = () => ({ fixed: fixedDrives(), stat: fs.statSync, env: process.env });
function lnkInfo(f) {
  try { const l = shell.readShortcutLink(f), b = Buffer.alloc(24), fd = fs.openSync(f, 'r'); try { fs.readSync(fd, b, 0, 24, 0); } finally { fs.closeSync(fd); } return { target: l.target, args: l.args, advertised: ICS.advertised(b) }; } catch { return null; }
}
function findDead() {
  if (!WIN) return; const io = deadIo(), out = new Set();
  for (const a of apps) try { const links = (lnkAll.get(fold(a.n)) || []).filter(f => /\.lnk$/i.test(f)).map(lnkInfo); if (ICS.isDead(expandKF(a.appId), links, io)) out.add(deadKey(a)); } catch {}
  if (out.size !== dead.size) dlog('martwe skroty ukryte: ' + out.size); dead = out;
}
/* rejestr: lista "Odinstaluj programy" i ikona domyslnej przegladarki. Tylko odczyt, najwyzej raz na 10 minut */
let regJob = null, regAt = 0;
function regInfo() {
  if (!WIN) return Promise.resolve({ apps: [], browser: '' }); if (regJob && Date.now() - regAt < 600000) return regJob; regAt = Date.now();
  const cmd = [
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ErrorActionPreference='SilentlyContinue'",
    "$u='Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'",
    "$a=@(Get-ItemProperty ('HKLM:\\'+$u),('HKCU:\\'+$u),'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' | Where-Object { $_.DisplayName -and $_.DisplayIcon } | Select-Object DisplayName,DisplayIcon,InstallLocation)",
    "$p=(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice').ProgId",
    "$b=''; if($p){$b=(Get-ItemProperty ('Registry::HKEY_CLASSES_ROOT\\'+$p+'\\DefaultIcon')).'(default)'}",
    "@{apps=$a;browser=$b} | ConvertTo-Json -Compress -Depth 3"].join('; ');
  return regJob = new Promise(res => execFile('powershell.exe', ['-NoProfile', '-EncodedCommand', Buffer.from(cmd, 'utf16le').toString('base64')], { timeout: 30000, windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (e, out) => {
    try { const j = JSON.parse(out); res({ apps: [].concat(j.apps || []), browser: j.browser || '' }); } catch { regAt = 0; res({ apps: [], browser: '' }); }
  }));
}
/* plik ikony.txt: co nie ma wlasnej ikony i dlaczego, do wyslania autorowi. Nazwa uzytkownika w sciezkach jest zakryta */
let reportJob = null;
function iconReport() {
  return reportJob || (reportJob = (async () => {
    await (freshApps(0)); if (WIN) scanLnks(); const home = os.homedir(), rows = [], hidden = [];
    const where = a => { const l = (lnkAll.get(fold(a.n)) || [])[0]; return PKG.shortPath(l || expandKF(a.appId), home); };
    for (const a of apps) {
      if (dead.has(deadKey(a))) { const t = (lnkAll.get(fold(a.n)) || []).map(lnkInfo).find(x => x && x.target); hidden.push({ name: a.n, where: where(a), what: 'ukryty', why: 'brak ' + PKG.shortPath((t && t.target) || expandKF(a.appId), home) }); continue; }
      const it = { type: 'app', name: a.n, appId: a.appId }; let r;
      try { r = NAT ? { url: await NAT.icon(it), why: ['system nie ma ikony'] } : await winIcon(it, true); } catch (e) { r = { url: '', why: [String(e.message).slice(0, 80)] }; }
      if (!r.url || r.sub) rows.push({ name: a.n, where: where(a), what: r.url ? 'ikona zastepcza: ' + r.sub : 'znak zastepczy', why: r.why.join(', ') || 'brak zrodla' });
    }
    const f = path.join(DATA, 'ikony.txt'); fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(f, '\uFEFF' + ICS.report(require('./package.json').version, rows, hidden, apps.length, new Date().toLocaleString('sv'))); shell.showItemInFolder(f); return f;
  })().catch(e => { dlog('raport ikon: ' + e.message); return ''; }).finally(() => { reportJob = null; }));
}
/* Nowy program widac bez restartu. Windows sam zglasza zmiane w folderach menu Start i nowy pakiet ze Sklepu, wiec w spoczynku nic nie pracuje.
   Zapas, gdyby zgloszenie przepadlo: otwarcie panelu albo listy A-Z, gdy lista ma ponad 10 minut. */
let appsAt = 0, appsJob = null, menuT = null;
function freshApps(age = 600000) {
  if (appsJob || !appsAt || Date.now() - appsAt < age) return appsJob || Promise.resolve(false);
  const sig = () => apps.map(a => a.appId + '|' + a.n).sort().join('\n'), was = sig();
  return appsJob = loadApps().then(() => { if (sig() === was) return false; scanLnks(); recentsCache.t = 0; listSoon(); dlog('lista programow odswiezona: ' + apps.length); if (desk && !desk.isDestroyed()) desk.webContents.send('items'); return true; })
    .catch(e => { dlog('programy: ' + e.message); return false; }).finally(() => { appsAt = Date.now(); appsJob = null; });
}
// instalator zapisuje kilka skrotow naraz, stad chwila zwloki; menu Start dopisuje program z opoznieniem, wiec bez zmiany jest jeszcze jedna proba
function menuSoon(again = true) { clearTimeout(menuT); const me = menuT = setTimeout(async () => { if (appsJob) return menuSoon(again); if (!await freshApps(0) && again && menuT === me) menuT = setTimeout(() => menuSoon(false), 25000); }, 5000); }
function menuWatch() {
  if (!WIN) return; const at = (d, o, hit) => { try { fs.watch(d, o, (ev, n) => { if (ev === 'rename' && hit(String(n || ''))) menuSoon(); }).on('error', e => dlog('menu Start: ' + e.message)); } catch (e) { dlog('menu Start: ' + e.message); } };
  for (const r of [process.env.APPDATA, process.env.ProgramData]) if (r) at(path.join(r, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), { recursive: true }, n => /\.(lnk|url)$|^$/i.test(n) || !/\.\w{1,4}$/.test(n));
  if (process.env.LOCALAPPDATA) at(path.join(process.env.LOCALAPPDATA, 'Packages'), {}, () => true);
}
let recentsCache = { t: 0, v: [] };
// programy i ostatnio uzywane z poprzedniego uruchomienia: dock ma zawartosc od pierwszej klatki, a odswiezenie moze poczekac, az komputer skonczy wstawac
const LISTS = path.join(DATA, 'lists.json'); let listT = null, listLast = '', listsCached = false;
function listSoon() { clearTimeout(listT); listT = setTimeout(() => { if (!apps.length || restored) return; const t = JSON.stringify({ apps, rec: recentsCache.v }); if (t === listLast) return; listLast = t; try { fs.writeFileSync(LISTS + '.tmp', t); fs.renameSync(LISTS + '.tmp', LISTS); } catch {} }, 3000); }
function listLoad() { try { const j = JSON.parse(fs.readFileSync(LISTS, 'utf8')); if (Array.isArray(j.apps) && j.apps.length && j.apps.every(a => a && a.n && a.appId)) { apps = j.apps; recentsCache = { t: 0, v: Array.isArray(j.rec) ? j.rec : [] }; listsCached = true; } } catch {} }
async function recentApps() {
  if (Date.now() - recentsCache.t < 45000 && recentsCache.v.length) return recentsCache.v;
  let raw = []; try { raw = await sysReq('recents', 6000); } catch {}
  const byId = new Map(liveApps().map(a => [a.appId.toLowerCase(), a]));
  const byName = new Map(liveApps().map(a => [fold(a.n), a]));
  const out = new Map();
  const put = (it, t) => { const k = fold(it.name); const prev = out.get(k); if (!prev || t > prev.t) out.set(k, { ...it, t }); };
  for (const r of Array.isArray(raw) ? raw : []) {
    const n = r.n; let hit = byId.get(n.toLowerCase());
    if (!hit && /\.lnk$/i.test(n)) hit = byName.get(fold(path.basename(n).replace(/\.lnk$/i, '')));
    if (!hit && /\.exe$/i.test(n)) { const full = expandKF(n); hit = byName.get(fold(path.basename(full).replace(/\.exe$/i, ''))); }
    if (hit) put({ type: 'app', key: 'app:' + hit.appId, name: hit.n, appId: hit.appId, path: lnkMap.get(fold(hit.n)) || '' }, r.t);
  }
  for (const [k, u] of Object.entries(usage)) { if (!k.startsWith('app:')) continue; const a = apps.find(x => 'app:' + x.appId === k); if (a) put({ type: 'app', key: k, name: a.n, appId: a.appId, path: lnkMap.get(fold(a.n)) || '' }, u.t || 0); }
  const skip = /(migrator|updater|uninstall|installer|setup)|^(explorer|eksplorator|menedżer zadań|task manager|windows powershell|terminal windows|wiersz polecenia|ustawienia|settings|run|uruchom)/i;
  const v = [...out.values()].filter(x => !skip.test(x.name)).sort((a, b) => b.t - a.t).slice(0, 12);
  recentsCache = { t: Date.now(), v }; listSoon(); return v;
}
// Szybki dostep: miejsca gotowe (kazde da sie schowac) i foldery dodane przez uzytkownika. Kreator i ustawienia zmieniaja te sama liste.
function placeList() {
  const std = [
    NAT ? ['home', 'Folder domowy', 'Home folder', os.homedir(), 'pc'] : ['pc', 'Ten komputer', 'This PC', 'shell:MyComputerFolder', 'pc'], ['download', 'Pobrane', 'Downloads', DIRS.downloads, 'download'], ['doc', 'Dokumenty', 'Documents', DIRS.documents, 'doc'],
    ['image', 'Obrazy', 'Pictures', DIRS.pictures, 'image'], ['desktop', 'Pulpit', 'Desktop', DIRS.desktop, 'desktop'], ['trash', 'Kosz', 'Recycle Bin', NAT ? NAT.trash : 'shell:RecycleBinFolder', 'trash']
  ].map(([id, name, en, p, ic]) => ({ id, name, en, path: p, ic, on: !cfg.placesOff.includes(id), there: p.startsWith('shell:') || id === 'trash' || fs.existsSync(p) }));
  const own = cfg.places.filter(x => x && x.p).map(x => ({ id: '', name: String(x.n || path.basename(x.p)), path: String(x.p), ic: 'folder', on: true, there: fs.existsSync(String(x.p)) }));
  return [...std.slice(0, -1), ...own, std[std.length - 1]];
}
async function placeAdd(e) {
  const w = BrowserWindow.fromWebContents(e.sender), r = await dialog.showOpenDialog(w || undefined, { properties: ['openDirectory', 'multiSelections'] }); if (r.canceled) return;
  const add = r.filePaths.filter(p => !cfg.places.some(x => x.p === p)).map(p => ({ n: path.basename(p).replace(/^[^\p{L}\p{N}]+/u, '') || p, p })); if (add.length) setCfg({ places: [...cfg.places, ...add] });
}
async function homeData() {
  const places = placeList().filter(x => x.on && x.there).map(x => ({ type: 'dir', key: 'dir:' + x.path, name: x.name, path: x.path, ic: x.ic }));
  // pasek programow na pulpicie pyta co 8 s: bez tego pokazywal okna zamkniete od ostatniego otwarcia panelu
  if (W && W.list && Date.now() - winsAt > 1500) await refreshWins(true);
  const mine = ourPids();
  // lista z poprzedniego uruchomienia od razu; pulpit nie czeka przy starcie na skrypty systemu
  const rec = recentsCache.v.length ? recentsCache.v : deskShown || W && W.list ? await recentApps() : (recentApps(), []); if (Date.now() - recentsCache.t > 45000) recentApps();
  // Linux i macOS nie maja systemowej listy ostatnich programow: zanim cos sie uruchomi z SynDeska, pokazujemy popularne z zainstalowanych
  const known = NAT && !rec.length ? suggestShortcuts(apps, 8).map(s => apps.find(a => a.appId === s.icon.id)) : [], start = known.length > 3 ? known : NAT && !rec.length ? apps.slice(0, 8) : [];
  return { apps: rec.length ? rec : start.map(a => ({ type: 'app', key: 'app:' + a.appId, name: a.n, appId: a.appId })), places, wins: wins.filter(w => !mine.has(w.pid)).map(w => ({ type: 'win', key: 'win:' + w.h, name: w.title, sub: PB.basename(w.exe || '').replace(/\.(exe|app)$/i, ''), h: w.h, pid: w.pid, exe: w.exe, path: w.exe, aid: w.aid || '', cls: w.cls || '' })) };
}


let pkgMap = null, pkgJob = null, pkgAt = 0;
function loadPkgs() {
  return pkgJob = pkgJob || new Promise(res => execFile('powershell.exe', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-AppxPackage | Select-Object PackageFamilyName,InstallLocation | ConvertTo-Json -Compress'], { timeout: 30000, windowsHide: true, maxBuffer: 20 * 1024 * 1024 }, (e, out) => {
    const m = new Map(); try { let j = JSON.parse(out); if (!Array.isArray(j)) j = [j]; for (const p of j) if (p.PackageFamilyName && p.InstallLocation) m.set(p.PackageFamilyName.toLowerCase(), p.InstallLocation); } catch {} if (m.size || !pkgMap) pkgMap = m; pkgAt = Date.now(); pkgJob = null; res(); }));
}
// folder pakietu ma w nazwie wersje: po aktualizacji programu stara sciezka znika i liste trzeba wczytac od nowa
async function pkgDir(pfn) { const get = () => { const d = pkgMap && pkgMap.get(pfn); return d && fs.existsSync(d) ? d : ''; }; if (!get() && (!pkgMap || Date.now() - pkgAt > 60000)) await loadPkgs(); return get(); }

/* ---------- ikony programow Windows ----------
   Kolejne zrodla, az ktores da prawdziwa ikone. Domyslna ikona Windows liczy sie jak brak: nie zostaje na ekranie ani w pamieci, a powod trafia do okna.log. */
const imgUrl = img => { if (!img || img.isEmpty()) return ''; const z = img.getSize(); return (Math.max(z.width, z.height) > 96 ? img.resize({ width: 96, quality: 'best' }) : img).toDataURL(); };
let icoGen = null, icoGenSh = null;
// maly wzor ikony do porownan: te same ikony z powloki roznia sie czasem pojedynczymi pikselami (inny rozmiar zrodla, nowy proces), wiec rowny tekst PNG nie wystarcza
const mark16 = u => { const i = nativeImage.createFromDataURL(u); return i.isEmpty() ? null : i.resize({ width: 16, height: 16, quality: 'best' }).toBitmap(); };
// wzory domyslnych ikon: puste pliki, ktore na pewno wlasnej ikony nie maja
function blank(ext) { const f = path.join(DATA, 'wzor' + ext); if (!fs.existsSync(f)) { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(f, ''); } return f; }
async function generic() { return icoGen = icoGen || (async () => { const s = new Set(); for (const x of ['.exe', '.lnk', '.dll', '']) try { const u = imgUrl(await app.getFileIcon(blank(x), { size: 'large' })); if (u) s.add(u); } catch {} return s; })(); }
const shellAsk = async n => { const r = await sysReq('icon p ' + Buffer.from(n, 'utf8').toString('base64'), 8000); return r && r.png ? 'data:image/png;base64,' + r.png : ''; };
// czy to domyslna ikona powloki. again = program, ktory juz raz dostal domyslna: wzory pobierane od nowa, z tej samej chwili co sprawdzana ikona
async function shellPlain(u, ask, again) {
  const get = async old => { const l = old ? [...old] : []; for (const x of ['.exe', '']) { const g = await ask(blank(x)), m = g && mark16(g); if (m && !l.some(o => o.equals(m))) l.push(m); } if (!l.length) icoGenSh = null; return l.slice(-12); };
  icoGenSh = icoGenSh || get(); const m = mark16(u), hit = async () => (await icoGenSh || []).some(g => PKG.near(g, m)); if (!m || await hit()) return true; if (!again) return false; icoGenSh = get(await icoGenSh); return hit();
}
async function shellIcon(name, again) {
  const u = await shellAsk(name); return u && await shellPlain(u, shellAsk, again) ? 'domyslna' : u;
}
// ikona folderu (zasob 3) i zwyklego pliku (zasob 2) prosto z biblioteki ikon Windows, jedna na wszystkie; zapas to pytanie powloki o wlasny folder
let sysIco = {};
async function sysIcon(dir) {
  if (sysIco[dir]) return sysIco[dir]; const b = PE.iconOf(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'imageres.dll'), dir ? -3 : -2);
  return sysIco[dir] = (b && imgUrl(nativeImage.createFromBuffer(b))) || await shellAsk(dir ? DATA : blank(''));
}
async function winIcon(it, again) {
  let sub = ''; const why = [], ok = (n, u) => { const g = u === 'domyslna'; if (u && !g) return u; why.push(n + (g ? ': domyslna' : ': brak')); return ''; };
  const file = async (f, idx = 0) => { if (/\.ico$/i.test(f)) { let i = nativeImage.createFromPath(f); if (i.isEmpty()) { const b = icoPng(f); if (b) i = nativeImage.createFromBuffer(b); } return imgUrl(i); }
    // ikona wprost z pliku, bo getFileIcon czesci programow daje domyslna. Zasob sieciowy moglby zatrzymac program, wiec tam pyta Windows
    if (/\.(exe|dll|scr|cpl|icl)$|[\\/][^\\/.]+$/i.test(f) && !/^\\\\/.test(f)) { const b = PE.iconOf(f, idx), u = b ? imgUrl(nativeImage.createFromBuffer(b)) : ''; if (u) return u; if (idx) return ''; }
    const u = imgUrl(await app.getFileIcon(f, { size: 'large' })); return (await generic()).has(u) ? 'domyslna' : u; };
  const pack = async (aid, exe) => { const own = PKG.pkgOf(exe), pfn = aid ? aid.split('!')[0].toLowerCase() : own && own.pfn; if (!pfn) return ''; const dir = own && own.pfn === pfn && fs.existsSync(own.dir) ? own.dir : await pkgDir(pfn); for (const f of dir ? PKG.pkgLogo(dir, aid && aid.split('!')[1], exe) : []) { const u = imgUrl(nativeImage.createFromPath(f)); if (u) return u; } return ''; };
  const steps = async (p, plan) => { for (const x of plan) { const u = x.aid ? await pack(x.aid, '') || await shellIcon('shell:AppsFolder\\' + x.aid, again) : x.shell ? await shellIcon(p, again) : await file(x.file, x.idx); if (u && u !== 'domyslna') return u; } return 'domyslna'; };
  const link = p => { try { return shell.readShortcutLink(p); } catch { return null; } }, text = p => { try { return fs.readFileSync(p, 'latin1'); } catch { return ''; } };
  const any = async p => /\.lnk$/i.test(p) ? steps(p, PKG.lnkPlan(link(p), fs.existsSync)) : /\.url$/i.test(p) ? steps(p, PKG.urlPlan(text(p), fs.existsSync)) : file(p);
  const packed = s => /!/.test(s || '') && !/^[A-Za-z]:|^\{/.test(s), T = async (n, f) => { let u = ''; try { u = await f(); } catch (e) { why.push(n + ': ' + String(e.message).slice(0, 60)); return ''; } return ok(n, u); };
  // program z menu Start: pakiet, jego wlasny skrot, plik, na koncu to samo zrodlo, z ktorego ikony bierze menu Start.
  // Skrot jest szukany po nazwie, a nazwy sie powtarzaja ("User Manual", "ReadMe"), dlatego musi prowadzic do tego samego programu
  const start = async a => {
    if (packed(a.appId)) { const u = await T('pakiet', () => pack(a.appId, '')); if (u) return u; }
    const full = expandKF(a.appId || ''), all = lnkAll.get(fold(a.name || '')) || [], isL = x => /\.(lnk|url)$/i.test(x), cnt = new Set(all.map(x => (/\.lnk$/i.test(x) && (link(x) || {}).target || x).toLowerCase())).size, abs = /^[A-Za-z]:\\/.test(full), viaL = [...new Set([...all, a.path && isL(a.path) ? a.path : ''])].filter(x => x && (/\.lnk$/i.test(x) ? PKG.lnkFits(link(x), full, cnt) : PKG.urlFits(text(x), full, cnt)));
    // dokument albo narzedzie .msc: getFileIcon zna tylko ikone typu pliku, wiec najpierw menu Start
    if (abs && !/\.exe$/i.test(full) && !viaL.length) { const u = await T('menu Start', () => shellIcon('shell:AppsFolder\\' + a.appId, again)); if (u) return u; }
    const p = [...new Set([...viaL, abs && fs.existsSync(full) ? full : '', a.path && !isL(a.path) && !a.path.startsWith('shell:') ? a.path : ''])].filter(Boolean); if (abs && !fs.existsSync(full)) why.push('pliku programu nie ma');
    for (const x of p) { const u = await T(isL(x) ? 'skrot' : 'plik', () => any(x)); if (u) return u; }
    if (a.appId) { const u = await T('menu Start', () => shellIcon('shell:AppsFolder\\' + a.appId, again)); if (u) return u; }
    // zapas: lista "Odinstaluj programy", pliki obok programu, a dla adresow ikona domyslnej przegladarki
    const reg = await regInfo(), targets = [...new Set([abs ? full : '', ...p.filter(x => /\.lnk$/i.test(x)).map(x => ICS.envOf((link(x) || {}).target, process.env))])].filter(x => /^[a-z]:\\/i.test(x));
    const extra = [...ICS.uninstallRefs(reg.apps, a.name, targets, process.env).map(r => ({ ...r, by: 'lista odinstalowywania' })), ...targets.flatMap(t => ICS.folderRefs(t, a.name, d => fs.readdirSync(d))).map(r => ({ ...r, by: 'plik obok programu' }))];
    const web = ICS.webUrl(a.appId) || p.some(x => /\.url$/i.test(x) && ICS.webUrl((/^URL=(.+)$/mi.exec(text(x)) || [])[1])), br = web && ICS.iconRef(reg.browser, process.env); if (br) extra.unshift({ ...br, by: 'przegladarka' });
    for (const x of extra.slice(0, 8)) { if (!fs.existsSync(x.file)) continue; const u = await T(x.by, () => file(x.file, x.idx)); if (u) { sub = x.by; return u; } }
    return '';
  };
  if (it.type === 'app') { const url = await start(it); return { url, why, sub }; }
  if (it.type === 'win') {
    const n = fold(PB.basename(it.exe || '').replace(/\.exe$/i, '')), byN = q => q && apps.find(x => fold(x.n) === q), a = (it.aid && apps.find(x => x.appId.toLowerCase() === it.aid.toLowerCase())) || (it.exe && apps.find(x => expandKF(x.appId).toLowerCase() === it.exe.toLowerCase())) || byN(n) || (!it.exe && byN(fold(it.title || it.name || '')));
    let u = ''; if (it.aid || PKG.pkgOf(it.exe)) u = await T('pakiet', () => pack(it.aid, it.exe));
    if (!u && it.exe) u = await T('plik exe', () => file(it.exe)); else if (!it.exe) why.push('sciezka exe nieznana (system albo administrator)');
    if (!u && it.aid) u = await T('menu Start', () => shellIcon('shell:AppsFolder\\' + it.aid, again));
    if (!u && a) u = await start({ name: a.n, appId: a.appId });
    if (!u && it.h) u = await T('okno', async () => { const r = await sysReq('icon w ' + Number(it.h), 6000), u = r && r.png ? 'data:image/png;base64,' + r.png : ''; return u && await shellPlain(u, shellAsk, again) ? 'domyslna' : u; });
    return { url: u, why };
  }
  const p = it.path; if (!p || p.startsWith('shell:')) return { url: '', why, skip: true };
  // getFileIcon pyta o typ pliku, a folder i plik bez rozszerzenia typu nie maja: wychodzil z tego dysk albo biala kartka
  if (WIN && (it.type === 'dir' || !path.extname(p))) { const u = await sysIcon(it.type === 'dir'); if (u) return { url: u, why, skip: true }; }
  if (/\.(lnk|url|exe|ico)$/i.test(p)) { const u = await T('plik', () => any(p)); if (u) return { url: u, why }; }
  return { url: imgUrl(await app.getFileIcon(p, { size: 'large' })), why, skip: true };   // zwykly plik: ikona typu pliku jest wlasciwa
}
function iconLog(it, why) {
  if (it.type !== 'win' && it.type !== 'app') return; const h = os.homedir(), id = PKG.shortPath(it.aid || it.appId, h);
  winWrite(`ikona domyslna | ${it.type === 'win' ? 'okno ' + (PB.basename(it.exe || '') || it.cls || '?') : 'program ' + PKG.shortPath(it.name, h)} | ${PKG.shortPath(it.exe || it.path, h) || 'bez sciezki'}${id ? ' | id=' + id : ''} | ${why.join(', ') || 'brak zrodla'}`);
}
const icoCache = new Map(), icoBad = new Map(), icoJob = new Map(), icoSaid = new Set();
async function iconFor(it) {
  if (!it || typeof it !== 'object') return ''; const key = [it.type, it.aid || it.appId || it.path || it.key, it.exe || ''].join('|'); if (icoCache.has(key)) return icoCache.get(key);
  const bad = icoBad.get(key); if (bad && Date.now() - bad.t < PKG.retryIn(bad.n)) return ''; if (icoJob.has(key)) return icoJob.get(key);
  const job = (async () => {
    let r = { url: '', why: [] }; try { r = NAT && (it.type === 'app' || it.type === 'win') ? { url: await NAT.icon(it), why: ['system nie ma ikony'] } : await winIcon(it, !!bad); } catch (e) { r.why.push(String(e.message).slice(0, 80)); }
    if (r.url) { icoCache.set(key, r.url); if (bad && bad.n > 3) winWrite('ikona znaleziona po ' + bad.n + ' probach | ' + (PB.basename(it.exe || '') || PKG.shortPath(it.name, os.homedir()))); icoBad.delete(key); }
    else { const n = (bad ? bad.n : 0) + 1; icoBad.set(key, { n, t: Date.now() }); if (n > 2 && !r.skip && !icoSaid.has(key) && (NAT || lnkOk)) { icoSaid.add(key); iconLog(it, r.why); } }
    return r.url || '';
  })().finally(() => icoJob.delete(key)); icoJob.set(key, job); return job;
}

/* ---------- demon systemowy ---------- */
let sysProc = null, sysBuf = '', sysSeq = 0; const sysWait = new Map();
function startSysd() {
  if (sysProc || NAT) return;
  sysProc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', PS('sysd.ps1'), '-ParentPid', String(process.pid)], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  const me = sysProc; sysProc.stdin.on('error', () => {}); sysProc.on('error', e => dlog('sysd: ' + e.message)); sysProc.stdout.setEncoding('utf8');
  sysProc.stdout.on('data', d => {
    sysBuf += d; let i;
    while ((i = sysBuf.indexOf('\n')) >= 0) {
      const line = sysBuf.slice(0, i).replace(/^\uFEFF/, '').trim(); sysBuf = sysBuf.slice(i + 1);
      const t = line.indexOf('\t'); if (t < 0) continue;
      const w = sysWait.get(line.slice(0, t)); if (!w) continue; sysWait.delete(line.slice(0, t));
      try { w.res(JSON.parse(line.slice(t + 1))); } catch { w.res(null); }
    }
  });
  sysProc.on('exit', () => { if (sysProc !== me) return; sysProc = null; sysBuf = ''; for (const w of sysWait.values()) w.res(null); sysWait.clear(); });
}
function stopSysd() { if (sysProc) { try { sysProc.kill(); } catch {} sysProc = null; } }
let sysUsed = 0, sysIdleT = null, lastStatus = null;
function sysLocal(cmd) {
  if (!W || !W.list) return undefined; const [c, a] = cmd.split(' ');
  if (c === 'wins') return W.list.list(); if (c === 'close') { W.list.close(a); return { ok: true }; }
  if (c === 'guard') return { down: !!((W.aks(1) | W.aks(2) | W.aks(4)) & 0x8000), full: fgIsFull() };
  if (c === 'winkey') { const k = a.toUpperCase().charCodeAt(0); W.key(0x5B, 0, 0, 0); W.key(k, 0, 0, 0); W.key(k, 0, 2, 0); W.key(0x5B, 0, 2, 0); return { ok: true }; }
  if (c === 'recents') return W.list.recents();
  if (c === 'claude') return W.list.cpuOf('claude.exe');
}
// skrypt systemowy (glosnosc, Wi-Fi, jasnosc) startuje, gdy jest potrzebny, i konczy sie po bezczynnosci
function sysIdle() { clearTimeout(sysIdleT); sysIdleT = setTimeout(() => { if (sysProc && !sysWait.size) { dlog('sysd: bezczynny, koniec'); stopSysd(); } }, lite() ? 180000 : 900000); }
async function sysStatus() {
  const cold = !NAT && !sysProc, r = sysReq('status', cold ? 12000 : 4000).then(v => { if (v) lastStatus = v; return v; });
  if (cold && lastStatus) { r.then(v => { if (v && topOpen && top && !top.isDestroyed()) top.webContents.send('panel', 'sys'); }); return lastStatus; } return r;
}
function sysReq(cmd, timeout = 5000) {
  if (NAT) return Promise.race([NAT.req(cmd).catch(e => { dlog('system ' + cmd.split(' ')[0] + ': ' + e.message); return null; }), new Promise(r => setTimeout(() => r(null), Math.max(timeout, 2500)))]);
  try { const v = sysLocal(cmd); if (v !== undefined) return Promise.resolve(v); } catch (e) { dlog('okna: ' + e.message); W.list = null; }
  if (!sysProc) timeout = Math.max(timeout, 12000); startSysd(); sysIdle();
  return new Promise(res => {
    const id = String(++sysSeq), t0 = Date.now(), name = cmd.split(' ')[0];
    const to = setTimeout(() => { sysWait.delete(id); dlog('sysd timeout ' + name); res(null); }, timeout);
    sysWait.set(id, { res: v => { clearTimeout(to); const dt = Date.now() - t0; if (dt > 400 && name !== 'wins') dlog(`sysd ${name} ${dt}ms`); res(v); } });
    try { sysProc.stdin.write(id + '\t' + cmd + '\n'); } catch { clearTimeout(to); res(null); }
  });
}

/* ---------- Claude: czy pracuje i ile dzis zuzyl ---------- */
const CLAUDE_DIR = path.join(os.homedir(), '.claude', 'projects');
let claudeSt = { working: false, running: false, msgs: 0, tokens: 0, lastMs: 0 }, cpuPrev = null;
const tokCache = new Map();
function scanClaudeFiles() {
  const day0 = new Date(); day0.setHours(0, 0, 0, 0);
  let newest = 0, msgs = 0, tokens = 0;
  try {
    for (const dir of fs.readdirSync(CLAUDE_DIR)) {
      const dp = path.join(CLAUDE_DIR, dir); let files; try { files = fs.readdirSync(dp); } catch { continue; }
      for (const f of files) {
        if (!f.endsWith('.jsonl')) continue; const fp = path.join(dp, f); let st; try { st = fs.statSync(fp); } catch { continue; }
        if (st.mtimeMs > newest) newest = st.mtimeMs;
        if (st.mtimeMs < day0.getTime() || st.size > 40e6) continue;
        let c = tokCache.get(fp);
        if (!c) { c = { off: 0, msgs: 0, tokens: 0, tail: '' }; tokCache.set(fp, c); }
        if (st.size > c.off) {
          try {
            const fd = fs.openSync(fp, 'r'); const len = st.size - c.off; const buf = Buffer.alloc(len);
            fs.readSync(fd, buf, 0, len, c.off); fs.closeSync(fd); c.off = st.size;
            const lines = (c.tail + buf.toString('utf8')).split('\n'); c.tail = lines.pop();
            for (const line of lines) {
              if (!line.includes('"usage"')) continue;
              try { const j = JSON.parse(line); if (j.timestamp && new Date(j.timestamp) < day0) continue; const u = j.message && j.message.usage; if (u) { c.msgs++; c.tokens += (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0); } } catch {}
            }
          } catch {}
        }
        msgs += c.msgs; tokens += c.tokens;
      }
    }
  } catch {}
  return { newest, msgs, tokens };
}
async function pollClaude(now) {
  if (!cfg.enabled || sleepy || !hasClaude()) return; if (now !== true && !panelOpen && !topOpen && (covered || !hasW('claude'))) return;
  const f = scanClaudeFiles();
  const c = await sysReq('claude', 3000); let busy = false;
  if (c && typeof c.cpu === 'number') { const now = Date.now(); if (cpuPrev) busy = (c.cpu - cpuPrev.cpu) / ((now - cpuPrev.t) / 1000) > 0.22; cpuPrev = { cpu: c.cpu, t: now }; }
  const next = { working: busy || Date.now() - f.newest < 25000, running: !!(c && c.n > 0), msgs: f.msgs, tokens: f.tokens, lastMs: f.newest };
  const changed = JSON.stringify(next) !== JSON.stringify(claudeSt); claudeSt = next;
  if (changed) for (const w of [panel, desk, top]) if (w && !w.isDestroyed()) w.webContents.send('claude', claudeSt);
}

/* ---------- powiadomienia Windows (baza wpndatabase.db) ----------
   Dlaczego baza, a nie UserNotificationListener: to API wymaga zdolnosci userNotificationListener w manifescie paczki (tozsamosc MSIX), ktorej SynDesk nie ma.
   Czytamy chwilowa kopie, oryginalu nie otwieramy do zapisu. Tytulow i tresci nie wolno logowac ani zapisywac. */
const toastDb = new NT.ToastDb(path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Windows', 'Notifications', 'wpndatabase.db'), path.join(DATA, 'ntf-tmp'));
const fresh = new NT.Fresh(), SEEN_APPS = path.join(DATA, 'notify-apps.json');
let seenApps = null, ntAccess = '', ntRetry = 0;
const ntItem = it => { const hit = apps.find(x => x.appId.toLowerCase() === it.aid.toLowerCase()); return { ...it, app: hit ? hit.n : NT.appName(it.aid), appId: hit ? hit.appId : '' }; };
function noteApps(items) {   // same nazwy programow, do listy w ustawieniach
  if (!seenApps) try { seenApps = JSON.parse(fs.readFileSync(SEEN_APPS, 'utf8')) || {}; } catch { seenApps = {}; }
  let ch = false; for (const it of items) { const k = NT.appKey(it.aid); if (k && seenApps[k] !== it.app) { seenApps[k] = it.app; ch = true; } }
  if (ch) try { seenApps = Object.fromEntries(Object.entries(seenApps).slice(-80)); fs.writeFileSync(SEEN_APPS, JSON.stringify(seenApps)); } catch {}
}
async function readToasts() {
  if (!CAPS.toasts) return null;
  try { const r = NT.toItems(await toastDb.read()).map(ntItem); if (ntAccess !== 'ok') { ntAccess = 'ok'; dlog('powiadomienia: dostep ok'); } noteApps(r); return r; }
  catch (e) { const c = 'blad ' + (e.code || e.name || '') + (e.errcode ? ' ' + e.errcode : ''); if (ntAccess !== c) { ntAccess = c; dlog('powiadomienia: ' + c); } return null; }
}
async function readNotifs() {
  if (!CAPS.toasts) return [];
  const r = await readToasts(); if (!r) return [{ app: 'SynDesk', title: tl('Nie mogę odczytać powiadomień', 'Cannot read notifications'), body: '', t: Date.now(), err: true }];
  return r.filter(i => i.t > (cfg.notifClear || 0) && !NT.isHidden(cfg.notifHidden || [], i)).slice(0, 10).map(i => cfg.notify.hideText ? NT.redact(i) : i);
}
function notifClear() { cfg.notifClear = Date.now(); cfg.notifHidden = []; saveCfg(); isl.filter(() => false); isleSend(); }

/* ---------- wyspa u gory ekranu: bateria, powiadomienia, wlasne komunikaty ---------- */
const ISLE_W = 440, ISLE_H = 460, isl = new NT.Island();
let isle = null, isleReady = false, isleRect = null, isleKey = '', isleMode = 'hidden', isleHide = null, isleOver = false, isleFull = false, isleDesk = true, isleChk = 0, isleBusy = null;
const isleOn = () => cfg.enabled && cfg.notify.on && cfg.setupDone && !restored;
const isleBounds = () => { const b = deskBounds(); return { x: b.x + Math.round((b.width - Math.round(ISLE_W * uiZ())) / 2), y: topY(), width: Math.round(ISLE_W * uiZ()), height: Math.min(Math.round(ISLE_H * uiZ()), b.height) }; };
function createIsle() {
  if (isle && !isle.isDestroyed()) return;
  const b = deskBounds(), r = isleBounds(); isleReady = false; isleRect = null; isleOver = false;
  // focusable:false + showInactive: wyspa nigdy nie dostaje klawiatury; dopoki kursor nie stoi na karcie, klikniecia leca do programu pod spodem
  const w = isle = new BrowserWindow({ ...r, ...MACWIN, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, thickFrame: false, focusable: false,
    skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, alwaysOnTop: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false } });
  const hw = hwndOf(w); w.setAlwaysOnTop(true, 'screen-saver'); allSpaces(w); w.setIgnoreMouseEvents(true); w.setMenu(null); subclassDesk(hw);
  // bez watch(): komunikaty z tego okna nie ida do logu, bo moglyby zawierac tresc powiadomienia
  w.webContents.on('render-process-gone', (_e, d) => { dlog('wyspa gone: ' + d.reason); try { w.destroy(); } catch {} });
  w.on('closed', () => { subbed.delete(hw); if (isle === w) { isle = null; isleReady = false; isleKey = ''; isleMode = 'hidden'; } });
  w.loadFile(path.join(__dirname, 'isle.html'), { query: { sw: String(b.width), sh: String(b.height), ox: String(r.x), oy: String(r.y) } });
}
function isleMouse(v) { if (v === isleOver || !isle || isle.isDestroyed()) return; isleOver = v; isle.setIgnoreMouseEvents(!v); }
let isleN = -1;
function isleSend() {
  const n = isleOn() ? isl.unread : 0; if (n !== isleN && top && !top.isDestroyed()) { isleN = n; top.webContents.send('isle:count', n); }
  const v = isl.view(), hidden = v.mode === 'hidden';
  if (hidden || v.mode === 'pill') isleMouse(false);
  if (!isle || isle.isDestroyed()) { if (hidden) return; createIsle(); }
  if (!isleReady) return;   // okno samo poprosi o stan, gdy sie wczyta
  const h = cfg.notify.hideText, out = { ...v, card: h ? NT.redact(v.card) : v.card, list: h ? v.list.map(NT.redact) : v.list, top: v.top.map(i => ({ kind: i.kind, key: i.key, app: i.app, appId: i.appId, pct: i.pct, critical: i.critical })) };
  const k = JSON.stringify(out); if (k === isleKey) return; const was = isleMode === 'hidden'; isleKey = k; isleMode = v.mode;
  clearTimeout(isleHide);
  if (hidden) { isle.webContents.send('isle', out); isleRect = null; isleHide = setTimeout(() => { if (isle && !isle.isDestroyed() && isl.mode === 'hidden') isle.hide(); }, isleFull ? 0 : 420); return; }
  if (was) { isle.setBounds(isleBounds()); glassTo(isle); }
  if (!isle.isVisible()) { isle.showInactive(); isle.setAlwaysOnTop(true, 'screen-saver'); }
  isle.webContents.send('isle', out);
}
// gra i pelny ekran: stan okna na wierzchu + odpowiedz Windows (3 = gra Direct3D, 4 = tryb prezentacji)
function isleCheck() {
  return isleBusy || (isleBusy = (async () => {
    isleChk = Date.now();
    if (W) { let q = 0; if (W.quns) { const b = Buffer.alloc(4); if (W.quns(b) === 0) q = b.readInt32LE(0); } const f = q === 3 || q === 4 || fgIsFull(); if (f !== isleFull) dlog('wyspa: pelny ekran ' + f + ' q=' + q); isleFull = f; isleDesk = fgIsDesk(); }
    else { const g = await sysReq('guard', 800); isleFull = !!(g && g.full); isleDesk = !(g && g.desk === false); }
  })().catch(e => dlog('wyspa stan ' + e.message)).finally(() => { isleBusy = null; }));
}
function isleEnv() { const idle = sleepy && sleepWhy === 'idle'; isl.env(!isleOn() || topOpen || isleFull || gate.up || (sleepy && !idle), idle); isleSend(); }
async function islePush(items) { if (!isleOn() || !items.length) return; await isleCheck(); isleEnv(); isl.secs = cfg.notify.secs; isl.push(items); isleSend(); }
function isleTick() {
  if (!isl.active || !isleOn()) return;
  if (Date.now() - isleChk > (isl.mode === 'hidden' ? 1000 : 400)) isleCheck().then(isleEnv);
  if (isl.mode === 'hidden') { isl.tick(false, isleDesk); if (isl.mode !== 'hidden') isleSend(); return; }
  let over = false;
  if (isle && !isle.isDestroyed() && isleReady && isleRect) { const p = screen.getCursorScreenPoint(), b = isle.getBounds(); over = inRect(p, { x: b.x + isleRect.x, y: b.y + isleRect.y, width: isleRect.width, height: isleRect.height }); }
  isleMouse(over && (isl.mode === 'card' || isl.mode === 'list'));
  if (W && isl.mode === 'list') { const hit = W.aks(1) & 0x8001; if (hit && !over) isl.close(); }   // klik obok zamyka historie
  isl.tick(over, isleDesk); isleSend();
}
/* ---------- bateria: osobne okno ostrzezenia, niezalezne od wyspy ---------- */
// Karta wyspy znikala po kilku sekundach i milczala nad pelnym ekranem. Ostrzezenie o baterii wisi, az ktos kliknie OK albo podlaczy ladowarke.
const BATT_FILE = path.join(DATA, 'battery.json'); let battery = new NT.Battery([]), battBusy = false;
const BATT_SIM = process.env.SYNDESK_BATTERY;   // tylko proby: "15", "5,charging", "none" albo plik z taka linia
const battOn = () => cfg.enabled && cfg.notify.battery && cfg.setupDone && !restored;
const BW = { low: [520, 132], crit: [560, 250] };
let bw = null, bwReady = false, bwWarn = null, bwTop = null;
function battSave() { try { fs.writeFileSync(BATT_FILE, JSON.stringify({ fired: [...battery.fired], open: bwWarn && !bwWarn.test ? { level: bwWarn.level, critical: bwWarn.critical } : null })); } catch {} }
function battBounds(critical) {
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), b = d.bounds, z = FIT.uiScale(b.width, b.height), [w, h] = (critical ? BW.crit : BW.low).map(v => Math.round(v * z));
  return { b, x: b.x + Math.round((b.width - w) / 2), y: critical ? b.y + Math.round((b.height - h) / 2) : Math.max(b.y, d.workArea.y) + Math.round(64 * z), width: w, height: h };
}
function battRaise() { if (bw && !bw.isDestroyed() && bw.isVisible()) { bw.setAlwaysOnTop(true, 'screen-saver'); bw.moveTop(); } }
function battSend() { if (bw && !bw.isDestroyed() && bwReady && bwWarn) bw.webContents.send('battwarn', { pct: bwWarn.pct, mins: bwWarn.mins, critical: bwWarn.critical, lite: lite() }); }
function battShow(warn) {
  battClose(); bwWarn = warn;
  const { b, ...r } = battBounds(warn.critical);
  // focusable:false + showInactive: gra albo dokument dalej ma klawiature
  const w = bw = new BrowserWindow({ ...r, ...MACWIN, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, thickFrame: false, focusable: false,
    skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, alwaysOnTop: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false } });
  const hw = hwndOf(w); w.setAlwaysOnTop(true, 'screen-saver'); w.setMenu(null); subclassDesk(hw);
  if (PLAT === 'darwin') try { w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); } catch (e) { dlog('przestrzenie: ' + e.message); }
  w.webContents.on('render-process-gone', () => { try { w.destroy(); } catch {} });
  w.on('closed', () => { subbed.delete(hw); if (bw === w) { bw = null; bwReady = false; } });
  w.loadFile(path.join(__dirname, 'battwarn.html'), { query: { sw: String(b.width), sh: String(b.height) } });
  bwTop = setInterval(battRaise, 2000);
  if (warn.critical) shell.beep();   // gra na wylacznosc zaslania kazde okno, dzwiek dochodzi i tak
}
function battClose() {
  clearInterval(bwTop); bwTop = null; bwWarn = null; bwReady = false;
  const w = bw; bw = null; if (w && !w.isDestroyed()) w.destroy();
}
async function readBattery() {
  if (BATT_SIM !== undefined) { let v = BATT_SIM; try { v = fs.readFileSync(BATT_SIM, 'utf8'); } catch {} return NT.parseSim(v); }
  if (W) { const b = Buffer.alloc(12); if (!W.power(b)) return null; const ac = b[0], fl = b[1], pct = b[2], s = b.readUInt32LE(4); if (ac > 1) return null; return { has: !(fl & 128), charging: ac === 1, pct: pct > 100 ? -1 : pct, mins: s === 0xffffffff ? 0 : Math.round(s / 60) }; }
  const s = await sysReq('status', 4000); return s && s.batt !== undefined ? { has: !!s.hasBatt, charging: !!s.charging, pct: s.batt, mins: s.mins > 0 ? Math.round(s.mins / 60) : 0 } : null;
}
// oszczedzanie energii: Windows przez prog w planie zasilania (saver.js), Linux przez power-profiles-daemon (plat-linux.js)
let saver = null;
function saverStart() {
  if (!WIN) return;
  try { const api = process.env.SYNDESK_SAVER !== undefined ? simApi(process.env.SYNDESK_SAVER) : W ? winApi(W.koffi, +os.release().split('.')[2] || 0) : null; if (api) { saver = new Saver({ api, file: path.join(DATA, 'energy.json'), log: dlog }); saver.begin(); setInterval(saverTick, 20000); } } catch (e) { saver = null; dlog('oszczedzanie: ' + e.message); }
}
function saverTick() { if (saver && !restored) try { saver.tick(); } catch (e) { dlog('oszczedzanie: ' + e.message); } }
function withSaver(s) { if (!s || !saver) return s; try { return { ...s, saver: saver.view() }; } catch (e) { dlog('oszczedzanie: ' + e.message); return s; } }
function saverSet(on) { if (!saver) return NAT ? sysReq('saver ' + (on ? 'on' : 'off'), 8000) : { ok: false }; try { return saver.set(on); } catch (e) { dlog('oszczedzanie: ' + e.message); return { ok: false }; } }
async function pollBattery() {
  // bezczynnosc (film bez ruszania mysza) nie wylacza ostrzezen; blokada i uspienie na Linuksie i macOS tak
  if (battBusy || !battOn() || (!W && sleepy && sleepWhy !== 'idle')) return; battBusy = true;
  try {
    const s = await readBattery(); if (!s || !battOn()) return;
    const before = [...battery.fired].join(), r = battery.update(s, cfg.notify.levels);
    if (r && r.alert) { dlog('bateria: prog ' + r.alert); battShow({ level: r.alert, critical: r.critical, pct: s.pct, mins: s.mins }); }
    else if (bwWarn && !bwWarn.test) {
      if (s.has && s.charging) { battClose(); if (isleOn()) { await isleCheck(); isleEnv(); isl.charger(s.pct); isleSend(); } }
      else if (s.has && s.pct >= 0 && s.pct <= 100) { if (s.pct > bwWarn.level + 5) battClose(); else { Object.assign(bwWarn, { pct: s.pct, mins: s.mins }); if (!bw) battShow(bwWarn); else battSend(); } }
    }
    if (r || before !== [...battery.fired].join() || (!bwWarn && battOpen)) battSave();
    // otwarte przy zamknieciu programu: wraca, dopoki nikt nie kliknal
    if (battOpen) { const o = battOpen; battOpen = null; if (!bwWarn && s.has && !s.charging && s.pct >= 0 && s.pct <= o.level + 5) { battShow({ ...o, pct: s.pct, mins: s.mins }); battSave(); } }
  } catch (e) { dlog('bateria ' + e.message); } finally { battBusy = false; }
}
let battOpen = null;
function battSync() {
  if (!cfg.notify.battery) { battery = new NT.Battery([]); battOpen = null; battClose(); }
  else if (!battOn()) { if (bwWarn && !bwWarn.test) battOpen = { level: bwWarn.level, critical: bwWarn.critical }; battClose(); }
  else pollBattery();
}
function battIpc() {
  const mine = e => bw && !bw.isDestroyed() && e.sender === bw.webContents;
  ipcMain.on('battwarn:ready', e => { if (!mine(e)) return; bwReady = true; battSend(); bw.showInactive(); battRaise(); });
  ipcMain.on('battwarn:ok', e => { if (!mine(e)) return; const test = bwWarn && bwWarn.test; battClose(); if (!test) battSave(); });
}
/* powiadomienia programow: co 2 s sprawdzamy tylko, czy baza sie zmienila */
let ntBusy = false;
async function pollToasts() {
  if (!CAPS.toasts || ntBusy || sleepy || !isleOn() || !cfg.notify.windows || Date.now() < ntRetry) return; ntBusy = true;
  try {
    const r = await readToasts(); if (!r) { ntRetry = Date.now() + 60000; return; }
    const n = fresh.take(r).filter(i => NT.allowed(cfg.notify, i.aid) && i.t > (cfg.notifClear || 0) && !NT.isHidden(cfg.notifHidden || [], i));
    if (cfg.notify.windows && n.length) await islePush(n);
  } catch (e) { dlog('powiadomienia: blad ' + (e.code || e.name)); } finally { ntBusy = false; }
}
function notifyChanged(old) {
  const n = cfg.notify; if (!n.windows || !n.on || !old.windows || !old.on) { fresh.reset(); ntRetry = 0; }
  isl.filter(i => n.on && (i.kind !== 'toast' || (n.windows && NT.allowed(n, i.aid))));
  isleEnv(); battSync();
}
/* nowsza wersja na GitHubie: przy starcie i raz na dobe (godzinny zegar, bo po uspieniu dlugie zegary sie spozniaja) */
let upd = null, updAt = 0;
async function updateTick(force) {
  if (cfg.updateCheck === false) { upd = null; return; }
  if (!force && Date.now() - updAt < 24 * 3600e3) return; updAt = Date.now();
  const r = await require('./update').check(require('./package.json').version); if (r === undefined) return; upd = r;
  if (settings && !settings.isDestroyed()) settings.webContents.send('panel', 'update');
  // o kazdej wersji wyspa mowi raz; w Ustawieniach linia zostaje do aktualizacji
  if (!r || cfg.updateSeen === r.version || !isleOn()) return;
  await islePush([{ kind: 'self', key: 'update' + r.version, app: 'SynDesk', url: r.url, title: tl('Jest nowa wersja SynDesk ', 'SynDesk update available: ') + r.version, body: tl('Kliknij, żeby otworzyć stronę z pobraniem.', 'Click to open the download page.'), t: Date.now() }]);
  cfg.updateSeen = r.version; saveCfg();
}
const openRelease = () => { if (upd) shell.openExternal(upd.url).catch(e => dlog('strona wydania: ' + e.message)); };
function isleStart() {
  setTimeout(() => updateTick(true), 8000); setInterval(updateTick, 3600e3);
  saverStart();
  try { const j = JSON.parse(fs.readFileSync(BATT_FILE, 'utf8')); battery = new NT.Battery(j.fired); battOpen = j.open && j.open.level ? j.open : null; } catch {}
  const it = () => { isleTick(); setTimeout(it, !isl.active ? 700 : isl.mode === 'hidden' ? 300 : 60); }; it(); setInterval(pollToasts, 3000); setInterval(pollBattery, BATT_SIM !== undefined ? 500 : W ? 20000 : 60000); setTimeout(pollBattery, BATT_SIM !== undefined ? 1500 : 8000);
  for (const ev of ['on-ac', 'on-battery']) powerMonitor.on(ev, () => { pollBattery(); setTimeout(() => { pollBattery(); saverTick(); }, 1500); });
}
function isleIpc() {
  const mine = e => isle && !isle.isDestroyed() && e.sender === isle.webContents;
  ipcMain.on('isle:ready', e => { if (!mine(e)) return; isleReady = true; isleKey = ''; isleMode = 'hidden'; isleSend(); });
  ipcMain.on('isle:rect', (e, r) => { if (mine(e) && r && ['x', 'y', 'width', 'height'].every(k => Number.isFinite(r[k]))) isleRect = r; });
  ipcMain.on('isle:do', (e, a, k) => { if (!mine(e)) return;
    if (a === 'open') isl.open(); else if (a === 'close') isl.close(); else if (a === 'clear') { notifClear(); return; }
    else if (a === 'settings') { isl.close(); openSettings('notify'); }
    else if (a === 'go') { const it = isl.hist.find(i => i.key === k); if (!it) return; isl.close(); isl.drop(k); if (it.url) openRelease(); else if (it.kind === 'batt') openPane('ms-settings:powersleep'); else if (it.appId) launchApp(it.appId); }
    isleSend(); });
  ipcMain.handle('update:info', () => ({ current: require('./package.json').version, next: upd ? upd.version : '' }));
  ipcMain.handle('update:open', () => openRelease());
  ipcMain.on('isle:seen', () => { isl.seen(); isleSend(); });
  ipcMain.handle('isle:count', () => isleOn() ? isl.unread : 0);
  ipcMain.handle('notify:info', async () => { const r = await readToasts(), n = seenApps || {}, keys = [...new Set([...Object.keys(n), ...Object.keys(cfg.notify.apps)])];
    return { ok: !!r, apps: keys.map(k => ({ key: k, name: n[k] || NT.appName(k), on: NT.allowed(cfg.notify, k) })).sort((a, b) => a.name.localeCompare(b.name, 'pl')) }; });
  ipcMain.handle('notify:test', (_e, what) => { const t = Date.now(); if (what === 'batt' || what === 'batt5') { const crit = what === 'batt5'; return battShow({ level: crit ? 5 : 15, critical: crit, pct: crit ? 5 : 15, mins: crit ? 8 : 25, test: true }); } return islePush([{ kind: 'self', key: 'test' + t, app: 'SynDesk', title: tl('Tak wygląda powiadomienie', 'This is what a notification looks like'), body: tl('Kliknij, żeby zobaczyć ostatnie.', 'Click to see the recent ones.'), t }]); });
}

/* ---------- odtwarzacz (Spotify / SMTC) ---------- */
let mediaSince = 0, mediaProc = null, mediaState = { ok: false };
let coverKey = '', coverVer = 0;
async function fetchCover(m) {
  const key = m.title + '|' + m.artist; if (!m.title || key === coverKey) return; coverKey = key;
  if (m.cv || m.art) return;
  try {
    const q = encodeURIComponent((m.artist + ' ' + m.title).trim());
    const j = JSON.parse(await fetchText('https://itunes.apple.com/search?media=music&entity=song&limit=1&term=' + q));
    const u = j.results && j.results[0] && j.results[0].artworkUrl100; if (!u) return;
    const r = await fetch(u.replace('100x100bb', '600x600bb'), { signal: AbortSignal.timeout(12000) });
    fs.writeFileSync(path.join(DATA, 'cover-web.jpg'), Buffer.from(await r.arrayBuffer())); coverVer++; sendMedia();
  } catch {}
}
function sendMedia() {
  let cov = ''; if (mediaState.ok) { if (/^(file|https?):/.test(mediaState.art || '')) cov = mediaState.art; else if (mediaState.cv) cov = pathToFileURL(path.join(DATA, 'cover.png')).href + '?v=' + mediaState.cv; else if (coverKey === mediaState.title + '|' + mediaState.artist && coverVer && fs.existsSync(path.join(DATA, 'cover-web.jpg'))) cov = pathToFileURL(path.join(DATA, 'cover-web.jpg')).href + '?v=' + coverVer; }
  const m = mediaState.ok ? { ...mediaState, ...(mediaSince && mediaState.playing && mediaState.pos != null ? { pos: mediaState.pos + (Date.now() - mediaSince) / 1000 } : {}), cover: cov } : { ok: false };
  for (const w of [panel, desk, top]) if (w && !w.isDestroyed()) w.webContents.send("media", m);
  return m;
}
// odczyt muzyki dziala tylko wtedy, gdy widac odtwarzacz: widget na pulpicie albo otwarty panel
let mediaIdleT = null;
function mediaWanted() { return hasW('music', 'wave') || panelOpen || topOpen; }
function mediaSync(open) { clearTimeout(mediaIdleT); if (restored || sleepy) return; if (open || mediaWanted()) startMedia(); mediaIdleT = setTimeout(function chk() { if (mediaWanted()) { mediaIdleT = setTimeout(chk, 60000); return; } stopMedia(); }, 60000); }
function startMedia() {
  if (NAT) { NAT.media.start(m => { mediaState = m; sendMedia(); if (m.ok) fetchCover(m); }); return; }
  if (mediaProc) return;
  fs.mkdirSync(DATA, { recursive: true });
  mediaProc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', PS('media.ps1'), '-ParentPid', String(process.pid)], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); const me = mediaProc; mediaProc.stdin.on('error', () => {}); mediaProc.on('error', () => {});
  let buf = '';
  mediaProc.stdout.on('data', d => {
    buf += d.toString('utf8');
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      try { mediaState = JSON.parse(line); mediaSince = Date.now(); sendMedia(); if (mediaState.ok) fetchCover(mediaState); } catch {}
    }
  });
  mediaProc.on('exit', () => { if (mediaProc !== me) return; mediaProc = null; mediaState = { ok: false }; });
}
function stopMedia() { if (NAT) { NAT.media.stop(); return; } if (mediaProc) { try { mediaProc.kill(); } catch {} mediaProc = null; } }

/* ---------- kursory myszy: schematy Windows + wlasne SynDesk (pliki .cur w assets/cursors) ---------- */
const CUR_KEYS = ['Arrow', 'Help', 'AppStarting', 'Wait', 'Crosshair', 'IBeam', 'NWPen', 'No', 'SizeNS', 'SizeWE', 'SizeNWSE', 'SizeNESW', 'SizeAll', 'UpArrow', 'Hand'];
const sysCur = suf => ({ Arrow: `aero_arrow${suf}.cur`, Help: `aero_helpsel${suf}.cur`, AppStarting: `aero_working${suf}.ani`, Wait: `aero_busy${suf}.ani`, IBeam: suf === '_xl' ? 'beam_rl.cur' : suf === '_l' ? 'beam_r.cur' : '', NWPen: `aero_pen${suf}.cur`, No: `aero_unavail${suf}.cur`, SizeNS: `aero_ns${suf}.cur`, SizeWE: `aero_ew${suf}.cur`, SizeNWSE: `aero_nwse${suf}.cur`, SizeNESW: `aero_nesw${suf}.cur`, SizeAll: `aero_move${suf}.cur`, UpArrow: `aero_up${suf}.cur`, Hand: `aero_link${suf}.cur` });
const CURSORS = [
  { id: 'win', n: 'Windows' },
  { id: 'win_l', n: 'Windows duży', sys: '_l' }, { id: 'win_xl', n: 'Windows bardzo duży', sys: '_xl' },
  { id: 'glass', n: 'SynDesk Szkło', own: 'glass' }, { id: 'graphite', n: 'SynDesk Grafit', own: 'graphite' }, { id: 'ember', n: 'SynDesk Żar', own: 'ember' }
];
function applyCursor(id, sync) {
  if (!CAPS.cursor) return;
  const c = CURSORS.find(x => x.id === id) || CURSORS[0]; const map = {};
  for (const k of CUR_KEYS) map[k] = '';
  if (c.sys) { const sc = sysCur(c.sys); for (const k of CUR_KEYS) if (sc[k]) map[k] = '%SystemRoot%\\cursors\\' + sc[k]; }
  if (c.own) { const d = path.join(__dirname, 'assets', 'cursors', c.own); for (const [k, f] of [['Arrow', 'arrow'], ['Hand', 'hand'], ['IBeam', 'beam'], ['AppStarting', 'busy'], ['Wait', 'busy'], ['SizeAll', 'move'], ['No', 'no']]) { const fp = path.join(d, f + '.cur'); if (fs.existsSync(fp)) map[k] = fp; } }
  const lines = Object.entries(map).map(([k, v]) => `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Cursors' -Name '${k}' -Value '${v.replace(/'/g, "''")}'`).join('; ');
  const ps = `${lines}; Set-ItemProperty -Path 'HKCU:\\Control Panel\\Cursors' -Name '(default)' -Value '${c.id === 'win' ? 'Windows Default' : 'SynDesk'}'; Add-Type -Name C -Namespace S -MemberDefinition '[DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a,uint b,IntPtr c,uint d);'; [S.C]::SystemParametersInfo(0x57,0,[IntPtr]::Zero,3) | Out-Null`;
  if (sync) { try { execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true, timeout: 8000 }); } catch {} return; }
  execFile('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true }, () => {});
}

/* ---------- ekran blokady (tlo w stylu szkla) ---------- */
let lockTimer = null;
async function buildLock() {
  if (!CAPS.lockWall) return 'brak w tym systemie';
  const u = cfg.lockWall && fs.existsSync(cfg.lockWall) ? pathToFileURL(cfg.lockWall).href : wallUrl(); if (!u) return 'brak tapety';
  const w = new BrowserWindow({ width: 1920, height: 1080, show: false, frame: false, webPreferences: { offscreen: false, backgroundThrottling: false } });
  try {
    await w.loadFile(path.join(__dirname, 'lock.html'), { query: { u, a: String(cfg.ui.glass.alpha), b: String(cfg.ui.glass.blur), l: String(cfg.ui.glass.lens), acc: cfg.ui.accent.mode === 'fixed' ? cfg.ui.accent.color : '' } });
    await new Promise(r => setTimeout(r, 900));
    const img = await w.webContents.capturePage();
    const out = path.join(DATA, 'lock.png'); fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(out, img.toPNG());
    return await runPs('lockimg.ps1', ['-Image', out]);
  } catch (e) { return 'blad: ' + e.message; } finally { if (!w.isDestroyed()) w.destroy(); }
}
function lockSoon() { if (!cfg.lockSync || !CAPS.lockWall) return; clearTimeout(lockTimer); lockTimer = setTimeout(buildLock, 4000); }

/* ---------- IPC ---------- */
// ustawienia systemu: strony "ms-settings:" tlumaczone na odpowiedniki w innych systemach
const PANE = { 'network-wifi': 'wifi', bluetooth: 'bluetooth', sound: 'sound', notifications: 'notifications', powersleep: 'power', display: 'display', personalization: 'personalization' };
function openPane(u) { if (!/^ms-settings:[a-z-]*$/.test(u)) return false; if (NAT) NAT.settings(PANE[u.slice(12)] || ''); else openUri(u); return true; }
function ipc() {
  ipcMain.on('plat', e => { e.returnValue = { id: PLAT, caps: CAPS, why: PLATFORM.WHY }; });
  ipcMain.handle('lock:apply', () => buildLock());
  ipcMain.handle('lock:pick', async () => {
    const r = await dialog.showOpenDialog(settings || undefined, { title: tl('Tapeta ekranu blokady', 'Lock screen wallpaper'), properties: ['openFile'], filters: [{ name: tl('Obrazy', 'Images'), extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp'] }] });
    if (r.canceled || !r.filePaths.length) return cfg.lockWall;
    const dir = path.join(WALLS, 'blokada'); fs.mkdirSync(dir, { recursive: true }); const dst = path.join(dir, path.basename(r.filePaths[0]));
    try { if (path.resolve(r.filePaths[0]) !== path.resolve(dst)) fs.copyFileSync(r.filePaths[0], dst); } catch {}
    setCfg({ lockWall: dst, lockSync: true }); return dst; });
  ipcMain.handle('lock:url', () => cfg.lockWall && fs.existsSync(cfg.lockWall) ? pathToFileURL(cfg.lockWall).href : '');
  ipcMain.handle('cursor:list', () => CURSORS.map(c => ({ id: c.id, n: c.n })));
  ipcMain.handle('open:uri', (_e, u) => { openPane(u); });
  ipcMain.handle('media:get', () => sendMedia());
  ipcMain.on('log', (_e, m) => dlog('R ' + String(m).slice(0, 300)));
  ipcMain.handle('media:cmd', (_e, c) => { if (['playpause', 'next', 'prev'].includes(c) || /^seek:\d+(\.\d)?$/.test(c)) { if (NAT) return NAT.media.cmd(c); startMedia(); try { mediaProc.stdin.write(c + '\n'); } catch {} } });
  ipcMain.handle('icon', (_e, it) => iconFor(it));
  ipcMain.on('desk:ready', (_e, tok, r) => { if (tok && tok !== readyTok) return; gate.signal('desk'); if (!deskShown) { deskShown = true; try { fs.writeFileSync(path.join(DATA, 'ready.flag'), String(process.pid)); } catch {} mark('desk'); deskAt = Date.now(); dlog('pulpit gotowy po ' + MK.desk + ' ms'); deskUp(); startLog(r); } });
  ipcMain.on('curtain:skip', () => gate.abort('klik'));
  ipcMain.on('desk:down', () => deskDown());
  ipcMain.handle('top:pop', (_e, v) => { topPop = !!v; topLeave = 0; if (topPop && topOpen && top && !top.isDestroyed()) { topLock = Date.now() + 250; if (!top.isFocused()) top.focus(); } });
  ipcMain.handle('keys:get', () => ({ actions: HK.ACTIONS, keys: cfg.keys, fail: keyFail }));
  ipcMain.handle('keys:rec', (_e, v) => recordKeys(!!v));
  ipcMain.handle('keys:set', (_e, id, a) => setKey(String(id), String(a)));
  ipcMain.handle('keys:reset', () => { recordKeys(false); setCfg({ keys: { ...HK.DEFAULTS } }); });
  ipcMain.handle('help:open', () => openHelp());
  ipcMain.handle('win:closeme', e => { const w = BrowserWindow.fromWebContents(e.sender); if (w && (w === helpWin || w === setupWin)) w.close(); });
  ipcMain.handle('icon:report', () => iconReport());
  ipcMain.handle('icon:pick', (_e, from) => pickIcon(from));
  ipcMain.handle('icon:file', (_e, n) => iconFile(n));
  ipcMain.handle('icon:step', (_e, steps) => { const a = stepApp(String(steps || '')); return a ? { type: 'app', key: 'app:' + a.appId, name: a.n, appId: a.appId } : null; });
  ipcMain.handle('preset:list', () => ({ built: PR.list().map(p => p.look ? { ...p, shot: pathToFileURL(path.join(__dirname, 'assets', 'looks', `${p.id}-${cfg.lang === 'en' ? 'en' : 'pl'}.jpg`)).href } : p), own: upRead().map(x => ({ id: x.id, name: x.name, layout: shownLayout(x.cfg, 1920, 1080) })) }));
  ipcMain.handle('preset:save', (_e, n) => upSave(n));
  ipcMain.handle('preset:apply', (_e, id) => upApply(String(id)));
  ipcMain.handle('preset:del', (_e, id) => { upWrite(upRead().filter(x => x.id !== id)); if (cfg.preset === id) { cfg.preset = ''; saveCfg(); broadcast(); } return true; });
  ipcMain.handle('place:add', placeAdd); ipcMain.handle('place:list', () => placeList());
  ipcMain.handle('proc:list', () => procList()); ipcMain.handle('proc:end', (_e, key, force) => procEnd(String(key), !!force));
  ipcMain.handle('setup:info', () => { const d = screen.getPrimaryDisplay(); return { first: !cfg.setupDone, w: Math.round(d.bounds.width * d.scaleFactor), h: Math.round(d.bounds.height * d.scaleFactor), scale: Math.round(d.scaleFactor * 100), apps: apps.length, sc: cfg.shortcuts.length }; });
  ipcMain.handle('setup:open', () => openSetup());
  ipcMain.handle('setup:done', (_e, o) => finishSetup(o || {}));
  ipcMain.handle('cfg:get', () => cfgOut());
  ipcMain.handle('snap:list', () => snapList());
  ipcMain.handle('snap:save', (_e, name) => { const id = snapWrite(cfg, String(name || '').slice(0, 60) || 'Kopia', false); return !!id; });
  ipcMain.handle('snap:restore', (_e, id) => snapRestore(id));
  ipcMain.handle('snap:delete', (_e, id) => { try { fs.unlinkSync(path.join(SNAP_DIR, String(id).replace(/[^\w-]/g, '') + '.json')); return true; } catch { return false; } });
  ipcMain.handle('cfg:set', (_e, patch) => { setCfg(patch || {}); return cfg; });
  ipcMain.handle('wall:url', () => wallUrl());
  ipcMain.handle('wall:mask', () => wallMask());
  ipcMain.handle('wall:list', () => listWalls());
  ipcMain.handle('depth:place', () => new Promise(r => { if (!desk || desk.isDestroyed()) return r('none'); const t = setTimeout(() => r('none'), 8000); ipcMain.once('depth:done', (_e, v) => { clearTimeout(t); r(v); }); desk.webContents.send('depth:place'); }));
  ipcMain.handle('wall:next', (_e, s) => { nextWall(s || 1); });
  ipcMain.handle('wall:pick', async () => {
    const r = await dialog.showOpenDialog(settings || undefined, { title: tl('Wybierz tapety', 'Choose wallpapers'), properties: ['openFile', 'multiSelection'], filters: [{ name: tl('Obrazy', 'Images'), extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }] });
    if (r.canceled || !r.filePaths.length) return listWalls();
    fs.mkdirSync(WALLS, { recursive: true });
    let last = '';
    for (const f of r.filePaths) {
      const dst = path.join(WALLS, path.basename(f));
      try { if (path.resolve(f) !== path.resolve(dst)) fs.copyFileSync(f, dst); last = dst; } catch {}
    }
    if (last) setCfg({ wallpaper: last });
    return listWalls();
  });
  ipcMain.handle('wall:delete', (_e, p) => {
    if (typeof p !== 'string' || path.dirname(path.resolve(p)) !== path.resolve(WALLS)) return listWalls();
    const l = listWalls(), i = l.findIndex(x => x.path === p); try { fs.unlinkSync(p); } catch (e) { dlog('tapeta: ' + e.message); }
    // usunieta byla na pulpicie: wchodzi sasiednia, a nie czarny ekran
    if (cfg.wallpaper === p) { const n = l[i + 1] || l[i - 1]; setCfg({ wallpaper: n ? n.path : '' }); }
    return listWalls();
  });
  ipcMain.handle('wall:folder', () => { fs.mkdirSync(WALLS, { recursive: true }); openFile(WALLS); });
  ipcMain.handle('weather', (_e, city) => getWeather(city));
  ipcMain.handle('edit:open', (_e, kind, id, r) => openEdit(kind, id, r));
  // fala muzyki slucha dzwieku systemu; getDisplayMedia wymaga "klikniecia", wiec pulpit startuje ja przez program
  ipcMain.handle('wave:listen', () => { if (WIN && desk && !desk.isDestroyed()) desk.webContents.executeJavaScript('waveListen()', true).catch(() => {}); return WIN; });
  ipcMain.handle('sys', () => sysinfo());
  // pulpit domyslny: stan zawsze czytany z rejestru, zmiana tylko z okna ustawien
  ipcMain.handle('shell:get', () => CAPS.shell && boot ? boot.shell() : CAPS.shell ? runPs('shell.ps1', ['-Mode', 'status']) : 'off');
  ipcMain.handle('shell:set', (e, on) => { if (!CAPS.shell || !settings || settings.isDestroyed() || e.sender !== settings.webContents) return 'off';
    dlog('pulpit domyslny: ' + (on ? 'wlacz ' + on : 'wylacz')); if (boot) { boot.writeIni(bootVals()); return boot.shell(on === 2 ? 2 : on ? 1 : 0); } return on === true ? runPs('shell.ps1', ['-Mode', 'enable', '-Exe', process.execPath, ...(app.isPackaged ? [] : ['-AppDir', app.getAppPath()])]) : runPs('shell.ps1', ['-Mode', 'disable']); });
  ipcMain.handle('app:quit', e => { if (settings && !settings.isDestroyed() && e.sender === settings.webContents) userQuit(); });
  ipcMain.handle('power:off', async (e, restart) => { if (![panel, top].some(w => w && !w.isDestroyed() && e.sender === w.webContents)) return { ok: false }; const r = await power(restart ? 'restart' : 'shutdown'); closePanel(); closeTop(); return r; });
  // panel
  ipcMain.handle('search', (_e, q) => search(q, { en: cfg.lang === 'en', apps: liveApps(), cmds: cmds(), wins: wins.map(w => ({ n: w.title, f: fold(w.title + ' ' + PB.basename(w.exe || '')), pid: w.pid, h: w.h, exe: w.exe, p: '', sub: PB.basename(w.exe || '').replace(/\.(exe|app)$/i, ''), aid: w.aid, cls: w.cls })), index }, usage));
  ipcMain.handle('sys:status', async () => withSaver(await sysStatus()));
  ipcMain.handle('sys:cmd', (_e, c) => { const m = /^saver (on|off)$/.exec(c); if (m) return saverSet(m[1] === 'on'); if (/^(vol \d{1,3}|mute|bright \d{1,3}|radio (wifi|bluetooth) (on|off))$/.test(c)) return sysReq(c, 8000); });
  ipcMain.handle('markets', (_e, ids) => markets(ids));
  ipcMain.handle('mk:hist', (_e, id, rng) => mkHist(String(id), String(rng)));
  ipcMain.handle('mk:cat', () => MK_CAT.map(m => ({ id: m.id, n: m.n })));
  ipcMain.handle('perf', (_e, g) => perf(!!g));
  ipcMain.handle('spotify:open', () => { closePanel(true); closeTop(true); openSpotify(); });
  ipcMain.handle('desk:edit', (_e, v) => { closePanel(true); closeTop(true); if (desk && !desk.isDestroyed()) desk.webContents.send('deskedit', v); });
  ipcMain.handle('phone:status', () => phoneStatus());
  ipcMain.handle('phone:open', (_e, k) => { closePanel(true); closeTop(true); phoneCache.t = 0;
    if (k === 'screen') return phonePs(['screen'], 15000);
    if (k === 'new') return phonePs(['tab', PH_TAB.sms, '1'], 15000);
    if (PH_TAB[k]) return phonePs(['tab', PH_TAB[k]], 15000);
    launchApp('Microsoft.YourPhone_8wekyb3d8bbwe!App'); return { ok: true }; });
  ipcMain.handle('phone:send', async () => {
    panelLock = Date.now() + 180000;
    const r = await dialog.showOpenDialog({ title: cfg.lang === 'en' ? 'Send to phone' : 'Wyślij na telefon', properties: ['openFile'] });
    panelLock = Date.now() + 500;
    if (r.canceled || !r.filePaths.length) return { n: 0 };
    closePanel(true); const x = await phonePs(['share', r.filePaths[0]], 20000); return { n: x && x.ok ? 1 : 0 };
  });
  ipcMain.handle('apps:all', async () => (freshApps(), await Promise.race([appsP, new Promise(r => setTimeout(r, 12000))]), liveApps()).map(a => ({ type: 'app', key: 'app:' + a.appId, name: a.n, appId: a.appId })).sort((x, y) => x.name.localeCompare(y.name, 'pl')));
  ipcMain.handle('panel:open', (_e, add) => { openPanel(); if (add) setTimeout(() => panel && !panel.isDestroyed() && panel.webContents.send('panel', 'add'), 200); });
  ipcMain.handle('tray', () => trayApps());
  ipcMain.handle('claude:open', () => { closePanel(true); closeTop(true); openClaude(); });
  ipcMain.handle('top:size', (_e, h) => { topBottom = Math.max(40, Math.min(topW().height, Math.round(h))); });
  ipcMain.handle('sc:run', (_e, id) => { const sc = (cfg.shortcuts || []).find(x => x.id === id); if (sc) runShortcut(sc); });
  ipcMain.handle('con:run', (_e, c, d) => runConsole(c, d));
  ipcMain.handle('con:close', () => { if (conWin && !conWin.isDestroyed()) { conWin.webContents.send('panel', 'close'); setTimeout(() => conWin && !conWin.isDestroyed() && conWin.destroy(), 220); } });
  ipcMain.handle('con:info', () => ({ cwd: os.homedir(), user: os.userInfo().username, host: os.hostname() }));
  ipcMain.handle('notifs', () => readNotifs());
  isleIpc(); battIpc();
  ipcMain.handle('notif:hide', (_e, k) => { cfg.notifHidden = [...(cfg.notifHidden || []), String(k)].slice(-200); saveCfg(); isl.drop(String(k)); isleSend(); });
  ipcMain.handle('notif:clear', () => notifClear());
  ipcMain.handle('claude:get', () => claudeSt);
  ipcMain.handle('top:close', () => closeTop());
  ipcMain.handle('win:close', (_e, h) => winClose(Number(h)));
  ipcMain.handle('win:act', (_e, h) => { closePanel(true); closeTop(true); actWin(h); });
  ipcMain.handle('open:path', (_e, p) => { if (NAT && p === NAT.trash) NAT.openTrash(); else if (typeof p === 'string' && p.startsWith('shell:')) spawn('explorer.exe', [p], { detached: true, stdio: 'ignore' }).unref(); else if (typeof p === 'string') openFile(p === '%DL%' ? DIRS.downloads : p); closePanel(); closeTop(); });
  ipcMain.handle('open:settings-uri', (_e, u) => { if (openPane(u)) closeTop(); });
  ipcMain.handle('open', (_e, it, mode, q) => openItem(it, mode, q));
  ipcMain.handle('wins', async () => { await refreshWins(); return (await homeData()).wins; });
  ipcMain.handle('home', () => homeData());
  ipcMain.handle('panel:close', () => closePanel());
  ipcMain.handle('settings:open', (_e, s) => openSettings(/^[a-z]+$/.test(s) ? s : undefined));
  ipcMain.handle('idx:status', () => ({ n: idxCount, done: idxDone }));
  ipcMain.handle('idx:rebuild', () => { idxStarted = true; startIndex(); });
}

/* ---------- start ---------- */
// --quit: zamyka dzialajacego SynDeska z wiersza polecen, tak samo jak "Wylacz" w ustawieniach; gdy nic nie dziala, po prostu konczy
const QUIT = process.argv.includes('--quit');
if (!REEXEC && (!app.requestSingleInstanceLock() || QUIT)) app.quit();
app.on('second-instance', (_e, argv) => { if ((argv || []).includes('--quit')) { userQuit(); return; } if ((argv || []).includes('--boot')) return; if (!cfg.enabled) setCfg({ enabled: true }); if (setupWin) openSetup(); else openPanel(); });

// wspolny sygnal "pulpit narysowany"; najpozniej po 6 s, zeby reszta programu ruszyla nawet, gdy okno pulpitu ma klopot
let deskUp; const deskReady = new Promise(r => { deskUp = r; });
function afterDesk(ms, fn) { deskReady.then(() => setTimeout(() => { if (restored) return; try { fn(); } catch (e) { dlog('start: ' + (e.stack || e)); } }, ms)); }
let deskAt = 0; let appsReady; const appsP = new Promise(r => { appsReady = r; }); function appsLoaded() { scanLnks(); appsReady(); }
let idxStarted = false; function needIndex() { if (!idxStarted) { idxStarted = true; startIndex(); } }

// jedna linia na kazde uruchomienie: ile ms od startu procesu minelo do kolejnych etapow. Razem z boot.log (tam sa ms od zalogowania) pokazuje, gdzie ucieka czas
function startLog(r) {
  const f = path.join(DATA, 'start.log'), d = new Date(Date.now() - process.uptime() * 1000), k = ['main', 'modules', 'electron', 'config', 'window', 'loaded', 'desk'];
  const l = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${lt(d)} v${app.getVersion()} ${SHELL ? 'shell' : COVERED ? 'boot' : BOOT ? 'boot-stary' : 'reczny'}${lite() ? ' lekki' : ''} ` + k.filter(x => MK[x] !== undefined).map(x => x + '=' + MK[x]).join(' ') + (r && typeof r === 'object' ? ' | okno: ' + Object.entries(r).slice(0, 8).map(([a, b]) => String(a).slice(0, 12) + '=' + (Math.round(+b) || 0)).join(' ') : '');
  try { let t = ''; try { t = fs.readFileSync(f, 'utf8'); } catch {} fs.writeFileSync(f, (t + l + '\n').split('\n').slice(-61).join('\n')); } catch {} dlog('start: ' + l.slice(20));
}

mark('modules');
app.whenReady().then(async () => {
  mark('electron');
  setTimeout(() => deskUp(), 6000);
  if (REEXEC || QUIT || !app.hasSingleInstanceLock()) return;
  if (PLAT === 'darwin' && app.dock) app.dock.hide();   // program z paska menu, bez ikony w Docku
  for (const f of ['quit.flag', 'ready.flag']) try { fs.rmSync(path.join(DATA, f), { force: true }); } catch {}
  loadCfg(); if (NAT) await importNatWallpaper(); else importCurrentWindowsWallpaper(); if (!firstRun && cfg.wallsV < 2) copyBuiltinWalls(false); if (firstRun) { copyBuiltinWalls(); const w0 = lookWall(cfg.preset); if (w0) cfg.wallpaper = w0; if (!cfg.wallpaper) { const w = listWalls()[0]; if (w) cfg.wallpaper = w.path; } } saveCfg(); ipc();
  listLoad(); if (boot && !boot.prepare()) boot = null;
  // start razem z logowaniem bez pomocnika: zaslona od razu, zeby nie bylo widac starego pulpitu; po 20 s znika bez wzgledu na wszystko
  if (BOOT && !COVERED && CAPS.curtain && cfg.curtain !== false && cfg.setupDone) gate.release(['desk', 'taskbar'], CURTAIN_BOOT_MS);
  // tylko pulpit i tylko dzwiek (loopback Windows): obraz to jego wlasna ramka, ekran nie jest czytany
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    try { if (WIN && desk && !desk.isDestroyed() && req.frame === desk.webContents.mainFrame) cb({ video: req.frame, audio: 'loopback' }); else cb({}); } catch (e) { dlog('fala: ' + e.message); }
  });
  mark('config'); createDesk(); mark('window'); desk.webContents.once('dom-ready', () => mark('loaded')); applyEffects(null);
  dlog('start koffi=' + (W ? 'ok' + (W.list ? '' : ' bez listy okien ' + global.__werr) : NAT ? 'nieuzywane, system ' + PLAT : 'NULL ' + global.__werr) + ' pomocnik=' + (boot ? 'tak' : 'nie') + ' enabled=' + cfg.enabled + ' hide=' + cfg.hideTaskbar);
  // Najpierw sam pulpit. Reszta rusza po jego pierwszej klatce, po kolei, zeby przy logowaniu nic sie nie bilo o procesor i dysk.
  const calm = BOOT ? 1 : 0;
  afterDesk(0, () => { createTray(); edgePoll(); isleStart(); if (!cfg.setupDone) openSetup(); if (!firstRun) autoSnap(cfg, 'Przy starcie'); });
  afterDesk(calm ? 1200 : 250, () => { if (!lite()) needPanel(); });
  if (listsCached) appsReady();
  afterDesk(calm ? (listsCached ? 20000 : 2500) : 400, () => { scanLnks(); loadApps().then(() => { appsLoaded(); appsAt = Date.now(); menuWatch(); listSoon(); Promise.all([refreshWins(), recentApps()]).catch(() => {}).then(() => { if (desk && !desk.isDestroyed()) desk.webContents.send('items'); });
    if (firstRun) { dlog('pierwszy start: programow ' + apps.length); const sc = suggestShortcuts(apps); setCfg({ ...(sc.length && !cfg.shortcuts.length ? { shortcuts: sc } : {}), ...(hasClaude() ? { layout: presetLayout(cfg.preset) } : {}) }); } }); });
  afterDesk(calm ? 5000 : 900, () => { glassLive(); mediaSync(); pollClaude(true); setInterval(pollClaude, lite() ? 30000 : 15000); });
  afterDesk(calm ? 45000 : 6000, () => { needIndex(); setInterval(startIndex, 45 * 60 * 1000); if (cfg.autostart) bootAuto(); if (!lite()) startSysd(), sysIdle(); });
  afterDesk(calm ? 60000 : 12000, () => { coverSoon(0); });
  setInterval(pollApply, 1500);
  app.getGPUInfo('basic').then(() => { const g = app.getGPUFeatureStatus(); softGpu = /disabled|software/.test(String(g.gpu_compositing)); if (softGpu) { dlog('grafika bez karty: tryb lekki'); if (cfg.perf === 'auto') broadcast(); } }).catch(() => {});

  // oszczedzanie: przy blokadzie, uspieniu i 5 min bezczynnosci SynDesk przestaje odpytywac system i oddaje pamiec
  let locked = false;
  powerMonitor.on('lock-screen', () => { locked = true; onLock(); setSleepy(true, 'lock'); });
  powerMonitor.on('suspend', () => setSleepy(true, 'suspend'));
  powerMonitor.on('unlock-screen', () => { locked = false; onUnlock('zdarzenie'); });
  powerMonitor.on('resume', () => { if (!locked) setSleepy(false, 'resume'); });
  // locked bywa "zawieszone" (zgubione zdarzenie unlock-screen): wtedy pulpit spalby na zawsze. Ciagla aktywnosc przez ~20 s zdejmuje flage.
  let actStreak = 0;
  setInterval(() => {
    const idle = powerMonitor.getSystemIdleTime();
    actStreak = idle < 5 ? actStreak + 1 : 0;
    if (locked && actStreak >= 4) { locked = false; dlog('locked zdjete (aktywnosc)'); onUnlock('aktywnosc'); }
    if (!locked) { if (idle > 300) setSleepy(true, 'idle'); else if (sleepy && idle < 5) setSleepy(false, 'active'); }
  }, 5000);
  // straznik: jesli renderer pulpitu nie odpowiada, przeladuj go (zamiast zamrozonego ekranu)
  let deskMiss = 0;
  setInterval(() => {
    if (!cfg.enabled || sleepy || locked || !desk || desk.isDestroyed() || process.uptime() < 90) { deskMiss = 0; return; }
    let done = false;
    const t = setTimeout(() => {
      if (done) return; if (++deskMiss >= 2) { deskMiss = 0; dlog('desk nie odpowiada: przeladowanie'); try { desk.webContents.reloadIgnoringCache(); } catch {} }
    }, 6000);
    desk.webContents.executeJavaScript('1').then(() => { done = true; clearTimeout(t); deskMiss = 0; }).catch(() => { done = true; clearTimeout(t); });
  }, 10000);
  setInterval(tbBeat, 10000);
  // szablon ekranu blokady zmieniony po ostatnim obrazie: przebuduj go (raz, po starcie)
  setTimeout(() => { try { if (fs.statSync(path.join(__dirname, 'lock.html')).mtimeMs > fs.statSync(path.join(DATA, 'lock.png')).mtimeMs) { dlog('lock: nowy szablon, przebudowa'); buildLock().then(r => dlog('lock: ' + r)); } } catch {} }, 25000);
  setTimeout(trimMem, 60000); setInterval(() => { if (!panelOpen && !topOpen) trimMem(); }, 15 * 60000);
  for (const ev of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(ev, () => { clearTimeout(relayT); relayT = setTimeout(relayout, 400); });
  lastGeo = geoKey();
});

app.on('window-all-closed', e => e.preventDefault());
let restored = false;
function restoreWindows(ending) {
  if (restored) return; restored = true; battClose();
  // pasek i ikony oddajemy zanim zrobimy cokolwiek innego: gdyby zamykanie okien utknelo, uzytkownik ma juz swoj pulpit
  const q0 = Date.now(); if (boot) { try { fs.writeFileSync(path.join(DATA, 'quit.flag'), String(q0)); } catch {} if (!ending) boot.release(); }
  gate.abort('koniec'); for (const w of BrowserWindow.getAllWindows()) try { w.hide(); } catch {}
  stopMedia(); stopSysd();
  if (!boot) stopTaskbarDaemon();
  dlog('oddane po ' + (Date.now() - q0) + ' ms');
  if (saver) try { saver.end(ending); } catch (e) { dlog('oszczedzanie: ' + e.message); }
  if (NAT) return;
  if (cfg.cursor && cfg.cursor !== 'win') applyCursor('win', true);
  if (!boot) try { execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', PS('attach.ps1'), '-Icons', 'show'], { timeout: 8000, windowsHide: true }); } catch {}
}
// zamykanie / restart / wylaczenie Windows: oddaj pasek i ikony zanim system zgasnie
app.on('session-end', () => { try { saveUsageNow(); } catch {} restoreWindows(true); });
app.on('before-quit', () => {
  if (!app.isReady() || !desk) return;   // druga kopia programu konczy sie bez ruszania paska i ikon pierwszej
  try { saveUsageNow(); } catch {}
  restoreWindows();
});
app.on('will-quit', () => globalShortcut.unregisterAll());
