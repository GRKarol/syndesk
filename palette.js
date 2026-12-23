// Paleta z tapety: glowny kolor, dwa bliskie odcienie, tla dla okien i kolor napisu na akcencie. Zawsze z pilnowanym kontrastem.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.SynPalette = make(); })(this, function () {
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const lum = ([r, g, b]) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l];
    const s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn), h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }
  function hsl2rgb([h, s, l]) { h = ((h % 360) + 360) % 360; const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
  const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const unhex = s => { const m = /^#?([0-9a-f]{6})$/i.exec(String(s || '').trim()); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
  const INK = [16, 17, 24], NEUTRAL = [[138, 180, 255], [167, 139, 250], [110, 231, 255]];
  // rozjasnia kolor, az bedzie czytelny na ciemnym szkle; nie rusza odcienia
  function readable(c, min = 5) { let [h, s, l] = rgb2hsl(c), out = c; while (contrast(out, INK) < min && l < .94) { l += .02; out = hsl2rgb([h, s, l]); } return out; }
  function derive(c1, c2, c3) {
    const [h, s] = rgb2hsl(c1), k = Math.min(1, s * 1.4), t = (sat, l) => hex(hsl2rgb([h, sat * k, l]));
    return { acc: hex(c1), acc2: hex(c2), acc3: hex(c3), onAcc: contrast(c1, INK) >= contrast(c1, [255, 255, 255]) ? hex(INK) : '#ffffff',
      bg: t(.22, .055), surface: t(.2, .09), raised: t(.18, .13), line: t(.16, .19) };
  }
  // px: RGBA (Uint8ClampedArray) malej miniatury tapety
  function fromPixels(d) {
    const N = 24, bins = Array.from({ length: N }, () => ({ w: 0, r: 0, g: 0, b: 0 })); let L = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn; L += (.2126 * r + .7152 * g + .0722 * b) / 255; if (mx < 50 || df < 18) continue;
      const h = rgb2hsl([r, g, b])[0], w = Math.pow(df / mx, 1.4) * (.25 + mx / 255), B = bins[Math.floor(h / (360 / N)) % N]; B.w += w; B.r += r * w; B.g += g * w; B.b += b * w;
    }
    const lumAvg = d.length ? L / (d.length / 4) : .2, hueOf = k => k * (360 / N) + 360 / N / 2, dist = (a, b) => { const q = Math.abs(a - b) % 360; return q > 180 ? 360 - q : q; };
    let i1 = 0; bins.forEach((B, k) => { if (B.w > bins[i1].w) i1 = k; });
    if (bins[i1].w < (d.length / 4) * .0013) return { ...derive(...NEUTRAL), lum: lumAvg, neutral: true };   // tapeta czarno-biala: spokojny blekit
    const pick = ex => { let bi = -1, bs = 0; bins.forEach((B, k) => { if (B.w <= 0 || ex.includes(k)) return; const dd = dist(hueOf(k), hueOf(i1)); if (dd < 15 || dd > 80) return; const sc = B.w / (1 + dd / 60); if (sc > bs) { bs = sc; bi = k; } }); return bi; };
    const i2 = pick([i1]), i3 = pick([i1, i2]);
    const col = (k, shift) => { if (k < 0) return readable(hsl2rgb([hueOf(i1) + shift, .85, .66])); const B = bins[k], c = [B.r / B.w, B.g / B.w, B.b / B.w], f = 255 / Math.max(...c); return readable(c.map(v => Math.min(255, Math.round(v * f * .94)))); };
    return { ...derive(col(i1, 0), col(i2, 35), col(i3, -35)), lum: lumAvg, neutral: false };
  }
  function fromColor(s) { const c = unhex(s) || NEUTRAL[0]; return derive(c, c, c); }
  const VARS = { acc: '--acc', acc2: '--acc2', acc3: '--acc3', onAcc: '--onacc', bg: '--p-bg', surface: '--p-surface', raised: '--p-raised', line: '--p-line' };
  function apply(style, p) { for (const k in VARS) if (p[k]) style.setProperty(VARS[k], p[k]); }
  function fromImage(img) { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 36); return fromPixels(x.getImageData(0, 0, 64, 36).data); }
  // dla okien bez szkla (ustawienia, kreator, sciagawka)
  async function themeWindow(cfg, url) {
    let p; if (cfg.ui.accent.mode === 'fixed') p = fromColor(cfg.ui.accent.color);
    else { const im = new Image(); await new Promise(r => { im.onload = im.onerror = r; im.src = url || ''; }); p = im.naturalWidth ? fromImage(im) : { ...derive(...NEUTRAL), lum: .2 }; }
    apply(document.documentElement.style, p); return p;
  }
  return { fromPixels, fromColor, apply, fromImage, themeWindow, contrast, unhex, hex, INK, NEUTRAL_HEX: NEUTRAL.map(hex) };
});
