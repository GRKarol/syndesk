/* Zegary: spis stylow, HTML i odswiezanie. Ten sam kod rysuje pulpit i galerie w ustawieniach, a main.js bierze stad liste i rozmiary.
   Wyglad: clock.css. Wymiary w vh, wiec zegar rosnie z ekranem sam. */
(function (root) {
  // [id, polska nazwa, angielska, grupa, szer, wys przy 1920x1080, domyslna czcionka, cechy]; cechy: l = uklad obok/jedna nad druga, x = zawsze przed tapeta, w = pokazuje pogode, d = bez opcji daty, n = bez wyboru czcionki, g = gradient
  const LIST = [
    ['minimal', 'Cienki', 'Thin', 'min', 470, 205, 'Bahnschrift', 'lg'], ['split', 'Kreska', 'Divider', 'min', 480, 130, 'Outfit', 'g'], ['vert', 'Pion', 'Upright', 'min', 167, 194, 'Outfit', ''], ['text', 'Słownie', 'In words', 'min', 630, 205, 'Manrope', 'g'],
    ['mono', 'Konsola', 'Console', 'min', 470, 80, 'Mono', 'g'], ['word', 'Słowo', 'Word', 'min', 900, 235, 'Bahnschrift', 'g'], ['wide', 'Szeroki', 'Wide', 'min', 1240, 210, 'Bahnschrift', 'g'], ['hand', 'Odręczny', 'Handwritten', 'min', 466, 267, 'Caveat', 'g'],
    ['giant', 'Wielki', 'Giant', 'max', 780, 350, 'Bahnschrift', 'lg'], ['skew', 'Skos', 'Slanted', 'max', 470, 310, 'Bahnschrift', 'g'], ['line', 'Obrys', 'Outline', 'max', 384, 490, 'Barlow', 'l'], ['over', 'Przenikanie', 'Overlap', 'max', 643, 383, 'Outfit', 'l'], ['post', 'Plakat', 'Poster', 'max', 497, 462, 'Barlow', 'd'], ['echo', 'Echo', 'Echo', 'max', 588, 346, 'Barlow', ''],
    ['stack', 'Stos', 'Stack', 'and', 470, 345, 'Bahnschrift', 'g'], ['tower', 'Wieża', 'Tower', 'and', 260, 427, 'Rubik', 'lw'], ['petal', 'Płatek', 'Petal', 'and', 346, 324, 'Rubik', 'n'], ['tiles', 'Kafle', 'Tiles', 'and', 352, 227, 'Rubik', 'l'],
    ['lock', 'Blokada', 'Lock screen', 'app', 506, 313, 'Outfit', 'lwg'], ['ice', 'Szklane cyfry', 'Glass digits', 'app', 720, 284, 'Outfit', 'l'], ['pill', 'Szkło', 'Glass pill', 'app', 420, 120, 'Bahnschrift', 'x'],
    ['flip', 'Klapki', 'Split-flap', 'ret', 374, 247, 'Barlow', ''], ['seg', 'Segmenty', 'Segments', 'ret', 478, 230, 'JetBrains', 'n'], ['dots', 'Matryca', 'Dot matrix', 'ret', 590, 203, 'JetBrains', 'ln'], ['tube', 'Lampy', 'Glow tubes', 'ret', 418, 256, 'Outfit', ''],
    ['dial', 'Klasyczna tarcza', 'Classic dial', 'ana', 335, 376, 'Outfit', ''], ['geo', 'Geometria', 'Geometry', 'ana', 335, 376, 'Outfit', ''], ['pilot', 'Pilot', 'Pilot', 'ana', 335, 376, 'Barlow', ''], ['orbit', 'Orbita', 'Orbit', 'ana', 335, 335, 'Outfit', 'd'], ['roman', 'Rzymski', 'Roman', 'ana', 335, 376, 'Cormorant', ''],
    ['date', 'Data', 'Date', 'dod', 700, 285, 'Bahnschrift', 'g'], ['week', 'Tydzień', 'Week', 'dod', 485, 235, 'Manrope', 'dw'], ['arc', 'Łuk dnia', 'Day arc', 'dod', 497, 254, 'Outfit', 'w'], ['tick', 'Bilet', 'Ticket', 'dod', 576, 198, 'Barlow', 'xdw'], ['day', 'Linia dnia', 'Day line', 'dod', 562, 140, 'Manrope', 'wg']
  ];
  const S = {}; for (const [id, pl, en, cat, w, h, font, f] of LIST) S[id] = { id, pl, en, cat, w, h, font, lay: f.includes('l'), front: f.includes('x'), wx: f.includes('w'), nodate: f.includes('d'), nofont: f.includes('n'), grad: f.includes('g') };
  const CATS = [['min', 'Minimalne', 'Minimal'], ['max', 'Duże i odważne', 'Big and bold'], ['and', 'Kolorowe kształty', 'Colour shapes'], ['app', 'Szkło i ekran blokady', 'Glass and lock screen'], ['ret', 'Retro', 'Retro'], ['ana', 'Tarcze', 'Dials'], ['dod', 'Z datą i pogodą', 'With date and weather']];
  const FONTS = { 'Bahnschrift': 'Bahnschrift', 'Segoe': 'Segoe UI Variable Display', 'Mono': 'Cascadia Mono', 'Serif': 'Georgia', 'Black': 'Segoe UI Black', 'Outfit': 'Syn Outfit', 'Manrope': 'Syn Manrope', 'Rubik': 'Syn Rubik', 'Barlow': 'Syn Barlow', 'Fraunces': 'Syn Fraunces', 'Cormorant': 'Syn Cormorant', 'JetBrains': 'Syn JetBrains', 'Unbounded': 'Syn Unbounded', 'Caveat': 'Syn Caveat' };
  // na Linuksie i macOS nie ma czcionek Windows: podstawiamy najblizsze z pakietu
  const FALL = { Bahnschrift: 'Syn Barlow', Segoe: 'Syn Manrope', Mono: 'Syn JetBrains', Serif: 'Syn Fraunces', Black: 'Syn Unbounded' };
  const st = o => (S[(o || {}).style] ? o.style : 'skew'), front = o => S[st(o)].front || /^(glass|dark)$/.test((o || {}).bg), HEX = /^#[0-9a-f]{6}$/i;
  // ogolny wylacznik (cfg.depthAuto) wygrywa zawsze; pojedynczy zegar moze sie tylko wypisac
  const DEPTH_OK = (o, auto) => !front(o) && auto !== false && (o || {}).depth !== false;

  /* ---- rysunki ---- */
  const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const segD = (() => { const h = (x, y) => `M${x + 1} ${y}l3-3h20l3 3-3 3h-20z`, v = (x, y) => `M${x} ${y + 1}l3 3v18l-3 3-3-3v-18z`; return { a: h(4, 4), g: h(4, 31), d: h(4, 58), f: v(4, 5), b: v(32, 5), e: v(4, 32), c: v(32, 32) }; })();
  const seg = n => `<svg data-g viewBox="0 0 36 62">${Object.entries(segD).map(([k, d]) => `<path d="${d}" fill="currentColor" opacity="${n !== '' && SEG[n].includes(k) ? 1 : .075}"/>`).join('')}</svg>`;
  const segC = '<svg viewBox="0 0 8 62" style="width:auto"><circle cx="4" cy="21" r="3.4" fill="currentColor"/><circle cx="4" cy="41" r="3.4" fill="currentColor"/></svg>';
  const PIX = ['01110100011001110101110011000101110', '00100011000010000100001000010001110', '01110100010000100010001000100011111', '11111000100010000010000011000101110', '00010001100101010010111110001000010', '11111100001111000001000011000101110', '00110010001000011110100011000101110', '11111000010001000100010000100001000', '01110100011000101110100011000101110', '01110100011000101111000010001001100'];
  const dots = n => `<svg data-g viewBox="0 0 50 70">${[...PIX[n]].map((c, i) => `<circle cx="${i % 5 * 10 + 5}" cy="${(i / 5 | 0) * 10 + 5}" r="${c === '1' ? 4.2 : 1.6}" fill="${c === '1' ? 'currentColor' : 'currentColor'}" opacity="${c === '1' ? 1 : .28}"/>`).join('')}</svg>`;
  const dotC = '<svg viewBox="0 0 10 70"><circle cx="5" cy="25" r="4.2" fill="var(--c2x)"/><circle cx="5" cy="45" r="4.2" fill="var(--c2x)"/></svg>';
  const P = (a, r) => [50 + r * Math.sin(a * Math.PI / 180), 50 - r * Math.cos(a * Math.PI / 180)].map(v => v.toFixed(2)).join(' ');
  const ticks = (n, r1, r2, w, skip) => Array.from({ length: n }, (_, i) => skip && i % skip === 0 ? '' : `M${P(i * 360 / n, r1)}L${P(i * 360 / n, r2)}`).join(''), T = (d, w, c, x = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" ${x}/>`;
  const arc = (r, p) => { const a = Math.min(359.9, p * 360); return `M${P(0, r)}A${r} ${r} 0 ${a > 180 ? 1 : 0} 1 ${P(a, r)}`; };
  const petal = (() => { let d = ''; for (let i = 0; i <= 180; i++) { const a = i * 2, r = 45.5 + 3.6 * Math.cos(a * 12 * Math.PI / 180); d += (i ? 'L' : 'M') + P(a, r); } return d + 'Z'; })();
  const hand = (k, body) => `<g class="hd" data-h="${k}">${body}</g>`, num = (list, r, fs, w, c = 'currentColor') => list.map(([n, a]) => { const [x, y] = P(a, r).split(' '); return `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle" font-size="${fs}" font-weight="${w}" fill="${c}">${n}</text>`; }).join('');
  const face = {
    petal: s => `<path d="${petal}" fill="color-mix(in srgb,var(--c2x) 34%,#16171d)"/>` + num([[12, 0], [3, 90], [6, 180], [9, 270]], 33, 9, 700, 'color-mix(in srgb,var(--c2x) 65%,#fff)') + hand('h', T('M50 50V29', 8.5, 'var(--cc,#f4f4f4)')) + hand('m', T('M50 50V17', 5, 'var(--c2x)')) + (s ? hand('s', '<circle cx="50" cy="10.5" r="2.3" fill="var(--cc,#f4f4f4)"/>') : '') + '<circle cx="50" cy="50" r="2" fill="#16171d"/>',
    dial: s => '<circle cx="50" cy="50" r="49" fill="rgba(12,13,18,.3)"/>' + T(ticks(60, 45.5, 47.5, 0, 5), .5, 'currentColor', 'opacity=".55"') + T(ticks(12, 41, 47.5), 1.3, 'currentColor') + hand('h', T('M50 50V26', 2.9, 'currentColor')) + hand('m', T('M50 50V11', 1.9, 'currentColor')) + (s ? hand('s', T('M50 59V8', .7, 'var(--c2x)')) : '') + '<circle cx="50" cy="50" r="2.7" fill="var(--c2x)"/>',
    geo: s => '<circle cx="50" cy="50" r="49" fill="var(--cc,#f1ece2)"/>' + hand('h', '<path d="M50 50m-27 0a27 27 0 0 1 54 0z" fill="var(--c2x)"/>') + hand('m', '<path d="M46.8 50h6.4V6h-6.4z" fill="#17181d"/>') + '<circle cx="50" cy="50" r="7" fill="#17181d"/>' + (s ? hand('s', '<circle cx="50" cy="8" r="3.4" fill="#d8402f"/>') : ''),
    pilot: s => '<circle cx="50" cy="50" r="49" fill="#101216"/><circle cx="50" cy="50" r="48" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="1"/>' + T(ticks(60, 45, 47, 0, 5), .6, 'var(--cc,#ece7d8)', 'opacity=".7"') + T(ticks(12, 43.5, 47), 1.5, 'var(--cc,#ece7d8)') + num([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => [n, n * 30]), 35.5, 11, 700, 'var(--cc,#ece7d8)') + hand('h', '<path d="M50 24l3.6 6-1.8 21h-3.6l-1.8-21z" fill="var(--cc,#ece7d8)"/>') + hand('m', '<path d="M50 8l2.7 6-1.3 37h-2.8l-1.3-37z" fill="var(--cc,#ece7d8)"/>') + (s ? hand('s', T('M50 62V9', .8, 'var(--c2x)')) : '') + '<circle cx="50" cy="50" r="2.6" fill="var(--c2x)"/>',
    roman: s => '<circle cx="50" cy="50" r="49" fill="var(--cc,#f6f0e2)"/><circle cx="50" cy="50" r="46.2" fill="none" stroke="#2a2620" stroke-width=".5"/><circle cx="50" cy="50" r="28" fill="none" stroke="#2a2620" stroke-width=".3"/>' + T(ticks(60, 44.4, 46.2), .4, '#2a2620') + ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].map((n, i) => `<text x="50" y="16.2" text-anchor="middle" font-size="9.2" font-weight="600" fill="#2a2620" transform="rotate(${i * 30} 50 50)">${n}</text>`).join('') + hand('h', '<path d="M50 55V34M50 26v-3" stroke="#1d2b52" stroke-width="1.7" stroke-linecap="round"/><circle cx="50" cy="30" r="3.6" fill="none" stroke="#1d2b52" stroke-width="1.5"/>') + hand('m', '<path d="M50 57V21M50 14V9" stroke="#1d2b52" stroke-width="1.2" stroke-linecap="round"/><circle cx="50" cy="17.5" r="3" fill="none" stroke="#1d2b52" stroke-width="1.1"/>') + (s ? hand('s', T('M50 60V8', .45, '#a3352a')) : '') + '<circle cx="50" cy="50" r="1.9" fill="#1d2b52"/>'
  };

  /* ---- HTML ---- */
  const f = (k, c = '', x = '') => `<span class="${c}" data-f="${k}"${x}></span>`;
  function html(w) {
    const o = w.o || {}, s = st(o), M = S[s], day = o.day !== false, date = o.date !== false, D = date ? '<div class="date"></div>' : '', al = o.al && o.al !== 'left' ? 'al-' + o.al + ' ' : '', wx = M.wx && o.wx !== false;
    const cl = al + (o.grad && M.grad ? 'gr ' : '') + (o.w ? 'fw ' : '') + (o.sec ? 'sec ' : '') + (M.lay && (o.lay === 'stack' || (!o.lay && /^(line|tower)$/.test(s))) ? 'stk ' : ''), stk = cl.includes('stk');
    const old = (c, body, x = '') => `<div class="${cl}ck ck-${c}"${al ? ` style="min-width:${(M.w / 10.8).toFixed(1)}vh"` : ''}${x}>${body}</div>`, N = (c, body) => `<div class="${cl}ck ckn c-${c}">${body}</div>`, cap = (k = 'full', c = '') => date ? `<div class="cap ${c}" data-f="${k}"></div>` : '';
    const hm = (a, b, extra = '') => `<div class="hm">${f('hh', 'n gt ' + a)}${f('mm', 'n gt ' + b)}${extra}</div>`, SS = o.sec ? f('ss', 'n gt', ' style="opacity:.6"') : '', SM = o.sec ? f('ss', 'ssm') : '', B = o.sec ? '<div class="time"><b></b><b></b><b></b></div>' : '<div class="time"><b></b><b></b></div>', time = '<div class="time"></div>', dg = k => `<span data-d="${k}"></span>`;
    switch (s) {
      case 'skew': return old('skew', `<div class="clockbox"><span class="time"></span></div>${D}${day ? '<div class="day"></div>' : ''}`);
      case 'minimal': return old('min', (stk ? B : time) + D);
      case 'stack': return old('stack', B + D);
      case 'giant': return old('giant', D + (stk ? B : time));
      case 'word': return old('word', `<div class="day"></div>${D}${o.sec && !date ? time : ''}`);
      case 'wide': return old('wide', `<div class="day"></div>${D}${time}`);
      case 'date': return old('date', `<div class="num"></div><div><div class="dnm"></div>${D}${time}</div>`);
      case 'mono': return old('mono', time + D);
      case 'pill': return `<div class="${cl}ck ck-pill glass" data-acc="1"${al ? ' style="min-width:38.9vh"' : ''}>${time}${D}</div>`;
      case 'split': return N('split', `${f('hh', 'n gt')}<i class="ln"></i>${f('mm', 'n gt')}${o.sec ? `<i class="ln"></i>${f('ss', 'n gt')}` : ''}${date ? `<div class="cap">${f('day')}<br>${f('md')}</div>` : ''}`);
      case 'vert': return N('vert', `<div>${f('hh', 'n')}${f('mm', 'n')}${o.sec ? f('ss', 'n') : ''}</div><i class="bar"><i></i></i>${cap('md')}`);
      case 'text': return N('text', `${f('wh', 'a gt', ' style="display:block"')}${f('wm', 'b gt', ' style="display:block"')}${SM}${cap()}`);
      case 'hand': return N('hand', `${f('tm', 'n gt')}${cap('daymd')}`);
      case 'line': return N('line', `${stk ? '' : cap('full')}${hm('', 'o', SM)}${stk && date ? `<div class="cap">${f('d3')}<br>${f('num')}</div>` : ''}`);
      case 'over': return N('over', `${hm('', 'm', SM)}${cap()}`);
      case 'post': return N('post', `${f('tm', '', ' data-fit')}<hr>${f('day', 'd', ' data-fit')}${f('md', '', ' data-fit')}`);
      case 'echo': return N('echo', `${f('tm', 'n', ' data-t=""')}${cap()}`);
      case 'tower': return N('tower', `${hm('', 'm', SM)}${date || wx ? `<div class="chips">${date ? f('dshort', 'ckchip') : ''}${wx ? f('wx', 'ckchip') : ''}</div>` : ''}`);
      case 'petal': return N('petal', `<svg data-g viewBox="0 0 100 100">${face.petal(o.sec)}</svg>${date ? f('dshort', 'pill') : ''}`);
      case 'tiles': return N('tiles', `<div class="hm"><div class="t h">${f('hh')}</div><div class="t m">${f('mm')}</div></div>${SM}${cap()}`);
      case 'lock': return N('lock', `${cap('daymd')}${stk ? f('hh', 'n gt') + f('mm', 'n gt') + SM : f('tm', 'n gt')}${o.wx === false ? '' : `<div class="cs"><i><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="7"/><path data-arc="44" fill="none" stroke="var(--c2x)" stroke-width="7" stroke-linecap="round"/></svg>${f('pct', '', ' style="font-size:1.7em;font-weight:650"')}</i><i><b data-f="wx"></b><small data-f="hl"></small></i><i><b data-f="num"></b><small data-f="mon3"></small></i></div>`}`);
      case 'ice': return N('ice', `${cap('daymd')}<div class="hm" style="${stk ? '' : 'display:block'}">${stk ? f('hh', 'n') + f('mm', 'n') + SM : f('tm', 'n')}</div>`);
      case 'flip': return N('flip', `<div class="hm"><div class="f">${f('hh')}</div><div class="f">${f('mm')}</div>${o.sec ? `<div class="f">${f('ss')}</div>` : ''}</div>${cap()}`);
      case 'seg': return N('seg', `<div class="p"><div class="hm">${dg('h1')}${dg('h2')}${segC}${dg('m1')}${dg('m2')}${o.sec ? segC + dg('s1') + dg('s2') : ''}</div>${cap('full')}</div>`);
      case 'dots': return N('dots', `<div class="hm" style="${stk ? 'display:grid;grid-template-columns:repeat(2,max-content);justify-content:start' : ''}">${dg('h1')}${dg('h2')}${stk ? '' : dotC}${dg('m1')}${dg('m2')}${o.sec ? (stk ? '' : dotC) + dg('s1') + dg('s2') : ''}</div>${cap('full', 'caps')}`);
      case 'tube': return N('tube', `<div class="hm">${['h1', 'h2', 'm1', 'm2', ...(o.sec ? ['s1', 's2'] : [])].map((k, i) => `<div class="b${i && i % 2 === 0 ? ' g' : ''}"><em>8</em>${f(k)}</div>`).join('')}</div>${cap()}`);
      case 'dial': case 'geo': case 'pilot': case 'roman': return N('dial', `<svg data-g viewBox="0 0 100 100">${face[s](o.sec)}</svg>${cap()}`);
      case 'orbit': return N('dial', `<svg data-g viewBox="0 0 100 100">${[[45, 'hp', 'currentColor'], [36.5, 'mp', 'var(--c2x)'], ...(o.sec ? [[28, 'sp', 'color-mix(in srgb,var(--c2x) 45%,#fff)']] : [])].map(([r, k, c]) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="currentColor" opacity=".16" stroke-width="5"/><path data-ring="${k}" data-r="${r}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`).join('')}<text data-f="tm0" x="50" y="${day ? 51 : 50}" dy="${day ? '.1em' : '.35em'}" text-anchor="middle" font-size="16" font-weight="600" fill="currentColor"></text>${day ? '<text data-f="dshort" x="50" y="61.5" text-anchor="middle" font-size="5.6" font-weight="500" fill="currentColor" opacity=".75"></text>' : ''}</svg>`);
      case 'week': return N('week', `<div class="hm">${f('tm', 'n gt')}${wx ? '<div class="wxr"><span data-f="wx"></span><small data-f="wxt"></small></div>' : ''}</div><div class="d7"></div>`);
      case 'arc': return N('arc', `<svg viewBox="0 0 100 51"><path d="M4 49A46 46 0 0 1 96 49" fill="none" stroke="currentColor" opacity=".25" stroke-width="1.1" stroke-dasharray="1.2 2.6" stroke-linecap="round"/><path data-sun="1" fill="none" stroke="var(--c2x)" stroke-width="1.6" stroke-linecap="round"/><circle data-sun="2" r="3.4" fill="var(--c2x)"/></svg><div class="in">${f('tm', 'n gt')}${date || wx ? `<div class="cap">${[date ? f('daymd') : '', wx ? f('wxl') : ''].filter(Boolean).join('<br>')}</div>` : ''}</div>`);
      case 'tick': return N('tick', `<div class="l"><small data-f="day"></small><div>${f('tm', 'n')}</div></div><div class="r"><div><b data-f="num"></b> ${f('mon3')}</div><em data-f="${wx ? 'wxl' : 'year'}"></em></div>`);
      case 'day': return N('day', `<div class="hm">${f('tm', 'n gt')}<div class="cap">${date ? f('daymd') : ''}${date && wx ? '<br>' : ''}${wx ? f('wxl') : ''}</div></div><svg viewBox="0 0 520 34" data-line></svg>`);
    }
    return '';
  }

  /* ---- odswiezanie ---- */
  const HPL = ['dwunasta', 'pierwsza', 'druga', 'trzecia', 'czwarta', 'piąta', 'szósta', 'siódma', 'ósma', 'dziewiąta', 'dziesiąta', 'jedenasta', 'dwunasta', 'trzynasta', 'czternasta', 'piętnasta', 'szesnasta', 'siedemnasta', 'osiemnasta', 'dziewiętnasta', 'dwudziesta', 'dwudziesta pierwsza', 'dwudziesta druga', 'dwudziesta trzecia'];
  const NPL = ['zero', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć', 'dziesięć', 'jedenaście', 'dwanaście', 'trzynaście', 'czternaście', 'piętnaście', 'szesnaście', 'siedemnaście', 'osiemnaście', 'dziewiętnaście'], TPL = ['', '', 'dwadzieścia', 'trzydzieści', 'czterdzieści', 'pięćdziesiąt'];
  const NEN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TEN = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];
  function words(h, m, en, h12) {
    if (en) return [NEN[h % 12 || 12], m === 0 ? 'o’clock' : m < 10 ? 'oh ' + NEN[m] : m < 20 ? NEN[m] : TEN[m / 10 | 0] + (m % 10 ? '-' + NEN[m % 10] : '')];
    const H = h12 ? h % 12 || 12 : h; return [H === 0 ? 'północ' : HPL[H], m === 0 ? (H === 0 ? '' : 'zero zero') : m < 10 ? 'zero ' + NPL[m] : m < 20 ? NPL[m] : TPL[m / 10 | 0] + (m % 10 ? ' ' + NPL[m % 10] : '')];
  }
  // X: {en, h12, N (nazwy dni i miesiecy z common.js), wx, deg, wxText, now}
  function tick(el, w, X) {
    const c = el.querySelector('.ck'); if (!c) return; const o = w.o || {}, s = st(o), M = S[s], d = X.now || new Date(), p2 = v => String(v).padStart(2, '0'), h = d.getHours(), m = d.getMinutes(), sc = d.getSeconds(), N = X.N, en = X.en, set = (k, v) => v ? c.style.setProperty(k, v) : c.style.removeProperty(k);
    const fk = FONTS[o.font] && !M.nofont ? o.font : M.font; set('--ff', `"${FONTS[fk]}","${FALL[fk] || 'Segoe UI'}","Segoe UI",sans-serif`);
    // bialy = domyslny, wtedy decyduje jasnosc tapety (body.dk) albo sam styl; inne kolory ustawiam wprost
    const col = { acc: 'var(--acc)', cream: '#fbeedb' }[o.color] || (HEX.test(o.color) ? o.color : '') || (o.ac && o.ac !== 'theme' && o.ac !== 'white' ? 'var(--acc)' : ''); set('--cc', col); set('--cb', col); set('--c2', HEX.test(o.c2) ? o.c2 : ''); set('--fw', o.w); set('--op', o.op && o.op < 100 ? o.op / 100 : '');
    const hh = X.h12 ? String(h % 12 || 12) : p2(h), mm = p2(m), ss = p2(sc), tm = hh + ':' + mm + (o.sec ? ':' + ss : ''), day = N.dl[d.getDay()], md = en ? `${N.m[d.getMonth()]} ${d.getDate()}` : `${d.getDate()} ${N.m[d.getMonth()]}`, cap1 = t => t && t[0].toUpperCase() + t.slice(1);
    const put = (e, v) => { if (e.textContent !== v) { e.textContent = v; return true; } return false; };
    if (!c.classList.contains('ckn')) {
      const t = c.querySelector('.time'), dt = c.querySelector('.date'), dy = c.querySelector('.day'); if (t && t.children.length) { put(t.children[0], hh); put(t.children[1], mm); if (t.children[2]) put(t.children[2], ss); } else if (t) put(t, tm);
      if (s === 'word') { put(dy, day); if (dt) put(dt, md + '  ·  ' + tm); if (t) put(t, tm); return; }
      if (s === 'date') { put(c.querySelector('.num'), String(d.getDate())); put(c.querySelector('.dnm'), day); if (dt) put(dt, en ? `${N.m[d.getMonth()]} ${d.getFullYear()}` : md + ' ' + d.getFullYear()); return; }
      if (s === 'wide') { put(dy, day); if (dt) put(dt, (md + ' ' + d.getFullYear()).toUpperCase()); return; }
      if (dt) put(dt, (s === 'giant' ? `${day}, ${md}` : `${day} ${md} ${d.getFullYear()}`).toUpperCase()); if (dy) put(dy, N.d3[d.getDay()]); return;
    }
    const wx = X.wx, dg = v => X.deg ? X.deg(v) : v, W = words(h, m, en, X.h12), mins = h * 60 + m, H2 = hh.padStart(2, ' ');
    const V = { hh, mm, ss, tm, tm0: hh + ':' + mm, day: cap1(day), d3: N.d3[d.getDay()], num: String(d.getDate()), md, mon3: N.ms[d.getMonth()], year: String(d.getFullYear()), full: cap1(day) + ', ' + md, daymd: cap1(day) + ', ' + md, dshort: cap1(N.d2[d.getDay()]) + ' ' + d.getDate(), pct: Math.round(mins / 14.4) + '%', wh: cap1(W[0]), wm: W[1],
      wx: wx ? dg(wx.temp) + '°' : '–', hl: wx ? `${dg(wx.hi)}° ${dg(wx.lo)}°` : '', wxt: wx && X.wxText ? X.wxText(wx.code) : '', wxl: wx ? dg(wx.temp) + '°' + (X.wxText ? ', ' + X.wxText(wx.code).toLowerCase() : '') : '', h1: H2[0].trim(), h2: H2[1], m1: mm[0], m2: mm[1], s1: ss[0], s2: ss[1] };
    c.querySelectorAll('[data-f]').forEach(e => { if (put(e, V[e.dataset.f] ?? '')) { if ('t' in e.dataset) e.dataset.t = tm; const F = e.parentElement; if (F.classList.contains('f') && F._n) { F.classList.remove('go'); F.offsetWidth; F.classList.add('go'); } F._n = 1; } });
    c.querySelectorAll('[data-d]').forEach(e => { const v = V[e.dataset.d]; if (e._v !== v) { e._v = v; e.innerHTML = s === 'seg' ? seg(v) : v === '' ? '' : dots(v); } });
    const A = { h: (h % 12) * 30 + m / 2, m: m * 6 + (o.sec ? sc / 10 : 0), s: sc * 6 }; c.querySelectorAll('[data-h]').forEach(e => { e.style.transform = `rotate(${A[e.dataset.h]}deg)`; });
    const R = { hp: (h % 12 * 60 + m) / 720, mp: m / 60, sp: sc / 60 }; c.querySelectorAll('[data-ring]').forEach(e => e.setAttribute('d', arc(+e.dataset.r, Math.max(.004, R[e.dataset.ring])))); c.querySelectorAll('[data-arc]').forEach(e => e.setAttribute('d', arc(+e.dataset.arc, Math.max(.004, mins / 1440))));
    if (s === 'vert') c.style.setProperty('--ph', Math.max(3, m / .6) + '%');
    // dzien na luku: 6:00-20:00, poza tym kropka stoi przy koncu
    if (s === 'arc') { const p = Math.min(.995, Math.max(.005, (mins - 360) / 840)), a = Math.PI * (1 - p), x = (50 + 46 * Math.cos(a)).toFixed(2), y = (49 - 46 * Math.sin(a)).toFixed(2); c.querySelector('path[data-sun]').setAttribute('d', `M4 49A46 46 0 0 1 ${x} ${y}`); const k = c.querySelector('circle[data-sun]'); k.setAttribute('cx', x); k.setAttribute('cy', y); }
    if (s === 'day') { const l = c.querySelector('[data-line]'), k = mins / 10 | 0; if (l._k !== k) { l._k = k; l.innerHTML = Array.from({ length: 73 }, (_, i) => { const on = i * 20 <= mins, big = i % 18 === 0; return `<rect x="${(i * 7.15).toFixed(1)}" y="${big ? 0 : 10}" width="2.6" height="${big ? 34 : 24}" rx="1.3" fill="${on ? 'var(--c2x)' : 'currentColor'}" opacity="${on ? 1 : .26}"/>`; }).join(''); } }
    if (s === 'week') { const b = c.querySelector('.d7'), k = d.toDateString() + en + X.sun; if (b._k !== k) { b._k = k; const f0 = X.sun ? d.getDay() : (d.getDay() + 6) % 7; b.innerHTML = Array.from({ length: 7 }, (_, i) => { const q = new Date(d.getFullYear(), d.getMonth(), d.getDate() - f0 + i); return `<i class="${i === f0 ? 'on' : ''}"><small>${N.d2[q.getDay()]}</small><b>${q.getDate()}</b></i>`; }).join(''); } }
    // plakat: kazda linia rozciagnieta rozmiarem czcionki do tej samej szerokosci
    if (s === 'post') { const fit = () => { const k = c.offsetWidth; c.querySelectorAll('[data-fit]').forEach(e => { const q = e.textContent + fk + (o.w || '') + k; if (e._q === q || !k) return; e.style.fontSize = '100px'; const v = e.offsetWidth; if (!v) return; e.style.fontSize = (100 * k / v / parseFloat(getComputedStyle(c).fontSize)).toFixed(3) + 'em'; e._q = q; }); }; fit(); if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { c.querySelectorAll('[data-fit]').forEach(e => { e._q = ''; }); fit(); }); }
  }
  const api = { LIST: LIST.map(l => S[l[0]]), S, CATS, FONTS, FALL, st, front, DEPTH_OK, html, tick, words };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SynClock = api;
})(typeof window !== 'undefined' ? window : globalThis);
