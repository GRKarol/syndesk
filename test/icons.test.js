const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), K = require('../pkgicon');
const ID = '2p2nqsd0c76g0', XML = `<Package><Properties><Logo>Assets\\Store.png</Logo></Properties><Applications>
  <Application Id="App" Executable="app\\ChatGPT.exe"><uap:VisualElements Square150x150Logo="Assets\\Big.png" Square44x44Logo="Assets\\App44.png"/></Application>
  <Application Id="Drugi" Executable="app\\Inny.exe"><uap:VisualElements Square44x44Logo="Assets\\Inny.png"/></Application></Applications></Package>`;
const pack = files => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-ico-')); fs.writeFileSync(path.join(d, 'AppxManifest.xml'), XML); for (const f of files) { const p = path.join(d, 'Assets', f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, 'x'); } return d; };
test('ikony: pakiet Sklepu rozpoznany po sciezce exe', () => {
  assert.deepEqual(K.pkgOf(`C:\\Program Files\\WindowsApps\\OpenAI.Codex_26.1.2.0_x64__${ID}\\app\\ChatGPT.exe`), { dir: `C:\\Program Files\\WindowsApps\\OpenAI.Codex_26.1.2.0_x64__${ID}`, pfn: 'openai.codex_' + ID });
  assert.equal(K.pkgOf(`C:\\Windows\\SystemApps\\Microsoft.Foo_${ID}\\a.exe`).pfn, 'microsoft.foo_' + ID); assert.equal(K.pkgOf('C:\\Program Files\\Opera\\opera.exe'), null); assert.equal(K.pkgOf(''), null);
});
test('ikony: kazdy program w pakiecie ma swoja, wybor po Id albo po exe', () => {
  assert.equal(K.logoOf(XML, 'Drugi'), 'Assets\\Inny.png'); assert.equal(K.logoOf(XML, '', 'C:\\x\\inny.exe'), 'Assets\\Inny.png'); assert.equal(K.logoOf(XML, 'App'), 'Assets\\App44.png'); assert.equal(K.logoOf(XML, ''), 'Assets\\App44.png'); assert.equal(K.logoOf('<Package><Logo>a.png</Logo></Package>', ''), 'a.png');
});
test('ikony: najlepszy rozmiar, bez podobnych nazw i bez wysokiego kontrastu, takze w podfolderach', () => {
  const first = (l, id = 'App') => { const r = K.pkgLogo(pack(l), id, ''); return r[0] ? path.basename(r[0]) : ''; };
  assert.equal(first(['App44.targetsize-16.png', 'App44.targetsize-48.png', 'App44.scale-200.png', 'App44Wide.scale-400.png']), 'App44.targetsize-48.png'); assert.equal(first(['App44.targetsize-48_contrast-black.png', 'App44.scale-100.png']), 'App44.scale-100.png');
  assert.equal(first(['App44.targetsize-48_altform-unplated.png', 'App44.targetsize-16.png']), 'App44.targetsize-48_altform-unplated.png'); assert.equal(first(['scale-200/App44.png']), 'App44.png'); assert.equal(first(['App44Wide.png']), ''); assert.deepEqual(K.pkgLogo('/nie/ma', 'App', ''), []);
});
test('ikony: skrot z plikiem .ico, numerem ikony, zmienna srodowiskowa i znikajacym celem', () => {
  const env = { ProgramFiles: 'C:\\PF' }, on = (...l) => p => l.includes(p);
  assert.deepEqual(K.lnkPlan({ target: 'C:\\a.exe', icon: '%programfiles%\\a.ico', iconIndex: 0 }, on('C:\\a.exe', 'C:\\PF\\a.ico'), env), [{ file: 'C:\\PF\\a.ico' }, { file: 'C:\\a.exe' }, { shell: true }]);
  assert.deepEqual(K.lnkPlan({ target: 'C:\\a.exe', icon: 'C:\\x.dll', iconIndex: 21 }, on('C:\\a.exe', 'C:\\x.dll'), env), [{ file: 'C:\\x.dll', idx: 21 }, { shell: true }, { file: 'C:\\a.exe' }]);
  assert.deepEqual(K.lnkPlan({ target: 'C:\\nie.exe' }, on(), env), [{ shell: true }]); assert.deepEqual(K.lnkPlan(null, on(), env), [{ shell: true }]);
  assert.deepEqual(K.lnkPlan({ target: 'C:\\e.exe', args: 'shell:AppsFolder\\A_b!App' }, on(), env)[0], { aid: 'A_b!App' });
  assert.deepEqual(K.urlPlan('[InternetShortcut]\r\nURL=steam://rungameid/1\r\nIconFile=C:\\g.ico\r\nIconIndex=0', on('C:\\g.ico'), env)[0], { file: 'C:\\g.ico' }); assert.deepEqual(K.urlPlan('', on(), env), [{ shell: true }]);
});
test('ikony: dziennik bez nazwy uzytkownika, ponowne proby coraz rzadziej', () => {
  assert.equal(K.shortPath('C:\\Users\\jan\\AppData\\x.exe', 'C:\\Users\\jan'), '~\\AppData\\x.exe'); assert.equal(K.shortPath('D:\\Users\\Anna Nowak\\x.exe', 'C:\\Users\\jan'), 'D:\\Users\\*\\x.exe'); assert.equal(K.retryIn(1), 2000); assert.ok(K.retryIn(6) > K.retryIn(5)); assert.equal(K.retryIn(60), 600000);
});
test('ikony: skrot o tej samej nazwie musi prowadzic do tego samego programu', () => {
  const env = { ProgramFiles: 'C:\\PF' }, L = t => ({ target: t });
  assert.ok(K.lnkFits(L('%ProgramFiles%\\\\R\\EULA.txt'), 'C:\\PF\\r\\EULA.txt', 2, env)); assert.ok(!K.lnkFits(L('C:\\PF\\R (x64)\\EULA.txt'), 'C:\\PF\\R (arm64)\\EULA.txt', 1, env));
  assert.ok(!K.lnkFits(L('C:\\SADP\\User Manual.pdf'), 'https://manual.example.com/', 1, env)); assert.ok(K.lnkFits(L(''), 'https://a.b/', 1, env));
  assert.ok(K.lnkFits(L('C:\\x\\Update.exe'), 'com.squirrel.X.X', 1, env)); assert.ok(!K.lnkFits(L('C:\\x\\Update.exe'), 'com.squirrel.X.X', 2, env)); assert.ok(K.lnkFits(null, 'C:\\a.exe', 1, env));
  const u = '[InternetShortcut]\r\nURL=steam://rungameid/1\r\n'; assert.ok(K.urlFits(u, 'steam://rungameid/1', 2)); assert.ok(!K.urlFits(u, 'steam://rungameid/2', 1)); assert.ok(K.urlFits(u, 'Gra', 1)); assert.ok(!K.urlFits(u, 'C:\\a.exe', 1));
});
test('ikony: domyslna rozpoznana mimo drobnych roznic, inna ikona nie', () => {
  const a = Buffer.alloc(1024, 120), b = Buffer.from(a.map((x, i) => x + (i % 3))), c = Buffer.from(a); c.fill(220, 0, 256); assert.ok(K.near(a, b)); assert.ok(!K.near(a, c)); assert.ok(!K.near(a, null)); assert.ok(!K.near(a, Buffer.alloc(4)));
});
