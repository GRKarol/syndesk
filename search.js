// Wyszukiwarka SynDesk: programy, pliki, foldery, okna, komendy, kalkulator.
// Nietypowe rzeczy: dopasowanie po inicjalach ("dr" = DaVinci Resolve), podciag ("ogx" = Opera GX),
// literowki, polskie znaki bez znaczenia, slowa-filtry dat (dzis, wczoraj, tydzien, miesiac, nowe),
// ranking uczy sie z tego, co otwierasz (czestosc + swiezosc + zapytanie, po ktorym to otwierasz).
const fs = require('fs');
const path = require('path');

const SKIP_DIR = new Set([
  'node_modules', '.git', '.gradle', 'build', 'dist', '__pycache__', 'venv', '.venv', '.idea', '.cache',
  '$recycle.bin', 'system volume information', 'appdata', '.next', 'target', '.dart_tool', '.expo',
  'site-packages', '.cxx', '.tmp_scripts', '.kotlin', 'intermediates', '.pnpm-store', 'out_all'
]);
const SKIP_EXT = new Set(['.pyc', '.class', '.o', '.obj', '.map', '.tmp', '.pdb', '.lock', '.dll', '.so', '.ilk', '.exp', '.lib', '.dex', '.sym', '.bin']);
const MAX_ITEMS = 600000;
const MAX_DEPTH = 9;

function fold(s) {
  return s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/* ---------- indeks plikow ---------- */
class Index {
  constructor() {
    this.items = [];      // {t:'file'|'dir', n, f, p, m}
    this.crawling = false;
    this.version = 0;
  }
  async crawl(roots, onProgress) {
    if (this.crawling) return;
    this.crawling = true;
    const out = [];
    const seen = new Set();
    const stack = roots.filter(r => fs.existsSync(r)).map(r => ({ dir: r, depth: 0 }));
    let tick = 0;
    while (stack.length && out.length < MAX_ITEMS) {
      const { dir, depth } = stack.pop();
      const key = dir.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      let ents;
      try { ents = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { continue; }
      const files = [];
      for (const e of ents) {
        const name = e.name;
        if (name.startsWith('.') && name !== '.') continue;
        const full = path.join(dir, name);
        if (e.isDirectory()) {
          if (SKIP_DIR.has(name.toLowerCase())) continue;
          out.push({ t: 'dir', n: name, f: fold(name), p: full, m: 0 });
          if (depth < MAX_DEPTH) stack.push({ dir: full, depth: depth + 1 });
        } else if (e.isFile()) {
          if (SKIP_EXT.has(path.extname(name).toLowerCase())) continue;
          const it = { t: 'file', n: name, f: fold(name), p: full, m: 0 };
          out.push(it); files.push(it);
        }
      }
      // czasy modyfikacji (wspolbiezne, partiami)
      for (let i = 0; i < files.length; i += 64) {
        await Promise.all(files.slice(i, i + 64).map(it =>
          fs.promises.stat(it.p).then(s => { it.m = s.mtimeMs; }).catch(() => {})));
      }
      if (++tick % 25 === 0) {
        if (onProgress) onProgress(out.length);
        await new Promise(r => setImmediate(r));
      }
    }
    this.items = out;
    this.version++;
    this.crawling = false;
    if (onProgress) onProgress(out.length, true);
  }
}

/* ---------- dopasowanie ---------- */
function wordStart(f, q) {
  let i = f.indexOf(q);
  while (i >= 0) {
    if (i === 0 || ' -_.()[]'.includes(f[i - 1])) return i;
    i = f.indexOf(q, i + 1);
  }
  return -1;
}
function initials(f) {
  let s = '';
  const w = f.split(/[\s\-_.()\[\]]+/);
  for (const x of w) if (x) s += x[0];
  return s;
}
function subseq(f, q) {
  let j = 0, first = -1, last = -1;
  for (let i = 0; i < f.length && j < q.length; i++) {
    if (f[i] === q[j]) { if (first < 0) first = i; last = i; j++; }
  }
  if (j < q.length) return 0;
  const span = last - first + 1;
  if (span > q.length * 3 + 2) return 0;
  return Math.max(1, 90 - (span - q.length) * 6);
}
function lev1(a, b, max) {
  // odleglosc Levenshteina z przycieciem
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const c = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(c); if (c < rowMin) rowMin = c;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
function typoMatch(f, q) {
  if (q.length < 4) return false;
  const max = q.length >= 8 ? 2 : 1;
  const swaps = [];
  for (let i = 0; i < q.length - 1; i++) swaps.push(q.slice(0, i) + q[i + 1] + q[i] + q.slice(i + 2));
  for (const w of f.split(/[\s\-_.()\[\]]+/)) {
    if (w.length < 3) continue;
    if (swaps.some(s => w.startsWith(s))) return true;     // zamienione sasiednie litery
    if (lev1(w.slice(0, q.length + 1), q, max) <= max) return true;
  }
  return false;
}
function tokenScore(f, q, allowTypo, loose) {
  if (f === q) return 1000;
  if (f.startsWith(q)) return 800 - Math.min(f.length - q.length, 60);
  const ws = wordStart(f, q);
  if (ws >= 0) return 650 - Math.min(ws, 50);
  const ix = f.indexOf(q);
  if (ix >= 0) return 480 - Math.min(ix, 50);
  if (q.length >= 2 && loose) {
    const ini = initials(f);
    if (ini.startsWith(q)) return 430;
    if (ini.includes(q) && q.length >= 3) return 360;
    if (f.length <= 36) { const s = subseq(f, q); if (s) return 100 + s; }
  }
  if (allowTypo && typoMatch(f, q)) return 70;
  return 0;
}

/* ---------- filtry dat i skladnia zapytan ---------- */
const DATE_WORDS = { dzis: 1, dzisiaj: 1, wczoraj: 2, tydzien: 3, miesiac: 4, nowe: 5, najnowsze: 5 };
function dateRange(kind) {
  const now = new Date();
  const sod = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = 86400000;
  if (kind === 1) return [sod, Infinity];
  if (kind === 2) return [sod - day, sod];
  if (kind === 3) return [now.getTime() - 7 * day, Infinity];
  if (kind === 4) return [now.getTime() - 30 * day, Infinity];
  return [now.getTime() - 14 * day, Infinity];
}

function calc(s) {
  let e = s.replace(/^=/, '').trim();
  if (!e) return null;
  const forced = s.trim().startsWith('=');
  if (!forced && !/^[\d\s.,+\-*/%^()]+$/.test(e)) return null;
  if (!forced && !/[+\-*/%^]/.test(e.replace(/^\s*-/, ''))) return null;
  e = e.replace(/,/g, '.').replace(/\^/g, '**').replace(/\bpi\b/gi, 'Math.PI')
    .replace(/\b(sqrt|sin|cos|tan|log|abs|round|floor|ceil|pow|min|max)\b/gi, m => 'Math.' + m.toLowerCase());
  if (!/^[\d\s.+\-*/%()eMathPIsqrintcoglbfloeupwxm,]+$/.test(e)) return null;
  try {
    const v = Function('"use strict";return (' + e + ')')();
    if (typeof v === 'number' && isFinite(v)) return Math.round(v * 1e10) / 1e10;
  } catch {}
  return null;
}

/* ---------- glowna funkcja ---------- */
// pools: { apps:[], cmds:[], wins:[], index:Index }; usage: { key: {n,t,q:{}} }
function search(raw, pools, usage, limit = 14) {
  let s = raw.trim();
  if (!s) return [];
  const res = [];

  // kalkulator
  const c = calc(s);
  if (c !== null) res.push({ type: 'calc', key: 'calc', name: String(c), sub: 'Wynik  ·  Enter kopiuje', value: String(c), score: 99999 });

  let mode = null;
  let m;
  if (s.startsWith('>')) { mode = 'cmd'; s = s.slice(1).trim(); }
  else if ((m = s.match(/^(a|f|o|g|yt)\s+(.+)$/i))) { mode = m[1].toLowerCase(); s = m[2].trim(); }

  if (mode === 'g' || mode === 'yt') {
    const url = mode === 'g' ? 'https://www.google.com/search?q=' + encodeURIComponent(s)
      : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(s);
    return [{ type: 'web', key: 'web:' + mode, name: (mode === 'g' ? 'Google: ' : 'YouTube: ') + s, sub: url, url, score: 9999 }];
  }

  const now = Date.now();
  const folded = fold(s);
  let toks = folded.split(/\s+/).filter(Boolean);
  let dateKind = 0;
  toks = toks.filter(t => { if (DATE_WORDS[t]) { dateKind = DATE_WORDS[t]; return false; } return true; });
  const range = dateKind ? dateRange(dateKind) : null;
  const normQ = toks.join(' ');

  const bonus = (it, key) => {
    const u = usage[key];
    if (!u) return 0;
    const ageDays = (now - (u.t || 0)) / 86400000;
    let b = Math.log2(1 + (u.n || 0)) * 35 * Math.pow(0.5, ageDays / 14);
    if (normQ && u.q && u.q[normQ]) b += 260;
    return b;
  };

  const top = [];
  const push = r => { top.push(r); if (top.length > 600) { top.sort((a, b) => b.score - a.score); top.length = 60; } };

  const scoreItem = (it, tokens, typo, pathNeeded, loose) => {
    let sum = 0, nameHit = false;
    for (const t of tokens) {
      const sc = tokenScore(it.f, t, typo, loose);
      if (sc) { sum += sc; nameHit = true; }
      else if (pathNeeded) {
        const fp = it.fp || (it.fp = fold(it.p));
        if (fp.includes(t)) sum += 90; else return 0;
      } else return 0;
    }
    return nameHit ? sum / tokens.length : 0;
  };

  const runPass = typo => {
    const mk = (type, base) => (it, key, extra) => {
      let sc = scoreItem(it, toks, typo, type === 'file' || type === 'dir', type === 'app' || type === 'cmd');
      if (!sc) return;
      sc += base + bonus(it, key) - Math.min(it.n.length, 80) * 0.4;
      if (type === 'file' || type === 'dir') sc -= (it.p.split(/[\\/]/).length) * 3;
      push({ type, key, name: it.n, sub: it.sub || it.p || '', path: it.p, appId: it.appId, pid: it.pid, h: it.h, exe: it.exe, id: it.id, confirm: it.confirm, score: sc });
    };
    if (toks.length && !range) {
      if (!mode || mode === 'a') for (const a of pools.apps) mk('app', 160)(a, 'app:' + a.appId);
      if (!mode || mode === 'o') for (const w of pools.wins) mk('win', 220)(w, 'win:' + w.n);
      if (!mode || mode === 'cmd') for (const k of pools.cmds) mk('cmd', 130)(k, 'cmd:' + k.id);
    }
  };

  if (toks.length) {
    runPass(false);
    // pliki i foldery
    if (!mode || mode === 'f') {
      const qlen = toks.reduce((a, t) => a + t.length, 0);
      if (qlen >= 2) {
        for (const it of pools.index.items) {
          if (range && (it.t === 'dir' || it.m < range[0] || it.m >= range[1])) continue;
          const sc = scoreItem(it, toks, false, true, false);
          if (!sc) continue;
          const key = it.t + ':' + it.p;
          let v = sc + bonus(it, key) - Math.min(it.n.length, 80) * 0.4 - it.p.split(/[\\/]/).length * 3;
          if (it.t === 'dir') v += 45;
          if (range) v += 40;
          push({ type: it.t, key, name: it.n, sub: path.dirname(it.p), path: it.p, score: v, m: it.m });
        }
      }
    }
    if (top.length < 5) runPass(true);   // dopiero gdy malo wynikow: tolerancja literowek
  } else if (range && (!mode || mode === 'f')) {
    // same slowa dat: pokaz ostatnio zmienione pliki
    for (const it of pools.index.items) {
      if (it.t !== 'file' || it.m < range[0] || it.m >= range[1]) continue;
      push({ type: 'file', key: 'file:' + it.p, name: it.n, sub: path.dirname(it.p), path: it.p, score: it.m / 1e9, m: it.m });
    }
  }

  top.sort((a, b) => b.score - a.score);
  const seenKeys = new Set();
  let out = top.filter(r => !seenKeys.has(r.key) && seenKeys.add(r.key)).slice(0, limit * 2);
  if (dateKind === 5 || (range && !toks.length)) out.sort((a, b) => (b.m || 0) - (a.m || 0));
  for (const r of out) res.push(r);
  const final = res.slice(0, limit);
  if (!mode) final.push({ type: 'web', key: 'web:g', name: (pools.en ? 'Search Google: ' : 'Szukaj w Google: ') + raw.trim(), sub: pools.en ? 'Enter opens the browser' : 'Enter otwiera przeglądarkę', url: 'https://www.google.com/search?q=' + encodeURIComponent(raw.trim()), score: -1 });
  return final;
}

module.exports = { Index, search, fold };
