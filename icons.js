// Ikony skrotow: zestaw rysowanych symboli, wlasny plik albo ikona programu + okienko wyboru wspolne dla panelu, pulpitu i ustawien.
window.SynIcons = (() => {
  const S = {
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', star: '<path d="M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 17l-5.3 2.9 1.2-6L3.400 9.800l6-.7z"/>', heart: '<path d="M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14"/>', terminal: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9l3 3-3 3M13 15h4"/>', music: '<path d="M9 18V6l11-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', video: '<rect x="3" y="6" width="12" height="12" rx="2.500"/><path d="M15 10.500l6-3v9l-6-3"/>', camera: '<path d="M4 8h4l1.500-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2.500"/><circle cx="9" cy="10" r="1.700"/><path d="M4 18l5-5 4 4 3-3 4 4"/>', play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.500l5.500 3.500-5.500 3.500z"/>', game: '<path d="M7 8h10a4 4 0 0 1 4 4.500l-.6 4a2.300 2.300 0 0 1-4 1.200L14.500 15h-5l-1.900 2.700a2.300 2.300 0 0 1-4-1.200l-.6-4A4 4 0 0 1 7 8z"/><path d="M8 10.500v3M6.500 12h3M15.500 11h.01M17.500 13h.01"/>',
    chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M4 7l8 6 8-6"/>', phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2.500"/><path d="M4 10h16M8 3v4M16 3v4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>', map: '<path d="M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
    cart: '<path d="M3 4h2.500l2 11h10l2-8H6.500"/><circle cx="9" cy="19" r="1.500"/><circle cx="16.500" cy="19" r="1.500"/>', card: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M3 10h18M7 15h4"/>', chart: '<path d="M4 4v16h16M8 15l3.500-4 3 2.500L20 7"/>', bars: '<path d="M5 20v-7M10 20V9M15 20v-9M20 20V5"/>',
    book: '<path d="M5 4h6a2 2 0 0 1 1 2v14a2 2 0 0 0-2-1H5zM19 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-1h5z"/>', pen: '<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>', bulb: '<path d="M9 17h6M10 20.500h4M12 3a6 6 0 0 0-3.500 10.800c.6.5.8 1.200.8 2h5.400c0-.8.2-1.500.8-2A6 6 0 0 0 12 3z"/>',
    rocket: '<path d="M9 15l-3-1 3-5c2-4 6-6 11-5 1 5-1 9-5 11l-5 3zM5 19l3-3"/><circle cx="14.500" cy="9.500" r="1.500"/>', bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>', fire: '<path d="M12 3c1 4 6 5.500 6 11a6 6 0 0 1-12 0c0-2.500 1.500-3.500 2-5.500 1.500.5 2 1.500 2 2.500C12 9 12.500 6 12 3z"/>',
    coffee: '<path d="M5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h1.500a2.500 2.500 0 0 1 0 5H17M9 3v3M13 3v3"/>', gym: '<path d="M7 7v10M4 9v6M17 7v10M20 9v6M7 12h10"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>', shield: '<path d="M12 3l7 3v6c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.6-7.960A5.500 5.500 0 0 1 17 8.500a4.750 4.750 0 0 1 .5 9.500z"/>', download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.500-3.500"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M4.900 19.100L7 17M17 7l2.100-2.100"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20a7.500 7.500 0 0 1 15 0"/>', users: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500a6.500 6.500 0 0 1 13 0M16 5.500a3.500 3.500 0 0 1 0 6.500M18 14.500a6.500 6.500 0 0 1 3.500 5"/>',
    box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>', tool: '<path d="M14.500 6.500a4 4 0 0 1 5-2l-2.500 2.500 1.500 1.500L21 6a4 4 0 0 1-5.500 5L8 18.500a2.100 2.100 0 0 1-3-3L12.500 8"/>', paint: '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2-.7-1.500 0-3 2-3H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><path d="M7.500 12h.01M9.500 8h.01M14 7.500h.01"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', print: '<path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5"/>', moon: '<path d="M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z"/>',
    flag: '<path d="M5 21V4h12l-2 4 2 4H5"/>', school: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6"/>', gift: '<rect x="4" y="9" width="16" height="11" rx="1.500"/><path d="M4 13h16M12 9v11M12 9C8 9 7 4 9.500 4S12 9 12 9zM12 9c4 0 5-5 2.500-5S12 9 12 9z"/>', plane: '<path d="M21 3L3 10l7 3 3 7zM10 13L21 3"/>'
  };
  const COLORS = ['acc', '#f2f2f2', '#ffd9d0', '#ff8f8f', '#ffb86b', '#ffe27a', '#b9f27c', '#7de8c0', '#8cc4ff', '#b49cff', '#ffa8dc', '#2a2d3a'];
  const LET = ['#ffd9d0', '#cfe8ff', '#d9f5c3', '#fff0b8', '#e6d4ff', '#c4f3e6', '#ffd0ea'];
  const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tint = s => LET[[...String(s || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % LET.length];
  const sv = n => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${S[n]}</svg>`;
  const ink = c => c === 'acc' ? 'var(--onacc,#101118)' : c === '#2a2d3a' ? '#f2f2f2' : '#14161f', bgOf = c => c === 'acc' ? 'var(--acc)' : c, okC = c => COLORS.includes(c) ? c : 'acc';
  const files = new Map(), steps = new Map(), reg = new Map(); let n = 0;
  const T2 = (a, b) => document.documentElement.lang === 'en' ? b : a;
  const keyOf = it => 'n:' + String((it.type === 'win' ? it.sub : it.name) || it.name || '').toLowerCase();
  // s = skrot {name, steps, icon}. Bez ikony: ikona programu z kroku "app", a jak go nie ma, znak pierwszego kroku
  const glyph = s => { const k = (/^\s*(\w+)/.exec(s.steps || '') || [])[1]; return S[{ url: 'globe', web: 'globe', folder: 'folder', file: 'box', cmd: 'gear' }[k]] ? { url: 'globe', web: 'globe', folder: 'folder', file: 'box', cmd: 'gear' }[k] : S.box ? 'box' : Object.keys(S)[0]; };
  function html(s) {
    const ic = s.icon;
    if (ic && ic.t === 'set' && S[ic.n]) return `<div class="ic" style="background:${bgOf(okC(ic.c))};color:${ink(okC(ic.c))}">${sv(ic.n)}</div>`;
    const id = 'si' + (++n); reg.set(id, s); queueMicrotask(schedule); return `<div class="ic" data-si="${id}" style="background:${tint(s.name)};color:#14161f">${sv(glyph(s))}</div>`;
  }
  let sch = false; function schedule() { if (sch) return; sch = true; setTimeout(() => { sch = false; document.querySelectorAll('[data-si]').forEach(fill); reg.clear(); }, 0); }
  const put = (el, url) => { if (url && el.isConnected) { el.classList.add('has'); el.style.background = ''; el.innerHTML = `<img src="${url}">`; } };
  async function fill(el) {
    const s = reg.get(el.dataset.si); if (!s) return; el.removeAttribute('data-si'); const ic = s.icon;
    if (ic && ic.t === 'file') { if (!files.has(ic.f)) files.set(ic.f, api.iconFile(ic.f)); put(el, await files.get(ic.f)); return; }
    let it = ic && ic.t === 'app' ? { type: 'app', key: 'app:' + ic.id, name: String((/^\s*app\s+(.+)$/im.exec(s.steps || '') || [])[1] || s.name), appId: ic.id } : null;
    if (!it && /^\s*app\s+/im.test(s.steps || '')) { it = steps.get(s.steps) || await api.iconStep(s.steps); if (it) steps.set(s.steps, it); }
    if (it) for (let i = 0; i < 4; i++) { const u = await api.icon(it); if (u) { put(el, u); return; } await new Promise(r => setTimeout(r, 1500)); if (!el.isConnected) return; }
  }
  const css = document.createElement('style');
  css.textContent = `#sip{position:fixed;inset:0;z-index:200;display:grid;place-items:center;background:rgba(4,5,10,.45);font:13px/1.35 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#f2f2f4;white-space:normal}
#sip .sc{width:min(400px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow-y:auto;border-radius:22px;padding:16px;background:color-mix(in srgb,var(--p-surface,#14151d) 96%,transparent);box-shadow:0 30px 90px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.14)}
#sip .sh{display:flex;align-items:center;gap:12px;margin-bottom:12px}#sip .sh b{font-size:14px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#sip .ic{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;font-weight:700;color:#14161f;flex:none;overflow:hidden}#sip .ic .i{width:22px;height:22px}#sip .ic img{width:36px;height:36px;object-fit:contain}
#sip .sg2{display:grid;grid-template-columns:repeat(8,1fr);gap:5px}#sip .sg2 button{aspect-ratio:1;border:0;border-radius:12px;background:rgba(255,255,255,.07);color:#f2f2f4;cursor:pointer;display:grid;place-items:center;padding:0}#sip .sg2 button:hover{background:rgba(255,255,255,.18)}#sip .sg2 button.on{background:var(--acc,#fff);color:var(--onacc,#111)}#sip .sg2 .i{width:20px;height:20px}
#sip .cl2{display:flex;justify-content:space-between;margin:14px 2px}#sip .cl2 button{width:23px;height:23px;padding:0;border-radius:50%;border:2px solid transparent;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)}#sip .cl2 button.on{outline:2px solid #fff;outline-offset:1px}
#sip .sa{display:flex;gap:8px;flex-wrap:wrap}#sip .sa button{border:0;border-radius:99px;padding:8px 13px;font:inherit;font-size:12px;cursor:pointer;background:rgba(255,255,255,.12);color:inherit}#sip .sa button:hover{background:rgba(255,255,255,.22)}#sip .sa .pri{margin-left:auto;background:var(--acc,#fff);color:var(--onacc,#111);font-weight:600}#sip .er{color:#ff9d9d;font-size:12px;margin-top:8px}`;
  document.head.appendChild(css);
  let box = null, onClose = null;
  function close() { if (!box) return; box.remove(); box = null; removeEventListener('keydown', esc, true); const f = onClose; onClose = null; if (f) f(); }
  function esc(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); } }
  // item: {name, steps, icon}; pick(icon|null) wolane przy kazdej zmianie, null = domyslna
  function open({ item, pick, from, closed }) {
    close(); let cur = item.icon || null, color = cur && cur.t === 'set' ? okC(cur.c) : 'acc', err = ''; onClose = closed;
    box = document.createElement('div'); box.id = 'sip'; document.body.appendChild(box); addEventListener('keydown', esc, true);
    const set = v => { cur = v; err = ''; pick(v); draw(); };
    function draw() {
      if (!box) return; const top = box.firstChild ? box.firstChild.scrollTop : 0;
      box.innerHTML = `<div class="sc"><div class="sh">${html({ ...item, icon: cur })}<b>${e(item.name)}</b></div><div class="sg2">${Object.keys(S).map(k => `<button data-n="${k}" class="${cur && cur.t === 'set' && cur.n === k ? 'on' : ''}">${sv(k)}</button>`).join('')}</div>
<div class="cl2">${COLORS.map(c => `<button data-c="${c}" class="${c === color ? 'on' : ''}" style="background:${bgOf(c)}" title="${c === 'acc' ? T2('Kolor z tapety', 'Wallpaper colour') : ''}"></button>`).join('')}</div>
<div class="sa"><button data-a="file">${T2('Własny plik…', 'Own file…')}</button><button data-a="def">${T2('Domyślna', 'Default')}</button><button data-a="ok" class="pri">${T2('Gotowe', 'Done')}</button></div>${err ? `<div class="er">${err}</div>` : ''}</div>`;
      box.firstChild.scrollTop = top;
      box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => set({ t: 'set', n: b.dataset.n, c: color }));
      box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { color = b.dataset.c; if (cur && cur.t === 'set') set({ ...cur, c: color }); else draw(); });
      box.querySelector('[data-a=def]').onclick = () => set(null); box.querySelector('[data-a=ok]').onclick = close;
      box.querySelector('[data-a=file]').onclick = async () => { const r = await api.iconPick(from); if (!box || r.cancel) return; if (r.f) set({ t: 'file', f: r.f }); else { err = T2('Nie udało się odczytać tego pliku. Spróbuj PNG albo ICO.', 'Could not read this file. Try a PNG or ICO.'); draw(); } };
    }
    draw(); box.addEventListener('pointerdown', ev => { if (ev.target === box) close(); });
  }
  return { SET: S, COLORS, html, open, close, isOpen: () => !!box, keyOf };
})();
