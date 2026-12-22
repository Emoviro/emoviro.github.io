const Mix = (() => {
  const CAP = 200;
  let st = Chem.empty(), hist = [], amount = 10, added = {}, inds = [], entries = [], seen = new Set();
  let view = { V: 0, col: [150, 195, 225, 0.16], sed: 0, sedCol: [255, 255, 255], cloud: 0, fizz: 0, h2: 0, stream: 0, streamCol: null, name: '' };
  let screen = 'cv', air = 0, broken = 0, listen = () => { };
  const emit = (type, d) => listen(type, d);
  let bubbles = [], flakes = [], balls = [];

  const solidsOf = (s) => ({ ...s.s, ...(s.CuI > 0.02 ? { CuI: s.CuI } : {}) });
  const amountOf = (s, k) => (Chem.species(s)[k] || 0) * s.V;
  const log = (text, eq) => {
    if (entries[0] && entries[0].text === text && entries[0].eq === eq) return;
    entries.unshift({ text, eq }); entries = entries.slice(0, 30); drawLog();
  };
  const drawLog = () => { $('log').innerHTML = entries.map((e) => `<li>${fmt(e.text)}${e.eq ? `<span class="eq">${fmt(e.eq)}</span>` : ''}</li>`).join('') || '<li>Beher boş.</li>'; $('log').scrollTop = 0; $('now').innerHTML = $('log').firstElementChild.innerHTML; };
  const save = () => { hist.push(JSON.stringify({ st, added, inds, entries })); if (hist.length > 40) hist.shift(); $('undo').disabled = false; };

  function pour(id, quiet) {
    if (broken > 0) return;
    const r = REAGENTS.find((x) => x.id === id), mL = Math.min(amount, CAP - st.V);
    if (mL < 0.5) { log('Beher doldu.'); emit('dolu'); return; }
    if (!quiet) save();
    const b = Chem.clone(st), p = Chem.solution(r.c, mL);
    Chem.pour(st, r.c, mL);
    seen = new Set();
    explain(b, p, r, mL);
    const P = Chem.species(p);
    view.stream = 1; view.name = r.f; view.streamCol = waterTint(paint(transmit(P.Cu || 0, 0, [], 7)));
    const grow = Object.keys(solidsOf(st)).reduce((a, k) => a + Math.max(0, solidsOf(st)[k] - (solidsOf(b)[k] || 0)), 0);
    if (grow > 0.02) { view.cloud = Math.min(1, view.cloud + 0.35 + grow * 0.3); burst(b); }
    view.fizz += st.CO2 - b.CO2;
    if (!quiet) report(b, id);
    info();
  }

  // Karakterin tepki vereceği olaylar
  function report(b, id) {
    const S = solidsOf(st), B = solidsOf(b), gas = st.CO2 - b.CO2, was = b.V ? b.pH : null;
    const grown = Object.keys(S).filter((k) => S[k] - (B[k] || 0) > 0.05).sort((x, y) => S[y] - (B[y] || 0) - S[x] + (B[x] || 0));
    const melted = Object.keys(B).filter((k) => B[k] - (S[k] || 0) > 0.05);
    if (gas > 3) emit('tasma'); else if (gas > 0.3) emit('kopuk');
    else if (grown.length) emit('cokelek', grown[0]);
    else if (melted.length) emit('cozundu', melted[0]);
    else if (was !== null && Math.abs(was - 7) > 2 && Math.abs(st.pH - 7) < 1.2 && id !== 'su') emit('notr');
    else if (st.T - b.T > 3) emit('isindi');
    else if (b.V) emit('yok', id); else emit('ilk', id);
    renk();
  }
  const renk = () => { if (inds.includes('lahana') && st.V) emit('lahana', st.pH); };

  function boom(kind) {
    screen === 'gcv' ? emit('patlama', kind) : 0;
    const host = $(screen).parentElement, e = document.createElement('div');
    e.className = 'boom ' + kind;
    e.innerHTML = `<svg viewBox="-100 -100 200 200"><path d="${burstPath(15, 96, 58)}" fill="#ff4b1f"/><path d="${burstPath(13, 76, 44)}" fill="#ffc21a"/><path d="${burstPath(11, 52, 30)}" fill="#fff6cf"/></svg><b>${kind === 'pat' ? 'PAT!' : 'BUM!'}</b>`;
    host.append(e); host.classList.add('shake');
    setTimeout(() => host.classList.remove('shake'), 600); setTimeout(() => e.remove(), 1500);
    Ses.boom(kind === 'pat' ? 0.4 : 1);
  }
  const burstPath = (n, R, r) => { let d = ''; for (let i = 0; i < 2 * n; i++) { const a = (i / n) * Math.PI, q = (i % 2 ? r : R) * (0.88 + 0.12 * Math.sin(i * 7.7)); d += (i ? 'L' : 'M') + (q * Math.cos(a)).toFixed(1) + ' ' + (q * Math.sin(a)).toFixed(1); } return d + 'Z'; };

  function sodium() {
    if (broken > 0) return;
    if (st.V < 5) { log('Sodyum kuru kapta durur.'); emit('kuru'); return; }
    save(); Chem.sodium(st, 5); info();
    log('Sodyum suyla patladı.', '2Na + 2H_2_O → 2Na^+^ + 2OH^−^ + H_2_(g)');
    boom('bum');
    const keep = entries; reset(); entries = keep; broken = 2.2; info(); drawInds();
  }
  function match() {
    if (broken > 0) return;
    if (air > 0.25) { log('Hidrojen yandı.', '2H_2_ + O_2_ → 2H_2_O'); boom('pat'); air = 0; }
    else if (view.fizz > 0.6) { log('Karbondioksit kibriti söndürdü.'); emit('sondu'); }
    else { log('Yanıcı gaz yok.'); emit('kibrit'); }
  }

  // Önceki ve sonraki hâli karşılaştırıp gerçekleşen tepkimeleri yazar
  function explain(b, p, r, mL) {
    const S = solidsOf(st), B = solidsOf(b), ev = [];
    const lost = (k) => amountOf(b, k) + amountOf(p, k) - amountOf(st, k);
    const gas = st.CO2 - b.CO2, dH = lost('H'), dOH = lost('OH'), dAc = lost('Ac1');
    const dC = lost('CO3');
    if (dH > 0.05 && dOH > 0.05 && dOH > dC) ev.push(['Nötrleşme', 'H^+^ + OH^−^ → H_2_O']);
    else if (dAc > 0.05 && dOH > 0.05 && dOH > dC) ev.push(['Nötrleşme', 'CH_3_COOH + OH^−^ → CH_3_COO^−^ + H_2_O']);
    for (const k in S) if (S[k] - (B[k] || 0) > 0.02) {
      if (k === 'CuI') { ev.push(['İyot açığa çıktı, bakır(I) iyodür çöktü.', '2Cu^2+^ + 4I^−^ → 2CuI(k) + I_2_']); continue; }
      const d = SOLIDS[k]; ev.push([`${d.renk} ${d.ad} çöktü.`, d.eq]);
    }
    for (const k in B) if (B[k] - (S[k] || 0) > 0.02) {
      const d = SOLIDS[k], left = (S[k] || 0) > 0.02 ? 'kısmen çözündü' : 'tamamen çözündü';
      const formed = Object.keys(S).find((j) => S[j] - (B[j] || 0) > 0.02 && Object.keys(Chem.SOLID[j]?.ions || {}).some((i) => Chem.SOLID[k]?.ions[i]));
      if (formed) ev.push([`${cap(d.ad)}, ${SOLIDS[formed].ad} katısına dönüştü.`]);
      else if (d.acid && r.id !== 'su' && st.pH < b.pH) ev.push([`${cap(d.ad)} asitte ${left}.`, d.acid]);
      else if (d.base && st.pH > 11) ev.push([`${cap(d.ad)} bazın fazlasında ${left}.`, d.base]);
      else ev.push([`${cap(d.ad)} seyrelince ${left}.`]);
    }
    const fromSolid = Object.keys(B).some((k) => Chem.SOLID[k]?.ions.CO3 && B[k] - (S[k] || 0) > 0.02), toSolid = (S.Cu2OH2CO3 || 0) > (B.Cu2OH2CO3 || 0) + 0.02;
    if (gas > 0.02 && !fromSolid && !toSolid) {
      if (dAc > 0.05) ev.push(['Karbondioksit gazı çıktı, karışım köpürdü.', 'CO_3_^2−^ + 2CH_3_COOH → 2CH_3_COO^−^ + CO_2_(g) + H_2_O']);
      else if (lost('CO3') > gas * 0.5) ev.push(['Karbondioksit gazı çıktı, karışım köpürdü.', 'CO_3_^2−^ + 2H^+^ → CO_2_(g) + H_2_O']);
      else ev.push(['Karbondioksit gazı çıktı, karışım köpürdü.', 'HCO_3_^−^ + H^+^ → CO_2_(g) + H_2_O']);
    } else if (gas <= 0.02 && lost('CO3') > 0.05 && -lost('CO31') > 0.05 && (dH > 0.05 || dAc > 0.05)) ev.push(['Bikarbonat oluştu.', 'CO_3_^2−^ + H^+^ → HCO_3_^−^']);
    if ((st.n.IO3 || 0) - (b.n.IO3 || 0) > 0.005) ev.push(['İyot bazda tepkimeye girdi.', '3I_2_ + 6OH^−^ → 5I^−^ + IO_3_^−^ + 3H_2_O']);
    if ((b.n.IO3 || 0) - (st.n.IO3 || 0) > 0.005) ev.push(['İyot geri oluştu.', 'IO_3_^−^ + 5I^−^ + 6H^+^ → 3I_2_ + 3H_2_O']);
    if (b.V === 0) log(`${tr(mL, 0)} mL ${low(r.ad)} eklendi.`, ev[0]?.[1]);
    else if (!ev.length) log(r.id === 'su' ? 'Çözelti seyreldi.' : `${r.ad} eklendi, tepkime yok.`);
    else for (const e of ev.reverse()) log(...e);
  }
  const low = (s) => s.charAt(0).toLocaleLowerCase('tr') + s.slice(1);
  const cap = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);

  function addMetal(M) {
    if (broken > 0) return;
    save();
    st.m[M] = (st.m[M] || 0) + 5; added[M] = (added[M] || 0) + 5; seen = new Set();
    if (st.V > 0) {
      const t = Chem.clone(st), acid = st.pH < 5; let any = Chem.react(t, 0.1).filter((e) => e.startsWith(M + '+'));
      if (!any.length) log(`${METAL[M].ad} eklendi, tepkime yok.` + (M === 'Cu' && acid ? ' Bakır, hidrojenden pasif.' : ''));
      if (!any.length) emit('metalyok', M);
    } else { log(`${METAL[M].ad} eklendi.`); emit('metalyok', M); }
    info();
  }
  function metalEvent(e) {
    if (seen.has(e)) return; seen.add(e);
    const [M, X] = e.split('+');
    if (!added[M]) return;
    emit(X === 'H' ? 'hidrojen' : X === 'I2' ? 'yok' : 'kaplama', X);
    if (X === 'H') log(`${METAL[M].ad} asitte çözünüyor.`, `${M} + 2H^+^ → ${M}${ION[M]} + H_2_(g)`);
    else if (X === 'I2') log(`${METAL[M].ad} iyodu indirgiyor.`, `${M} + I_2_ → ${M}${ION[M]} + 2I^−^`);
    else log(`${METAL[M].ad} ${METAL[X].ad.toLowerCase()} ile kaplanıyor.`, X === 'Ag' ? `${M} + 2Ag^+^ → ${M}${ION[M]} + 2Ag(k)` : `${M} + ${X}^2+^ → ${M}${ION[M]} + ${X}(k)`);
  }

  let lastInfo = '';
  function info() {
    const gp = $('gPh'); if (gp) { gp.textContent = st.V ? 'pH ' + tr(st.pH, 1) : 'pH –'; $('gT').textContent = tr(st.T, 0) + ' °C'; }
    $('mPh').textContent = st.V ? tr(st.pH, 2) : '–'; $('mT').textContent = tr(st.T, 1); $('mV').textContent = tr(st.V, 0);
    const sp = Chem.species(st);
    const list = Object.entries(sp).filter(([k, v]) => PART[k] && v >= 0.0005).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const html = list.map(([k, v]) => `<li><i style="--c:${PART[k][1]}"></i>${PART[k][0]}<span>${tr(v, v < 0.01 ? 4 : v < 0.1 ? 3 : 2)} M</span></li>`).join('') || `<li>${st.V ? 'Neredeyse yalnızca su' : 'Beher boş'}</li>`;
    if (html !== lastInfo) { $('ions').innerHTML = html; lastInfo = html; }
    const sum = list.reduce((a, x) => a + x[1], 0), N = Math.min(38, 6 + sum * 60), want = {};
    if (sum) for (const [k, v] of list) want[k] = Math.max(1, Math.round((N * v) / sum));
    const have = {};
    balls = balls.filter((b) => (have[b.k] = (have[b.k] || 0) + 1) <= (want[b.k] || 0));
    for (const k in want) for (let i = have[k] ? Math.min(have[k], want[k]) : 0; i < want[k]; i++) { const a = Math.random() * 7, r = Math.random() * 55; balls.push({ k, x: r * Math.cos(a), y: r * Math.sin(a), a: Math.random() * 7 }); }
  }

  function burst(b) {
    const S = solidsOf(st), B = solidsOf(b);
    for (const k in S) { const n = Math.min(110, Math.max(0, S[k] - (B[k] || 0)) * 70); for (let i = 0; i < n; i++) flakes.push({ x: Math.random(), y: Math.random() * 0.75, v: 0.05 + Math.random() * 0.13, r: 1 + Math.random() * 2, p: Math.random() * 7, c: SOLIDS[k].rgb }); }
    if (flakes.length > 420) flakes = flakes.slice(-420);
  }

  function glass(g, x, y, w, h) {
    g.beginPath(); g.moveTo(x - 9, y); g.quadraticCurveTo(x, y + 3, x, y + 14); g.lineTo(x, y + h - 20); g.quadraticCurveTo(x, y + h, x + 20, y + h); g.lineTo(x + w - 20, y + h); g.quadraticCurveTo(x + w, y + h, x + w, y + h - 20); g.lineTo(x + w, y);
  }

  function draw(dt) {
    const [g, W, H] = fit($(screen)), game = screen === 'gcv', dark = !game && getComputedStyle(document.body).backgroundColor !== 'rgb(255, 255, 255)';
    const cs = getComputedStyle(document.documentElement), slab = dark ? '#0b0d0f' : '#1d2125';
    const bw = Math.min(W * 0.66, (H - (game ? 84 : 130)) / 1.08), bh = bw * 1.08, x = (W - bw) / 2, bench = game ? H - 18 : H - 40, y = bench - bh + 8;
    if (!game) { g.fillStyle = slab; g.fillRect(0, bench - 10, W, 60); g.fillStyle = dark ? '#1b1f23' : '#33393f'; g.fillRect(0, bench - 10, W, 3); }
    if (broken > 0) { broken -= dt; drawShards(g, x, y, bw, bh); if (broken <= 0) emit('yeni'); return; }
    // hedef değerlere yumuşak geçiş
    const k = calm ? 1 : 1 - Math.exp(-dt * 3), sp = Chem.species(st);
    view.V += (st.V - view.V) * k;
    const target = waterTint(paint(transmit((sp.Cu || 0) + (sp.Cu1 || 0), sp.I2 || 0, inds, st.pH)));
    view.col = view.col.map((c, i) => c + (target[i] - c) * k);
    const S = solidsOf(st); let tot = 0, c = [0, 0, 0];
    for (const q in S) { if (!(S[q] > 0.02)) continue; tot += S[q]; c = c.map((v, i) => v + S[q] * SOLIDS[q].rgb[i]); }
    const sedT = tot ? Math.min(bh * 0.24, 7 + 15 * Math.sqrt(tot)) : 0;
    view.sed += (sedT - view.sed) * (calm ? 1 : 1 - Math.exp(-dt * (sedT > view.sed ? 0.7 : 3)));
    if (tot) view.sedCol = c.map((v) => v / tot); else { view.cloud *= Math.exp(-dt * 5); if (!calm) flakes = flakes.filter(() => Math.random() > dt * 5); else flakes = []; }
    view.cloud *= Math.exp(-dt * 0.45);

    const inner = bh - 26, lh = Math.max(0, (view.V / CAP) * inner), top = y + bh - lh, ry = bw * 0.045;
    g.save(); glass(g, x, y, bw, bh); g.closePath(); g.clip();
    g.fillStyle = game ? 'rgba(255,255,255,.82)' : dark ? '#15181b' : '#fff'; g.fillRect(x, y, bw, bh);
    if (view.V > 0.3) {
      g.fillStyle = css(view.col); g.fillRect(x, top, bw, lh + 2);
      if (view.cloud > 0.02) { g.fillStyle = css(view.sedCol, 0.72 * view.cloud); g.fillRect(x, top, bw, lh + 2); }
      // metal şeritler
      const strips = Object.keys(added); 
      strips.forEach((M, i) => {
        const left = Math.min(1, (st.m[M] || 0) / added[M]), coat = Object.keys(st.m).filter((X) => X !== M && !added[X]).map((X) => [X, st.m[X]]);
        const cm = coat.reduce((a, q) => a + q[1], 0); if (left <= 0.01 && cm < 0.05) return;
        const wd = 9 + 17 * left, hgt = bh * 0.62, sx = x + bw * (0.5 + (i - (strips.length - 1) / 2) * 0.2) - wd / 2, sy = y + bh - hgt - 6;
        const gr = g.createLinearGradient(sx, 0, sx + wd, 0), rgb = METAL[M].rgb; gr.addColorStop(0, css(lerp(rgb, [255, 255, 255], 0.35))); gr.addColorStop(1, css(rgb));
        if (left > 0.01) { g.fillStyle = gr; g.fillRect(sx, sy, wd, hgt); }
        if (cm > 0.03) {
          const X = coat.sort((a, b) => b[1] - a[1])[0][0], cc = X === 'Cu' ? [150, 72, 44] : METAL[X].rgb, wy = Math.max(sy, top + 4), n = 70, t = Math.min(1, cm / 3);
          g.fillStyle = css(cc);
          for (let j = 0; j < n; j++) { const yy = wy + ((y + bh - 4 - wy) * j) / n, s1 = 3 + 8 * t * (0.5 + 0.5 * Math.sin(j * 12.9 + i)), s2 = 3 + 8 * t * (0.5 + 0.5 * Math.sin(j * 7.3 + 2)); g.beginPath(); g.ellipse(sx, yy, s1, 4, 0, 0, 7); g.ellipse(sx + wd, yy, s2, 4, 0, 0, 7); g.fill(); }
          g.fillStyle = css(cc, 0.35 + 0.6 * t); g.fillRect(sx, wy, wd, y + bh - wy);
        }
      });
      // çöken tanecikler
      for (const f of flakes) {
        if (!calm) { f.y += f.v * dt; f.p += dt * 2; }
        const fy = top + f.y * lh; if (fy > y + bh - view.sed) { f.dead = 1; continue; }
        g.fillStyle = css(f.c, 0.95); g.beginPath(); g.arc(x + 6 + f.x * (bw - 12) + Math.sin(f.p) * 4, fy, f.r, 0, 7); g.fill();
      }
      flakes = flakes.filter((f) => !f.dead);
      if (view.sed > 1) {
        g.fillStyle = css(view.sedCol); g.beginPath(); g.moveTo(x, y + bh); 
        for (let i = 0; i <= 24; i++) g.lineTo(x + (bw * i) / 24, y + bh - view.sed - Math.sin(i * 1.7) * 2 - Math.sin(i * 0.6 + 1) * 3);
        g.lineTo(x + bw, y + bh); g.fill();
        g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, y + bh - view.sed * 0.4, bw, view.sed);
      }
      // kabarcıklar
      const rate = Math.min(90, view.fizz * 14) + Math.min(60, view.h2 * 60);
      if (!calm) for (let n = rate * dt + Math.random(); n >= 1; n--) {
        const fromMetal = view.h2 > 0.01 && Math.random() < 0.8, s = strips.indexOf('Mg') >= 0 && st.m.Mg > 0 ? strips.indexOf('Mg') : Math.max(0, strips.indexOf('Zn'));
        bubbles.push({ x: fromMetal ? 0.5 + (s - (strips.length - 1) / 2) * 0.2 + (Math.random() - 0.5) * 0.12 : Math.random(), y: fromMetal ? 0.1 + Math.random() * 0.9 : 0.5 + Math.random() * 0.5, r: 1.2 + Math.random() * 3.4, p: Math.random() * 7 });
      }
      view.fizz *= Math.exp(-dt * 0.8);
      g.lineWidth = 1.2;
      for (const b of bubbles) { b.y -= (dt * (55 + b.r * 22)) / Math.max(40, lh); b.p += dt * 6; g.strokeStyle = dark ? 'rgba(255,255,255,.75)' : 'rgba(40,70,90,.45)'; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x + b.x * bw + Math.sin(b.p) * 2, top + b.y * lh, b.r, 0, 7); g.fill(); g.stroke(); }
      bubbles = bubbles.filter((b) => b.y > 0.01).slice(-260);
      // yüzey
      g.fillStyle = css(view.col, 0.6); g.beginPath(); g.ellipse(x + bw / 2, top, bw / 2, ry, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.stroke();
    } else for (const M in added) { g.fillStyle = css(METAL[M].rgb); g.fillRect(x + bw / 2 - 13, y + bh * 0.36, 26, bh * 0.62); }
    g.restore();

    // cam
    const line = game ? '#1c1430' : dark ? '#c4ced6' : '#66727c';
    foam(g, x, y, bw, bh, top);
    g.strokeStyle = line; g.lineWidth = game ? 5 : 2.5; g.lineJoin = 'round'; glass(g, x, y, bw, bh); g.stroke();
    g.lineWidth = game ? 4 : 1.6; g.beginPath(); g.ellipse(x + bw / 2, y, bw / 2 + 2, ry, 0, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + bw - 20, y + 22, 7, bh - 60);
    g.font = '600 13px "Atkinson Hyperlegible Next",system-ui'; g.textBaseline = 'middle';
    for (let v = 25; v <= 175; v += 25) { const yy = y + bh - (v / CAP) * inner, big = v % 50 === 0; g.strokeStyle = line; g.beginPath(); g.moveTo(x + 1, yy); g.lineTo(x + (big ? 24 : 14), yy); g.stroke(); if (big) { const t = v + ' mL', w = g.measureText(t).width; g.fillStyle = dark ? 'rgba(21,24,27,.72)' : 'rgba(255,255,255,.72)'; g.fillRect(x + 28, yy - 9, w + 6, 18); g.fillStyle = dark ? '#f1f3f4' : '#14171a'; g.fillText(t, x + 31, yy); } }

    // dökme
    if (view.stream > 0) {
      const s = view.stream, px = x + bw * 0.62, py = Math.max(26, y - 14);
      g.fillStyle = css(view.streamCol[3] < 0.2 ? [150, 195, 225, 0.6] : view.streamCol); if (s > 0.12) g.fillRect(px - 2.5, py, 5, Math.max(0, top - py));
      g.save(); g.translate(px + 2, py - 2); g.rotate(-1.25 - 0.35 * Math.sin(Math.min(1, s) * Math.PI)); g.scale(0.85, 0.85);
      g.strokeStyle = line; g.lineWidth = 2.5; g.fillStyle = dark ? '#20262b' : '#fff';
      g.beginPath(); g.moveTo(-7, 0); g.lineTo(-7, 14); g.lineTo(-22, 28); g.lineTo(-22, 82); g.lineTo(22, 82); g.lineTo(22, 28); g.lineTo(7, 14); g.lineTo(7, 0); g.closePath(); g.fill();
      g.fillStyle = css(view.streamCol[3] < 0.2 ? [150, 195, 225, 0.45] : view.streamCol); g.fillRect(-21, 40, 42, 41); g.stroke(); g.restore();
      view.stream -= dt / (calm ? 0.1 : 0.9);
    }
    if (!game) drawLens(dt, dark);
  }

  // Köpük: gaz çoksa ağzı aşıp kenarlardan taşar
  function foam(g, x, y, bw, bh, top) {
    if (view.fizz < 0.25 || view.V < 0.3) return;
    const h = Math.min(top - y + 34, view.fizz * 22), over = h - (top - y), r = bw / 17;
    g.fillStyle = '#fff'; g.strokeStyle = 'rgba(60,70,100,.35)'; g.lineWidth = 1.5;
    const dot = (cx, cy, q) => { g.beginPath(); g.arc(cx, cy, q, 0, 7); g.fill(); g.stroke(); };
    for (let yy = 0; yy <= h; yy += r * 1.1) for (let i = 0; i < 10; i++) {
      const spread = top - yy < y ? 1 + (y - top + yy) / 160 : 0.93;
      dot(x + bw / 2 + ((i + 0.5) / 10 - 0.5 + 0.03 * Math.sin(i * 9 + yy)) * bw * spread, top - yy, r * (0.75 + 0.3 * Math.abs(Math.sin(i * 5.1 + yy))));
    }
    if (over > 4) for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) dot(x + bw / 2 + sd * (bw / 2 + 5 + 4 * Math.sin(i * 3)), y + i * Math.min(bh / 9, over * 0.9), r * (1.05 - i * 0.07));
  }
  function drawShards(g, x, y, bw, bh) {
    g.lineWidth = screen === 'gcv' ? 4 : 2; g.strokeStyle = screen === 'gcv' ? '#1c1430' : '#66727c'; g.fillStyle = 'rgba(255,255,255,.7)';
    for (let i = 0; i < 7; i++) { const px = x + (bw * i) / 6.5, h = 16 + 26 * Math.abs(Math.sin(i * 4.3)); g.beginPath(); g.moveTo(px - 16, y + bh); g.lineTo(px - 4 + 9 * Math.sin(i * 3), y + bh - h); g.lineTo(px + 15, y + bh); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = 'rgba(70,64,80,.5)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + bw * (0.2 + 0.12 * i), y + bh - 34 - (2.2 - broken) * (38 + 30 * Math.abs(Math.sin(i * 2.6))), 14 + (2.2 - broken) * 9, 0, 7); g.fill(); }
  }

  function drawLens(dt, dark) {
    const [g, W, H] = fit($('lens')); const R = W / 2 - 3;
    g.translate(W / 2, H / 2); g.save(); g.beginPath(); g.arc(0, 0, R, 0, 7); g.clip();
    g.fillStyle = dark ? '#20262b' : '#f3f6f8'; g.fillRect(-R, -R, 2 * R, 2 * R);
    if (st.V > 0) { g.fillStyle = css(view.col, 0.35); g.fillRect(-R, -R, 2 * R, 2 * R); }
    if (view.sed > 2) { g.fillStyle = css(view.sedCol); g.strokeStyle = 'rgba(0,0,0,.25)'; for (let r = 0; r < 2; r++) for (let i = -5; i <= 5; i++) { g.beginPath(); g.arc(i * 13 + (r ? 6 : 0), R - 6 - r * 11, 7, 0, 7); g.fill(); g.stroke(); } }
    g.font = '700 8.5px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const b of balls) {
      if (!calm) { b.a += (Math.random() - 0.5) * 6 * dt; b.x += Math.cos(b.a) * 16 * dt; b.y += Math.sin(b.a) * 16 * dt; }
      const L = R - 9, d = Math.hypot(b.x, b.y); if (d > L) { b.x *= L / d; b.y *= L / d; b.a += Math.PI; }
      if (view.sed > 2 && b.y > R - 36) { b.y = R - 36; b.a = -Math.abs(b.a % Math.PI); }
      const big = PART[b.k][0].length > 4 ? 9.5 : 8; g.fillStyle = PART[b.k][1]; g.beginPath(); g.arc(b.x, b.y, big, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke();
    }
    g.restore(); g.strokeStyle = dark ? '#c4ced6' : '#66727c'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
  }

  let acc = 0, slow = 0;
  function tick(dt) {
    acc += dt;
    while (acc > 0.1) {
      acc -= 0.1;
      const h = st.H2;
      if (Object.keys(st.m).length && st.V) { for (const e of Chem.react(st, 0.1)) metalEvent(e); }
      air = air * 0.985 + (st.H2 - h);
      view.h2 = view.h2 * 0.8 + ((st.H2 - h) / 0.1) * 0.2;
      st.T += (22 - st.T) * 0.0025;
      if (++slow % 3 === 0) info();
    }
    draw(dt);
  }

  let drawInds = () => { };
  function setScreen(s) { screen = s; }
  function clearAll() { if (broken > 0 || (!st.V && !Object.keys(added).length)) return; save(); reset(); drawInds(); drawLog(); info(); }
  function indicator(i) { if (broken > 0 || inds.includes(i)) return; save(); inds.push(i); log(`${INDICATORS[i].ad} eklendi.`); drawInds(); if (st.V) renk(); else emit('ilk'); }
  function reset() { st = Chem.empty(); added = {}; inds = []; entries = []; flakes = []; bubbles = []; view.fizz = view.h2 = view.cloud = view.stream = air = 0; }
  const tool = (m) => (m === 'Na' ? sodium() : m === 'kibrit' ? match() : addMetal(m));
  function ui() {
    const amts = [1, 5, 10, 20];
    const seg = () => { $('amt').innerHTML = amts.map((a) => `<button data-a="${a}" aria-pressed="${a === amount}">${a} mL</button>`).join(''); };
    seg(); $('amt').onclick = (e) => { const b = e.target.closest('button'); if (b) { amount = +b.dataset.a; seg(); } };
    $('bottles').innerHTML = REAGENTS.map((r) => `<button data-r="${r.id}"><i style="--c:${r.id === 'CuSO4' ? '#2aa3ea' : '#bfdcec'}"></i><span><b>${fmt(r.f)}</b><small>${r.ad}${r.M ? ', ' + String(r.M).replace('.', ',') + '\u00a0M' : ''}</small></span></button>`).join('');
    $('bottles').onclick = (e) => { const b = e.target.closest('button'); if (b) pour(b.dataset.r); };
    $('metals').innerHTML = ['Mg', 'Zn', 'Cu'].map((m) => `<button data-m="${m}"><i style="--c:rgb(${METAL[m].rgb})"></i>${METAL[m].ad}</button>`).join('') + '<button data-m="Na"><i style="--c:#cfc9bd"></i>Sodyum</button><button data-m="kibrit"><i style="--c:#d8402a"></i>Kibrit</button>';
    $('metals').onclick = (e) => { const b = e.target.closest('button'); if (b) tool(b.dataset.m); };
    const di = () => { $('inds').innerHTML = Object.entries(INDICATORS).map(([k, d]) => `<button data-i="${k}" aria-pressed="${inds.includes(k)}"><i style="--c:${d.chip}"></i>${d.ad}</button>`).join(''); };
    drawInds = di; di(); $('inds').onclick = (e) => { const b = e.target.closest('button'); if (b) indicator(b.dataset.i); };
    $('undo').onclick = () => { if (broken > 0) return; const h = hist.pop(); if (!h) return; ({ st, added, inds, entries } = JSON.parse(h)); flakes = []; bubbles = []; view.fizz = view.h2 = 0; view.cloud = 0; seen = new Set(); $('undo').disabled = !hist.length; di(); drawLog(); info(); };
    $('clear').onclick = clearAll;
    drawLog(); $('undo').disabled = true;
  }
  function start(d) {
    ui();
    if (d && d.st) { ({ st, added, inds, entries } = d); ui(); }
    else { amount = 20; pour('Pb', true); pour('Pb', true); pour('KI', true); pour('KI', true); amount = 10; ui(); }
    info();
  }
  return { start, tick, pour, tool, indicator, clear: clearAll, setScreen, on: (f) => { listen = f; }, setAmount: (a) => { amount = a; }, state: () => ({ st, added, inds, entries }) };
})();
