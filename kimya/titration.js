const Titr = (() => {
  let acid, conc, v, pts, open = false, ind = 'ff', drops = [], pH = 1;
  const V0 = 25, CB = 0.1;
  const at = (vol) => Chem.equilibrate({ ...Chem.empty(), V: V0 + vol, n: { [acid]: conc * V0, ...(vol ? { Na: CB * vol } : {}) } }).pH;
  function fresh() {
    acid = $('tAcid').value; conc = Math.round((0.06 + Math.random() * 0.08) * 1000) / 1000; v = 0; stop(); pH = at(0); pts = [[0, pH]];
    $('tMsg').textContent = ''; $('tMsg').className = ''; $('tAns').value = ''; drawCurve(); drawRig();
  }
  function stop() { open = false; $('tFlow').textContent = 'Musluğu aç'; }
  function addV(d) {
    d = Math.min(d, 50 - v); if (d <= 0) { stop(); return; }
    const n = Math.ceil(d / 0.1 - 1e-9);
    for (let i = 0; i < n; i++) { v = Math.round((v + d / n) * 1000) / 1000; pH = at(v); pts.push([v, pH]); }
    drops.push(0); drawCurve();
  }
  const color = () => waterTint(paint(transmit(0, 0, [ind], pH)));

  function drawCurve() {
    const s = $('curve'), W = s.clientWidth, H = 250; if (!W) return;
    const x = (a) => 40 + (a / 50) * (W - 56), y = (p) => H - 32 - (p / 14) * (H - 48);
    let h = '';
    for (const p of [0, 7, 14]) h += `<line x1="40" x2="${W - 16}" y1="${y(p)}" y2="${y(p)}" stroke="var(--line)"/><text x="32" y="${y(p) + 4}" text-anchor="end">${p}</text>`;
    for (let a = 0; a <= 50; a += 10) h += `<text x="${x(a)}" y="${H - 12}" text-anchor="middle">${a}${a === 50 ? '' : ''}</text>`;
    h += `<text x="44" y="12">pH</text><text x="${W - 16}" y="${y(0) - 7}" text-anchor="end">eklenen NaOH (mL)</text>`;
    h += `<polyline points="${pts.map((p) => x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="var(--blue)" stroke-width="3" stroke-linejoin="round"/>`;
    const l = pts[pts.length - 1], right = l[0] > 40; h += `<circle cx="${x(l[0])}" cy="${y(l[1])}" r="6" fill="var(--blue)"/><text x="${x(l[0]) + (right ? -12 : 12)}" y="${y(l[1]) + (l[1] < 2 ? -10 : 16)}" text-anchor="${right ? 'end' : 'start'}" style="fill:var(--ink);font-weight:600">pH ${tr(l[1], 2)}</text>`;
    s.innerHTML = h;
  }
  function drawRig() {
    const c = css(color()), by = 20, bh = 250, ly = by + 8 + (v / 50) * (bh - 20), fl = 478 - 46 - (v / 50) * 26;
    const half = (yy) => 14 + (72 * (yy - 372)) / (478 - 372);
    let t = ''; for (let i = 0; i <= 50; i += 5) { const yy = by + 8 + (i / 50) * (bh - 20); t += `<line x1="140" x2="${i % 10 ? 146 : 151}" y1="${yy}" y2="${yy}" stroke="var(--soft)" stroke-width="1.3"/>`; if (i % 10 === 0) t += `<text x="132" y="${yy + 4}" text-anchor="end">${i}</text>`; }
    $('rig').innerHTML = `
      <rect x="40" y="6" width="7" height="506" rx="2" fill="var(--soft)"/><rect x="20" y="506" width="170" height="14" fill="var(--soft)"/>
      <rect x="44" y="140" width="98" height="6" fill="var(--soft)"/><rect x="134" y="132" width="32" height="22" rx="4" fill="var(--soft)" opacity=".55"/>
      <rect x="141" y="${ly}" width="18" height="${by + bh - ly}" fill="rgba(110,175,215,.45)"/>
      <path d="M140 ${by - 8}V${by + bh}L147 ${by + bh + 10}V300L149 326H151L153 300V${by + bh + 10}L160 ${by + bh}V${by - 8}" fill="none" stroke="var(--ink)" stroke-width="2"/>${t}
      <rect x="140" y="284" width="20" height="9" rx="3" fill="var(--btn)"/><rect x="${open ? 147 : 158}" y="${open ? 278 : 285}" width="${open ? 6 : 16}" height="${open ? 21 : 7}" rx="3" fill="var(--btn)"/>
      <text x="172" y="${Math.max(26, ly + 5)}" style="font-weight:700;font-size:17px">${tr(v, 2)} mL</text>
      ${drops.map((d) => `<ellipse cx="150" cy="${330 + d * (fl - 330)}" rx="3" ry="4.5" fill="#6fb4dc"/>`).join('')}
      <path d="M${150 - half(fl)} ${fl}L64 478Q60 504 80 504H220Q240 504 236 478L${150 + half(fl)} ${fl}Z" fill="${c}"/>
      <ellipse cx="150" cy="${fl}" rx="${half(fl)}" ry="5" fill="${c}"/>
      <path d="M134 338H166M136 338V372L64 478Q60 504 80 504H220Q240 504 236 478L164 372V338" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"/>`;
  }
  let hold = 0;
  function tick(dt) {
    if (open) { hold += dt; while (hold > 0.1 && open) { hold -= 0.1; addV(0.1); if (v >= 50) stop(); } }
    const had = drops.length; drops = drops.map((d) => d + dt * 3.2).filter((d) => d < 1).slice(-4);
    if (open || had) drawRig();
  }
  function start() {
    $('tAcid').onchange = fresh; $('tNew').onclick = fresh;
    $('tInd').onchange = () => { ind = $('tInd').value; drawRig(); };
    $('tFlow').onclick = () => { open = !open && v < 50; $('tFlow').textContent = open ? 'Musluğu kapat' : 'Musluğu aç'; drawRig(); };
    $('tMl').onclick = () => { addV(1); drawRig(); }; $('tDrop').onclick = () => { addV(0.05); drawRig(); };
    $('tForm').onsubmit = (e) => {
      e.preventDefault(); const a = parseFloat($('tAns').value.replace(',', '.')), m = $('tMsg');
      if (!(a > 0)) { m.textContent = 'Sayı yaz.'; m.className = 'bad'; return; }
      const er = Math.abs(a - conc) / conc * 100, eq = conc * V0 / CB;
      if (er <= 2) { m.textContent = `Doğru: ${tr(conc, 3)} M, eşdeğerlik ${tr(eq, 2)} mL.`; m.className = 'good'; }
      else { m.textContent = acid === 'Ac' && ind === 'mo' ? 'Yanlış. Metil oranj zayıf asitte erken döner.' : 'Yanlış. M × 25,0 = 0,100 × V'; m.className = 'bad'; }
    };
    fresh(); addV(5); drops = []; drawRig();
    const ro = new ResizeObserver(drawCurve); ro.observe($('curve'));
  }
  return { start, tick, stop, _s: () => ({ v, conc, pH }) };
})();
