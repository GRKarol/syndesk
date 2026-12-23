/* Wybor zegara: galeria z podgladem i ustawienia. Ten sam kod w okienku opcji na pulpicie i w ustawieniach. */
window.SynClockUI = (() => {
  const C = window.SynClock, css = document.createElement('style');
  css.textContent = `.gkb h4{font-size:11px;letter-spacing:.1em;text-transform:uppercase;opacity:.6;font-weight:600;margin:12px 0 7px}.gkb h4:first-child{margin-top:0}
.gkg{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--gw,150px),1fr));gap:9px}
.gk{border:0;padding:0;background:none;color:inherit;font:inherit;font-size:12px;cursor:pointer;text-align:center;min-width:0}.gk>i{display:block;font-style:normal;position:relative;aspect-ratio:16/10;border-radius:12px;overflow:hidden;background:#20232d center/cover;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);margin-bottom:5px;color:#f4f4f4}
.gk>i::before{content:"";position:absolute;inset:0;background:rgba(8,10,16,.42)}.gk>i>span{position:absolute;left:0;top:0;transform-origin:0 0;width:max-content;white-space:nowrap;text-align:left}.gk:hover>i{box-shadow:inset 0 0 0 1px rgba(255,255,255,.45)}.gk.on>i{box-shadow:0 0 0 2px var(--acc,#fff)}.gk:focus-visible{outline:0}.gk:focus-visible>i{box-shadow:0 0 0 2px #fff}
.gk .ck-pill{background:rgba(255,255,255,.2);box-shadow:inset 0 0 0 1px rgba(255,255,255,.35)}
.gkc{display:grid;gap:8px}.gkc>div{display:flex;align-items:center;gap:10px}.gkc label{width:104px;flex:none;font-size:12px;opacity:.7}.gkc .o{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.gkc button{background:rgba(255,255,255,.1);color:inherit;border:0;border-radius:99px;padding:6px 12px;font:inherit;font-size:12px;cursor:pointer}.gkc button:hover{background:rgba(255,255,255,.2)}.gkc button.on{background:#f4f4f4;color:#14161f}.gkc button.c{width:24px;height:24px;padding:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)}.gkc button.c.on{box-shadow:0 0 0 2px #14161f,0 0 0 4px #f4f4f4}
.gkc input[type=color]{width:34px;height:24px;border:0;padding:0;background:none;cursor:pointer}.gkc input[type=range]{width:200px;accent-color:var(--acc,#fff)}.gkc output{font-size:12px;opacity:.7;font-variant-numeric:tabular-nums}`;
  document.head.appendChild(css);
  const COL = ['#ffd27a', '#ff9d6e', '#ff7d92', '#c9a2ff', '#8fb8ff', '#7fe0d2', '#a8e08a', '#1b1c22'];
  // zmiana stylu: kolor, sekundy i data zostaja, czcionka i uklad wracaja do domyslnych nowego stylu; zegar trzyma sie tej krawedzi, przy ktorej stal
  function restyle(w, id, at) {
    const a = C.S[C.st(w.o)], b = C.S[id], o = { ...(w.o || {}), style: id }; for (const k of ['font', 'w', 'lay']) delete o[k];
    const k = (w.s || 1) * at.h / 1080 / at.w * 100, m = w.x + a.w * k / 2, f = m < 40 ? 0 : m > 60 ? 1 : .5; return { ...w, o, x: +Math.max(0, Math.min(98, w.x + (a.w - b.w) * k * f)).toFixed(3) };
  }
  const later = (() => { let t; return f => { clearTimeout(t); t = setTimeout(f, 130); }; })();
  // X: jak w SynClock.tick; H: {w, wall, at, big, change(w), T, depth}
  function gallery(box, H) {
    const cur = C.st(H.w.o), T = H.T, now = new Date(); now.setHours(10, 9, 36); const o0 = H.w.o || {};
    box.innerHTML = C.CATS.map(([k, pl, en]) => `<h4>${T(pl, en)}</h4><div class="gkg">${C.LIST.filter(s => s.cat === k).map(s => `<button class="gk${s.id === cur ? ' on' : ''}" data-s="${s.id}"><i><span></span></i>${T(s.pl, s.en)}</button>`).join('')}</div>`).join('');
    box.classList.add('gkb'); const B = [...box.querySelectorAll('.gk')];
    B.forEach(b => { const id = b.dataset.s, me = id === cur, w = { o: me ? { ...o0, al: 'left', op: 100 } : { style: id } }, sp = b.querySelector('span'); if (H.wall) b.firstChild.style.backgroundImage = `url("${H.wall}")`; sp.innerHTML = C.html(w); C.tick(sp, w, { ...H.X, now, wx: H.X.wx || { temp: 12, hi: 15, lo: 7, code: 1 } }); b.onclick = () => H.change(restyle(H.w, id, H.at)); });
    const fit = () => B.forEach(b => { const i = b.firstChild, sp = i.firstChild, W = i.clientWidth, h = i.clientHeight, w0 = sp.offsetWidth, h0 = sp.offsetHeight; if (!W || !w0) return; const k = Math.min(W * .84 / w0, h * .78 / h0); sp.style.transform = `translate(${((W - w0 * k) / 2).toFixed(1)}px,${((h - h0 * k) / 2).toFixed(1)}px) scale(${k.toFixed(4)})`; });
    fit(); document.fonts.ready.then(fit); if (window.ResizeObserver && !box._ro) { box._ro = new ResizeObserver(() => box._fit && box._fit()); box._ro.observe(box); } box._fit = fit;
  }
  function controls(box, H) {
    const w = H.w, o = w.o || {}, M = C.S[C.st(o)], T = H.T, row = (l, h) => `<div><label>${l}</label><div class="o">${h}</div></div>`, b = (k, v, n, on) => `<button data-k="${k}" data-v='${JSON.stringify(v)}' class="${on ? 'on' : ''}">${n}</button>`;
    const yes = (k, def) => { const v = o[k] === undefined ? def : !!o[k]; return b(k, true, T('Tak', 'Yes'), v) + b(k, false, T('Nie', 'No'), !v); }, col = o.color || 'white', hex = /^#/.test(col), c2 = o.c2;
    const sw = (k, v, c, on, t) => `<button class="c${on ? ' on' : ''}" data-k="${k}" data-v='${JSON.stringify(v)}' style="background:${c}" title="${t || c}"></button>`, pct = Math.round((w.s || 1) * 100), lay = o.lay || (/^(line|tower|stack)$/.test(M.id) ? 'stack' : 'row');
    box.innerHTML = (M.nofont ? '' : row(T('Czcionka', 'Font'), Object.keys(C.FONTS).map(k => b('font', k, k, (o.font || M.font) === k)).join('')) + row(T('Grubość', 'Weight'), b('w', null, T('Domyślna', 'Default'), !o.w) + [200, 300, 400, 500, 600, 700, 800, 900].map(v => b('w', v, v, o.w === v)).join('')))
      + row(T('Rozmiar', 'Size'), `<input type="range" data-r="s" min="40" max="300" step="5" value="${pct}"><output>${pct}%</output>`)
      + row(T('Kolor', 'Colour'), b('color', 'white', T('Domyślny', 'Default'), col === 'white') + b('color', 'cream', T('Kremowy', 'Cream'), col === 'cream') + b('color', 'acc', T('Akcent', 'Accent'), col === 'acc') + COL.map(c => sw('color', c, c, col === c)).join('') + `<input type="color" data-c="color" value="${hex ? col : '#f4f4f4'}" title="${T('Własny', 'Custom')}">`)
      + row(T('Drugi kolor', 'Second colour'), b('c2', null, T('Akcent', 'Accent'), !c2) + COL.slice(0, 7).map(c => sw('c2', c, c, c2 === c)).join('') + `<input type="color" data-c="c2" value="${c2 || '#8fb8ff'}" title="${T('Własny', 'Custom')}">`)
      + (M.grad ? row('Gradient', yes('grad', false)) : '')
      + row(T('Widoczność', 'Opacity'), `<input type="range" data-r="op" min="20" max="100" step="5" value="${o.op || 100}"><output>${o.op || 100}%</output>`)
      + (M.lay ? row(T('Układ', 'Layout'), b('lay', 'row', T('Obok siebie', 'Side by side'), lay === 'row') + b('lay', 'stack', T('Jedna nad drugą', 'Stacked'), lay === 'stack')) : '')
      + row(T('Wyrównanie', 'Alignment'), [['left', 'Do lewej', 'Left'], ['center', 'Do środka', 'Centre'], ['right', 'Do prawej', 'Right']].map(([v, p, e]) => b('al', v, T(p, e), (o.al || 'left') === v)).join(''))
      + (/^(tiles|line|tower|over|stack|text)$/.test(M.id) ? '' : row(T('Sekundy', 'Seconds'), yes('sec', false))) + (M.nodate ? '' : row(T('Data', 'Date'), yes('date', true)))
      + (/^(skew|orbit)$/.test(M.id) ? row(T('Dzień tygodnia', 'Weekday'), yes('day', true)) : '') + (M.wx ? row(T('Pogoda', 'Weather'), yes('wx', true)) : '') + (M.front ? '' : row(T('Za pierwszym planem', 'Behind foreground'), yes('depth', H.depth)));
    box.classList.add('gkc'); const put = (k, v) => { const n = { ...(H.w.o || {}) }; if (v === null) delete n[k]; else n[k] = v; H.w = { ...H.w, o: n }; H.change(H.w); };
    box.querySelectorAll('[data-k]').forEach(e => e.onclick = () => put(e.dataset.k, JSON.parse(e.dataset.v)));
    box.querySelectorAll('[data-c]').forEach(e => e.onchange = () => put(e.dataset.c, e.value));
    box.querySelectorAll('[data-r]').forEach(e => { e.oninput = () => { e.nextElementSibling.textContent = e.value + '%'; }; e.onchange = () => later(() => e.dataset.r === 's' ? H.change(H.w = { ...H.w, s: e.value / 100 }) : put('op', +e.value)); });
  }
  return { gallery, controls, restyle };
})();
