const test = require('node:test'), assert = require('node:assert'), { Procs, parseNt, parseStat, parsePs, guard, family } = require('../procs');
const G = 1 << 30, P = (pid, name, o = {}) => ({ pid, ppid: 1, name, exe: 'C:\\Program Files\\' + name, born: String(pid), cpu: 0, mem: G, ses: 1, ...o });
function rig(l) { const r = { l, t: 1e6, killed: [], stuck: false }; r.p = new Procs({ read: async () => r.l.map(x => ({ ...x })), kill: pid => { r.killed.push(pid); if (!r.stuck) r.l = r.l.filter(x => x.pid !== pid); }, own: () => [100], plat: 'win32', uid: 0, cores: 4, total: 16 * G, now: () => r.t, wait: async () => {} }); return r; }
const by = (v, n) => v.items.find(x => x.name === n);
test('obciazenie: procesy jednego programu sa razem, procesor dopiero z drugiej probki', async () => {
  const r = rig([P(10, 'opera.exe', { cpu: 5 }), P(11, 'opera.exe', { cpu: 1 }), P(12, 'nowy.exe', { cpu: 9 })]); let v = await r.p.list(); assert.equal(by(v, 'opera').cpu, null); assert.equal(by(v, 'opera').mem, 2 * G); assert.equal(by(v, 'opera').n, 2);
  r.t += 1000; r.l[0].cpu += 1; r.l[1].cpu += 1; r.l.push(P(13, 'swiezy.exe', { cpu: 50 })); v = await r.p.list(); assert.equal(by(v, 'opera').cpu, 50); assert.equal(by(v, 'nowy').cpu, 0); assert.equal(by(v, 'swiezy').cpu, 0);
  r.t += 60000; assert.equal(by(await r.p.list(), 'opera').cpu, null);   // stara probka po przerwie nie falszuje wyniku
});
test('obciazenie: system, uslugi i SynDesk sa nie do ruszenia, takze gdy poprosi o to okno', async () => {
  const own = new Set([100]), g = (n, o) => guard(P(9, n, o), own, 'win32', 0); assert.equal(g('gra.exe'), ''); assert.equal(g('usluga.exe', { ses: 0 }), 'sys'); assert.equal(g('admin.exe', { exe: '' }), 'sys'); assert.equal(g('explorer.exe', { exe: 'C:\\Windows\\explorer.exe' }), 'sys'); assert.equal(g('x.exe', { exe: 'C:\\Windows\\System32\\x.exe' }), 'sys'); assert.equal(g('notepad.exe', { exe: 'C:\\Windows\\System32\\notepad.exe' }), ''); assert.equal(g('SynDesk.exe'), 'self');
  const r = rig([P(100, 'electron.exe'), P(101, 'powershell.exe', { ppid: 100 }), P(20, 'csrss.exe')]); assert.equal((await r.p.list()).items.filter(x => x.lock === 'self').length, 1);
  assert.equal((await r.p.end('c:\\program files\\csrss.exe', null)).err, 'sys'); await r.p.end('c:\\program files\\electron.exe', null); await r.p.end('c:\\program files\\powershell.exe', null); await r.p.end('self', null); assert.deepEqual(r.killed, []);
});
test('obciazenie: wymuszenie konczy caly program, prosba o zamkniecie mowi prawde', async () => {
  const k = 'c:\\program files\\gra.exe', r = rig([P(30, 'gra.exe'), P(31, 'gra.exe'), P(32, 'inna.exe')]); assert.equal((await r.p.end(k, null)).ok, true); assert.deepEqual(r.killed, [30, 31]); assert.equal(r.l.length, 1);
  const s = rig([P(30, 'gra.exe')]); assert.equal((await s.p.end(k, async () => 0)).err, 'nowin'); assert.equal((await s.p.end(k, async () => 1)).err, 'still'); assert.equal((await s.p.end(k, async ids => { assert.ok(ids.has(30)); s.l = []; return 1; })).ok, true); assert.deepEqual(s.killed, []);
  const d = rig([P(30, 'gra.exe')]); d.p.kill = () => { throw Object.assign(new Error('x'), { code: 'EPERM' }); }; assert.equal((await d.p.end(k, null)).err, 'deny');
});
test('obciazenie: numer procesu uzyty ponownie nie robi z obcego programu dziecka SynDeska', () => { const f = family([P(100, 'a', { born: '500' }), P(1, 'b', { ppid: 100, born: '100' }), P(2, 'c', { ppid: 100, born: '900' })], [100]); assert.deepEqual([...f], [100, 2]); });
test('obciazenie: odczyt pamieci Windows, /proc i ps', () => {
  const b = Buffer.alloc(1000), nm = 'gra.exe', at = 0x10000n; b.writeUInt32LE(400, 0); b.writeBigUInt64LE(0n, 80); const o = 400; b.writeUInt16LE(nm.length * 2, o + 56); b.writeBigUInt64LE(at + 700n, o + 64); b.write(nm, 700, 'utf16le'); b.writeBigUInt64LE(77n, o + 80); b.writeBigUInt64LE(5n, o + 88); b.writeBigInt64LE(BigInt(G), o + 8); b.writeBigInt64LE(20000000n, o + 40); b.writeBigInt64LE(10000000n, o + 48); b.writeUInt32LE(1, o + 100);
  const l = parseNt(b, 1000, at); assert.equal(l.length, 1); assert.deepEqual([l[0].pid, l[0].ppid, l[0].name, l[0].cpu, l[0].mem, l[0].ses], [77, 5, nm, 3, G, 1]);
  const s = parseStat('42 (a) b) S 7 1 1 0 -1 4 0 0 0 0 250 50 0 0 20 0 1 0 9999 0 0'); assert.deepEqual(s, { pid: 42, name: 'a) b', ppid: 7, cpu: 3, born: '9999' });
  const m = parsePs('  12   1   501  2048   1:02.50 Thu Dec 24 11:00:00 2026     /Applications/Foo Bar.app/Contents/MacOS/Foo'); assert.deepEqual([m[0].exe, m[0].name, m[0].cpu, m[0].mem], ['/Applications/Foo Bar.app', 'Foo Bar', 62.5, 2097152]);
});
