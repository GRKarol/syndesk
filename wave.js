// Fala muzyki: z widma dzwieku (AnalyserNode, 0-255) liczy wysokosci slupkow 0-1. Bas w srodku, wysokie tony na brzegach. Testy w test/wave.test.js.
(function (root) {
  function levels(data, n) {
    const half = Math.ceil(n / 2), top = Math.min(data.length, 360), side = [];
    let a = 1;
    for (let i = 0; i < half; i++) {
      const b = Math.max(a + 1, Math.round(Math.pow(top, (i + 1) / half))); let m = 0;
      for (let k = a; k < b && k < data.length; k++) if (data[k] > m) m = data[k];
      // wysokie tony sa z natury cichsze, wiec lekko je podbijam; cisza zostaje cisza
      side.push(Math.min(1, Math.pow(m / 255, 1.6) * (1 + .5 * i / half))); a = Math.min(b, data.length - 1);
    }
    return Array.from({ length: n }, (_, i) => side[i < n / 2 ? Math.floor(n / 2) - 1 - i : i - Math.floor(n / 2)] || 0);
  }
  const api = { levels };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SynWave = api;
})(typeof window !== 'undefined' ? window : globalThis);
