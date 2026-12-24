const test = require('node:test'), assert = require('node:assert'), U = require('../update');
const stub = (body, ok = true) => async (url, o) => { assert.equal(url, U.API); assert.ok(!o.body && !o.method, 'tylko GET, nic nie wysylamy'); return { ok, json: async () => body }; };
test('aktualizacje: porownanie wersji', () => {
  assert.ok(U.newer('v1.10.0', '1.9.9')); assert.ok(U.newer('2.0.0', '1.99.99')); assert.ok(U.newer('1.7.0', '1.7.0-beta'));
  assert.ok(!U.newer('1.6.9', '1.6.9')); assert.ok(!U.newer('v1.6.8', '1.6.9')); assert.ok(!U.newer('smieci', '1.6.9'));
});
test('aktualizacje: nowsze wydanie daje wersje i adres strony wydania', async () => {
  assert.deepEqual(await U.check('1.6.9', stub({ tag_name: 'v1.7.0', html_url: 'https://github.com/GRKarol/syndesk/releases/tag/v1.7.0' })), { version: '1.7.0', url: 'https://github.com/GRKarol/syndesk/releases/tag/v1.7.0' });
  assert.equal((await U.check('1.6.9', stub({ tag_name: 'v1.7.0', html_url: 'https://zly.example/x' }))).url, 'https://github.com/GRKarol/syndesk/releases/latest');
});
test('aktualizacje: to samo wydanie = null, blad i brak sieci = cisza', async () => {
  assert.equal(await U.check('1.6.9', stub({ tag_name: 'v1.6.9' })), null); assert.equal(await U.check('1.6.9', stub({}, false)), undefined);
  assert.equal(await U.check('1.6.9', async () => { throw new Error('offline'); }), undefined);
});
