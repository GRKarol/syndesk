// Wyspa i powiadomienia: cala logika bez Electrona, zeby dalo sie ja sprawdzic testami.
// Tresc powiadomien zyje tylko w pamieci. Nie trafia do logow, do ustawien ani do sieci.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const DEFAULT = { on: true, battery: true, levels: [15, 5], windows: true, hideText: false, newApps: true, apps: {}, secs: 6 };
function levels(v) {
  const l = (Array.isArray(v) ? v : String(v ?? '').split(/[^\d]+/)).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 99);
  return [...new Set(l)].sort((a, b) => b - a).slice(0, 6);
}
function merge(a, b) {
  b = b && typeof b === 'object' ? b : {}; const o = { ...DEFAULT, ...a };
  for (const k of ['on', 'battery', 'windows', 'hideText', 'newApps']) if (typeof b[k] === 'boolean') o[k] = b[k];
  if (b.levels !== undefined) { const l = levels(b.levels); if (l.length) o.levels = l; }
  if (Number.isFinite(b.secs)) o.secs = Math.min(20, Math.max(3, Math.round(b.secs)));
  o.apps = { ...(a && a.apps) }; if (b.apps && typeof b.apps === 'object') for (const [k, v] of Object.entries(b.apps)) if (typeof v === 'boolean') o.apps[k.toLowerCase()] = v;
  return o;
}
const appKey = aid => String(aid || '').trim().toLowerCase();
const allowed = (n, aid) => { const v = Object.prototype.hasOwnProperty.call(n.apps, appKey(aid)) ? n.apps[appKey(aid)] : undefined; return typeof v === 'boolean' ? v : n.newApps; };
// czytelna nazwa z identyfikatora Windows, gdy programu nie ma na liscie Start
function appName(aid) {
  let s = String(aid || '').trim(); if (!s) return 'Windows';
  if (/[\\/]/.test(s) || /\.exe$/i.test(s)) return s.split(/[\\/]/).pop().replace(/\.exe$/i, '');
  if (s.includes('!')) s = s.split('!')[0];
  return s.replace(/_[a-z0-9]{8,}$/i, '').split('.').filter(Boolean).pop() || s;
}

/* ---------- tresc powiadomienia ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unxml = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e.toLowerCase()] || m; const c = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); try { return String.fromCodePoint(c); } catch { return ''; } });
function parseToast(xml) {
  const out = [];
  for (const m of String(xml || '').matchAll(/<text\b([^>]*?)(?:\/>|>([\s\S]*?)<\/text>)/gi)) {
    if (/placement\s*=\s*["']attribution/i.test(m[1])) continue;   // dopisek "przez Chrome", strona itp.
    const cd = (m[2] || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_q, t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'));
    const t = unxml(cd.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim(); if (t) out.push(t);
  }
  return out.length ? { title: out[0].slice(0, 200), body: out.slice(1).join(' ').slice(0, 400) } : null;
}
// klucz bez tresci: ustawienia pamietaja, co usunieto, ale nie, co tam bylo napisane
const keyOf = (t, aid, text) => t + '|' + crypto.createHash('sha256').update(appKey(aid) + '\0' + text).digest('hex').slice(0, 16);
// starsze wersje zapisywaly "czas|tytul". Zostawiamy sam czas, tytul znika z pliku.
const cleanHidden = l => (Array.isArray(l) ? l : []).map(k => { const m = /^(\d+)(?:\|(.*))?$/s.exec(String(k)); return !m ? null : /^[0-9a-f]{16}$/.test(m[2] || '') ? m[0] : m[1]; }).filter(Boolean).slice(-200);
const isHidden = (l, it) => l.includes(it.key) || l.includes(String(it.t));

/* ---------- baza powiadomien Windows: wylacznie odczyt, z chwilowej kopii ---------- */
class ToastDb {
  constructor(src, tmp) { this.src = src; this.tmp = tmp; this.sig = ''; this.rows = null; this.at = 0; this.busy = null; this.sweep(); }
  // kopie po przerwanym programie nie moga lezec na dysku
  sweep() { try { const d = path.dirname(this.tmp), b = path.basename(this.tmp); for (const f of fs.readdirSync(d)) if (f.startsWith(b)) fs.rmSync(path.join(d, f), { recursive: true, force: true }); } catch {} }
  // tani znak "cos sie zmienilo": rozmiary i czasy plikow oraz licznik zmian z naglowka -shm (Windows opoznia czas zapisu otwartego pliku)
  async signature() {
    const s = [];
    for (const x of ['', '-wal']) { try { const st = await fs.promises.stat(this.src + x); s.push(st.size, st.mtimeMs); } catch (e) { if (!x) throw e; s.push('-'); } }
    let h; try { h = await fs.promises.open(this.src + '-shm', 'r'); const b = Buffer.alloc(48); await h.read(b, 0, 48, 0); s.push(b.toString('hex')); } catch { s.push('-'); this.noShm = true; } finally { if (h) await h.close().catch(() => {}); }
    return s.join();
  }
  read(maxAge = 300000) { return this.busy || (this.busy = this._read(maxAge).finally(() => { this.busy = null; })); }
  async _read(maxAge) {
    let sig = await this.signature(); if (this.rows && sig === this.sig && Date.now() - this.at < (this.noShm ? Math.min(maxAge, 60000) : maxAge)) return this.rows;
    let last; for (let i = 0; i < 3; i++) {
      const d = this.tmp + '-' + process.pid + '-' + i;
      try {
        await fs.promises.rm(d, { recursive: true, force: true }); await fs.promises.mkdir(d, { recursive: true });
        const f = path.join(d, 'n.db'); await fs.promises.copyFile(this.src, f);
        await fs.promises.copyFile(this.src + '-wal', f + '-wal').catch(e => { if (e.code !== 'ENOENT') throw e; });
        const after = await this.signature(); if (after !== sig && i < 2) { sig = after; continue; }   // Windows pisal w trakcie kopiowania
        const { DatabaseSync } = require('node:sqlite'), db = new DatabaseSync(f, { readOnly: true });
        try { this.rows = db.prepare("SELECT CAST(n.ArrivalTime / 10000 AS INTEGER) AS t, n.Payload AS p, h.PrimaryId AS a FROM Notification n LEFT JOIN NotificationHandler h ON h.RecordId = n.HandlerId WHERE n.Type = 'toast' ORDER BY n.ArrivalTime DESC LIMIT 60").all(); }
        finally { db.close(); }
        this.sig = sig; this.at = Date.now(); return this.rows;
      } catch (e) { last = e; } finally { await fs.promises.rm(d, { recursive: true, force: true }).catch(() => {}); }
    }
    throw last || new Error('zajeta');
  }
}
function toItems(rows) {
  const out = [];
  for (const r of rows) { const x = parseToast(Buffer.from(r.p || '').toString('utf8')); if (!x) continue; const t = Number(r.t) - 11644473600000, aid = r.a || ''; out.push({ kind: 'toast', key: keyOf(t, aid, x.title + '\0' + x.body), aid, t, ...x }); }
  return out;
}
// co przyszlo od ostatniego razu; pierwszy odczyt tylko ustala punkt startu
class Fresh {
  constructor() { this.last = null; this.keys = new Set(); }
  reset() { this.last = null; this.keys.clear(); }
  take(items) {
    const first = this.last === null, base = first ? 0 : this.last;
    const n = first ? [] : items.filter(i => i.t > base || (i.t === base && !this.keys.has(i.key)));
    this.last = items.reduce((m, i) => Math.max(m, i.t), base); this.keys = new Set(items.filter(i => i.t === this.last).map(i => i.key));
    return n.sort((a, b) => a.t - b.t);
  }
}

/* ---------- bateria: raz na prog w jednym rozladowaniu ---------- */
// SYNDESK_BATTERY na proby: "15", "5,charging", "40,mins=90", "none"
function parseSim(v) {
  const s = String(v ?? '').trim().toLowerCase(); if (s === 'none') return { has: false, charging: true, pct: -1, mins: 0 };
  const m = /^(\d{1,3})(,charging)?(?:,mins=(\d+))?$/.exec(s); return m && +m[1] <= 100 ? { has: true, charging: !!m[2], pct: +m[1], mins: +(m[3] || 0) } : null;
}
class Battery {
  constructor(fired) { this.fired = new Set(levels(fired || [])); this.alert = false; }
  // zwraca { alert: prog } | { clear: true } | null
  update(s, lv) {
    if (!s || !s.has) return null;
    if (s.charging) { const was = this.alert; this.fired.clear(); this.alert = false; return was ? { clear: true } : null; }
    if (!(s.pct >= 0 && s.pct <= 100)) return null;
    // ladowanie, ktorego nie widzielismy (uspienie, wylaczony program): wyrazny wzrost odblokowuje prog, drganie wskaznika nie
    for (const f of [...this.fired]) if (s.pct > f + 5) this.fired.delete(f);
    const hit = levels(lv).filter(l => s.pct <= l && !this.fired.has(l)); if (!hit.length) return null;
    hit.forEach(l => this.fired.add(l)); const low = Math.min(...hit);
    if ([...this.fired].some(f => f < low)) return null;   // nizszy prog juz ostrzegal
    this.alert = true; return { alert: low, critical: low === Math.min(...levels(lv)) };
  }
}

/* ---------- stan wyspy: ukryta, pigulka z licznikiem, karta, historia ---------- */
const PILL_MS = 8000, PEEK_MS = 250, LEAVE_MS = 1200, IDLE_LIST = 7000, MAX_HIST = 8;
class Island {
  constructor(now = Date.now) { this.now = now; this.hist = []; this.mode = 'hidden'; this.card = null; this.until = 0; this.pend = false; this.blocked = false; this.soft = false; this.over = false; this.overAt = 0; this.outAt = 0; this.pillAt = 0; this.secs = 6; }
  get unread() { return this.hist.filter(i => !i.seen).length; }
  stop() { return this.blocked || (this.soft && !this.hist.some(i => i.kind === 'batt' && !i.seen)); }
  push(items) {
    if (!items.length) return;
    for (const it of items) { if (it.kind === 'batt') this.hist = this.hist.filter(h => h.kind !== 'batt'); this.hist = this.hist.filter(h => h.key !== it.key); this.hist.unshift({ ...it, seen: this.mode === 'list' }); }
    this.hist = this.hist.slice(0, MAX_HIST); this.pend = true; this.flush();
  }
  flush() {
    if (!this.pend || this.stop()) return; this.pend = false; if (this.mode === 'list') return;
    const un = this.hist.filter(i => !i.seen), it = un.find(i => i.kind === 'batt') || un[0]; if (it) this.show(it);
  }
  show(it, ms) { this.card = it; this.mode = 'card'; this.until = this.now() + (ms || (it.kind === 'batt' ? (it.critical ? 15000 : 9000) : this.secs * 1000)); }
  rest() { this.card = null; const u = this.unread; if (u) { this.mode = 'pill'; this.pillAt = this.now(); this.overAt = 0; } else this.mode = 'hidden'; }
  // blocked: gra, pelny ekran, gorny pasek, blokada; soft: nikogo przy komputerze (przepuszcza tylko baterie)
  env(blocked, soft = false) {
    this.blocked = !!blocked; this.soft = !!soft;
    if (this.stop()) { if (this.mode === 'card' && this.card && !this.card.seen && !this.card.flash && this.until - this.now() > 1500) this.pend = true; if (this.mode !== 'hidden') { this.mode = 'hidden'; this.card = null; } }
    else this.flush();
  }
  // over: kursor nad wyspa; desk: na wierzchu jest pulpit SynDeska
  tick(over, desk) {
    const t = this.now(); if (this.stop()) return;
    if (over && !this.over) this.overAt = t; if (!over && this.over) this.outAt = t; this.over = over;
    if (this.mode === 'card') { if (over) this.until = Math.max(this.until, t + 1500); else if (t >= this.until) this.rest(); }
    else if (this.mode === 'list') { if (!over && t - (this.outAt || t) > (this.entered ? LEAVE_MS : IDLE_LIST)) this.close(); if (over) this.entered = true; }
    else if (this.mode === 'pill') {
      if (!this.unread) this.mode = 'hidden';
      else if (!desk && t - this.pillAt > PILL_MS) this.mode = 'hidden';   // nad programem licznik znika, zeby nic nie zaslaniac
      else if (desk && over && this.overAt && t - this.overAt >= PEEK_MS) this.show(this.hist.find(i => !i.seen), 2500);
    } else if (this.unread && desk && !this.pend) { this.mode = 'pill'; this.pillAt = t; this.overAt = 0; }
  }
  open() { if (this.mode !== 'card') return; this.mode = 'list'; this.card = null; this.entered = this.over; this.outAt = this.now(); this.seen(); }
  close() { this.mode = 'hidden'; this.card = null; }
  seen() { this.hist.forEach(i => { i.seen = true; }); this.pend = false; if (this.mode === 'pill') this.mode = 'hidden'; }
  drop(key) { this.hist = this.hist.filter(i => i.key !== key); if (this.card && this.card.key === key) this.rest(); if (this.mode === 'list' && !this.hist.length) this.close(); }
  filter(fn) { this.hist = this.hist.filter(fn); if (this.card && !this.card.flash && !fn(this.card)) this.rest(); if (!this.hist.length && this.mode !== 'card') this.close(); if (!this.hist.length) this.pend = false; }
  // ladowarka: ostrzezenia znikaja, na chwile pokazuje sie potwierdzenie
  charger(pct) { const list = this.mode === 'list'; this.hist = this.hist.filter(i => i.kind !== 'batt'); if (!this.unread) this.pend = false; if (list) { if (!this.hist.length) this.close(); return; } if (this.stop()) return; this.show({ kind: 'charge', key: 'charge', pct, t: this.now(), flash: true }, 3000); }
  get active() { return this.mode !== 'hidden' || this.pend || this.unread > 0; }
  view() { return { mode: this.mode, card: this.card, list: this.mode === 'list' ? this.hist : [], top: this.mode === 'pill' ? this.hist.filter(i => !i.seen).slice(0, 3) : [], unread: this.unread }; }
}
// ukrywanie tresci dzieje sie przed wyslaniem do okna, wiec okno nigdy jej nie dostaje
const redact = it => it && it.kind === 'toast' ? { ...it, title: '', body: '', hid: true } : it;

module.exports = { DEFAULT, levels, merge, appKey, allowed, appName, parseToast, keyOf, cleanHidden, isHidden, ToastDb, toItems, Fresh, parseSim, Battery, Island, redact, PILL_MS };
