const Flame = (() => {
  // Çizgiler: [dalga boyu nm, parlaklık, bant genişliği]
  const SALTS = [
    { id: 'Li', f: 'LiCl', ad: 'Lityum', c: [235, 30, 50], glass: [150, 20, 90], renk: 'karmin kırmızısı', l: [[670.8, 1, 1], [610.4, 0.35, 1]] },
    { id: 'Na', f: 'NaCl', ad: 'Sodyum', c: [255, 185, 20], glass: null, renk: 'parlak sarı', l: [[589.0, 1, 1], [589.6, 0.9, 1]] },
    { id: 'K', f: 'KCl', ad: 'Potasyum', c: [190, 130, 230], glass: [190, 70, 190], renk: 'leylak', l: [[766.5, 0.9, 1], [769.9, 0.8, 1], [404.4, 0.45, 1]] },
    { id: 'Ca', f: 'CaCl_2_', ad: 'Kalsiyum', c: [250, 100, 35], glass: [90, 110, 90], renk: 'tuğla kırmızısı', l: [[422.7, 0.5, 1], [554, 0.55, 8], [622, 0.9, 12]] },
    { id: 'Sr', f: 'SrCl_2_', ad: 'Stronsiyum', c: [240, 25, 30], glass: [130, 30, 120], renk: 'koyu kırmızı', l: [[460.7, 0.6, 1], [606, 0.8, 8], [650, 0.6, 14], [675, 0.7, 12]] },
    { id: 'Ba', f: 'BaCl_2_', ad: 'Baryum', c: [170, 220, 70], glass: [60, 150, 120], renk: 'sarımsı yeşil', l: [[553.5, 0.7, 1], [513, 0.8, 8], [524, 0.8, 8]] },
    { id: 'Cu', f: 'CuCl_2_', ad: 'Bakır', c: [30, 200, 150], glass: [40, 120, 220], renk: 'mavimsi yeşil', l: [[435, 0.5, 8], [510.6, 0.5, 1], [521.8, 0.5, 1], [540, 0.8, 16]] },
    { id: 'KNa', f: 'KCl + NaCl', ad: 'Sodyum bulaşmış potasyum', c: [255, 185, 30], glass: [190, 70, 190], renk: 'sarı', l: [[589.0, 1, 1], [589.6, 0.9, 1], [766.5, 0.5, 1], [769.9, 0.45, 1], [404.4, 0.2, 1]] },
  ];
  const BASE = [70, 130, 255]; let cur = null, secret = null, glass = false, col = BASE.slice(), t = 0;
  const rgb = (w) => {
    let r = 0, g = 0, b = 0;
    if (w < 440) { r = (440 - w) / 60; b = 1; } else if (w < 490) { g = (w - 440) / 50; b = 1; } else if (w < 510) { g = 1; b = (510 - w) / 20; }
    else if (w < 580) { r = (w - 510) / 70; g = 1; } else if (w < 645) { r = 1; g = (645 - w) / 65; } else r = 1;
    const f = w < 420 ? 0.4 + (0.6 * (w - 380)) / 40 : w > 700 ? Math.max(0.35, 1 - (w - 700) / 110) : 1;
    return [r, g, b].map((v) => 255 * Math.pow(v * f, 0.8));
  };
  function say() {
    const s = secret || cur;
    if (secret) { $('fTitle').textContent = 'Bilinmeyen tuz'; $('fText').textContent = 'Hangi tuz?'; }
    else { $('fTitle').textContent = s.ad; $('fText').textContent = s.id === 'KNa' ? (glass ? 'Leylak' : 'Sarı') : s.renk.charAt(0).toLocaleUpperCase('tr') + s.renk.slice(1); }
    buttons(); spec();
  }
  const buttons = () => { $('salts').innerHTML = SALTS.map((s) => `<button data-s="${s.id}" aria-pressed="${!secret && cur === s}"><b>${fmt(s.f)}</b><small>${s.ad}</small></button>`).join(''); $('cobalt').setAttribute('aria-pressed', glass); };
  function spec() {
    const [g, W, H] = fit($('spec')); if (!W) return; const s = secret || cur, x = (w) => ((w - 390) / 390) * W;
    g.fillStyle = '#08090b'; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.16; for (let i = 0; i < W; i += 2) { g.fillStyle = css(rgb(390 + (i / W) * 390)); g.fillRect(i, 0, 2, H - 24); } g.globalAlpha = 1;
    for (const [w, a, b] of s.l) {
      const k = glass && w > 500 && w < 690 ? 0.04 : 1, c = rgb(w), hw = b === 1 ? 1.6 : (b / 390) * W;
      if (b === 1) { g.fillStyle = css(c, a * k); g.fillRect(x(w) - hw, 0, hw * 2, H - 24); }
      else { const q = g.createLinearGradient(x(w) - hw, 0, x(w) + hw, 0); q.addColorStop(0, css(c, 0)); q.addColorStop(0.5, css(c, a * k)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(x(w) - hw, 0, hw * 2, H - 24); }
    }
    g.fillStyle = '#c9d1d7'; g.font = '13px system-ui'; g.textAlign = 'center'; for (const w of [400, 500, 600, 700]) g.fillText(w + (w === 700 ? ' nm' : ''), Math.max(14, x(w)), H - 7);
  }
  function tick(dt) {
    t += calm ? 0 : dt; const [g, W, H] = fit($('fire')), s = secret || cur;
    let target = s.c; if (glass) target = s.glass || [40, 60, 150];
    col = col.map((c, i) => c + (target[i] - c) * Math.min(1, dt * 4));
    const cx = W / 2, by = H * 0.72, fh = H * 0.56, fw = Math.min(W * 0.17, 70), base = glass ? [40, 60, 170] : BASE;
    const glow = g.createRadialGradient(cx, by - fh * 0.5, 5, cx, by - fh * 0.5, fh * 0.95); glow.addColorStop(0, css(col, 0.42)); glow.addColorStop(1, css(col, 0)); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    const tongue = (w, h, c0, c1, ph) => {
      const sw = Math.sin(t * 7 + ph) * w * 0.12 + Math.sin(t * 13 + ph) * w * 0.05, hh = h * (1 + Math.sin(t * 9 + ph) * 0.03);
      const q = g.createLinearGradient(0, by, 0, by - hh); q.addColorStop(0, css(c0, 0.55)); q.addColorStop(0.3, css(c1, 0.8)); q.addColorStop(1, css(c1, 0)); g.fillStyle = q;
      g.beginPath(); g.moveTo(cx - w * 0.5, by); g.bezierCurveTo(cx - w * 1.25, by - hh * 0.35, cx - w * 0.45 + sw, by - hh * 0.65, cx + sw * 1.4, by - hh); g.bezierCurveTo(cx + w * 0.45 + sw, by - hh * 0.65, cx + w * 1.25, by - hh * 0.35, cx + w * 0.5, by); g.fill();
    };
    tongue(fw, fh, base, col, 0); tongue(fw * 0.72, fh * 0.82, base, lerp(col, [255, 255, 255], 0.25), 1.3); tongue(fw * 0.42, fh * 0.32, base, lerp(base, [200, 230, 255], 0.5), 2.1);
    // tel halka
    g.strokeStyle = '#aeb7be'; g.lineWidth = 3; g.beginPath(); g.moveTo(W, by - fh * 0.44); g.lineTo(cx + 9, by - fh * 0.36); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.arc(cx + 1, by - fh * 0.35, 8, 0, 7); g.stroke(); g.fillStyle = css(lerp(col, [255, 255, 255], 0.55)); g.beginPath(); g.arc(cx + 1, by - fh * 0.35, 6, 0, 7); g.fill();
    g.fillStyle = '#6b4a2e'; g.beginPath(); g.moveTo(W, by - fh * 0.44 - 7); g.lineTo(W - W * 0.14, by - fh * 0.425 - 6); g.lineTo(W - W * 0.14, by - fh * 0.425 + 6); g.lineTo(W, by - fh * 0.44 + 7); g.fill();
    // bek
    const m = g.createLinearGradient(cx - 18, 0, cx + 18, 0); m.addColorStop(0, '#6d767e'); m.addColorStop(0.35, '#d3dadf'); m.addColorStop(1, '#5a6269');
    g.fillStyle = m; g.fillRect(cx - 17, by, 34, H * 0.2); g.fillRect(cx - 21, by + H * 0.13, 42, H * 0.045); g.fillStyle = '#20262b'; g.beginPath(); g.ellipse(cx, by + H * 0.153, 6, 6, 0, 0, 7); g.fill();
    g.fillStyle = m; g.beginPath(); g.moveTo(cx - 30, by + H * 0.2); g.lineTo(cx + 30, by + H * 0.2); g.lineTo(cx + 66, H - 12); g.lineTo(cx - 66, H - 12); g.fill(); g.fillStyle = '#23292e'; g.fillRect(0, H - 12, W, 12);
    if (glass) { g.fillStyle = 'rgba(30,50,190,.22)'; g.fillRect(0, 0, W, H); }
  }
  function start() {
    cur = SALTS[4];
    $('salts').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return; const s = SALTS.find((q) => q.id === b.dataset.s);
      if (!secret) { cur = s; say(); return; }
      if (s === secret) { cur = s; secret = null; say(); $('fText').textContent = 'Doğru.'; }
      else $('fText').textContent = `${s.ad} değil.`;
    };
    $('cobalt').onclick = () => { glass = !glass; say(); };
    $('quiz').onclick = () => { let s; do s = SALTS[Math.floor(Math.random() * SALTS.length)]; while (s === cur); secret = s; say(); };
    say(); const ro = new ResizeObserver(spec); ro.observe($('spec'));
  }
  return { start, tick, _s: () => secret };
})();
