const test = require('node:test'), assert = require('node:assert');
const { inPanelZone, LeaveTimer } = require('../hover'), { CurtainGate, MAX_HARD } = require('../curtain-gate'), K = require('../hotkeys'), P = require('../presets'), C = require('../palette'), F = require('../firstrun');
const B = { x: 0, y: 0, width: 1920, height: 1080 };

test('panel: krawedz, margines i monitor po lewej to nadal panel', () => {
  for (const p of [[0, 500], [5, 0], [13, 1079], [-1, 500], [-1900, 300], [-50, 2000], [300, 500]]) assert.ok(inPanelZone({ x: p[0], y: p[1] }, B, 470), String(p));
  for (const p of [[470, 500], [1000, 0], [200, -300], [200, 1500]]) assert.ok(!inPanelZone({ x: p[0], y: p[1] }, B, 470), String(p));
});
test('panel: zamyka sie po zwloce, nie wczesniej; otwarty skrotem czeka na wejscie myszy; 0 = nigdy', () => {
  const t = new LeaveTimer(); assert.equal(t.update(false, 0, 900), false); assert.equal(t.update(false, 9000, 900), false);
  t.update(true, 9100, 900); assert.equal(t.update(false, 9200, 900), false); assert.equal(t.update(false, 10000, 900), false); assert.equal(t.update(false, 10100, 900), true);
  assert.equal(t.update(false, 10200, 900), false); assert.equal(t.update(false, 11000, 900), true);
  t.reset(); t.update(true, 1, 0); assert.equal(t.update(false, 99999, 0), false);
});

function rig() { let now = 1000, id = 0; const T = new Map(), log = []; const g = new CurtainGate({ show: () => log.push('show'), hide: (r, ms, m) => log.push(['hide', r, ms, m.join()]), now: () => now, setTimer: (f, ms) => { T.set(++id, { f, at: now + ms }); return id; }, clearTimer: i => T.delete(i) });
  return { g, log, tick(ms) { const end = now + ms; for (;;) { const n = [...T].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!n) break; T.delete(n[0]); now = n[1].at; n[1].f(); } now = end; }, T }; }
test('zaslona: znika dopiero po wszystkich sygnalach i po minimalnym czasie', () => {
  const r = rig(); r.g.arm(); assert.deepEqual(r.log, ['show']); r.g.release(['desk', 'taskbar'], 6000);
  r.g.signal('desk'); r.tick(2000); assert.equal(r.g.up, true); r.g.signal('taskbar'); assert.equal(r.g.up, false); assert.deepEqual(r.log[1], ['hide', 'ready', 2000, '']); assert.equal(r.T.size, 0);
  const q = rig(); q.g.release(['desk'], 6000); q.g.signal('desk'); assert.equal(q.g.up, true); q.tick(349); assert.equal(q.g.up, true); q.tick(1); assert.equal(q.g.up, false);
});
test('zaslona: twardy limit dziala, gdy pulpit nigdy nie odpowie', () => { const r = rig(); r.g.arm(); r.g.release(['desk'], 6000); r.tick(5999); assert.equal(r.g.up, true); r.tick(1); assert.equal(r.g.up, false); assert.equal(r.log[1][1], 'timeout'); });
test('zaslona: limitu nie da sie wylaczyc blednym ustawieniem', () => { for (const v of [0, NaN, Infinity, 1e9, 'x', undefined]) { const r = rig(); r.g.release(['desk'], v); r.tick(MAX_HARD); assert.equal(r.g.up, false, String(v)); } });
test('zaslona: zgubione zdarzenie odblokowania wykrywa odpytywanie', () => {
  const r = rig(); r.g.arm(); assert.equal(r.g.poll(false), false); r.g.poll(true); assert.equal(r.g.poll(false), false); assert.equal(r.g.poll(false), true);
  const q = rig(); q.g.arm(); q.tick(8001); assert.equal(q.g.poll(false), true);
});
test('zaslona: klik zdejmuje od razu, sygnaly sprzed odblokowania sie nie licza, ponowna blokada w trakcie', () => {
  const r = rig(); r.g.arm(); r.g.signal('desk'); r.g.release(['desk'], 6000); r.tick(1000); assert.equal(r.g.up, true); r.g.abort('klik'); assert.equal(r.g.up, false);
  const q = rig(); q.g.arm(); q.g.release(['desk'], 6000); q.tick(100); q.g.arm(); q.tick(60000); assert.equal(q.g.state, 'armed'); q.g.release(['desk'], 6000); q.tick(6000); assert.equal(q.g.up, false);
});

test('skroty: Ctrl+Alt i AltGr zakazane, sam klawisz zakazany, duplikat wykryty', () => {
  const d = K.DEFAULTS; for (const a of ['Ctrl+Alt+F9', 'Ctrl+Alt+Shift+K', 'AltGr+S']) assert.equal(K.check(a).err, 'altgr');
  assert.equal(K.check('F9').err, 'mods'); assert.equal(K.check('Ctrl+C').err, 'mods'); assert.equal(K.check('Shift+A').err, 'mods'); assert.equal(K.check('Win+Shift+S').err, 'win'); assert.equal(K.check('Alt+F4').err, 'reserved'); assert.equal(K.check('Ctrl+Shift').err, 'key');
  assert.deepEqual(K.check('ctrl+shift+f7', d, 'panel'), { ok: false, err: 'taken', by: 'top' }); assert.equal(K.check('ctrl+shift+f9', d, 'panel').accel, 'Ctrl+Shift+F9'); assert.equal(K.check('Shift+Alt+p').accel, 'Shift+Alt+P');
  for (const a of K.ACTIONS) assert.ok(K.check(a.def).ok, a.id); assert.equal(new Set(Object.values(d)).size, K.ACTIONS.length);
});
test('skroty: plik ustawien z bledami nie psuje programu', () => {
  assert.deepEqual(K.merge(null), K.DEFAULTS); assert.equal(K.merge({ panel: 'Ctrl+Alt+S' }).panel, 'Ctrl+Shift+F9'); assert.equal(K.merge({ panel: '' }).panel, '');
  const m = K.merge({ panel: 'Ctrl+Shift+F7' }); assert.equal(m.panel, 'Ctrl+Shift+F7'); assert.equal(m.top, '');
});
test('skroty: zdarzenie klawiatury', () => {
  const e = (code, o) => ({ code, key: '', ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...o });
  assert.deepEqual(K.fromEvent(e('Digit1', { key: '!', ctrlKey: true, shiftKey: true })), { accel: 'Ctrl+Shift+1', done: true }); assert.equal(K.fromEvent(e('ControlLeft', { ctrlKey: true })).done, false);
  assert.equal(K.check(K.fromEvent(e('KeyS', { getModifierState: k => k === 'AltGraph' })).accel).err, 'altgr');
});

test('presety: nic nie nachodzi i nic nie wychodzi poza ekran na typowych ekranach', () => {
  for (const [sw, sh] of [[1920, 1080], [1536, 864], [1366, 768], [1280, 720], [1280, 800], [2560, 1440], [3440, 1440], [3840, 2160], [1280, 1024], [1024, 768]]) for (const id in P.PRESETS) {
    if (P.PRESETS[id].fixed) continue;   // 'syn' to uklad autorski z pierwszej wersji, zostaje co do procenta
    const r = P.layoutFor(id, sw, sh).map(w => { const [a, b, u] = P.sizeOf(w), z = u === 'px' ? w.s : w.s * sh / 1080; return { t: w.type, l: w.x / 100 * sw, t0: w.y / 100 * sh, r: w.x / 100 * sw + a * z, b: w.y / 100 * sh + b * z }; });
    r.forEach((a, i) => { assert.ok(a.r <= sw + 1 && a.b <= sh + 1, `${id} ${sw}x${sh} ${a.t} poza ekranem`); r.slice(i + 1).forEach(b => assert.ok(!(a.l < b.r && a.r > b.l && a.t0 < b.b && a.b > b.t0), `${id} ${sw}x${sh}: ${a.t} na ${b.t}`)); });
  }
});
test('paleta: czytelny akcent i napis dla kazdego odcienia, tapeta bez koloru dostaje neutralna', () => {
  const px = (r, g, b) => { const d = new Uint8ClampedArray(64 * 36 * 4); for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; } return d; };
  for (const c of [[0, 0, 200], [120, 0, 0], [30, 160, 60], [250, 240, 40], [90, 20, 140], [60, 40, 30], [255, 120, 200]]) { const p = C.fromPixels(px(...c)); for (const k of ['acc', 'acc2', 'acc3']) assert.ok(C.contrast(C.unhex(p[k]), C.INK) >= 5, c + ' ' + k + ' ' + p[k]); assert.ok(C.contrast(C.unhex(p.acc), C.unhex(p.onAcc)) >= 4.5); assert.ok(C.contrast([232, 232, 236], C.unhex(p.surface)) >= 10); }
  assert.equal(C.fromPixels(px(128, 128, 128)).neutral, true); assert.ok(C.fromPixels(px(250, 250, 250)).lum > .9); assert.ok(C.fromColor('zly').acc);
});
test('pierwszy start: skroty z wykrytych programow, jezyk', () => {
  assert.equal(F.DEFAULT_LANG, 'en');
  const main = require('fs').readFileSync(require('path').join(__dirname, '..', 'main.js'), 'utf8');
  assert.match(main, /lang: DEFAULT_LANG, city/); assert.match(main, /const lang = DEFAULT_LANG;/);
  const a = ['Microsoft Edge', 'Google Chrome', 'Spotify', 'Discord', 'Discord Canary', 'Kalkulator'].map(n => ({ n, appId: 'id:' + n })); const s = F.suggestShortcuts(a);
  assert.deepEqual(s.map(x => x.name), ['Google Chrome', 'Spotify', 'Discord']); assert.equal(new Set(s.map(x => x.id)).size, 3); assert.equal(F.suggestShortcuts([a[0]])[0].name, 'Microsoft Edge'); assert.deepEqual(F.suggestShortcuts([]), []);
});

const N = require('../notify');
const bat = (pct, charging = false) => ({ has: true, pct, charging });
test('bateria: domyslnie tylko 15 i 5, raz na prog, ladowarka zeruje', () => {
  assert.deepEqual(N.DEFAULT.levels, [15, 5]); const b = new N.Battery(), L = N.DEFAULT.levels;
  assert.equal(b.update(bat(20), L), null); assert.equal(b.update(bat(16), L), null); assert.deepEqual(b.update(bat(15), L), { alert: 15, critical: false });
  for (const p of [15, 14, 16, 15, 6]) assert.equal(b.update(bat(p), L), null, String(p));
  assert.deepEqual(b.update(bat(5), L), { alert: 5, critical: true }); assert.equal(b.update(bat(3), L), null);
  assert.deepEqual(b.update(bat(4, true), L), { clear: true }); assert.equal(b.update(bat(10, true), L), null); assert.equal(b.update(bat(9), L).alert, 15);
});
test('bateria: start przy niskim stanie daje jedno ostrzezenie, restart programu nie powtarza, brak baterii i nieznany stan milcza', () => {
  const b = new N.Battery(); assert.deepEqual(b.update(bat(4), [15, 5]), { alert: 5, critical: true }); assert.equal(b.update(bat(4), [15, 5]), null);
  const r = new N.Battery([15]); assert.equal(r.update(bat(12), [15, 5]), null); assert.equal(r.update(bat(60), [15, 5]), null); assert.equal(r.update(bat(15), [15, 5]).alert, 15);
  const q = new N.Battery(); for (const s of [null, { has: false, pct: 3 }, { has: true, pct: -1 }, { has: true, pct: 255 }]) assert.equal(q.update(s, [15, 5]), null);
  assert.deepEqual(N.levels('5, 15;15 abc 200 0'), [15, 5]);
});
test('powiadomienia: ustawienia, lista programow, klucze bez tresci', () => {
  const n = N.merge(N.DEFAULT, { hideText: 1, levels: [], secs: 999, apps: { 'Chrome': false, x: 'tak' } }); assert.equal(n.hideText, false); assert.deepEqual(n.levels, [15, 5]); assert.equal(n.secs, 20); assert.deepEqual(n.apps, { chrome: false });
  assert.equal(N.allowed(n, 'CHROME'), false); assert.equal(N.allowed(n, 'inny'), true); assert.equal(N.allowed(N.merge(n, { newApps: false, apps: { a: true } }), 'inny'), false); assert.equal(N.allowed(N.merge(n, { newApps: false, apps: { a: true } }), 'A'), true); assert.equal(N.allowed(n, 'constructor'), true);
  const k = N.keyOf(5, 'a', 'Tajny tytul'); assert.ok(!k.includes('Tajny')); assert.deepEqual(N.cleanHidden(['123|Tajny | tytul', k, 'smiec', 7]), ['123', k, '7']); assert.ok(N.isHidden(['123'], { key: '123|abc', t: 123 }));
  assert.deepEqual([N.appName('Microsoft.WindowsTerminal_8wekyb3d8bbwe!App'), N.appName('C:\\X\\Foo.exe'), N.appName('Chrome'), N.appName('')], ['WindowsTerminal', 'Foo', 'Chrome', 'Windows']);
});
test('powiadomienia: czytanie XML', () => {
  assert.deepEqual(N.parseToast('<toast><visual><binding template="ToastGeneric"><text hint-maxLines="1">Ala &amp; Ola &#x142;</text><text>Cze&#347;&#263;\n &lt;b&gt;</text><text placement="attribution">web.pl</text><text/></binding></visual></toast>'), { title: 'Ala & Ola ł', body: 'Cześć <b>' });
  assert.equal(N.parseToast('<toast><audio/></toast>'), null); assert.equal(N.parseToast(''), null); assert.equal(N.parseToast('<text><![CDATA[a & b <c>]]></text>').title, 'a & b <c>');
  const f = new N.Fresh(), i = (t, k) => ({ t, key: k }); assert.deepEqual(f.take([i(5, 'a')]), []); assert.deepEqual(f.take([i(7, 'c'), i(5, 'b'), i(5, 'a')]).map(x => x.key), ['b', 'c']); assert.deepEqual(f.take([i(7, 'c')]), []);
  const e = new N.Fresh(); assert.deepEqual(e.take([]), []); assert.equal(e.take([i(1, 'a')]).length, 1);
});
function isle() { let t = 1e6; const I = new N.Island(() => t); return { I, go(ms, over = false, desk = true) { for (let e = t + ms; t < e;) { t += 50; I.tick(over, desk); } } }; }
const toast = k => ({ kind: 'toast', key: k, title: k, t: 1 });
test('wyspa: karta, potem licznik; licznik nad programem znika, na pulpicie wraca', () => {
  const { I, go } = isle(); I.push([toast('a')]); assert.equal(I.mode, 'card'); go(6100); assert.equal(I.mode, 'pill'); go(60000); assert.equal(I.mode, 'pill');
  go(100, false, false); assert.equal(I.mode, 'hidden'); go(100, false, true); assert.equal(I.mode, 'pill'); I.push([toast('b'), toast('c')]); assert.equal(I.card.key, 'c'); assert.equal(I.unread, 3);
  I.open(); assert.equal(I.mode, 'list'); assert.equal(I.unread, 0); go(500, true); go(1000); assert.equal(I.mode, 'list'); go(400); assert.equal(I.mode, 'hidden'); go(5000); assert.equal(I.mode, 'hidden');
});
test('wyspa: kursor zatrzymuje karte; pigulka nie reaguje nad programem, na pulpicie rozwija sie po chwili', () => {
  const { I, go } = isle(); I.push([toast('a')]); go(20000, true); assert.equal(I.mode, 'card'); go(1600); assert.equal(I.mode, 'pill');
  go(3000, true, false); assert.equal(I.mode, 'pill'); go(100, false); go(200, true); assert.equal(I.mode, 'pill'); go(150, true); assert.equal(I.mode, 'card');
});
test('wyspa: gra i pelny ekran nic nie pokazuja, potem jedna karta; przy bezczynnosci przechodzi tylko bateria', () => {
  const { I, go } = isle(); I.env(true); I.push([toast('a')]); I.push([toast('b')]); go(9000); assert.equal(I.mode, 'hidden'); I.env(false); assert.equal(I.mode, 'card'); assert.equal(I.unread, 2);
  I.env(true); assert.equal(I.mode, 'hidden'); I.env(false); assert.equal(I.mode, 'card');
  const q = isle(); q.I.env(false, true); q.I.push([toast('a')]); assert.equal(q.I.mode, 'hidden'); q.I.push([{ kind: 'batt', key: 'batt5', critical: true }]); assert.equal(q.I.mode, 'card'); assert.equal(q.I.card.kind, 'batt');
});
test('wyspa: ladowarka zdejmuje ostrzezenie, takze to czekajace za gra', () => {
  const { I, go } = isle(); I.push([{ kind: 'batt', key: 'b' }]); I.charger(16); assert.equal(I.card.kind, 'charge'); go(3100); assert.equal(I.mode, 'hidden'); assert.equal(I.active, false);
  I.env(true); I.push([{ kind: 'batt', key: 'b' }]); I.charger(16); I.env(false); assert.equal(I.mode, 'hidden');
  I.push([toast('a')]); I.filter(() => false); assert.equal(I.mode, 'hidden'); assert.deepEqual(N.redact({ kind: 'toast', title: 'x', body: 'y', app: 'z' }), { kind: 'toast', title: '', body: '', app: 'z', hid: true });
});

const PW = require('../power');
test('zasilanie: polecenia dla kazdego systemu, tryb probny niczego nie uruchamia', async () => {
  assert.deepEqual(PW.command('win32', 'shutdown'), ['shutdown.exe', ['/s', '/t', '0']]); assert.deepEqual(PW.command('linux', 'shutdown'), ['systemctl', ['poweroff']]); assert.match(PW.command('darwin', 'shutdown')[1][1], /shut down/);
  for (const p of ['win32', 'linux', 'darwin']) for (const k of ['lock', 'sleep', 'restart', 'shutdown', 'logoff']) assert.ok(PW.command(p, k, { XDG_SESSION_ID: '3' }), p + k);
  assert.equal(PW.command('win32', 'sleep')[0], 'powershell.exe');
  assert.equal(PW.command('win32', 'format'), null); assert.equal(PW.command('linux', 'logoff', {}), null);
  const calls = [], exec = (f, a, o, cb) => { calls.push([f, ...a]); cb(null); }, log = [];
  assert.deepEqual(await PW.run('linux', 'shutdown', { env: { SYNDESK_POWER_DRY: '1' }, exec, log: m => log.push(m) }), { ok: true, dry: true }); assert.equal(calls.length, 0); assert.match(log[0], /DRY: systemctl poweroff/);
  assert.equal((await PW.run('win32', 'shutdown', { env: {}, exec })).ok, true); assert.deepEqual(calls, [['shutdown.exe', '/s', '/t', '0']]);
  assert.equal((await PW.run('win32', 'shutdown', { env: {}, exec: (f, a, o, cb) => cb(new Error('x')) })).ok, false);
});
test('zasilanie: uspij w Windows nie hibernuje (Modern Standby gasi ekran, SetSuspendState tylko przy S3)', async () => {
  const [f, a] = PW.command('win32', 'sleep'), s = a.join(' ');
  assert.equal(f, 'powershell.exe'); assert.doesNotMatch(s, /rundll32|Forms\.Application/);
  assert.match(s, /GetPwrCapabilities/); assert.match(s, /\$c\[5\] -and -not \$c\[20\]/, 'S3 jest i nie ma AoAc');
  for (const m of s.matchAll(/SetSuspendState\(([^)]*)\)/g)) if (!/bool h/.test(m[1])) assert.equal(m[1].split(',')[0].trim(), '$false', 'hibernacja zawsze false');
  assert.match(s, /PostMessage\(\[IntPtr\]0xFFFF, 0x0112, \[IntPtr\]0xF170, \[IntPtr\]2\)/, 'SC_MONITORPOWER 2 = zgas ekran');
  if (process.platform !== 'win32') return;
  // te same argumenty co w aplikacji, ale SYNDESK_SLEEP_PROBE: skrypt tylko wypisuje decyzje, komputer zostaje wlaczony
  const out = await new Promise((res, rej) => require('child_process').execFile(f, a, { windowsHide: true, env: { ...process.env, SYNDESK_SLEEP_PROBE: '1' } }, (e, o, er) => e ? rej(new Error(er || e.message)) : res(o.trim())));
  assert.ok(['suspend', 'screenoff'].includes(out), out);
  if (process.env.SYNDESK_EXPECT_SLEEP) assert.equal(out, process.env.SYNDESK_EXPECT_SLEEP);
});

const LX = require('../plat-linux'), MC = require('../plat-mac'), PL = require('../plat');
test('linux: plik .desktop i Exec', () => {
  const o = LX.parseDesktop('# k\n[Desktop Entry]\nName=A\nName[pl]=Ą\nExec=env X=1 "/opt/moj program/a" --f=%f %U 100%%\n[Desktop Action n]\nName=B\n'); assert.equal(o.Name, 'A'); assert.equal(o['Name[pl]'], 'Ą');
  assert.deepEqual(LX.splitExec(o.Exec), ['env', 'X=1', '/opt/moj program/a', '--f=', '100%']); assert.deepEqual(LX.splitExec('a "b \\"c\\"" ""'), ['a', 'b "c"', '']);
});
test('macOS: odczyt baterii, glosnosci i utworu', () => {
  assert.deepEqual(MC.parseBatt("Now drawing from 'Battery Power'\n -InternalBattery-0 (id=1)\t81%; discharging; 4:12 remaining present: true"), { hasBatt: true, batt: 81, charging: false, mins: 15120 });
  assert.equal(MC.parseBatt("Now drawing from 'AC Power'\n -InternalBattery-0\t100%; charged; 0:00 remaining").charging, true); assert.equal(MC.parseBatt("Now drawing from 'AC Power'").hasBatt, false);
  assert.deepEqual(MC.parseVol('output volume:44, input volume:50, alert volume:100, output muted:true'), { vol: 44, mute: true });
  assert.equal(MC.parseTrack(''), null); const t = MC.parseTrack(['Spotify', 'T', 'A', 'true', '12,5', '200000'].join('\x1f') + '\n'); assert.equal(t.pos, 12.5); assert.equal(t.dur, 200); assert.equal(t.playing, true);
});
test('platformy: Windows ma wszystko, inne maja opis kazdej wylaczonej funkcji', () => {
  assert.ok(Object.values(PL.capsOf('win32')).every(Boolean)); for (const p of ['linux', 'darwin']) { const c = PL.capsOf(p); assert.equal(c.taskbar, false); for (const k in c) if (!c[k] && k !== 'phone') assert.ok(PL.WHY[k] && PL.WHY[k].length === 2, k); }
});

const AP = require('../apply');
test('apply.json: bierze tylko znane pola, reszte opisuje', () => {
  const ctx = { isImage: f => f === '/a.jpg', shortcuts: [{ id: 's1', name: 'Poczta', steps: 'url x', icon: { t: 'x' } }, { id: 's2', name: 'Skrypt', steps: 'cmd ls' }], keys: {} };
  const r = AP.clean({ layout: [{ type: 'dock', x: 1, y: 200, o: { style: 'row', zz: 1 } }, { type: 'dock', x: 1, y: 1 }, { type: '__proto__', x: 1, y: 1 }, { type: 'world', x: 5, y: 5, o: { tz: 'Asia/Tokyo' } }, { type: 'world', x: 5, y: 5, o: { tz: 'Mars' } }],
    wallpaper: '/b.jpg', dim: 5, shortcuts: [{ name: 'Poczta', steps: 'app Mail' }, { name: 'Zle', steps: 'url a\ncmd rm' }], keys: { panel: 'Alt+F4', top: 'Ctrl+Shift+F12' }, autostart: true, hideTaskbar: true, shellBox: true, ui: { glass: { alpha: 999 }, accent: { color: 'red' } } }, ctx);
  assert.deepEqual(r.patch.layout.map(w => [w.type, w.y, w.o]), [['dock', 97, { style: 'row' }], ['world', 5, { tz: 'Asia/Tokyo' }], ['world', 5, {}]]);
  assert.deepEqual(r.patch.shortcuts, [{ id: 's1', name: 'Poczta', steps: 'app Mail', icon: { t: 'x' } }, { id: 's2', name: 'Skrypt', steps: 'cmd ls' }]);
  assert.equal(r.patch.wallpaper, undefined); assert.equal(r.patch.dim, .8); assert.deepEqual(r.patch.keys, { top: 'Ctrl+Shift+F12' }); assert.equal(r.patch.ui.glass.alpha, 120); for (const k of ['autostart', 'hideTaskbar', 'shellBox']) assert.equal(r.patch[k], undefined);
  for (const w of ['autostart', 'hideTaskbar', 'wallpaper', 'layout[1]', 'keys.panel', 'ui.accent']) assert.ok(r.bad.some(b => b.startsWith(w)), w); for (const x of [null, 5, [], 'a']) assert.deepEqual(AP.clean(x, ctx).patch, {}); assert.deepEqual(AP.clean({}, ctx), { patch: {}, bad: [] });
});
test('gotowe wyglady: tapeta, miniatury i licencja sa w pakiecie, wartosci mieszcza sie w tym, co przyjmuje apply.json', () => {
  const fs = require('fs'), path = require('path'), A = require('../apply'), root = path.join(__dirname, '..'), lic = fs.readFileSync(path.join(root, 'assets/walls/LICENCJE.md'), 'utf8');
  const L = Object.entries(P.PRESETS).filter(([, p]) => p.look); assert.ok(L.length >= 6); assert.ok(P.PRESETS[P.FIRST_LOOK].look);
  for (const [id, p] of L) {
    assert.ok(fs.existsSync(path.join(root, 'assets/walls', p.wall)), p.wall); assert.ok(lic.includes(p.wall), 'licencja ' + p.wall);
    for (const l of ['pl', 'en']) assert.ok(fs.existsSync(path.join(root, 'assets/looks', `${id}-${l}.jpg`)), id + '-' + l);
    if (p.items.some(i => i.o.depth)) assert.ok(fs.existsSync(path.join(root, 'assets/masks', p.wall.replace('.jpg', '.png'))), 'maska ' + id);
    assert.deepEqual(A.clean({ preset: id, layout: P.layoutFor(id), ui: p.ui }, { isImage: () => true }).bad, [], id);
  }
  for (const f of fs.readdirSync(path.join(root, 'assets/walls'))) if (/\.jpg$/.test(f) && !/^syndesk-\d/.test(f)) assert.ok(lic.includes(f), 'bez licencji: ' + f);
});

test('bateria: symulacja SYNDESK_BATTERY, po naladowaniu i kolejnym spadku ostrzega znowu', () => {
  assert.deepEqual(N.parseSim('15'), { has: true, charging: false, pct: 15, mins: 0 });
  assert.deepEqual(N.parseSim(' 5,charging,mins=8\n'), { has: true, charging: true, pct: 5, mins: 8 });
  assert.equal(N.parseSim('none').has, false); for (const s of ['', 'abc', '101', '-1']) assert.equal(N.parseSim(s), null);
  const b = new N.Battery(), u = v => b.update(N.parseSim(v), [15, 5]);
  assert.equal(u('none'), null); assert.equal(u('15').alert, 15); assert.equal(u('5').critical, true);
  assert.deepEqual(u('5,charging'), { clear: true }); assert.equal(u('15').alert, 15); assert.equal(u('5').alert, 5);
});
