// Skroty klawiszowe: lista, zasady i zamiana wcisnietych klawiszy na zapis Electrona. Dziala w main.js, w ustawieniach i w testach.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.SynKeys = make(); })(this, function () {
  const ACTIONS = [
    { id: 'panel', def: 'Ctrl+Shift+F9', pl: 'Panel boczny', en: 'Side panel' },
    { id: 'top', def: 'Ctrl+Shift+F7', pl: 'Górny pasek', en: 'Top bar' },
    { id: 'settings', def: 'Ctrl+Shift+F10', pl: 'Ustawienia', en: 'Settings' },
    { id: 'toggle', def: 'Ctrl+Shift+F11', pl: 'Pulpit SynDesk włącz / wyłącz', en: 'SynDesk desktop on / off' },
    { id: 'wall', def: 'Ctrl+Shift+F8', pl: 'Następna tapeta', en: 'Next wallpaper' },
    { id: 'console', def: 'Ctrl+Shift+F6', pl: 'Konsola', en: 'Console' },
    { id: 'edge', def: 'Ctrl+Shift+F5', pl: 'Otwieranie po najechaniu wł. / wył.', en: 'Open on hover on / off' },
    { id: 'help', def: 'Ctrl+Shift+F1', pl: 'Ściągawka skrótów', en: 'Shortcut cheat sheet' }
  ];
  const NAMED = { ' ': 'Space', Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete' };
  const KEY_RE = /^([A-Z0-9]|F([1-9]|1\d|2[0-4])|Space|Up|Down|Left|Right|Home|End|PageUp|PageDown|Insert|Delete)$/;
  const RESERVED = ['Alt+F4', 'Ctrl+F4', 'Alt+Space', 'Ctrl+Shift+N', 'Ctrl+Shift+T', 'Ctrl+Shift+V', 'Ctrl+Shift+C', 'Ctrl+Shift+Z', 'Ctrl+Shift+S', 'Ctrl+Shift+Left', 'Ctrl+Shift+Right', 'Ctrl+Shift+Home', 'Ctrl+Shift+End', 'Ctrl+Shift+Up', 'Ctrl+Shift+Down'];
  function parse(accel) {
    const parts = String(accel || '').split('+').map(s => s.trim()).filter(Boolean); if (!parts.length) return null;
    const m = { ctrl: false, shift: false, alt: false, win: false }; let key = '';
    for (const p of parts) {
      if (/^(ctrl|control|commandorcontrol|cmdorctrl)$/i.test(p)) m.ctrl = true; else if (/^shift$/i.test(p)) m.shift = true;
      else if (/^altgr$/i.test(p)) { m.alt = m.ctrl = true; } else if (/^(alt|option)$/i.test(p)) m.alt = true; else if (/^(super|meta|win|cmd|command)$/i.test(p)) m.win = true;
      else if (key) return null; else key = p.length === 1 ? p.toUpperCase() : /^f\d+$/i.test(p) ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1);
    }
    return { ...m, key };
  }
  const join = k => [k.ctrl && 'Ctrl', k.shift && 'Shift', k.alt && 'Alt', k.win && 'Win', k.key].filter(Boolean).join('+');
  // zwraca { ok, accel } albo { ok:false, err }
  function check(accel, keys, id) {
    const k = parse(accel); if (!k || !KEY_RE.test(k.key)) return { ok: false, err: 'key' };
    if (k.win) return { ok: false, err: 'win' };
    if (k.ctrl && k.alt) return { ok: false, err: 'altgr' };        // Ctrl+Alt = AltGr, psuje polskie znaki
    const mods = [k.ctrl, k.shift, k.alt].filter(Boolean).length, fn = /^F\d+$/.test(k.key);
    if (!(mods >= 2 || (fn && (k.ctrl || k.alt)))) return { ok: false, err: 'mods' };
    const a = join(k); if (RESERVED.includes(a)) return { ok: false, err: 'reserved' };
    if (keys) for (const x of ACTIONS) if (x.id !== id && keys[x.id] === a) return { ok: false, err: 'taken', by: x.id };
    return { ok: true, accel: a };
  }
  // wartosci z pliku ustawien: brak = domyslny, '' = celowo bez skrotu, bledny = domyslny, zdublowany = pusty
  function merge(saved) {
    const out = {}; saved = saved && typeof saved === 'object' ? saved : {};
    for (const a of ACTIONS) { const v = saved[a.id]; if (v === '') { out[a.id] = ''; continue; } const r = v == null ? null : check(v); out[a.id] = r && r.ok ? r.accel : a.def; }
    const seen = new Set(), own = ACTIONS.filter(a => saved[a.id] && out[a.id] !== a.def), rest = ACTIONS.filter(a => !own.includes(a));
    for (const a of [...own, ...rest]) { if (!out[a.id]) continue; if (seen.has(out[a.id])) out[a.id] = ''; else seen.add(out[a.id]); }
    return out;
  }
  // zdarzenie klawiatury -> zapis; code, a nie key, zeby Shift+cyfra i polski uklad dawaly to samo
  function fromEvent(e) {
    let key = ''; const c = e.code || '';
    if (/^Key[A-Z]$/.test(c)) key = c.slice(3); else if (/^Digit\d$/.test(c)) key = c.slice(5); else if (/^F\d+$/.test(c)) key = c; else key = NAMED[c] || NAMED[e.key] || '';
    const ag = !!(e.getModifierState && e.getModifierState('AltGraph'));
    return { accel: join({ ctrl: e.ctrlKey || ag, shift: e.shiftKey, alt: e.altKey || ag, win: e.metaKey, key }), done: !!key };
  }
  return { ACTIONS, parse, check, merge, fromEvent, DEFAULTS: Object.fromEntries(ACTIONS.map(a => [a.id, a.def])) };
});
