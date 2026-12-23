// Okna na Linuksie przez libxcb (ta sama biblioteka, ktorej uzywa Chromium). Bledy przychodza jako odpowiedzi, wiec znikajace okno nie wywraca programu.
module.exports = function x11() {
  let koffi, lib, libc; try { koffi = require('koffi'); lib = koffi.load('libxcb.so.1'); libc = koffi.load(null);   /* null = sam program: Electron ma wlasny alokator, a "free" z libc.so.6 wywracal proces */ } catch { return null; }
  const CK = koffi.struct({ sequence: 'uint32' }), IT = koffi.struct({ data: 'void *', rem: 'int', index: 'int' });
  const f = (n, r, a) => lib.func(n, r, a), P = 'void *', U = 'uint32';
  const connect = f('xcb_connect', P, ['str', P]), err = f('xcb_connection_has_error', 'int', [P]), setup = f('xcb_get_setup', P, [P]), roots = f('xcb_setup_roots_iterator', IT, [P]), flush = f('xcb_flush', 'int', [P]);
  const atomQ = f('xcb_intern_atom', CK, [P, 'uint8', 'uint16', 'str']), atomR = f('xcb_intern_atom_reply', P, [P, CK, P]);
  const propQ = f('xcb_get_property', CK, [P, 'uint8', U, U, U, U, U]), propR = f('xcb_get_property_reply', P, [P, CK, P]), propV = f('xcb_get_property_value', P, [P]), propL = f('xcb_get_property_value_length', 'int', [P]);
  const ptrQ = f('xcb_query_pointer', CK, [P, U]), ptrR = f('xcb_query_pointer_reply', P, [P, CK, P]), send = f('xcb_send_event', CK, [P, 'uint8', U, U, P]), free = libc.func('free', 'void', [P]);
  const c = connect(null, null); if (!c || err(c)) return null;
  const root = koffi.decode(roots(setup(c)).data, U), atoms = {};
  const bytes = (p, n) => Buffer.from(koffi.decode(p, koffi.array('uint8', n)));
  const alive = () => !err(c);
  function atom(n) { if (atoms[n]) return atoms[n]; const r = atomR(c, atomQ(c, 0, n.length, n), null); if (!r) return 0; const v = bytes(r, 12).readUInt32LE(8); free(r); return atoms[n] = v; }
  function prop(w, n) { const r = propR(c, propQ(c, 0, w, atom(n), 0, 0, 4096), null); if (!r) return null; try { const len = propL(r); return len > 0 ? bytes(propV(r), len) : null; } finally { free(r); } }
  const u32s = b => { const o = []; for (let i = 0; b && i + 4 <= b.length; i += 4) o.push(b.readUInt32LE(i)); return o; };
  const u32 = (w, n) => u32s(prop(w, n))[0] || 0, str = (w, n) => { const b = prop(w, n); return b ? b.toString('utf8').replace(/\0+$/, '') : ''; };
  function msg(w, type, data) { const b = Buffer.alloc(32); b[0] = 33; b[1] = 32; b.writeUInt32LE(w, 4); b.writeUInt32LE(atom(type), 8); data.forEach((v, i) => b.writeUInt32LE(v >>> 0, 12 + i * 4)); send(c, 0, root, 0x180000, b); flush(c); }
  return {
    alive,
    active: () => u32(root, '_NET_ACTIVE_WINDOW'),
    pid: w => u32(w, '_NET_WM_PID'),
    list() {
      const skipT = ['DESKTOP', 'DOCK', 'SPLASH', 'NOTIFICATION', 'TOOLTIP', 'MENU'].map(t => atom('_NET_WM_WINDOW_TYPE_' + t)), skipS = atom('_NET_WM_STATE_SKIP_TASKBAR'), out = [];
      for (const w of u32s(prop(root, '_NET_CLIENT_LIST'))) {
        if (u32s(prop(w, '_NET_WM_WINDOW_TYPE')).some(a => skipT.includes(a)) || u32s(prop(w, '_NET_WM_STATE')).includes(skipS)) continue;
        const title = str(w, '_NET_WM_NAME') || str(w, 'WM_NAME'); if (title) out.push({ h: w, pid: u32(w, '_NET_WM_PID'), title, cls: str(w, 'WM_CLASS').split('\0').pop() });
      }
      return out;
    },
    full: w => !!w && u32s(prop(w, '_NET_WM_STATE')).includes(atom('_NET_WM_STATE_FULLSCREEN')),
    desktopType: w => u32s(prop(w, '_NET_WM_WINDOW_TYPE')).includes(atom('_NET_WM_WINDOW_TYPE_DESKTOP')),
    activate: w => msg(w, '_NET_ACTIVE_WINDOW', [2, 0, 0]),
    close: w => msg(w, '_NET_CLOSE_WINDOW', [0, 2]),
    down() { const r = ptrR(c, ptrQ(c, root), null); if (!r) return false; const m = bytes(r, 28).readUInt16LE(24); free(r); return !!(m & 0x700); }
  };
};
