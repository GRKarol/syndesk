// Lista otwartych okien Windows bez PowerShella: te same reguly co Win.List w sysd.ps1, tylko w procesie programu (ok. 1 ms zamiast wywolania skryptu).
module.exports = function (koffi) {
  const u = koffi.load('user32.dll'), k = koffi.load('kernel32.dll'), d = koffi.load('dwmapi.dll'), H = 'intptr', f = (l, r, n, a) => l.func('__stdcall', n, r, a);
  const topW = f(u, H, 'GetTopWindow', [H]), get = f(u, H, 'GetWindow', [H, 'uint32']), vis = f(u, 'bool', 'IsWindowVisible', [H]), gl = f(u, 'int32', 'GetWindowLongW', [H, 'int']), text = f(u, 'int', 'GetWindowTextW', [H, 'void *', 'int']), cls = f(u, 'int', 'GetClassNameW', [H, 'void *', 'int']), pidOf = f(u, 'uint32', 'GetWindowThreadProcessId', [H, 'void *']);
  const attr = f(d, 'int32', 'DwmGetWindowAttribute', [H, 'uint32', 'void *', 'uint32']), open = f(k, H, 'OpenProcess', ['uint32', 'bool', 'uint32']), close = f(k, 'bool', 'CloseHandle', [H]), img = f(k, 'bool', 'QueryFullProcessImageNameW', [H, 'uint32', 'void *', 'void *']), post = f(u, 'bool', 'PostMessageW', [H, 'uint32', 'uintptr', 'intptr']);
  const b4 = Buffer.alloc(4), buf = Buffer.alloc(1024), str = n => buf.toString('utf16le', 0, n * 2); let cache = new Map(), aids = new Map(), frames = new Map(), rest = new Map();
  function exeOf(pid) { const h = open(0x1000, false, pid); if (!h) return ''; try { b4.writeUInt32LE(512); return img(h, 0, buf, b4) ? str(b4.readUInt32LE()) : ''; } finally { close(h); } }
  // Identyfikator programu ze Sklepu (AppUserModelID): z niego jest ikona i laczenie okien jednego programu. Zwykly program go nie ma.
  let aumid = null; try { aumid = f(k, 'int32', 'GetApplicationUserModelId', [H, 'void *', 'void *']); } catch {}
  const child = f(u, H, 'FindWindowExW', [H, H, 'str16', 'str16']);
  function aidOf(pid) { if (!aumid || !pid) return ''; const h = open(0x1000, false, pid); if (!h) return ''; try { b4.writeUInt32LE(512); return aumid(h, b4, buf) ? '' : str(Math.max(0, b4.readUInt32LE() - 1)); } finally { close(h); } }
  // ramka ApplicationFrameHost: wlasciwy program siedzi w oknie w srodku. Uspiony program chowa to okno, wtedy zostaje ostatni znany
  function frameAid(h) { const c = child(h, 0, 'Windows.UI.Core.CoreWindow', null); if (!c) return ''; pidOf(c, b4); return aidOf(b4.readUInt32LE()); }
  // Okno 0x0 z flaga "widoczne": nic nie pokazuje. Bywa zaslepka (OpenWith.exe), a bywa wlascicielem prawdziwego okna (starsze programy), wtedy liczy sie tamto.
  function owned(own) { const seen = new Set(); let h = topW(0); for (let i = 0; h && i < 3000 && !seen.has(h); i++, h = get(h, 2)) { seen.add(h); if (get(h, 4) === own && vis(h) && !cloak(h) && !flat(h)) return h; } return 0; }
  const flat = h => { const r = rc(h); return !!r && !iconic(h) && (r.r - r.l < 1 || r.b - r.t < 1); };
  let odd = [];
  // okno pominiete na liscie (narzedziowe albo bez tytulu): takie jest "Wybierz aplikacje", a dziennik ma je widziec
  function skipped(h, nr) { pidOf(h, b4); const pid = b4.readUInt32LE(), exe = rest.has(pid) ? rest.get(pid) : exeOf(pid); nr.set(pid, exe); if (/[\\/]OpenWith\.exe$/i.test(exe)) odd.push({ h, pid, cls: '', exe }); }
  function list() {
    const out = [], seen = new Set(), next = new Map(), na = new Map(), nf = new Map(), nr = new Map(); odd = []; let h = topW(0);
    for (let i = 0; h && i < 3000 && !seen.has(h); i++, h = get(h, 2)) {
      seen.add(h); if (!vis(h)) continue; b4.writeInt32LE(0); attr(h, 14, b4, 4); if (b4.readInt32LE()) continue;
      const ex = gl(h, -20), tool = ex & 0x80, app = ex & 0x40000; if (tool && !app || get(h, 4) && !app) { skipped(h, nr); continue; }
      const n = text(h, buf, 256); if (!n) { skipped(h, nr); continue; } const title = str(n), c = str(cls(h, buf, 64)); pidOf(h, b4); const pid = b4.readUInt32LE();
      if (/^(SynDesk|Program Manager|Settings)$/.test(title) && /Progman|Chrome_WidgetWin/.test(c)) continue;
      if (/^(Progman|WorkerW|Shell_TrayWnd|Shell_SecondaryTrayWnd|XamlExplorerHostIslandWindow|Windows\.UI\.Core\.CoreWindow)$/.test(c)) continue;
      // numer procesu bywa uzyty ponownie, wiec sciezka jest pamietana tylko dopoki proces ma okna
      let exe = '', aid = ''; if (c !== 'ApplicationFrameWindow') { exe = cache.has(pid) ? cache.get(pid) : exeOf(pid); next.set(pid, exe); aid = aids.has(pid) ? aids.get(pid) : aidOf(pid); na.set(pid, aid); } else { aid = frames.get(h) || frameAid(h); nf.set(h, aid); }
      if (flat(h)) { const o = owned(h); odd.push({ h, pid, cls: c, exe }); if (!o) continue; const m = text(o, buf, 256), t = m ? str(m) : title; out.push({ h: o, pid, cls: str(cls(o, buf, 64)), title: t, exe, aid }); continue; }
      out.push({ h, pid, cls: c, title, exe, aid });
    }
    cache = next; aids = na; frames = nf; rest = nr; const uniq = new Set(); return out.filter(w => !uniq.has(w.h) && uniq.add(w.h));   // okno z wlasnym przyciskiem mogloby wejsc drugi raz przez wlasciciela
  }
  // okna od gory do dolu razem z polozeniem (piksele ekranu): do szkla, wiec bez wlasnych, zwinietych i przepuszczajacych klikniecia nakladek
  const rectOf = f(u, 'bool', 'GetWindowRect', [H, 'void *']), iconic = f(u, 'bool', 'IsIconic', [H]), zoomed = f(u, 'bool', 'IsZoomed', [H]), isWin = f(u, 'bool', 'IsWindow', [H]), hung = f(u, 'bool', 'IsHungAppWindow', [H]), b16 = Buffer.alloc(16);
  const rc = h => rectOf(h, b16) ? { l: b16.readInt32LE(0), t: b16.readInt32LE(4), r: b16.readInt32LE(8), b: b16.readInt32LE(12) } : null;
  const cloak = h => { b4.writeInt32LE(0); attr(h, 14, b4, 4); return b4.readInt32LE(); };
  function stack(own) {
    const out = [], seen = new Set(); let h = topW(0);
    for (let i = 0; h && i < 3000 && !seen.has(h); i++, h = get(h, 2)) {
      seen.add(h); if (!vis(h) || iconic(h) || gl(h, -20) & 0x20 || cloak(h)) continue; pidOf(h, b4); if (b4.readUInt32LE() === own) continue;
      const r = rc(h); if (!r || r.r - r.l < 8 || r.b - r.t < 8) continue; const n = text(h, buf, 256), title = n ? str(n) : ''; out.push({ h, cls: str(cls(h, buf, 64)), title, ...r });
    }
    return out;
  }
  const probe = h => { h = Number(h); if (!isWin(h)) return { alive: false }; const r = rc(h) || {}; return { alive: true, vis: vis(h), iconic: iconic(h), zoomed: zoomed(h), hung: hung(h), cloaked: cloak(h), cls: str(cls(h, buf, 64)), rect: [r.l, r.t, r.r, r.b].join(), ex: (gl(h, -20) >>> 0).toString(16) }; };
  // kto uruchomil proces i z jaka linia polecen (do dziennika). Klasa 0 = rodzic, klasa 60 = linia polecen
  let nq = null;
  function who(pid) {
    const r = { cmd: '', ppid: 0, parent: '' }, h = open(0x1000, false, pid); if (!h) return r;
    try {
      if (!nq) nq = f(koffi.load('ntdll.dll'), 'int32', 'NtQueryInformationProcess', [H, 'int', 'void *', 'uint32', 'void *']);
      const b = Buffer.alloc(48), l = Buffer.alloc(66000), n = Buffer.alloc(4); if (!nq(h, 0, b, 48, n)) r.ppid = Number(b.readBigUInt64LE(40));
      if (!nq(h, 60, l, l.length, n)) r.cmd = l.toString('utf16le', 16, 16 + l.readUInt16LE(0));
    } finally { close(h); }
    if (r.ppid) r.parent = exeOf(r.ppid); return r;
  }
  // laczny czas procesora programu o danej nazwie pliku (sekundy) i liczba jego procesow
  const kall = f(k, 'bool', 'K32EnumProcesses', ['void *', 'uint32', 'void *']), ptimes = f(k, 'bool', 'GetProcessTimes', [H, 'void *', 'void *', 'void *', 'void *']), big = Buffer.alloc(16384), ft = [0, 1, 2, 3].map(() => Buffer.alloc(8)); let names = new Map();
  function cpuOf(file) {
    if (!kall(big, big.length, b4)) return { cpu: 0, n: 0 }; const cnt = b4.readUInt32LE() / 4, next = new Map(); let cpu = 0, n = 0; const end = '\\' + file.toLowerCase();
    for (let i = 0; i < cnt; i++) { const pid = big.readUInt32LE(i * 4); if (!pid) continue; const hit = names.has(pid) ? names.get(pid) : exeOf(pid).toLowerCase().endsWith(end); next.set(pid, hit); if (!hit) continue;
      const h = open(0x1000, false, pid); if (!h) continue; if (ptimes(h, ...ft)) { cpu += Number(ft[2].readBigUInt64LE() + ft[3].readBigUInt64LE()) / 1e7; n++; } close(h); }
    names = next; return { cpu, n };
  }
  // ostatnio uzywane programy (rejestr UserAssist), to samo co Get-Recents w sysd.ps1
  const adv = koffi.load('advapi32.dll'), rOpen = f(adv, 'int32', 'RegOpenKeyExW', [H, 'str16', 'uint32', 'uint32', 'void *']), rEnum = f(adv, 'int32', 'RegEnumValueW', [H, 'uint32', 'void *', 'void *', 'void *', 'void *', 'void *', 'void *']), rClose = f(adv, 'int32', 'RegCloseKey', [H]);
  const rot = s => s.replace(/[a-z]/gi, c => { const n = c.charCodeAt(0), a = n < 97 ? 65 : 97; return String.fromCharCode((n - a + 13) % 26 + a); });
  function recents() {
    const res = [], k8 = Buffer.alloc(8), nm = Buffer.alloc(4096), dt = Buffer.alloc(4096), nl = Buffer.alloc(4), dl = Buffer.alloc(4);
    for (const g of ['{CEBFF5CD-ACE2-4F4F-9178-9926F41749EA}', '{F4E57C4B-2036-45F0-A9AB-443BCFE33D9F}']) {
      if (rOpen(-2147483647, `Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\UserAssist\\${g}\\Count`, 0, 0x20019, k8)) continue; const key = Number(k8.readBigInt64LE());
      for (let i = 0; i < 20000; i++) { nl.writeUInt32LE(2048); dl.writeUInt32LE(4096); const e = rEnum(key, i, nm, nl, null, null, dt, dl); if (e === 259) break; if (e || dl.readUInt32LE() < 68) continue;
        const t = dt.readBigInt64LE(60); if (t <= 0n) continue; res.push({ n: rot(nm.toString('utf16le', 0, nl.readUInt32LE() * 2)), c: dt.readUInt32LE(4), f: dt.readUInt32LE(12), t: Number(t / 10000n) - 11644473600000 }); }
      rClose(key);
    }
    return res.filter(r => !/^UEME_|SynDesk|electron|powershell|cmd\.exe|conhost|uninstall|setup|update|installer|msiexec|rundll32|Microsoft\.Windows\.(Explorer|Search)/i.test(r.n)).sort((a, b) => b.t - a.t).slice(0, 80);
  }
  return { list, odd: () => odd, who, exeOf, stack, probe, isWin: h => isWin(Number(h)), hung: h => hung(Number(h)), cpuOf, recents, close: h => post(Number(h), 0x10, 0, 0) };
};
