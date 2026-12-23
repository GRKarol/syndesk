// Gotowe uklady pulpitu. Pozycje licze pod konkretny ekran: rozmiary odniesienia sa dla 1920x1080, reszta sie skaluje.
const rid = t => t + Math.random().toString(36).slice(2, 6);
// szerokosc i wysokosc widgetu przy s=1; vh = rosnie sam z wysokoscia ekranu, px = trzeba przeskalowac
const SIZE = {
  weather: [190, 105, 'vh'], wave: [445, 76, 'px'], music: [380, 136, 'px'], claude: [165, 38, 'px'], dock: [780, 130, 'px'], perf: [260, 108, 'px'], market: [300, 166, 'px'], shortcuts: [490, 100, 'px'], cal: [252, 244, 'px'], world: [150, 80, 'px'], note: [250, 100, 'px'],
  'clock:skew': [470, 310, 'vh'], 'clock:minimal': [470, 205, 'vh'], 'clock:stack': [470, 345, 'vh'], 'clock:mono': [470, 80, 'vh'], 'clock:pill': [420, 120, 'vh'],
  'clock:giant': [780, 350, 'vh'], 'clock:word': [900, 235, 'vh'], 'clock:wide': [1240, 210, 'vh'], 'clock:date': [700, 285, 'vh']
};
const sizeOf = w => SIZE[w.type === 'clock' ? 'clock:' + ((w.o || {}).style || 'skew') : w.type] || [300, 150, 'px'];
// x = lewa krawedz, cx = srodek, r = prawa krawedz (procent szerokosci); y = gora, b = dol (procent wysokosci)
const I = (type, pos, s, o) => ({ type, pos, s: s || 1, o: o || {} });
const G = (alpha, blur, sheen, lens, sat) => ({ alpha, blur, sheen, lens, sat });
// Gotowe wyglady: tapeta z pakietu, kolor, szklo, czcionka i uklad dobrane razem. Jedno klikniecie ustawia calosc, potem wszystko mozna zmienic.
// wall = plik w assets/walls (zrodla i licencje: assets/walls/LICENCJE.md), cursor = motyw kursora (tylko Windows)
const look = (wall, color, font, glass, dim, x) => ({ look: true, wall: 'syndesk-' + wall + '.jpg', dim, cursor: 'win', ...x, ui: { glass, accent: { mode: 'fixed', color }, text: 'light', cover: 'tone', font, ...(x.ui || {}) } });
const PRESETS = {
  zorza: look('zorza-polarna', '#8df0b4', 'outfit', G(34, 14, 45, 80, 140), .1, { pl: 'Zorza', en: 'Aurora', dpl: 'Zielone niebo nad fiordem, cienki zegar', den: 'Green sky over a fjord, a thin clock',
    items: [I('clock', { r: 95, y: 44 }, 1.1, { style: 'minimal', font: 'Outfit', al: 'right' }), I('weather', { r: 95, y: 69 }, 1, { al: 'right' }), I('music', { x: 5, b: 95.5 }), I('dock', { cx: 50, b: 95.5 }, 1, { style: 'row' })] }),
  szczyt: look('szczyt-i-ksiezyc', '#ffd7a3', 'barlow', G(46, 16, 55, 90, 130), .04, { pl: 'Szczyt', en: 'Summit', dpl: 'Wielki zegar schowany za ośnieżoną granią', den: 'A huge clock tucked behind a snowy ridge',
    items: [I('clock', { x: 5, y: 8 }, 1.1, { style: 'giant', font: 'Barlow', color: 'cream', depth: true }), I('weather', { r: 95, y: 9 }, 1, { al: 'right' }), I('claude', { r: 95, y: 24 }), I('music', { r: 95, b: 95.5 }, 1, { bg: 'dark' }), I('dock', { cx: 50, b: 95.5 }, 1, { style: 'row', bg: 'dark' })] }),
  swit: look('swit-nad-skalami', '#ffb27a', 'manrope', G(40, 16, 40, 70, 130), .12, { pl: 'Świt', en: 'Dawn', dpl: 'Dzień tygodnia szeryfową czcionką nad mgłą', den: 'The weekday in a serif face above the mist',
    items: [I('clock', { x: 6, y: 27 }, 1, { style: 'word', font: 'Cormorant', color: 'cream' }), I('weather', { x: 6, y: 53 }), I('music', { r: 95, b: 95.5 }), I('dock', { cx: 50, b: 95.5 }, 1, { style: 'row', bg: 'clear' })] }),
  wydmy: look('wydmy-o-zmierzchu', '#eebcb0', 'outfit', G(30, 18, 35, 60, 120), .1, { pl: 'Wydmy', en: 'Dunes', dpl: 'Spokojny, wyśrodkowany napis na ciemnym piasku', den: 'A calm centred title on dark sand',
    items: [I('clock', { cx: 50, y: 48 }, 1, { style: 'wide', font: 'Outfit', al: 'center' }), I('weather', { x: 5, b: 95.5 }), I('music', { r: 95, b: 95.5 }), I('dock', { cx: 50, b: 95.5 }, 1, { style: 'row' })] }),
  zima: look('zimowa-gran', '#8fb0d8', 'outfit', G(50, 18, 60, 60, 110), 0, { cursor: 'graphite', pl: 'Zima', en: 'Winter', dpl: 'Jasny i oszczędny, ciemne napisy', den: 'Bright and sparse, dark text', ui: { text: 'dark' },
    items: [I('clock', { x: 6, y: 11 }, 1.6, { style: 'minimal', font: 'Outfit' }), I('weather', { r: 95, y: 11 }, 1, { al: 'right' }), I('music', { x: 5, b: 95.5 }, 1, { bg: 'dark' }), I('dock', { cx: 50, b: 95.5 }, 1, { style: 'row', bg: 'dark' })] }),
  kosmos: look('kosmiczne-klify', '#ffb878', 'jetbrains', G(75, 14, 25, 50, 130), .16, { cursor: 'glass', pl: 'Kosmos', en: 'Cosmos', dpl: 'Konsola na tle mgławicy: zegar, obciążenie, wykres', den: 'A console over a nebula: clock, system load, chart',
    items: [I('clock', { x: 5, y: 7 }, 1.5, { style: 'mono', font: 'JetBrains' }), I('perf', { x: 5, y: 24 }, 1.1, { cpu: true, gpu: true, ram: true, bg: 'dark' }), I('claude', { x: 5, y: 39 }, 1, { bg: 'dark' }), I('weather', { r: 95, y: 7 }, 1, { al: 'right' }), I('market', { r: 95, y: 24 }, 1.1, { sym: 'btc', bg: 'dark' }), I('music', { x: 5, b: 95.5 }, 1, { bg: 'dark' }), I('dock', { cx: 50, b: 95.5 }, 1, { style: 'row', bg: 'dark' })] }),
  miasto: look('miasto-noca', '#ffb04d', 'barlow', G(55, 14, 40, 90, 140), .06, { cursor: 'ember', pl: 'Miasto', en: 'City', dpl: 'Zegar między wieżowcami, światła na ulicach', den: 'A clock between the towers, lights on the streets',
    items: [I('clock', { cx: 60.5, y: 7 }, .92, { style: 'giant', font: 'Barlow', depth: true, al: 'center' }), I('weather', { x: 5, y: 7 }), I('claude', { r: 95, y: 8 }), I('perf', { x: 5, b: 95.5 }, 1, { cpu: true, ram: true, disk: true, bg: 'dark' }), I('music', { r: 95, b: 95.5 }, 1, { bg: 'dark' }), I('dock', { cx: 50, b: 95.5 }, 1, { style: 'row', bg: 'dark' })] }),
  mgla: look('zlota-mgla', '#e6b04a', 'manrope', G(45, 18, 55, 70, 120), 0, { pl: 'Złota mgła', en: 'Golden mist', dpl: 'Duża data, kalendarz, ciepłe światło', den: 'A large date, a calendar, warm light', ui: { text: 'dark' },
    items: [I('clock', { x: 6, y: 9 }, 1, { style: 'date', font: 'Fraunces' }), I('weather', { x: 6, y: 40 }), I('cal', { r: 95, y: 10 }), I('music', { r: 95, b: 95.5 }, 1, { bg: 'dark' }), I('dock', { cx: 50, b: 95.5 }, 1, { style: 'row', bg: 'dark' })] }),
  flow: { pl: 'Flow', en: 'Flow', dpl: 'Duży dzień po lewej, muzyka i pogoda po prawej', den: 'Big day on the left, music and weather on the right', dim: .22, ui: { glass: G(40, 6, 70, 100, 150), text: 'auto', cover: 'tone' },
    items: [I('clock', { x: 6, y: 11 }, 1, { style: 'skew' }), I('wave', { x: 6, y: 45 }), I('weather', { r: 95, y: 12 }, 1, { al: 'right' }), I('claude', { r: 95, y: 26 }), I('music', { r: 95, b: 76 }), I('dock', { cx: 50, b: 96 })] },
  syn: { pl: 'Syn', en: 'Syn', dpl: 'Dzień, zegar, pogoda, wizualizer', den: 'Day, clock, weather, visualiser', fixed: true,
    items: [I('weather', { x: 17, y: 11 }), I('clock', { x: 31, y: 8 }, 1, { style: 'skew' }), I('wave', { x: 31, y: 36 }), I('music', { x: 66, y: 56 }), I('claude', { x: 43, y: 73 }), I('dock', { x: 20, y: 84 })] },
  work: { pl: 'Praca', en: 'Work', dpl: 'Skróty pod ręką, zegar i obciążenie', den: 'Shortcuts at hand, clock and system load', dim: .3, ui: { glass: G(60, 12, 50, 80, 130), text: 'auto', cover: 'tone' },
    items: [I('clock', { x: 5, y: 9 }, .8, { style: 'stack' }), I('perf', { x: 5, y: 45 }, 1, { cpu: true, gpu: true, ram: true }), I('weather', { r: 95, y: 10 }, 1, { al: 'right' }), I('claude', { r: 95, y: 24 }), I('shortcuts', { cx: 50, b: 78 }), I('dock', { cx: 50, b: 96 })] },
  studio: { pl: 'Studio', en: 'Studio', dpl: 'Muzyka na środku, kolory z okładki', den: 'Music in the centre, colours from the cover', dim: .2, ui: { glass: G(30, 10, 90, 110, 190), text: 'auto', cover: 'full' },
    items: [I('clock', { cx: 50, y: 8 }, 1, { style: 'pill' }), I('music', { cx: 50, y: 38 }, 1.4), I('wave', { cx: 50, y: 62 }), I('dock', { cx: 50, b: 96 })] },
  trader: { pl: 'Giełda', en: 'Markets', dpl: 'Trzy wykresy, zegar i pasek programów', den: 'Three charts, a clock and the app strip', dim: .35, ui: { glass: G(65, 14, 45, 80, 120), text: 'auto', cover: 'tone' },
    items: [I('clock', { x: 5, y: 9 }, .75, { style: 'minimal' }), I('weather', { r: 95, y: 10 }, 1, { al: 'right' }), I('market', { x: 5, y: 40 }, 1.25, { sym: 'btc' }), I('market', { cx: 50, y: 40 }, 1.25, { sym: '^spx' }), I('market', { r: 95, y: 40 }, 1.25, { sym: 'xauusd' }), I('dock', { cx: 50, b: 96 })] },
  minimal: { pl: 'Minimal', en: 'Minimal', dpl: 'Tylko zegar i muzyka', den: 'Just the clock and music', dim: .2, ui: { glass: G(25, 4, 60, 100, 150), text: 'auto', cover: 'tone' },
    items: [I('clock', { cx: 50, y: 33 }, 1.4, { style: 'minimal', day: false }), I('music', { cx: 50, y: 70 })] },
  terminal: { pl: 'Terminal', en: 'Terminal', dpl: 'Konsolowy zegar, obciążenie, wykres', den: 'Console clock, system load, a chart', dim: .45, ui: { glass: G(80, 16, 25, 50, 110), text: 'auto', cover: 'tone' },
    items: [I('clock', { x: 5, y: 8 }, .9, { style: 'mono' }), I('perf', { x: 5, y: 22 }, 1.1, { cpu: true, gpu: true, ram: true }), I('market', { x: 5, y: 40 }, 1.1, { sym: 'btc' }), I('dock', { cx: 50, b: 96 })] },
  day: { pl: 'Dzień', en: 'Day', dpl: 'Kalendarz, notatka i pasek programów w rzędzie', den: 'Calendar, a note and a flat app strip', dim: .3, ui: { glass: G(50, 10, 55, 90, 140), text: 'auto', cover: 'tone' },
    items: [I('clock', { x: 5, y: 9 }, .85, { style: 'minimal' }), I('weather', { r: 95, y: 10 }, 1, { al: 'right' }), I('cal', { r: 95, y: 28 }), I('note', { r: 95, y: 56 }), I('music', { x: 5, b: 76 }), I('dock', { cx: 50, b: 96 }, 1, { style: 'row' })] },
  clean: { pl: 'Czysty', en: 'Clean', dpl: 'Sama tapeta', den: 'Wallpaper only', dim: .05, items: [] }
};
const DEFAULT_PRESET = 'flow', FIRST_LOOK = 'szczyt';   // FIRST_LOOK dostaje nowy uzytkownik
const round = v => Math.round(v * 100) / 100;
function layoutFor(id, sw = 1920, sh = 1080, opt = {}) {
  const P = PRESETS[id] || PRESETS[DEFAULT_PRESET], k = Math.max(.55, Math.min(2.2, Math.min(sw / 1920, sh / 1080)));
  // zegar i pogoda rosna z wysokoscia; na waskim ekranie (4:3, pion) trzeba je zmniejszyc, zeby nie weszly na sasiadow
  const narrow = Math.min(1, (sw / sh) / (16 / 9));
  return P.items.filter(w => w.type !== 'claude' || opt.claude !== false).map(w => {
    const [w0, h0, unit] = sizeOf(w), s = round(w.s * (unit === 'px' ? k : narrow)), z = unit === 'px' ? s : s * sh / 1080, W = w0 * z / sw * 100, H = h0 * z / sh * 100, p = w.pos;
    const x = p.x != null ? p.x : p.cx != null ? p.cx - W / 2 : p.r - W, y = p.y != null ? p.y : p.b - H;
    return { id: rid(w.type), type: w.type, x: round(Math.max(0, x)), y: round(Math.max(0, y)), s, o: { ...w.o } };
  });
}
const list = () => Object.entries(PRESETS).map(([id, p]) => ({ id, pl: p.pl, en: p.en, dpl: p.dpl, den: p.den, look: !!p.look, layout: layoutFor(id) }));
module.exports = { PRESETS, DEFAULT_PRESET, FIRST_LOOK, layoutFor, list, SIZE, sizeOf };
