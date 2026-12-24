const test = require('node:test'), assert = require('node:assert'), W = require('../weather');
// udawane Open-Meteo: zachowuje sie jak prawdziwe (po angielsku "Tokio" to wioska, po polsku stolica Japonii)
const DB = { en: { tokio: [{ id: 2, name: 'Tokio', latitude: 1, longitude: 1, country_code: 'US' }], 'new york': [{ id: 3, name: 'New York', latitude: 40, longitude: -74, country_code: 'US', population: 8000000 }] },
  pl: { tokio: [{ id: 1, name: 'Tokio', latitude: 35, longitude: 139, country_code: 'JP', population: 9700000 }], 'nowy jork': [{ id: 3, name: 'Nowy Jork', latitude: 40, longitude: -74, country_code: 'US', population: 8000000 }] } };
const temps = { 35: 11, 40: 22, 1: 99, 52: 5 };
const get = async u => {
  const q = new URL(u);
  if (q.hostname === 'ipwho.is') return { success: true, latitude: 52, longitude: 21, city: 'Warszawa' };
  if (q.hostname.startsWith('geocoding')) return { results: DB[q.searchParams.get('language')][q.searchParams.get('name').toLowerCase()] };
  const t = temps[q.searchParams.get('latitude')]; return { current: { temperature_2m: t, weather_code: 1 }, daily: { temperature_2m_max: [t + 1], temperature_2m_min: [t - 1] } };
};
test('pogoda: kilka miast naraz, kazde ze swoim wynikiem', async () => {
  const w = W.create(get), [a, b, c] = await Promise.all([w.weather('Tokio', 'en'), w.weather('Nowy Jork', 'en'), w.weather('', 'en')]);
  assert.deepEqual([a.city, a.temp, b.city, b.temp, c.city, c.temp], ['Tokio', 11, 'Nowy Jork', 22, 'Warszawa', 5]);
  assert.equal((await w.weather('New York', 'pl')).temp, 22); assert.equal((await w.weather('Tokio', 'en')).temp, 11);
});
test('pogoda: nieznane miasto to nie jest lokalizacja z IP', async () => { assert.deepEqual(await W.create(get).weather('Xyzzy', 'pl'), { missing: true, city: 'Xyzzy' }); });
test('pogoda: kraj po przecinku', async () => { const w = W.create(get); assert.equal((await w.weather('Tokio, US', 'en')).temp, 99); });
test('pogoda: brak sieci daje null, nie cudze miasto', async () => { assert.equal(await W.create(async () => { throw new Error('offline'); }).weather('Tokio', 'pl'), null); });
