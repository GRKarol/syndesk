// Miniatura presetu rysowana z prawdziwego ukladu widgetow (kreator i ustawienia)
window.SynThumb = (() => {
  const S = { weather: [190, 105], wave: [445, 76], music: [380, 136], claude: [165, 38], dock: [780, 130], perf: [260, 108], market: [300, 166], shortcuts: [490, 100], cal: [252, 240], world: [150, 80], note: [250, 100] };
  const css = document.createElement('style');
  css.textContent = `.tb{position:relative;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#1d1d25 center/cover;container-type:inline-size}.tb .sh{position:absolute;inset:0;background:rgba(0,0,0,.22)}.tb>div:not(.sh){position:absolute}
.tb .gl{border-radius:1.600cqw;background:linear-gradient(150deg,rgba(255,255,255,.3),color-mix(in srgb,var(--acc,#8ab4ff) 28%,rgba(20,22,34,.45)));box-shadow:inset 0 0 0 .5px rgba(255,255,255,.4)}
.tb .gl.dock{display:flex;align-items:center;justify-content:center;gap:1.300cqw}.tb .gl.dock i{width:2.600cqw;height:2.600cqw;border-radius:.8cqw;background:rgba(255,255,255,.75)}.tb .gl.dock i:nth-child(3){width:3.600cqw;height:3.600cqw;background:var(--acc,#fff)}
.tb .gl.music i{position:absolute;left:8%;top:14%;bottom:14%;aspect-ratio:1;border-radius:1cqw;background:var(--acc2,#a78bfa)}.tb .gl.music b,.tb .gl.perf b{position:absolute;height:.7cqw;border-radius:1cqw;background:rgba(255,255,255,.8)}
.tb svg{position:absolute;inset:0;width:100%;height:100%}.tb .ck{font:800 8cqw/1 "Segoe UI Black","Segoe UI",sans-serif;color:#f4f2ec;white-space:nowrap}.tb .ck u{display:block;text-decoration:none;background:#f4f4f4;color:#111;width:11cqw;transform:skewX(-14deg);font:700 2.700cqw/4.600cqw "Segoe UI",sans-serif;text-align:center;margin:0 0 1.400cqw 1cqw}
.tb .wx{font:600 2.600cqw/1 "Segoe UI",sans-serif;color:#fff}`;
  document.head.appendChild(css);
  // gotowy wyglad: prawdziwy zrzut z programu
  const shot = url => `<div class="tb" style="background-image:url('${url.replace(/'/g, '%27')}')"></div>`;
  function html(layout, wall, day) {
    return `<div class="tb"${wall ? ` style="background-image:url('${wall.replace(/'/g, '%27')}')"` : ''}><div class="sh"></div>${layout.map(w => {
      const s = w.s || 1, pos = `left:${w.x}%;top:${w.y}%;`, o = w.o || {}, sz = S[w.type] || [300, 150], box = pos + `width:${sz[0] * s / 19.2}%;height:${sz[1] * s / 10.8}%;`;
      if (w.type === 'clock') { const st = o.style || 'skew', z = `transform:scale(${s});transform-origin:0 0;`;
        if (st === 'giant') return `<div class="ck" style="${pos}${z}font-size:19cqw;line-height:.86;letter-spacing:-.04em">12:45</div>`;
        if (st === 'word') return `<div class="ck" style="${pos}${z}font:500 9.5cqw/1 'Syn Cormorant',Georgia,serif">${day}<span style="display:block;font-size:1.8cqw;margin-top:1cqw">12:45</span></div>`;
        if (st === 'wide') return `<div class="ck" style="${pos}${z}width:64cqw;text-align:center;font-weight:200;font-size:5.4cqw;letter-spacing:.4em">${day}<span style="display:block;font-size:1.4cqw;margin-top:1cqw">– 12:45 –</span></div>`;
        if (st === 'date') return `<div class="ck" style="${pos}${z}font:300 15cqw/1 'Syn Fraunces',Georgia,serif;display:flex;align-items:center;gap:2cqw">23<span style="font-size:2.6cqw">${day}<br>12:45</span></div>`;
        return st === 'skew' ? `<div class="ck" style="${pos}${z}"><u>12:45</u>${day}</div>` : st === 'stack' ? `<div class="ck" style="${pos}${z}line-height:.84">12<br><span style="color:var(--acc)">45</span></div>` : st === 'mono' ? `<div class="ck" style="${pos}${z}font:400 3cqw Consolas,monospace"><span style="color:var(--acc)">λ</span> 12:45</div>` : st === 'pill' ? `<div class="gl" style="${pos}${z}width:21.900%;height:11%;border-radius:9cqw;display:grid;place-items:center"><span class="ck" style="font-size:3.600cqw">12:45</span></div>` : `<div class="ck" style="${pos}${z}font-weight:200">12:45</div>`; }
      if (w.type === 'weather') return `<div class="wx" style="${pos}">12°</div>`;
      if (w.type === 'wave') return `<div style="${box}"><svg viewBox="0 0 56 10" preserveAspectRatio="none">${Array.from({ length: 28 }, (_, i) => { const h = 1 + Math.abs(Math.sin(i * 2.1)) * Math.sin(i / 28 * Math.PI) * 9; return `<rect x="${i * 2}" y="${10 - h}" width="1" height="${h}" fill="${i < 12 ? 'var(--acc)' : 'rgba(255,255,255,.5)'}"/>`; }).join('')}</svg></div>`;
      if (w.type === 'market') return `<div class="gl" style="${box}"><svg viewBox="0 0 100 50" preserveAspectRatio="none"><polyline points="8,40 24,30 38,34 55,20 70,25 92,10" fill="none" stroke="#7dffa8" stroke-width="2"/></svg></div>`;
      const inner = w.type === 'dock' ? '<i></i><i></i><i></i><i></i><i></i>' : w.type === 'music' ? '<i></i><b style="left:44%;top:30%;width:38%"></b><b style="left:44%;top:55%;width:26%;opacity:.5"></b>' : w.type === 'perf' ? '<b style="left:10%;top:25%;width:60%"></b><b style="left:10%;top:47%;width:35%"></b><b style="left:10%;top:69%;width:72%"></b>' : w.type === 'shortcuts' ? '<i></i><i></i><i></i><i></i>' : '';
      return `<div class="gl ${w.type === 'shortcuts' ? 'dock' : w.type}" style="${box}">${inner}</div>`; }).join('')}</div>`;
  }
  return { html, shot };
})();
