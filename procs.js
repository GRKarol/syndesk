// Co zuzywa procesor i pamiec: lista programow do panelu po kliknieciu w widget obciazenia. Pobierana tylko, gdy panel jest otwarty.
// Windows: jedno wywolanie NtQuerySystemInformation (bez otwierania procesow), Linux: /proc, macOS: ps.
const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const base = p => String(p || '').split(/[\\/]/).pop();

/* ---------- odczyt ---------- */
// uklad SYSTEM_PROCESS_INFORMATION na 64 bitach; nazwa lezy w tym samym buforze, wiec czytam ja przez przesuniecie od jego adresu
function parseNt(b, len, at) {
  const out = []; let o = 0;
  for (let i = 0; i < 20000 && o + 256 <= len; i++) {
    const n = b.readUInt16LE(o + 56), p = b.readBigUInt64LE(o + 64), rel = p ? Number(p - at) : -1, pid = Number(b.readBigUInt64LE(o + 80));
    const name = n && rel >= 0 && rel + n <= len ? b.toString('utf16le', rel, rel + n) : '';
    if (pid) out.push({ pid, ppid: Number(b.readBigUInt64LE(o + 88)), name: name || 'pid ' + pid, born: String(b.readBigInt64LE(o + 32)), cpu: Number(b.readBigInt64LE(o + 40) + b.readBigInt64LE(o + 48)) / 1e7, mem: Number(b.readBigInt64LE(o + 8)) || Number(b.readBigUInt64LE(o + 144)), ses: b.readUInt32LE(o + 100) });
    const nx = b.readUInt32LE(o); if (!nx) break; o += nx;
  }
  return out;
}
function winReader(koffi, exeOf) {
  const nt = koffi.load('ntdll.dll'), q = nt.func('__stdcall', 'NtQuerySystemInformation', 'int32', ['int', 'void *', 'uint32', 'void *']), n4 = Buffer.alloc(4); let b = Buffer.alloc(1 << 20), exes = new Map();
  return () => {
    let r; for (let i = 0; i < 6; i++) { r = q(5, b, b.length, n4); if ((r >>> 0) !== 0xC0000004) break; b = Buffer.alloc(Math.max(b.length * 2, n4.readUInt32LE() + 65536)); }
    if (r) throw new Error('NtQuery ' + (r >>> 0).toString(16)); const l = parseNt(b, b.length, BigInt(koffi.address(b))), next = new Map();
    for (const p of l) { const k = p.pid + ':' + p.born; p.exe = exes.has(k) ? exes.get(k) : p.ses ? exeOf(p.pid) : ''; next.set(k, p.exe); } exes = next; return l;
  };
}
function parseStat(t) { const a = t.indexOf('('), z = t.lastIndexOf(')'), f = t.slice(z + 2).split(' '); return { pid: parseInt(t), name: t.slice(a + 1, z), ppid: +f[1], cpu: (+f[11] + +f[12]) / 100, born: f[19] }; }
async function linuxReader() {
  const out = [], page = 4096;
  await Promise.all((await fs.promises.readdir('/proc')).filter(x => /^\d+$/.test(x)).map(async pid => { try {
    const d = '/proc/' + pid, [s, m, st, exe] = await Promise.all([fs.promises.readFile(d + '/stat', 'utf8'), fs.promises.readFile(d + '/statm', 'utf8'), fs.promises.stat(d), fs.promises.readlink(d + '/exe').catch(() => '')]);
    const p = parseStat(s), q = m.split(' '); if (p.ppid === 2 || p.pid === 2) return; exe && (p.name = base(exe.replace(/ \(deleted\)$/, ''))); out.push({ ...p, exe: exe.replace(/ \(deleted\)$/, ''), mem: Math.max(0, q[1] - q[2]) * page, uid: st.uid });
  } catch {} })); return out;
}
const psTime = t => { const m = /^(?:(\d+)-)?(?:(\d+):)?(\d+):([\d.]+)$/.exec(t); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + +m[3] * 60 + +m[4] : 0; };
function parsePs(t) { return String(t).split('\n').map(l => /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+([\d:.-]+)\s+(\w{3}\s+\w{3}\s+\d+\s+[\d:]+\s+\d+)\s+(.+)$/.exec(l)).filter(Boolean).map(m => { const app = /^(.*?\.app)\//.exec(m[7]); return { pid: +m[1], ppid: +m[2], uid: +m[3], mem: m[4] * 1024, cpu: psTime(m[5]), born: m[6], exe: app ? app[1] : m[7], raw: m[7], name: base(app ? app[1] : m[7]).replace(/\.app$/, '') }; }); }
const macReader = () => new Promise((res, rej) => execFile('ps', ['-Axo', 'pid=,ppid=,uid=,rss=,time=,lstart=,comm='], { timeout: 4000, maxBuffer: 8e6, env: { ...process.env, LC_ALL: 'C' } }, (e, o) => e ? rej(e) : res(parsePs(o))));

/* ---------- co wolno zakonczyc ---------- */
const WSYS = /^(system|registry|secure system|memory compression|idle|smss|csrss|wininit|winlogon|services|lsass|lsaiso|svchost|dwm|fontdrvhost|explorer|sihost|ctfmon|taskhostw|runtimebroker|conhost|dllhost|searchhost|startmenuexperiencehost|shellexperiencehost|textinputhost|applicationframehost|systemsettings|audiodg|spoolsv|wudfhost|msmpeng|nissrv|securityhealth\w*)(\.exe)?$/i, WFREE = /\\windows\\(system32\\|syswow64\\)?(notepad|mspaint)\.exe$/i;
const LSYS = /^(systemd|\(sd-pam\)|init|dbus-(daemon|broker.*)|Xorg|Xwayland|gnome-(shell|session.*|keyring.*)|gdm.*|sddm.*|lightdm.*|kwin.*|plasmashell|ksmserver|kded\d?|mutter.*|cinnamon.*|xfce4-session|xfwm4|mate-session|marco|openbox|sway|Hyprland|pipewire.*|wireplumber|pulseaudio|polkit.*|xdg-.*|at-spi.*|ibus.*|fcitx.*|login|sshd|bash|zsh|fish)$/;
// '' = wolno, 'self' = SynDesk, 'sys' = system albo proces, do ktorego zwykly program nie ma dostepu
function guard(p, own, plat, uid) {
  if (own.has(p.pid) || /^syndesk/i.test(p.name)) return 'self';
  if (p.pid <= 4) return 'sys';
  if (plat === 'win32') return !p.ses || !p.exe || WSYS.test(p.name) || (/^[a-z]:\\windows\\/i.test(p.exe) && !WFREE.test(p.exe)) ? 'sys' : '';
  if (p.uid !== uid) return 'sys'; if (plat === 'darwin') return /^\/(System|usr|sbin|bin|Library\/Apple)\//.test(p.exe) || /^(loginwindow|Finder|Dock|WindowServer)$/.test(p.name) ? 'sys' : '';
  return LSYS.test(p.name) ? 'sys' : '';
}
// SynDesk, jego procesy potomne i wszystko, z czego sam wystartowal
function family(list, seed) {
  const own = new Set(seed), by = new Map(list.map(p => [p.pid, p])), kids = new Map(); for (const p of list) { if (!kids.has(p.ppid)) kids.set(p.ppid, []); kids.get(p.ppid).push(p); }
  const q = [...own]; while (q.length) { const id = q.pop(), me = by.get(id); for (const c of kids.get(id) || []) if (!own.has(c.pid) && (!me || later(c, me))) { own.add(c.pid); q.push(c.pid); } }
  return own;
}
// numer rodzica bywa uzyty ponownie: dziecko nie moze byc starsze od rodzica
const later = (c, p) => { const a = Number(c.born), b = Number(p.born); return !(a < b); };

/* ---------- probki i grupy ---------- */
class Procs {
  constructor({ read, kill, own, plat = process.platform, uid = process.getuid ? process.getuid() : 0, cores = 1, total = 1, now = Date.now, wait = ms => new Promise(r => setTimeout(r, ms)) }) { Object.assign(this, { read, kill, own, plat, uid, cores, total, now, wait }); this.prev = null; }
  key(p) { return this.plat === 'win32' ? (p.exe || p.name).toLowerCase() : p.exe || p.name; }
  async sample() {
    const t = this.now(), list = await this.read(), old = this.prev && t - this.prev.t < 20000 ? this.prev : null, own = family(list, this.own()), g = new Map();
    for (const p of list) {
      const w = guard(p, own, this.plat, this.uid), k = w === 'self' ? 'self' : this.key(p); let e = g.get(k); if (!e) g.set(k, e = { key: k, name: w === 'self' ? 'SynDesk' : p.name.replace(/\.exe$/i, ''), exe: w === 'self' ? '' : p.exe || '', n: 0, mem: 0, cpu: null, lock: '', pids: [] });
      e.n++; e.mem += p.mem; e.pids.push(p); if (w) e.lock = e.lock === 'self' ? 'self' : w;
      if (old) { const q = old.cpu.get(p.pid + ':' + p.born); e.cpu = (e.cpu || 0) + Math.max(0, p.cpu - (q === undefined ? p.cpu : q)); }
    }
    const dt = old ? Math.max(.2, (t - old.t) / 1000) : 1; if (!old || dt >= .2) this.prev = { t, cpu: new Map(list.map(p => [p.pid + ':' + p.born, p.cpu])) };
    for (const e of g.values()) if (e.cpu !== null) e.cpu = Math.min(100, e.cpu / dt / this.cores * 100); return g;
  }
  async list() { const g = await this.sample(); return { total: this.total, cores: this.cores, items: [...g.values()].map(({ pids, ...e }) => ({ ...e, cpu: e.cpu === null ? null : Math.round(e.cpu * 10) / 10 })), }; }
  // stan i zasady sprawdzam od nowa w chwili zamykania, nie wierze temu, co przyszlo z okna
  async pick(key) { const list = await this.read(), own = family(list, this.own()), l = list.filter(p => guard(p, own, this.plat, this.uid) !== 'self' && this.key(p) === key); return { l, lock: !l.length ? 'gone' : l.map(p => guard(p, own, this.plat, this.uid)).find(Boolean) || '' }; }
  async end(key, soft) {
    const { l, lock } = await this.pick(key); if (lock) return { ok: lock === 'gone', err: lock }; let deny = 0;
    if (soft) { const n = await soft(new Set(l.map(p => p.pid))); if (!n) return { ok: false, err: 'nowin' }; }
    else for (const p of l) try { this.kill(p.pid); } catch (e) { if (e.code !== 'ESRCH') deny++; }
    const ids = new Set(l.map(p => p.pid + ':' + p.born)); let left = l.length;
    for (let i = 0; i < (soft ? 6 : 4) && left; i++) { await this.wait(500); left = (await this.read()).filter(p => ids.has(p.pid + ':' + p.born)).length; }
    return left ? { ok: false, err: deny ? 'deny' : soft ? 'still' : 'left', left } : { ok: true };
  }
}
module.exports = { Procs, parseNt, parseStat, parsePs, guard, family, winReader, linuxReader, macReader };
