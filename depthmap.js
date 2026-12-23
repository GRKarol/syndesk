// Czysta matematyka glebi (bez okien i plikow): wybor poziomow, ktore maja ostra krawedz pierwszego planu, i dopasowanie maski do krawedzi zdjecia.
(function (root) {
  // d: glebia sieci (wieksze = blizej), W x H. Zwraca do 3 poziomow {t, area, sharp, m}, od najdalszego.
  function norm(d) { const s = Float32Array.from(d).sort(), n = s.length, lo = s[Math.floor(n * .002)], hi = s[Math.floor(n * .998)], k = 1 / Math.max(1e-6, hi - lo), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = Math.min(1, Math.max(0, (d[i] - lo) * k)); return o; }
  // najwieksza i najmniejsza wartosc w oknie (2r+1)^2: raz poziomo, raz pionowo
  function range(d, W, H, r) {
    const mx = new Float32Array(W * H), mn = new Float32Array(W * H), a = new Float32Array(W * H), b = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let p = -1, q = 9; for (let i = Math.max(0, x - r), e = Math.min(W - 1, x + r); i <= e; i++) { const v = d[y * W + i]; if (v > p) p = v; if (v < q) q = v; } a[y * W + x] = p; b[y * W + x] = q; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let p = -1, q = 9; for (let i = Math.max(0, y - r), e = Math.min(H - 1, y + r); i <= e; i++) { const v = a[i * W + x], u = b[i * W + x]; if (v > p) p = v; if (u < q) q = u; } mx[y * W + x] = p; mn[y * W + x] = q; }
    for (let i = 0; i < out.length; i++) out[i] = mx[i] - mn[i]; return out;
  }
  // usuwa plamki mniejsze niz min pikseli
  function clean(m, W, H, min) {
    const seen = new Uint8Array(W * H), st = new Int32Array(W * H);
    for (let s = 0; s < m.length; s++) { if (!m[s] || seen[s]) continue; let n = 0, k = 0; st[n++] = s; seen[s] = 1;
      while (k < n) { const i = st[k++], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < m.length && m[j] && !seen[j]) { seen[j] = 1; st[n++] = j; } }
      if (n < min) for (let i = 0; i < n; i++) m[st[i]] = 0; }
    return m;
  }
  function levels(d0, W, H) {
    const d = norm(d0), r2 = range(d, W, H, 2), r7 = range(d, W, H, 7), all = [];
    for (let k = 0; k < 30; k++) { const t = .02 + k * .03, m = new Uint8Array(W * H); for (let i = 0; i < m.length; i++) m[i] = d[i] > t ? 1 : 0;
      clean(m, W, H, W * H * .0006); let area = 0, n = 0, s = 0, c = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!m[i]) continue; area++; if ((x && !m[i - 1]) || (x < W - 1 && !m[i + 1]) || (y && !m[i - W]) || (y < H - 1 && !m[i + W])) { n++; c += r2[i]; if (r2[i] > .035 && r2[i] > r7[i] * .55) s++; } }
      all.push({ t: +t.toFixed(3), area: area / m.length, sharp: n > W * .12 ? s / n : 0, con: n ? c / n : 0, m }); }
    // kazdy ciag progow z ostra krawedzia to jedna warstwa (gory, drzewo, osoba); z ciagu bierzemy najostrzejszy prog
    const out = [], grp = []; let cur = null; for (const l of all) { if (l.sharp >= .7 && l.area > .02 && l.area < .8 && l.con > .05) { if (!cur || Math.abs(cur[cur.length - 1].area - l.area) > .05) grp.push(cur = []); cur.push(l); } else cur = null; }
    for (const g of grp) { const l = g.reduce((a, b) => (b.sharp > a.sharp + .01 ? b : a)); const j = out.findIndex(o => { let i = 0, u = 0; for (let k = 0; k < l.m.length; k++) { i += l.m[k] & o.m[k]; u += l.m[k] | o.m[k]; } return i / u >= .8; });
      if (j >= 0) { if (l.sharp > out[j].sharp + .08) out[j] = l; } else if (out.length < 4) out.push(l); }
    out.sort((a, b) => b.area - a.area); out.all = all.map(({ m, ...q }) => q); return out;
  }
  function box(s, W, H, r) { const o = new Float32Array(W * H), t = new Float32Array(W * H);
    for (let y = 0; y < H; y++) { let a = 0; for (let x = -r; x < W; x++) { if (x + r < W) a += s[y * W + x + r]; if (x - r - 1 >= 0) a -= s[y * W + x - r - 1]; if (x >= 0) t[y * W + x] = a / (Math.min(W - 1, x + r) - Math.max(0, x - r) + 1); } }
    for (let x = 0; x < W; x++) { let a = 0; for (let y = -r; y < H; y++) { if (y + r < H) a += t[(y + r) * W + x]; if (y - r - 1 >= 0) a -= t[(y - r - 1) * W + x]; if (y >= 0) o[y * W + x] = a / (Math.min(H - 1, y + r) - Math.max(0, y - r) + 1); } } return o; }
  // filtr prowadzony kolorem zdjecia. rgba i p maja W x H; zwraca wspolczynniki [ar, ag, ab, b] do nalozenia na pelna rozdzielczosc
  function guide(rgba, p, W, H, r, eps) {
    const N = W * H, I = [0, 1, 2].map(c => { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = rgba[i * 4 + c] / 255; return o; }), mul = (a, b) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = a[i] * b[i]; return o; }, B = s => box(s, W, H, r);
    const mI = I.map(B), mp = B(p), cp = I.map((c, k) => { const o = B(mul(c, p)); for (let i = 0; i < N; i++) o[i] -= mI[k][i] * mp[i]; return o; }), v = {};
    for (const [a, b] of [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]]) { const o = B(mul(I[a], I[b])); for (let i = 0; i < N; i++) o[i] -= mI[a][i] * mI[b][i]; v[a + '' + b] = o; }
    const A = [0, 1, 2].map(() => new Float32Array(N)), b = new Float32Array(N);
    for (let i = 0; i < N; i++) { const a = v['00'][i] + eps, q = v['01'][i], c = v['02'][i], e = v['11'][i] + eps, f = v['12'][i], g = v['22'][i] + eps, i0 = e * g - f * f, i1 = c * f - q * g, i2 = q * f - c * e, det = a * i0 + q * i1 + c * i2 || 1e-12, x = cp[0][i], y = cp[1][i], z = cp[2][i];
      const r0 = (i0 * x + i1 * y + i2 * z) / det, g0 = (i1 * x + (a * g - c * c) * y + (q * c - a * f) * z) / det, b0 = (i2 * x + (q * c - a * f) * y + (a * e - q * q) * z) / det; A[0][i] = r0; A[1][i] = g0; A[2][i] = b0; b[i] = mp[i] - r0 * mI[0][i] - g0 * mI[1][i] - b0 * mI[2][i]; }
    return [...A.map(B), B(b)];
  }
  function up(s, w, h, W, H) { const o = new Float32Array(W * H), X = new Int32Array(W), F = new Float32Array(W); for (let x = 0; x < W; x++) { const u = Math.min(w - 1.001, Math.max(0, (x + .5) * w / W - .5)); X[x] = u; F[x] = u - X[x]; }
    for (let y = 0; y < H; y++) { const v = Math.min(h - 1.001, Math.max(0, (y + .5) * h / H - .5)), j = v | 0, g = v - j; for (let x = 0; x < W; x++) { const i = j * w + X[x], f = F[x]; o[y * W + x] = (s[i] * (1 - f) + s[i + 1] * f) * (1 - g) + (s[i + w] * (1 - f) + s[i + w + 1] * f) * g; } } return o; }
  // maska z poziomu (w x h) do pelnej (W x H): srodek i tlo zostaja pewne, tylko pas przy krawedzi rozstrzyga kolor zdjecia.
  // Prog powyzej polowy: maska konczy sie odrobine wewnatrz ksztaltu, wiec na zegarze nie zostaje ciemna obwodka z nieba
  // domkniecie: male dziury i postrzepione szpary przy krawedzi (skala tego samego koloru co niebo) znikaja, sam obrys i wygladzenie zostaja
  function close(a, W, H, r) {
    const run = (src, step, len, lines, next, max) => { const out = new Uint8ClampedArray(src.length), q = new Int32Array(len);
      for (let l = 0; l < lines; l++) { const b = l * next; let hd = 0, tl = 0; for (let i = 0; i < len + r; i++) { if (i < len) { const v = src[b + i * step]; while (tl > hd && (max ? src[b + q[tl - 1] * step] <= v : src[b + q[tl - 1] * step] >= v)) tl--; q[tl++] = i; } const c = i - r; if (c < 0) continue; while (q[hd] < c - r) hd++; out[b + c * step] = src[b + q[hd] * step]; } }
      return out; };
    for (const max of [true, false]) { a = run(a, 1, W, H, W, max); a = run(a, W, H, W, 1, max); } return a;
  }
  // tam, gdzie domkniecie cos zmienilo, krawedz jest wygladzana; reszta (dobra krawedz) zostaje bez zmian
  function heal(o, W, H) {
    const r = Math.max(1, Math.round(W / 320)), c = close(o, W, H, r), d = new Float32Array(o.length); for (let i = 0; i < d.length; i++) d[i] = c[i] - o[i];
    const k = box(d, W, H, r * 2), s = box(box(Float32Array.from(c), W, H, r >> 1), W, H, r >> 1);
    for (let i = 0; i < o.length; i++) { const w = Math.min(1, k[i] / 6); if (w > 0) o[i] = c[i] + (Math.min(255, Math.max(0, (s[i] - 127) * 2.2 + 127)) - c[i]) * w; } return o;
  }
  function refine(m, w, h, half, hw, hh, full, W, H) {
    const p = up(Float32Array.from(m), w, h, hw, hh), k = guide(half, p, hw, hh, Math.max(4, Math.round(hw / 120)), 1e-4), K = k.map(c => up(c, hw, hh, W, H)), soft = up(box(Float32Array.from(m), w, h, 3), w, h, W, H), o = new Uint8ClampedArray(W * H);
    for (let i = 0; i < o.length; i++) { const q = K[0][i] * full[i * 4] / 255 + K[1][i] * full[i * 4 + 1] / 255 + K[2][i] * full[i * 4 + 2] / 255 + K[3][i], s = soft[i]; let a = s > .97 ? 1 : s < .03 ? 0 : Math.min(1, Math.max(0, (q - .42) / .46)); a = a * a * (3 - 2 * a); o[i] = a * 255; }
    return heal(o, W, H);
  }
  const X = { norm, levels, refine, close, box, clean }; if (typeof module !== 'undefined' && module.exports) module.exports = X; else root.DM = X;
})(this);
