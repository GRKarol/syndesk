// Proba na zywo: uruchamia prawdziwy program na pustym folderze danych, klika najwazniejsze rzeczy i zapisuje wynik.
// Zasilanie jest zawsze w trybie DRY, wiec zaden krok nie wylaczy komputera. Uruchamiac przez "node test/smoke.js".
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path');
const DATA = process.env.SYNDESK_DATA, OUT = process.env.SMOKE_OUT; if (!DATA || !OUT) { console.error('uruchom: node test/smoke.js'); process.exit(2); }
process.env.SYNDESK_POWER_DRY = '1';
const res = [], errs = [], ok = (n, v, x) => { res.push({ n, ok: !!v, x: v ? undefined : String(x === undefined ? '' : x).slice(0, 600) }); };
app.on('web-contents-created', (_e, c) => c.on('console-message', (...a) => { const d = a[0] && a[0].message !== undefined ? a[0] : { level: a[1], message: a[2] }; if (d.level === 'error' || d.level === 3) errs.push(c.getURL().split('/').pop().split('?')[0] + ': ' + d.message); }));
require('../main.js');
const sleep = ms => new Promise(r => setTimeout(r, ms)), win = n => BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && w.webContents.getURL().includes(n));
const until = async (f, ms) => { const e = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > e) return null; await sleep(200); } };
const js = (n, code) => Promise.race([win(n).webContents.executeJavaScript(code, true), sleep(20000).then(() => { throw new Error('brak odpowiedzi ' + n); })]);
const log = () => { try { return fs.readFileSync(path.join(DATA, 'debug.log'), 'utf8'); } catch { return ''; } };
const shot = async n => { try { const w = win(n); if (w) fs.writeFileSync(path.join(OUT, n.replace('.html', '') + '.png'), (await Promise.race([w.webContents.capturePage(), sleep(8000).then(() => null)])).toPNG()); } catch (e) { console.log('zrzut ' + n + ': ' + e.message); } };
app.whenReady().then(async () => {
  try {
    ok('pulpit zglasza gotowosc', await until(() => fs.existsSync(path.join(DATA, 'ready.flag')), 40000), log());
    ok('kreator na pierwszym starcie', await until(() => win('setup.html'), 15000)); await sleep(2500); await shot('setup.html');
    ok('kreator: pulpit ma widzety', (JSON.parse(fs.readFileSync(path.join(DATA, 'config.json'), 'utf8')).layout || []).length > 1);
    await js('setup.html', 'step=2;draw();1'); await sleep(700); ok('kreator: szybki dostep', await js('setup.html', "document.querySelectorAll('[data-pl]').length>4&&!!document.querySelector('[data-new]')")); await js('setup.html', "document.querySelector('[data-pl=\"3\"]').click();1"); await sleep(500); ok('kreator: schowane miejsce znika z panelu', await js('desk.html', "Promise.all([api.getCfg(),api.home()]).then(([c,h])=>c.placesOff[0]==='image'&&!h.places.some(p=>p.ic==='image'))")); await js('desk.html', 'api.setCfg({placesOff:[]});1');
    await js('setup.html', 'api.setupDone({notify:true,edgeOpen:true,autostart:false});1'); await sleep(3000); ok('kreator sie zamyka', !win('setup.html'));
    // slabsza maszyna (np. w CI) startuje w trybie lekkim, bez panelu w pamieci: proba potrzebuje go od razu
    await js('desk.html', "api.setCfg({perf:'full'});1"); ok('panel w pamieci', await until(() => win('panel.html') && !win('panel.html').webContents.isLoading() && win('topbar.html') && !win('topbar.html').webContents.isLoading(), 15000), log());
    ok('okno pulpitu widoczne', win('desk.html') && win('desk.html').isVisible());
    const apps = await until(async () => { const a = await js('panel.html', 'api.allApps()'); return a.length ? a : null; }, 30000); ok('lista programow niepusta', apps, log());
    const st = await js('topbar.html', 'api.sys()'); ok('stan systemu', st && typeof st.vol === 'number' && typeof st.batt === 'number', JSON.stringify(st));
    await js('desk.html', 'api.procList()'); await sleep(1200); const pr = await js('desk.html', 'api.procList()'); ok('obciazenie: programy z pamiecia i procesorem', pr && pr.ok && pr.items.length > 3 && pr.items.every(x => x.mem >= 0) && pr.items.some(x => x.cpu > 0) && pr.items.some(x => x.lock === 'self'), JSON.stringify(pr) + log());
    ok('lista okien', Array.isArray(await js('panel.html', 'api.windows()')));
    const c = await js('panel.html', "api.conRun('echo syn-ok','" + app.getPath('home').replace(/\\/g, '\\\\') + "')"); ok('konsola', c && /syn-ok/.test(c.out) && c.cwd, JSON.stringify(c));
    if (apps) ok('szukanie', (await js('panel.html', `api.search(${JSON.stringify(apps[0].name)})`)).length > 0);
    await js('panel.html', 'api.openPanel();1'); await sleep(1500); ok('panel sie otwiera', win('panel.html').isVisible()); await shot('panel.html');
    await js('panel.html', "document.getElementById('tgl').click();1"); await sleep(400); ok('zasilanie: pytanie', /komputer|computer/i.test(await js('panel.html', "document.getElementById('off').textContent")));
    await js('panel.html', "document.querySelector('[data-off=no]').click();1"); await sleep(400); ok('zasilanie: Anuluj nic nie robi', !/zasilanie/.test(log()), log());
    await js('panel.html', "document.getElementById('tgl').click();document.querySelector('[data-off=yes]').click();1"); await sleep(800); ok('zasilanie: polecenie tylko w logu (DRY)', /zasilanie DRY: /.test(log()), log());
    // kazdy uklad na tym ekranie: prawdziwe prostokaty widgetow nie moga na siebie nachodzic ani wychodzic poza ekran
    for (const id of Object.keys(require('../presets').PRESETS).filter(k => k !== 'clean')) { await js('desk.html', `api.setCfg({preset:${JSON.stringify(id)}});1`); await sleep(1100);
      const r = await js('desk.html', `(()=>{const R=shown().map(e=>({t:e.dataset.t,...e._r})),o=[];R.forEach((a,i)=>{if(a.x<-1||a.y<-1||a.x+a.w>innerWidth+1||a.y+a.h>innerHeight+1)o.push(a.t+' poza ekranem');R.slice(i+1).forEach(b=>{if(SynFit.hit(a,b))o.push(a.t+' na '+b.t)})});return {n:R.length,o}})()`); ok('uklad ' + id + ': nic nie nachodzi', r.n > 0 && !r.o.length, JSON.stringify(r)); }
    // pierwszy plan nieznanego zdjecia: kopia tapety z dopisanym bajtem nie pasuje do gotowych masek, wiec program musi ja policzyc sam
    const wall = path.join(app.getPath('temp'), 'syn-proba-' + process.pid + '.jpg'); fs.writeFileSync(wall, Buffer.concat([fs.readFileSync(path.join(__dirname, '../assets/walls/syndesk-szczyt-i-ksiezyc.jpg')), Buffer.from([0])]));
    await js('desk.html', `api.setCfg({wallpaper:${JSON.stringify(wall)},layout:[{id:'z',type:'clock',x:5,y:8,s:1.1,o:{style:'skew'}}]});1`); const dd = path.join(DATA, 'depth');
    const dj = await until(() => { try { const f = fs.readdirSync(dd).find(x => x.endsWith('.json')); return f && JSON.parse(fs.readFileSync(path.join(dd, f), 'utf8')); } catch { return null; } }, 240000);
    ok('pierwszy plan nowego zdjecia', dj && dj.levels.length >= 1 && dj.levels[0].area > .3 && dj.levels[0].area < .55, JSON.stringify(dj) + log().slice(-600)); await sleep(1500);
    // napisy maja na kazdym systemie inna szerokosc, wiec miejsce wybiera "Ustaw zegar", a nie stale liczby w probie; oba tryby wydajnosci
    for (const p of ['light', 'full']) { await js('desk.html', `api.setCfg({perf:'${p}',layout:[{id:'z',type:'clock',x:5,y:8,s:1.1,o:{style:'giant'}},{id:'f',type:'wave',x:5,y:46,s:1,o:{}}]});1`); await sleep(1500); const r = await js('desk.html', 'placeClock()'); await sleep(1200);
      ok('Ustaw zegar chowa zegar za pierwszym planem, tryb ' + p, r === 'ok' && await js('desk.html', "document.getElementById('stage').classList.contains('deep')&&+getComputedStyle(document.getElementById('fg')).opacity>.9"), r + log().slice(-300)); }
    await js('desk.html', 'api.setCfg({depthAuto:false});1'); await sleep(900); ok('ogolny wylacznik glebi', !(await js('desk.html', "document.getElementById('stage').classList.contains('deep')"))); await js('desk.html', 'api.setCfg({depthAuto:true});1'); await sleep(900); await shot('desk.html'); fs.unlinkSync(wall);
    await js('panel.html', 'api.openSettings();1'); await until(() => win('settings.html'), 8000); await sleep(2500); ok('ustawienia', (await js('settings.html', "document.querySelectorAll('.row').length")) > 20); await shot('settings.html'); await shot('desk.html');
    if (process.platform === 'win32') { await js('panel.html', 'api.setCfg({hideTaskbar:true});1'); ok('Windows: pomocnik pilnuje paska', await until(() => { try { return /start --guard/.test(fs.readFileSync(path.join(DATA, 'boot.log'), 'utf8')); } catch { return false; } }, 25000), log()); ok('Windows: koffi', /koffi=ok/.test(log()), log()); await sleep(2000); }
    ok('bez bledow w oknach', !errs.length, errs.join('\n')); ok('bez bledow w programie', !/ (MAIN|REJ) /.test(log()), log());
  } catch (e) { ok('przebieg', false, e.stack); }
  fs.writeFileSync(path.join(OUT, 'wynik.json'), JSON.stringify(res, null, 1)); app.quit();
});
