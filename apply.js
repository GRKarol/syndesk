// Uklad pulpitu z pliku: ktos (albo jego AI) zapisuje apply.json w folderze danych, SynDesk sprawdza kazde pole i dopiero wtedy je ustawia.
// Czysta logika, testy w test/logic.test.js. Czego tu nie ma na liscie, tego plik nie zmieni (autostart, pasek Windows i pulpit domyslny tylko recznie).
const HK = require('./hotkeys'), PR = require('./presets'), CK = require('./clock');
const T = 'boolean', ACC = ['theme', 'white', 'mint', 'amber', 'rose', 'sky', 'violet'], BG = ['glass', 'clear', 'dark'];
const WIDGETS = {
  clock: { style: CK.LIST.map(s => s.id), font: Object.keys(CK.FONTS), w: [200, 300, 400, 500, 600, 700, 800, 900], color: 'color', c2: 'hex', grad: T, op: 'pct', lay: ['row', 'stack'], wx: T, al: ['left', 'center', 'right'], depth: T, date: T, day: T, sec: T },
  weather: { al: ['left', 'right'], city: 'city' }, wave: { wh: ['m', 's', 'l'] }, music: {}, claude: {}, shortcuts: {}, cal: {}, note: {},
  dock: { style: ['flow', 'row', 'grid'] }, perf: { cpu: T, gpu: T, ram: T, disk: T }, market: { sym: 'sym' }, world: { tz: 'tz', sec: T }
};
const ONE = ['dock', 'music', 'claude', 'wave', 'shortcuts', 'note'];
const SYMS = ['btc', 'eth', '^spx', '^ndq', 'xauusd', 'usdpln', 'eurpln', 'eurusd'], symOk = s => typeof s === 'string' && (/^y:[A-Za-z0-9.^=-]{1,20}$/.test(s) || /^[\^a-z0-9]{2,12}$/.test(s));
const tzOk = z => { try { return typeof z === 'string' && !!new Intl.DateTimeFormat('en', { timeZone: z }); } catch { return false; } };
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, '').slice(0, n) : null, num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null;
const hexOk = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const obj = v => v && typeof v === 'object' && !Array.isArray(v);
function check(v, rule) { return rule === T ? typeof v === T : rule === 'sym' ? symOk(v) : rule === 'tz' ? tzOk(v) : rule === 'city' ? typeof v === 'string' && v.length > 0 && v.length <= 60 && !/[\u0000-\u001f]/.test(v) : rule === 'hex' ? hexOk(v) : rule === 'color' ? ['white', 'cream', 'acc'].includes(v) || hexOk(v) : rule === 'pct' ? num(v, 20, 100) === v : rule.includes(v); }
const rid = t => t + Math.random().toString(36).slice(2, 7);
function layout(a, bad) {
  const out = [], seen = new Set();
  if (!Array.isArray(a)) { bad.push('layout: ma byc lista'); return null; }
  a.slice(0, 24).forEach((w, i) => {
    const at = 'layout[' + i + ']'; if (!obj(w) || !Object.prototype.hasOwnProperty.call(WIDGETS, w.type)) { bad.push(at + ': nieznany typ, dozwolone: ' + Object.keys(WIDGETS).join(', ')); return; }
    if (ONE.includes(w.type) && seen.has(w.type)) { bad.push(at + ': ' + w.type + ' moze byc tylko jeden'); return; } seen.add(w.type);
    const x = num(w.x, 0, 98), y = num(w.y, 0, 97), s = w.s === undefined ? 1 : num(w.s, .4, 3); if (x === null || y === null || s === null) { bad.push(at + ': x, y i s maja byc liczbami'); return; }
    const o = {}, R = { ...WIDGETS[w.type], bg: BG, ac: ACC };
    if (w.o !== undefined && !obj(w.o)) bad.push(at + '.o: ma byc obiektem'); else for (const [k, v] of Object.entries(w.o || {})) if (Object.prototype.hasOwnProperty.call(R, k) && check(v, R[k])) o[k] = v; else bad.push(at + '.o.' + k + ': pominiete' + (Array.isArray(R[k]) ? ', dozwolone: ' + R[k].join(', ') : ''));
    out.push({ id: rid(w.type), type: w.type, x, y, s, o });
  });
  if (a.length > 24) bad.push('layout: wziete pierwsze 24 widgety'); return out;
}
const range = { alpha: [0, 120], blur: [0, 30], sheen: [0, 150], lens: [0, 150], sat: [80, 260] };
function clean(p, ctx) {
  const bad = [], c = {}, pick = (k, ok, v) => { if (p[k] === undefined) return; if (ok) c[k] = v === undefined ? p[k] : v; else bad.push(k + ': zla wartosc'); };
  if (!obj(p)) return { patch: {}, bad: ['plik ma byc obiektem JSON'] };
  const KNOWN = ['preset', 'layout', 'wallpaper', 'dim', 'blur', 'position', 'lang', 'city', 'ui', 'anim', 'shortcuts', 'markets', 'keys', 'edgeOpen', 'h12', 'tempF', 'weekSun', 'note', 'depthAuto', 'perf'];
  for (const k of Object.keys(p)) if (!KNOWN.includes(k)) bad.push(k + ': tego pola nie da sie ustawic z pliku');
  pick('preset', Object.prototype.hasOwnProperty.call(PR.PRESETS, p.preset)); if (p.layout !== undefined) { const l = layout(p.layout, bad); if (l) c.layout = l; }
  pick('wallpaper', typeof p.wallpaper === 'string' && !!ctx.isImage(p.wallpaper)); pick('dim', num(p.dim, 0, .8) !== null, num(p.dim, 0, .8)); pick('blur', num(p.blur, 0, 30) !== null, num(p.blur, 0, 30));
  pick('position', ['left', 'center', 'right'].includes(p.position)); pick('lang', ['pl', 'en'].includes(p.lang)); pick('city', str(p.city, 60) !== null, str(p.city, 60)); pick('note', str(p.note, 600) !== null, str(p.note, 600));
  for (const k of ['edgeOpen', 'h12', 'tempF', 'weekSun', 'depthAuto']) pick(k, typeof p[k] === T); pick('perf', ['auto', 'full', 'light'].includes(p.perf));
  if (p.ui !== undefined) {
    const u = {}, q = obj(p.ui) ? p.ui : {}; if (obj(q.glass)) { u.glass = {}; for (const k in range) { const v = num(q.glass[k], ...range[k]); if (v !== null) u.glass[k] = v; else if (q.glass[k] !== undefined) bad.push('ui.glass.' + k + ': ma byc liczba'); } }
    if (obj(q.accent)) { if (['wall', 'fixed'].includes(q.accent.mode)) u.accent = { mode: q.accent.mode }; if (/^#[0-9a-f]{6}$/i.test(q.accent.color)) u.accent = { ...u.accent, color: q.accent.color }; if (!u.accent) bad.push('ui.accent: mode wall albo fixed, color jako #rrggbb'); }
    if (num(q.speed, 50, 220) !== null) u.speed = num(q.speed, 50, 220); if (['auto', 'light', 'dark'].includes(q.text)) u.text = q.text; if (['system', 'outfit', 'manrope', 'barlow', 'jetbrains'].includes(q.font)) u.font = q.font; if (['tone', 'full', 'off'].includes(q.cover)) u.cover = q.cover; if (typeof q.glassApp === T) u.glassApp = q.glassApp;
    for (const k of Object.keys(q)) if (u[k] === undefined && !bad.some(b => b.startsWith('ui.' + k))) bad.push('ui.' + k + ': pominiete'); if (Object.keys(u).length) c.ui = u;
  }
  if (p.anim !== undefined) {
    const a = {}, q = obj(p.anim) ? p.anim : {}; for (const [b, types] of [['panel', ['slide', 'spring', 'fade', 'scale', 'blur']], ['top', ['drop', 'spring', 'fade', 'scale', 'blur']]]) if (obj(q[b])) { const r = {}; for (const [k, m] of [['delay', 1000], ['close', 3000]]) if (num(q[b][k], 0, m) !== null) r[k] = num(q[b][k], 0, m); if (num(q[b].dur, 80, 700) !== null) r.dur = num(q[b].dur, 80, 700); if (types.includes(q[b].type)) r.type = q[b].type; a[b] = r; }
    if (num(q.pad, 20, 300) !== null) a.pad = num(q.pad, 20, 300); if (Object.keys(a).length) c.anim = a; else bad.push('anim: pominiete');
  }
  if (p.shortcuts !== undefined) {
    if (!Array.isArray(p.shortcuts)) bad.push('shortcuts: ma byc lista'); else { c.shortcuts = []; p.shortcuts.slice(0, 40).forEach((s, i) => { const n = obj(s) && str(s.name, 40), st = obj(s) && typeof s.steps === 'string' ? s.steps.replace(/\r/g, '').slice(0, 2000).trim() : '';
      if (!n || !st) { bad.push('shortcuts[' + i + ']: potrzebne name i steps'); return; }
      if (/^\s*cmd\s/im.test(st)) { bad.push('shortcuts[' + i + ']: krok "cmd" (polecenie systemowe) mozna dodac tylko recznie w panelu'); return; }
      const old = (ctx.shortcuts || []).find(x => x.name === n); c.shortcuts.push({ id: old ? old.id : rid('sc'), name: n, steps: st, ...(old && old.icon ? { icon: old.icon } : {}) }); });
      // skroty dodane wczesniej recznie z poleceniem cmd nie moga zniknac przez plik
      for (const s of ctx.shortcuts || []) if (/^\s*cmd\s/im.test(s.steps || '') && !c.shortcuts.some(x => x.name === s.name)) c.shortcuts.push(s); }
  }
  if (p.markets !== undefined) { if (Array.isArray(p.markets)) { c.markets = p.markets.filter(symOk).slice(0, 12); if (c.markets.length !== p.markets.length) bad.push('markets: czesc symboli pominieta'); } else bad.push('markets: ma byc lista'); }
  if (p.keys !== undefined) { const base = { ...HK.DEFAULTS, ...(ctx.keys || {}) }, k = {}; if (obj(p.keys)) for (const [id, v] of Object.entries(p.keys)) { if (!Object.prototype.hasOwnProperty.call(HK.DEFAULTS, id)) { bad.push('keys.' + id + ': nieznany skrot'); continue; } if (v === '') { k[id] = ''; continue; } const r = HK.check(v, { ...base, ...k }, id); if (r.ok) k[id] = r.accel; else bad.push('keys.' + id + ': nie da sie uzyc ' + String(v).slice(0, 30)); } if (Object.keys(k).length) c.keys = k; }
  return { patch: c, bad };
}
module.exports = { clean, WIDGETS, ONE, SYMS };
