// node test/smoke.js              proba kodu zrodlowego
// node test/smoke.js --exe PLIK   proba gotowej paczki (program startuje i pulpit zglasza gotowosc)
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const i = process.argv.indexOf('--exe'), exe = i > 0 ? path.resolve(process.argv[i + 1]) : '', extra = process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [];
const OUT = path.resolve(process.env.SMOKE_OUT || 'smoke-out'); fs.mkdirSync(OUT, { recursive: true }); fs.rmSync(path.join(OUT, 'wynik.json'), { force: true });
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'syndesk-smoke-')), env = { ...process.env, SYNDESK_DATA: DATA, SYNDESK_POWER_DRY: '1', SMOKE_OUT: OUT }; delete env.ELECTRON_RUN_AS_NODE;
const p = spawn(exe || require('electron'), exe ? extra : [...extra, path.join(__dirname, 'smoke-main.js')], { env, stdio: 'inherit', detached: !!exe && process.platform === 'linux' }); let code = null; p.on('exit', c => { code = c === null ? -1 : c; }); p.on('error', e => { console.log(e.message); code = -1; });
const sleep = ms => new Promise(r => setTimeout(r, ms)), rd = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
(async () => {
  let bad = 0; const end = Date.now() + (exe ? 60000 : 270000);
  if (exe) {
    while (Date.now() < end && code === null && !fs.existsSync(path.join(DATA, 'ready.flag'))) await sleep(300);
    const up = fs.existsSync(path.join(DATA, 'ready.flag')); if (up) await sleep(4000); const l = rd(path.join(DATA, 'debug.log'));
    for (const [n, v] of [['pulpit zglasza gotowosc', up], ['program dalej dziala', code === null], ['bez bledow w logu', !/ (MAIN|REJ) /.test(l)]]) { if (!v) bad++; console.log(v ? 'OK  ' : 'ZLE ', n); }
    if (code === null) { fs.writeFileSync(path.join(DATA, 'taskbar.off'), '1'); p.kill(); for (let k = 0; k < 30 && code === null; k++) await sleep(200); if (code === null) p.kill('SIGKILL'); if (process.platform === 'linux') try { process.kill(-p.pid, 'SIGKILL'); } catch {} }   // AppImage bez FUSE: program jest potomkiem i przezywa zabicie rodzica
  } else {
    while (Date.now() < end && code === null) await sleep(300); if (code === null) { bad++; console.log('ZLE  program nie skonczyl w 4,5 minuty'); p.kill('SIGKILL'); }
    let r = []; try { r = JSON.parse(rd(path.join(OUT, 'wynik.json'))); } catch {} if (!r.length) { bad++; console.log('ZLE  brak wyniku, kod ' + code); }
    for (const x of r) { if (!x.ok) bad++; console.log(x.ok ? 'OK  ' : 'ZLE ', x.n, x.x || ''); }
    if (process.platform === 'win32') { let l = ''; for (let k = 0; k < 100 && !/pasek oddany[\s\S]*\bkoniec\b/.test(l = rd(path.join(DATA, 'boot.log'))); k++) await sleep(200);
      const good = /pasek oddany, stan=[02]\s[\s\S]*\bkoniec\b/.test(l) && !fs.existsSync(path.join(DATA, 'autohide.mem')); if (!good) bad++; console.log(good ? 'OK  ' : 'ZLE ', 'Windows: pasek oddany', good ? '' : l); }
  }
  if (bad) console.log(rd(path.join(DATA, 'debug.log'))); for (const f of ['debug.log', 'taskbar.log', 'boot.log']) if (fs.existsSync(path.join(DATA, f))) fs.copyFileSync(path.join(DATA, f), path.join(OUT, f));
  fs.rmSync(DATA, { recursive: true, force: true, maxRetries: 5 }); console.log('bledow: ' + bad); process.exit(bad ? 1 : 0);
})();
