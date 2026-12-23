// Pierwszy plan tapety wykrywany na tym komputerze: raz na tapete, w ukrytym oknie o najnizszym priorytecie, wynik zostaje w folderze danych.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { pathToFileURL } = require('url');
const VER = 1, KEEP = 60, LIMIT = 240000;
class Depth {
  constructor({ dir, pkg, log, open, low, busy }) { Object.assign(this, { dir, pkg, log: log || (() => {}), open, low: low || (() => {}), busy: busy || (() => false), bad: {}, mem: {}, job: null, next: null, timer: null }); }
  id(file) { const s = fs.statSync(file); return crypto.createHash('sha1').update([VER, path.resolve(file), s.size, Math.round(s.mtimeMs)].join('|')).digest('hex').slice(0, 20); }
  read(dir, name) {
    try { const j = JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8')); if (j.v !== VER || !Array.isArray(j.levels)) return null;
      return j.levels.map((l, i) => ({ t: l.t, area: l.area, u: 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, `${name}-${i}.webp`)).toString('base64') })); } catch { return null; }
  }
  // null = jeszcze nie policzone, [] = brak wyraznego pierwszego planu
  get(file, builtin) {
    try { if (builtin) { const p = this.read(this.pkg, path.basename(file).replace(/\.\w+$/, '')); if (p) return p; }
      const k = this.id(file); if (this.mem.k === k) return this.mem.v; if (this.bad[k] >= 2) return []; const v = this.read(this.dir, k); if (v) this.mem = { k, v }; return v; } catch { return []; }
  }
  want(file, ms, done) { clearTimeout(this.timer); this.next = { file, done }; this.timer = setTimeout(() => this.pump(), ms); }
  stop() { clearTimeout(this.timer); this.next = null; if (this.win && !this.win.isDestroyed()) this.win.destroy(); }
  async pump() {
    if (this.job || !this.next) return; if (os.freemem() < 7e8 || this.busy()) { this.timer = setTimeout(() => this.pump(), 60000); return; }
    const { file, done } = this.next; this.next = null; let k; try { k = this.id(file); } catch { return; } if (this.bad[k] >= 2) return;
    this.job = k; const t0 = Date.now(); let kill;
    try {
      const w = this.win = this.open(); const r = await Promise.race([
        (async () => { await w.loadFile(path.join(__dirname, 'depth.html')); this.low(w.webContents.getOSProcessId()); return w.webContents.executeJavaScript(`run(${JSON.stringify(pathToFileURL(file).href)})`); })(),
        new Promise((_, n) => { w.once('closed', () => n(new Error('przerwane'))); w.webContents.once('render-process-gone', () => n(new Error('proces padl'))); kill = setTimeout(() => n(new Error('za dlugo')), LIMIT); })]);
      fs.mkdirSync(this.dir, { recursive: true }); r.levels.forEach((l, i) => fs.writeFileSync(path.join(this.dir, `${k}-${i}.webp`), Buffer.from(l.png)));
      fs.writeFileSync(path.join(this.dir, k + '.json'), JSON.stringify({ v: VER, levels: r.levels.map(l => ({ t: l.t, area: l.area, sharp: l.sharp })) })); this.prune();
      this.log(`glebia: ${path.basename(file).slice(0, 40)}, warstw ${r.levels.length}, ${Date.now() - t0} ms (siec ${r.ms ? r.ms.net : 0} ms)`);
    } catch (e) { this.bad[k] = (this.bad[k] || 0) + 1; this.log('glebia: ' + (e.message || e)); }
    clearTimeout(kill); if (this.win && !this.win.isDestroyed()) this.win.destroy(); this.win = null; this.job = null; try { done(file); } catch {} if (this.next) this.want(this.next.file, 1500, this.next.done);
  }
  prune() { try { const f = fs.readdirSync(this.dir).filter(x => x.endsWith('.json')).map(x => ({ x, t: fs.statSync(path.join(this.dir, x)).mtimeMs })).sort((a, b) => b.t - a.t).slice(KEEP); for (const { x } of f) for (const n of fs.readdirSync(this.dir)) if (n.startsWith(x.slice(0, -5))) fs.unlinkSync(path.join(this.dir, n)); } catch {} }
}
module.exports = { Depth };
