/* wspolne: ikony, szklo dopasowane do tapety, odtwarzacz, Claude */
const Q = new URLSearchParams(location.search);
const SW = +Q.get('sw') || 1920, SH = +Q.get('sh') || 1080, OX = +Q.get('ox') || 0, OY = +Q.get('oy') || 0;
// panel, pasek i wyspa: cala tresc w zoomie dobranym do ekranu (main.js liczy z tego samego wzoru rozmiar okna)
const PZ = window.SynFit ? SynFit.uiScale(SW, SH) : 1, ZOOM = document.documentElement.dataset.zoom != null ? PZ : 1; if (ZOOM !== 1) document.documentElement.style.zoom = ZOOM;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = {
  appwin: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M6.5 6.5h.01M9.5 6.5h.01"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  restart: '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5"/>', power: '<path d="M12 3v9M6.4 6.4a8 8 0 1 0 11.2 0"/>',
  prev: '<path d="M6 5v14M19 5l-9 7 9 7z"/>', next: '<path d="M18 5v14M5 5l9 7-9 7z"/>',
  play: '<path d="M8 5l12 7-12 7z" class="fillme"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3.2"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.2" r=".8" fill="currentColor"/>',
  wifioff: '<path d="M2 9a15 15 0 0 1 5-3.2M5.5 12.5a10 10 0 0 1 3-1.9M9 16a5 5 0 0 1 6 0M3 3l18 18"/>',
  bt: '<path d="M7 7l10 10-5 4V3l5 4L7 17"/>', vol: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  volx: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>', pc: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.7"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
  desktop: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M9 21h6"/>', folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', batt: '<rect x="2" y="7" width="17" height="10" rx="2.5"/><path d="M22 11v2"/>', bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  cam: '<path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"/><rect x="8" y="9" width="8" height="6" rx="1"/>', theme: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M4 18l5-5 4 4 3-3 4 4"/>', spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
};
const svg = (n, c) => `<svg class="i ${c || ''}" viewBox="0 0 24 24">${(ICON[n] || '').replace('class="fillme"', 'fill="currentColor" stroke="none"')}</svg>`;

/* --- motyw: ustawienia szkla i akcent z tapety (glowny kolor + dwa najblizsze odcienie) --- */
let LANG = 'pl', UI_CFG = null;
const DN = {
  pl: { d3: ['NIE','PON','WTO','ŚRO','CZW','PIĄ','SOB'], dl: ['niedziela','poniedziałek','wtorek','środa','czwartek','piątek','sobota'], d2: ['nie','pon','wto','śro','czw','pią','sob'],
        m: ['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'], ms: ['sty','lut','mar','kwi','maj','cze','lip','sie','wrz','paź','lis','gru'],
        wx: ['Bezchmurnie','Częściowo pochmurnie','Zachmurzenie','Deszcz','Śnieg','Przelotne opady','Burza'] },
  en: { d3: ['SUN','MON','TUE','WED','THU','FRI','SAT'], dl: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], d2: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],
        m: ['January','February','March','April','May','June','July','August','September','October','November','December'], ms: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
        wx: ['Clear','Partly cloudy','Cloudy','Rain','Snow','Showers','Storm'] }
};
const dn = () => DN[LANG] || DN.pl;
const hhmm = (d, sec) => { const h12 = UI_CFG && UI_CFG.h12, h = d.getHours(), p = n => String(n).padStart(2, '0'); return (h12 ? String(h % 12 || 12) : p(h)) + ':' + p(d.getMinutes()) + (sec ? ':' + p(d.getSeconds()) : ''); };
const deg = c => c == null ? '–' : UI_CFG && UI_CFG.tempF ? Math.round(c * 9 / 5 + 32) : c;
const weekDays = () => UI_CFG && UI_CFG.weekSun ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0], monthOff = d => (d.getDay() + (UI_CFG && UI_CFG.weekSun ? 0 : 6)) % 7;
const wxText = c => { const w = dn().wx; return c === 0 ? w[0] : c <= 3 ? w[1] : c <= 48 ? w[2] : c <= 67 ? w[3] : c <= 77 ? w[4] : c <= 82 ? w[5] : w[6]; };
const dateLong = d => LANG === 'en' ? `${dn().dl[d.getDay()]}, ${dn().m[d.getMonth()]} ${d.getDate()}` : `${dn().dl[d.getDay()]}, ${d.getDate()} ${dn().m[d.getMonth()]}`;
let UI = { glass: { alpha: 55, blur: 10, sheen: 70, lens: 100, sat: 150 }, accent: { mode: 'wall', color: '#8ab4ff' }, speed: 100 }, wallPal = null, uiKey = '';
const UFONT = { outfit: 'Syn Outfit', manrope: 'Syn Manrope', barlow: 'Syn Barlow', jetbrains: 'Syn JetBrains' };
function applyUi(c) {
  if (!c || !c.ui) return; UI_CFG = c; if (c.lang && c.lang !== LANG) { LANG = c.lang; if (window.onLang) window.onLang(); } UI = c.ui; const g = UI.glass, r = document.documentElement.style; document.documentElement.classList.toggle('lite', !!c.lite);
  r.setProperty('--ga', (g.alpha / 100).toFixed(2)); r.setProperty('--gw', (g.sheen / 100).toFixed(2)); r.setProperty('--gl', (g.lens / 100).toFixed(2)); r.setProperty('--k', (100 / Math.max(30, UI.speed)).toFixed(2));
  if (UFONT[UI.font]) r.setProperty('--uf', `"${UFONT[UI.font]}"`); else r.removeProperty('--uf');
  setAccent();
  const k = c.wallpaper + '|' + g.blur + '|' + g.sat; if (k !== uiKey) { uiKey = k; loadGlass(glassApp); }
}
function setAccent() {
  const p = UI.accent.mode === 'fixed' ? SynPalette.fromColor(UI.accent.color) : wallPal; if (p) SynPalette.apply(document.documentElement.style, p);
}
/* --- szklo: wycinek tapety pod elementem (maly obraz zamiast pelnoekranowej warstwy = mniej GPU) --- */
let glassSrc = null, glassCache = new Map(), glassLoad = 0, bgLum = .2, glassFrom = 'wall', glassApp = null;
// zdjecie ekranu zrobione przy otwartym okienku ma na sobie to okienko: w jego miejsce idzie lustrzane odbicie obrazu tuz pod nim (panel boczny: tuz obok)
function unmask(c, m, k, cw, ch) {
  const P = 24, x = Math.max(0, (m.x - P) * k), y = Math.max(0, (m.y - P) * k), w = Math.min(cw, (m.x + m.width + P) * k) - x, h = Math.min(ch, (m.y + m.height + P) * k) - y; if (w < 1 || h < 1) return;
  const side = h > ch * .6, room = side ? cw - x - w : ch - y - h; if (room < 4) return; const t = document.createElement('canvas'), tx = t.getContext('2d');
  if (side) { const n = Math.min(w, room); t.width = Math.ceil(n); t.height = Math.ceil(h); tx.drawImage(c.canvas, x + w, y, n, h, 0, 0, t.width, t.height); c.save(); c.translate(x + w, y); c.scale(-1, 1); c.drawImage(t, 0, 0, w, h); c.restore(); }
  else { const n = Math.min(h, room); t.width = Math.ceil(w); t.height = Math.ceil(n); tx.drawImage(c.canvas, x, y + h, w, n, 0, 0, t.width, t.height); c.save(); c.translate(x, y + h); c.scale(1, -1); c.drawImage(t, 0, 0, w, h); c.restore(); }
}
async function loadGlass(app) {
  // zmiana ustawien albo spozniony start okna nie moze zamienic obrazu programu z powrotem na tapete
  const my = ++glassLoad, fromUrl = app && app.glass; glassFrom = fromUrl ? 'app' : 'wall'; glassApp = app || null; const u = fromUrl || await api.wallUrl(); const img = new Image();
  await new Promise(r => { img.onload = r; img.onerror = r; img.src = u || ''; });
  if (my !== glassLoad) return;
  const cw = 960, ch = Math.round(960 * SH / SW), g = UI.glass;
  const src = document.createElement('canvas'); src.width = cw; src.height = ch; let pic = img, pw = img.naturalWidth, ph = img.naturalHeight;
  if (pw && app && app.mask) { pic = document.createElement('canvas'); pic.width = pw = cw; pic.height = ph = ch; const q = pic.getContext('2d'); q.drawImage(img, 0, 0, cw, ch); unmask(q, app.mask, cw / SW, cw, ch); }
  const c = src.getContext('2d');
  if (img.naturalWidth) {
    const s = Math.max(cw / pw, ch / ph), w = pw * s, h = ph * s;
    const bl = Math.max(0, g.blur); c.filter = `blur(${bl}px) saturate(${(g.sat / 100).toFixed(2)}) brightness(1)`; c.drawImage(pic, (cw - w) / 2 - bl, (ch - h) / 2 - bl, w + bl * 2, h + bl * 2);
    wallPal = SynPalette.fromImage(pic);
    { const t = document.createElement('canvas'); t.width = 32; t.height = 18; const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(pic, 0, 0, 32, 18); const d = tx.getImageData(0, 0, 32, 18).data; let L = 0; for (let i = 0; i < d.length; i += 4) L += (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 255; bgLum = L / (d.length / 4); }
  } else { const gr = c.createLinearGradient(0, 0, cw, ch); gr.addColorStop(0, '#3a3560'); gr.addColorStop(1, '#121220'); c.fillStyle = gr; c.fillRect(0, 0, cw, ch); wallPal = SynPalette.fromPixels(new Uint8ClampedArray(4)); }
  glassSrc = src; setAccent(); layoutGlassForce();
  document.documentElement.classList.toggle('lightbg', bgLum > .55);
  document.querySelectorAll('.glass').forEach(e => { if (e._cover) accentFromCover(e._cover, e); });
  if (window.onGlass) window.onGlass();
}
function glassFromMsg(s) { if (s && s.glass) { loadGlass(s); return true; } if (typeof s !== 'string' || !s.startsWith('glass:')) return false; if (glassFrom !== 'wall') loadGlass(); return true; }
function absPos(el) { let x = 0, y = 0; while (el) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; } return { x: x * ZOOM, y: y * ZOOM }; }
function layoutGlass() {
  if (!glassSrc) return;
  const k = glassSrc.width / SW;
  document.querySelectorAll('.glass').forEach(el => {
    // pozycja i rozmiar z getBoundingClientRect: uwzglednia skale widgetu (transform) i przesuniecie sceny, w odroznieniu od offsetLeft
    // (dla widgetow ze skala != 1; reszta zostaje przy offsetLeft, bo panele wjezdzaja animacja transform i rect w trakcie ruchu bylby przesuniety)
    const W = el.offsetWidth, H = el.offsetHeight; if (!W || !H) return;
    const r0 = el.getBoundingClientRect(), scaled = r0.width && (el.dataset.rect != null || Math.abs(r0.width / W / ZOOM - 1) > .02);
    const p0 = absPos(el);
    const p = scaled ? { x: r0.left, y: r0.top } : p0, cw0 = scaled ? r0.width : W * ZOOM, ch0 = scaled ? r0.height : H * ZOOM;
    const key = [Math.round(OX + p.x), Math.round(OY + p.y), Math.round(cw0), Math.round(ch0)].join(',');
    if (el._gk === key) return; el._gk = key;
    let bg = el.querySelector(':scope>.gbg'), bg2 = el.querySelector(':scope>.gbg2');
    if (!bg) { bg = document.createElement('i'); bg.className = 'gbg'; bg2 = document.createElement('i'); bg2.className = 'gbg2'; el.prepend(bg2); el.prepend(bg); }
    const cv = document.createElement('canvas'); cv.width = Math.max(2, Math.round(W * .5)); cv.height = Math.max(2, Math.round(H * .5));
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(glassSrc, (OX + p.x) * k, (OY + p.y) * k, cw0 * k, ch0 * k, 0, 0, cv.width, cv.height);
    const url = cv.toDataURL('image/jpeg', .8);
    bg.style.backgroundImage = bg2.style.backgroundImage = `url(${url})`;
    const d = x.getImageData(0, 0, cv.width, cv.height).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 64) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    r /= n; g /= n; b /= n; const L = (.2126 * r + .7152 * g + .0722 * b) / 255;
    el.style.setProperty('--a', Math.min(.7, Math.max(.22, .24 + (L - .3) * 1.1)).toFixed(2));
  });
}
/* kolor okladki: ustawiany lokalnie na elemencie (widget muzyki, odtwarzacz w panelu), albo globalnie gdy tryb akcentu = okladka */
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
const hsl = (h, s, l) => `hsl(${h.toFixed(0)},${(s * 100).toFixed(0)}%,${(l * 100).toFixed(0)}%)`;
// kolor z okladki, ale sprowadzony do zakresu jasnosci i nasycenia, ktory pasuje do tla (na ciemnym: przygaszony, nigdy jaskrawy)
function toneFor(h, s, l) {
  const dark = bgLum < .45, mode = (UI.cover || 'tone');
  if (mode === 'full') return [h, s, Math.min(.68, Math.max(.45, l))];
  let L0 = dark ? .34 + bgLum * .35 : .42, L1 = dark ? .5 + bgLum * .2 : .58, S1 = dark ? .5 : .6;
  // zolcie i zielenie wygladaja na czerni jaskrawiej przy tej samej jasnosci HSL, wiec je przygaszam
  if (dark && h > 40 && h < 170) { L1 -= .08; S1 -= .1; }
  if (dark && (h > 300 || h < 20)) { L1 -= .04; }
  return [h, Math.min(S1, s), Math.min(L1, Math.max(L0, l))];
}
function accentFromCover(url, el) {
  const target = el || document.documentElement;
  const clear = () => { target.style.removeProperty('--acc'); target.style.removeProperty('--acc2'); target.style.removeProperty('--acc3'); if (!el) setAccent(); };
  if (!url || UI.cover === 'off') { clear(); return; }
  const im = new Image(); im.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data; let best = null, bs = -1;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); const sat = (mx - mn) / (mx || 1), sc = sat * (0.35 + mx / 255); if (sc > bs && mx > 70) { bs = sc; best = [r, g, b]; } }
    if (!best) { clear(); return; }
    const [h, s0, l0] = rgb2hsl(...best), [h1, s1, l1] = toneFor(h, s0, l0);
    target.style.setProperty('--acc', hsl(h1, s1, l1)); target.style.setProperty('--acc2', hsl((h1 + 18) % 360, s1 * .9, l1 * .92)); target.style.setProperty('--acc3', hsl((h1 + 342) % 360, s1 * .85, l1 * .85));
  };
  im.src = url;
}
function layoutGlassForce() { document.querySelectorAll('.glass').forEach(e => e._gk = ''); layoutGlass(); }
api.getCfg().then(applyUi); api.onCfg(c => { const oc = UI.cover; applyUi(c); if (c.ui && c.ui.cover !== oc) document.querySelectorAll('.glass').forEach(e => { if (e._cover) accentFromCover(e._cover, e); }); });

/* --- ikony programow --- */
const iconCache = new Map(), COLORS = ['#ffd9d0', '#cfe8ff', '#d9f5c3', '#fff0b8', '#e6d4ff', '#c4f3e6', '#ffd0ea'];
const colorOf = s => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const glyphOf = it => {
  const p = String(it.path || ''), id = String(it.appId || it.aid || ''), any = p + ' ' + id;
  if (/^https?:/i.test(id) || /^https?:/i.test(p) || /\.url$/i.test(p)) return 'globe';
  if (it.type === 'dir') return 'folder';
  if (it.type === 'file' && !/\.(exe|lnk|appref-ms)$/i.test(p)) return 'doc';
  if (/\.(msc|cpl)\b/i.test(any)) return 'gear';
  return 'appwin';
};
function icHtml(it) {
  const ov = window.SynIcons && UI_CFG && (UI_CFG.iconOver || {})[SynIcons.keyOf(it)]; if (ov) return SynIcons.html({ name: it.name, icon: ov });
  if (it.ic) return `<div class="ic sym">${svg(it.ic)}</div>`;
  const sym = { cmd: 'gear', calc: 'spark', web: 'search' }[it.type]; if (sym) return `<div class="ic sym">${svg(sym)}</div>`;
  // program bez wlasnej ikony (odinstalowany, link, narzedzie systemu): znak rodzaju, nigdy litera
  return `<div class="ic noico" data-ik="${esc(it.key || '')}" style="background:${colorOf(it.name || '?')};color:#14161f">${svg(glyphOf(it))}</div>`;
}
function fillIcons(root, items) {
  root.querySelectorAll('.ic[data-ik]').forEach(el => {
    const it = items.find(x => (x.key || '') === el.dataset.ik); if (!it) return;
    const k = it.type + '|' + (it.aid || it.appId || it.path || it.key) + '|' + (it.exe || '');
    const put = url => { if (url && el.isConnected) { el.classList.add('has'); el.style.background = ''; el.innerHTML = `<img src="${url}">`; } };
    if (iconCache.has(k)) { put(iconCache.get(k)); return; }
    // zaraz po starcie systemu ikony jeszcze nie ma, wiec probuje dalej, coraz rzadziej, dopoki kafelek jest na ekranie
    const go = n => api.icon(it).then(u => { if (u) { iconCache.set(k, u); put(u); } else if (n < 8) setTimeout(() => { if (el.isConnected) go(n + 1); }, n < 4 ? 2500 : 15000 * 2 ** (n - 4)); }); go(0);
  });
}

/* --- odtwarzacz --- */
let media = { ok: false }, mediaAt = 0;
const fmt = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function mediaPos() { return media.pos + (media.playing ? (Date.now() - mediaAt) / 1000 : 0); }
function bindMedia(render) {
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { api.mediaCmd(b.dataset.m); if (b.dataset.m === 'playpause') { media.playing = !media.playing; mediaAt = Date.now(); media.pos = mediaPos(); render(); } });
  document.querySelectorAll('.seek').forEach(sk => sk.onclick = e => { if (!media.ok || !media.dur) return; const r = sk.getBoundingClientRect(), t = media.dur * Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); api.mediaCmd('seek:' + t.toFixed(1)); media.pos = t; mediaAt = Date.now(); render(); });
  api.onMedia(m => { media = m || { ok: false }; mediaAt = Date.now(); render(); });
  api.media().then(m => { media = m || { ok: false }; mediaAt = Date.now(); render(); });
}
function paintMedia(scope) {
  const q = s => scope.querySelector(s); const m = media, on = m.ok && m.title;
  scope.classList.toggle('on', !!on); if (!on) return;
  q('.t').textContent = m.title; q('.a').textContent = m.artist || '';
  const pp = q('[data-m=playpause] svg'), ps = m.playing ? 'pause' : 'play'; if (pp && pp.dataset.s !== ps) { pp.dataset.s = ps; pp.innerHTML = ICON[ps].replace('class="fillme"', 'fill="currentColor" stroke="none"'); }
  const cv = q('.cover'); const host = scope.classList.contains('glass') ? scope : scope.closest('.glass') || scope;
  if (cv && m.cover && cv.dataset.v !== m.cover) { cv.dataset.v = m.cover; cv.style.backgroundImage = `url("${m.cover}")`; host._cover = m.cover; accentFromCover(m.cover, host); setTimeout(layoutGlassForce, 40); }
  if (cv && !m.cover && cv.dataset.v) { cv.dataset.v = ''; cv.style.backgroundImage = ''; accentFromCover('', host); }
  if (!scope._sp) { scope._sp = 1; for (const e of [cv, q('.t'), q('.a')]) if (e) { e.style.cursor = 'pointer'; e.title = LANG === 'en' ? 'Open Spotify' : 'Otwórz Spotify'; e.dataset.sp = '1'; if (!scope.closest('.w')) e.addEventListener('click', () => api.spotifyOpen()); } }
  const pos = mediaPos(); const f = q('.seek i'); if (f) f.style.width = (m.dur ? Math.min(100, 100 * pos / m.dur) : 0) + '%';
  const t1 = q('.tp'), t2 = q('.td'); if (t1) { t1.textContent = fmt(pos); t2.textContent = fmt(m.dur || 0); }
}

/* --- Claude --- */
let claude = { working: false, running: false, msgs: 0, tokens: 0 };
const tokFmt = n => n >= 1e6 ? T((n / 1e6).toFixed(1).replace('.', ',') + ' mln', (n / 1e6).toFixed(1) + 'M') : n >= 1e3 ? Math.round(n / 1e3) + T(' tys.', 'k') : String(n);
function paintClaude(scope) {
  const c = claude; scope.querySelector('.dot').className = 'dot' + (c.working ? ' work' : '');
  scope.querySelector('.cs').textContent = c.working ? T('Claude pracuje', 'Claude is working') : c.running ? T('Claude czeka', 'Claude is waiting') : T('Claude nie działa', 'Claude is not running');
  scope.querySelector('.cu').textContent = c.msgs ? T(`Dziś: ${c.msgs} odpowiedzi · ${tokFmt(c.tokens)} tokenów`, `Today: ${c.msgs} replies · ${tokFmt(c.tokens)} tokens`) : T('Dziś: brak odpowiedzi w Claude Code', 'Today: no replies in Claude Code');
}
function bindClaude(render) { api.onClaude(c => { claude = c; render(); }); api.claude().then(c => { if (c) claude = c; render(); }); }

/* --- zasilanie: ten sam przycisk i to samo znaczenie w panelu i na gornym pasku. Wylacza KOMPUTER, zawsze po potwierdzeniu.
   Wyjscie z samego SynDeska jest tylko w ustawieniach i w ikonie przy zegarze --- */
const offHtml = () => `<div class="offb"><div class="ot">${T('Wyłączyć komputer?', 'Shut down the computer?')}</div><div class="od">${T('Zamkną się wszystkie programy. Zapisz najpierw otwarte pliki.', 'All apps will close. Save your open files first.')}</div><div class="oa"><span class="pill" data-off="no">${T('Anuluj', 'Cancel')}</span><span class="pill" data-off="restart">${T('Uruchom ponownie', 'Restart')}</span><span class="pill red" data-off="yes">${T('Wyłącz komputer', 'Shut down')}</span></div></div>`;
function bindOff(root, cancel) { root.querySelector('[data-off=no]').onclick = cancel; let go = false; for (const k of ['yes', 'restart']) root.querySelector('[data-off=' + k + ']').onclick = e => { if (go) return; go = true; e.target.textContent = '…'; api.powerOff(k === 'restart').then(cancel); }; }
