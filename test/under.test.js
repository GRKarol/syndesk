const test = require('node:test'), assert = require('node:assert'), { under, WinTrack } = require('../under');
const R = { l: 0, t: 0, r: 400, b: 1000 }, w = (h, l, t, r, b, o) => ({ h, cls: 'App', title: 'a', l, t, r, b, ...o });
test('szklo: sam pulpit pod spodem = tapeta', () => {
  assert.equal(under([], R).any, false); assert.equal(under([w(1, 0, 0, 1920, 1080, { cls: 'Progman' }), w(2, 0, 1040, 1920, 1080, { cls: 'Shell_TrayWnd' })], R).any, false);
  assert.equal(under([w(1, 900, 0, 1900, 1000)], R).any, false, 'okno obok sie nie liczy'); assert.equal(under([w(1, 395, 0, 1900, 1000)], R).any, false, 'sam skrawek tez nie');
});
test('szklo: liczy sie okno pod spodem, takze gdy fokus ma pulpit; zmiana okna, polozenia i karty zmienia klucz', () => {
  const a = under([w(1, 0, 0, 1920, 1080), w(2, 0, 0, 1920, 1080)], R); assert.equal(a.any, true); assert.ok(!a.key.includes('2:0:0'), 'okno calkiem zakryte nie ma znaczenia');
  for (const l of [[w(2, 0, 0, 1920, 1080)], [w(1, 50, 0, 1920, 1080)], [w(1, 0, 0, 1920, 1080, { title: 'b' })]]) assert.notEqual(under(l, R).key, a.key);
  assert.equal(under([w(5, 900, 0, 1000, 90), w(1, 0, 0, 1920, 1080)], R).key, a.key, 'zmiana poza okienkiem nie robi nowego zdjecia');
});
test('dziennik okien: zamkniete, schowane do zasobnika, wrocilo, zawieszone; bez tytulow', () => {
  const st = { 1: { alive: true, vis: true, hung: false }, 2: { alive: true, vis: true, hung: false } }, t = new WinTrack(), p = h => st[h] || { alive: false };
  const A = { h: 1, exe: 'C:\\x\\Claude.exe', cls: 'C', title: 'TAJNE' }, B = { h: 2, exe: 'C:\\x\\n.exe', cls: 'N', title: 'TAJNE' }; assert.deepEqual(t.step([A, B], p), []);
  st[1].vis = false; delete st[2]; const e = t.step([], p); assert.deepEqual(e.map(x => [x.n, x.ev]), [['Claude.exe', 'schowane, ale zyje'], ['n.exe', 'zamkniete']]); assert.ok(!JSON.stringify(e).includes('TAJNE'));
  st[1] = { alive: true, vis: true, hung: true }; assert.deepEqual(t.step([A], p).map(x => x.ev), ['wrocilo', 'nie odpowiada']); assert.deepEqual(t.step([A], p), []);
  st[1].hung = false; assert.deepEqual(t.step([A], p).map(x => x.ev), ['znowu odpowiada']);
});
