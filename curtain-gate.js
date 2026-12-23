// Zaslona na czas odblokowania / startu: stoi na ekranie, dopoki pulpit nie zglosi gotowosci.
// Zasada nadrzedna: nigdy nie blokuje dostepu. Po odblokowaniu zawsze dziala twardy limit czasu, a klik zdejmuje ja od razu.
// Czysta logika (testy: test/curtain.test.js), okno i zdarzenia Windows sa w main.js.
const MAX_HARD = 25000;
class CurtainGate {
  constructor({ show, hide, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout, minMs = 350 }) {
    Object.assign(this, { show, hide, now, setTimer, clearTimer, minMs });
    this.state = 'idle'; this.need = new Set(); this.have = new Set(); this.hardT = null; this.minT = null;
  }
  get up() { return this.state !== 'idle'; }
  // ekran wlasnie sie blokuje: zaslona staje pod ekranem blokady i czeka
  arm() {
    if (this.state !== 'idle') this._timers();
    const fresh = this.state === 'idle';
    this.state = 'armed'; this.armedAt = this.now(); this.sawLocked = false; this.freeSeen = 0; this.have.clear();
    if (fresh) this.show();
  }
  // odblokowane albo start programu: czekamy na sygnaly, najwyzej hardMs
  release(need, hardMs) {
    if (this.state === 'waiting') return;
    if (this.state === 'idle') this.show();
    this.state = 'waiting'; this.t0 = this.now(); this.need = new Set(need); this.have.clear();
    const hard = Math.min(MAX_HARD, Math.max(500, Number(hardMs) || 6000));
    this.hardT = this.setTimer(() => this._done('timeout'), hard);
    this._check();
  }
  signal(name) { if (this.state === 'waiting') { this.have.add(name); this._check(); } }
  // zdarzenie odblokowania potrafi sie zgubic, wiec stan blokady sprawdzamy tez pytaniem; true = trzeba wywolac release
  poll(isLocked) {
    if (this.state !== 'armed') return false;
    if (isLocked) { this.sawLocked = true; this.freeSeen = 0; return false; }
    this.freeSeen++;
    return this.sawLocked ? this.freeSeen >= 2 : this.now() - this.armedAt > 8000;
  }
  abort(reason) { if (this.up) this._done(reason || 'abort'); }
  _check() {
    if ([...this.need].some(n => !this.have.has(n))) return;
    const left = this.minMs - (this.now() - this.t0);
    if (left <= 0) this._done('ready'); else if (!this.minT) this.minT = this.setTimer(() => { this.minT = null; this._done('ready'); }, left);
  }
  _timers() { this.clearTimer(this.hardT); this.clearTimer(this.minT); this.hardT = this.minT = null; }
  _done(reason) {
    if (this.state === 'idle') return;
    this._timers(); const ms = this.state === 'waiting' ? this.now() - this.t0 : 0; const missing = [...this.need].filter(n => !this.have.has(n));
    this.state = 'idle'; this.hide(reason, ms, missing);
  }
}
module.exports = { CurtainGate, MAX_HARD };
