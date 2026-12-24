// Pogoda: kazde miasto osobno. Wyszukiwarka Open-Meteo zalezy od jezyka ("Tokio" po angielsku to wioska w USA, "Nowy Jork" nie istnieje),
// wiec pytam w kilku jezykach i biore najludniejsze trafienie. Wpisane miasto, ktorego nie da sie znalezc, nigdy nie jest po cichu
// zastepowane lokalizacja z IP. Testy w test/weather.test.js.
const TTL = 15 * 60 * 1000;
function create(get) {
  const places = new Map(), cache = new Map();
  const low = s => String(s || '').trim().toLowerCase();
  async function find(city, lang) {
    const k = low(city); if (places.has(k)) return places.get(k);
    const [name, cc] = String(city).split(',').map(s => s.trim()), langs = [...new Set([lang === 'en' ? 'en' : 'pl', 'en', 'pl'])], hit = [];
    let answered = false;
    for (const l of langs) try {
      const j = await get(`https://geocoding-api.open-meteo.com/v1/search?count=10&language=${l}&name=` + encodeURIComponent(name)); answered = true;
      for (const r of j.results || []) if (!cc || low(r.country_code) === low(cc) || low(r.country) === low(cc)) hit.push({ ...r, l });
    } catch {}
    if (!hit.length) return answered ? null : undefined;
    const best = hit.reduce((a, b) => (b.population || 0) > (a.population || 0) ? b : a);
    const own = hit.find(r => r.id === best.id && r.l === langs[0]) || best;
    const g = { lat: best.latitude, lon: best.longitude, name: own.name }; places.set(k, g); return g;
  }
  async function here() {
    if (places.has('')) return places.get('');
    try { const j = await get('https://ipwho.is/'); if (j.success !== false && j.latitude) { const g = { lat: j.latitude, lon: j.longitude, name: j.city }; places.set('', g); return g; } } catch {}
    return { lat: 52.23, lon: 21.01, name: 'Warszawa' };
  }
  async function weather(city, lang, now = Date.now()) {
    city = String(city || '').trim().slice(0, 60); const k = low(city) + '|' + (lang === 'en' ? 'en' : 'pl'), old = cache.get(k);
    if (old && now - old.t < TTL) return old.v;
    try {
      const g = city ? await find(city, lang) : await here();
      if (g === null) return { missing: true, city };
      if (!g) return old ? old.v : null;
      const j = await get(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`);
      const v = { temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, hi: Math.round(j.daily.temperature_2m_max[0]), lo: Math.round(j.daily.temperature_2m_min[0]), city: g.name };
      cache.set(k, { t: now, v }); return v;
    } catch { return old ? old.v : null; }
  }
  return { weather, find };
}
module.exports = { create };
