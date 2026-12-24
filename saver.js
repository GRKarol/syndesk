// Oszczedzanie energii Windows (Battery saver, od 24H2 Energy saver). Windows nie ma publicznego polecenia "wlacz", wiec idziemy przez opisane ustawienie:
// prog baterii w biezacym planie zasilania (ESBATTTHRESHOLD: 100 = zawsze, 0 = nigdy) i ponowne zastosowanie planu. Poprzednie progi czekaja w pliku i wracaja po wylaczeniu.
// Na zasilaczu starszy Windows trybu nie wlacza wcale; od 24H2 ustawiamy tez prog dla zasilacza, ale czy zadziala, mowi dopiero odczyt stanu.
const fs = require('fs');
const NEW = 26100, GRACE = 5000;   // 24H2; tyle ms Windows dostaje na przelaczenie, zanim uwierzymy odczytowi

class Saver {
  constructor({ api, file, log = () => {}, now = Date.now }) {
    Object.assign(this, { api, file, log, now, saved: null, want: null, at: 0, fail: false, resume: false });
    try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (j.saved && /^[0-9a-f]{32}$/.test(j.saved.scheme)) this.saved = j.saved; this.resume = !!j.resume; } catch {}
  }
  store(resume) {
    try { if (this.saved || resume) { fs.writeFileSync(this.file + '.tmp', JSON.stringify({ saved: this.saved, resume: !!resume })); fs.renameSync(this.file + '.tmp', this.file); } else fs.rmSync(this.file, { force: true }); return true; }
    catch (e) { this.log('oszczedzanie: ' + e.message); return false; }
  }
  // null = tego komputera to nie dotyczy (brak baterii albo progu), przelacznika nie pokazujemy
  view() {
    const s = this.api.status(), g = s && s.batt && this.api.scheme(); if (!g || this.api.read(g, false) === null) return null;
    if (!this.api.allowed(false)) return { on: s.on, blocked: true, note: '' };
    const age = this.now() - this.at, armed = !!this.saved && this.saved.mode === 'on'; let on = s.on, note = '';
    if (this.fail && age < 60000) note = 'refused';
    else if (this.want !== null && age < GRACE) on = this.want;
    else if (armed && !s.on && s.ac) { on = true; note = this.api.build >= NEW ? 'acnew' : 'ac'; }
    else if (armed && !s.on) note = 'ignored';
    else if (this.want === false && s.on && age < 60000) note = 'still';
    return { on, note };
  }
  level(s, o) { return s.ac ? o.ac || 0 : o.dc; }
  // prog na czas trybu; oryginal trafia na dysk, zanim cokolwiek zmienimy
  hold(mode, v) {
    if (this.saved && !this.restore()) return false;
    const g = this.api.scheme(), dc = g && this.api.read(g, false), ac = g && this.api.build >= NEW && this.api.allowed(true) ? this.api.read(g, true) : null; if (!g || dc === null) return false;
    this.saved = { scheme: g, mode, v, dc, ac }; if (!this.store()) { this.saved = null; return false; }
    const ok = this.api.write(g, false, v); if (ok && ac !== null) this.api.write(g, true, v);
    if (ok && this.api.apply() && this.api.read(g, false) === v) return true;
    this.restore(); return false;
  }
  restore() {
    const o = this.saved; if (!o) return true; let ok = true;
    // prog zmieniony w miedzyczasie w ustawieniach Windows to nowsza decyzja, zostaje. Skasowany plan = nie ma czego oddawac
    for (const [side, v] of [[false, o.dc], [true, o.ac]]) if (v !== null && this.api.read(o.scheme, side) === o.v && !this.api.write(o.scheme, side, v)) ok = false;
    this.api.apply(); if (ok) { this.saved = null; this.store(); } else this.log('oszczedzanie: nie udalo sie oddac progu'); return ok;
  }
  set(on) {
    const s = this.api.status(), v = this.view(); if (!s || !v || v.blocked) return { ok: false }; let ok;
    if (on) ok = this.hold('on', 100);
    else {
      ok = this.restore(); const g = this.api.scheme(), now = { dc: this.api.read(g, false), ac: this.api.build >= NEW ? this.api.read(g, true) : 0 };
      // ponizej progu uzytkownika samo oddanie progu nic by nie wylaczylo: trzymamy 0 do naladowania, potem wraca jego wartosc
      if (ok && this.level(s, now) >= Math.max(1, s.pct)) ok = this.hold('off', 0);
    }
    this.want = !!on; this.at = this.now(); this.fail = !ok; this.log(`oszczedzanie: ${on ? 'wlacz' : 'wylacz'} ${ok ? 'ok' : 'odmowa'}, zasilacz=${+s.ac} bateria=${s.pct}`); return { ok };
  }
  tick() {
    const o = this.saved; if (!o) return; const s = this.api.status(), g = this.api.scheme(); if (!s || !g) return;
    if (o.mode === 'on') { if (g !== o.scheme) this.hold('on', 100); }   // Windows przelaczyl plan zasilania
    else if (g !== o.scheme || this.level(s, o) < s.pct) this.restore();
  }
  // po awarii tryb trwa dalej, po zamknieciu Windows wlacza sie ponownie, po wylaczeniu SynDeska nie
  begin() { if (this.resume && !this.saved) { this.set(true); if (!this.saved) this.store(); } this.resume = false; this.tick(); }
  end(ending) { const on = !!this.saved && this.saved.mode === 'on'; if (this.restore() && ending && on) this.store(true); }
}

// GUID w pamieci Windows: trzy pierwsze pola od konca
const guid = s => { const b = Buffer.from(s.replace(/-/g, ''), 'hex'); b.subarray(0, 4).reverse(); b.subarray(4, 6).reverse(); b.subarray(6, 8).reverse(); return b; };
const SUB = guid('de830923-a562-41af-a086-e3a2c6bad2da'), THR = guid('e69653ca-cf7f-4f05-aa73-cb833fa90ad4');
function winApi(koffi, build) {
  const p = koffi.load('powrprof.dll'), k = koffi.load('kernel32.dll'), f = (l, r, n, a) => l.func('__stdcall', n, r, a), V = 'void *', H = 'intptr';
  const active = f(p, 'uint32', 'PowerGetActiveScheme', [H, V]), setActive = f(p, 'uint32', 'PowerSetActiveScheme', [H, V]), check = (() => { try { return f(p, 'uint32', 'PowerSettingAccessCheck', ['int', V]); } catch { return () => 0; } })();
  const free = f(k, H, 'LocalFree', [H]), stat = f(k, 'bool', 'GetSystemPowerStatus', [V]), copy = f(k, 'void', 'RtlMoveMemory', [V, H, 'uintptr']);
  const [rDc, rAc] = ['DC', 'AC'].map(n => f(p, 'uint32', `PowerRead${n}ValueIndex`, [H, V, V, V, V])), [wDc, wAc] = ['DC', 'AC'].map(n => f(p, 'uint32', `PowerWrite${n}ValueIndex`, [H, V, V, V, 'uint32']));
  const cur = () => { const b = Buffer.alloc(8), g = Buffer.alloc(16); if (active(0, b)) return null; const at = Number(b.readBigInt64LE()); if (!at) return null; copy(g, at, 16); free(at); return g; }, raw = h => Buffer.from(h, 'hex');
  return {
    build, scheme: () => { const g = cur(); return g && g.toString('hex'); }, allowed: ac => check(ac ? 0 : 1, THR) === 0,
    read: (g, ac) => { const b = Buffer.alloc(4); return (ac ? rAc : rDc)(0, raw(g), SUB, THR, b) ? null : b.readUInt32LE(); }, write: (g, ac, v) => (ac ? wAc : wDc)(0, raw(g), SUB, THR, v) === 0,
    apply: () => { const g = cur(); return !!g && setActive(0, g) === 0; },
    status: () => { const b = Buffer.alloc(12); if (!stat(b) || b[0] > 1) return null; return { batt: b[1] !== 255 && !(b[1] & 128), ac: b[0] === 1, pct: Math.min(100, b[2]), on: b[3] === 1 }; }
  };
}
// atrapa do testow i prob wygladu: SYNDESK_SAVER="ac=1,pct=40,dc=20,build=22631,blocked=1,batt=0"
function simApi(txt = '') {
  const o = { batt: 1, ac: 0, pct: 60, build: NEW, dc: 20, acv: 0, blocked: 0, deny: 0, dead: 0 }; for (const m of String(txt).matchAll(/([a-z]+)=(\d+)/g)) o[m[1]] = +m[2];
  const g = 'a'.repeat(32), T = { [g]: [o.dc, o.acv] };
  return { o, T, g, get build() { return o.build; }, scheme() { return this.g; }, allowed: () => !o.blocked, read: (s, ac) => T[s] ? T[s][+ac] : null, write: (s, ac, v) => { if (o.deny || !T[s]) return false; T[s][+ac] = v; return true; }, apply: () => !o.deny,
    status() { const t = T[this.g][o.ac]; return { batt: !!o.batt, ac: !!o.ac, pct: o.pct, on: !o.dead && (!o.ac || o.build >= NEW) && t > 0 && o.pct <= t }; } };
}
module.exports = { Saver, winApi, simApi, guid };
