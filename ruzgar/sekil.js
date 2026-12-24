// Tünele konan şekiller. Ölçüler metre, y yukarı, rüzgâr soldan sağa eser.
// Yerdeki araçlarda y=0 yol yüzeyi, ötekilerde şeklin dönme merkezidir.

// NACA 4 haneli kanat kesiti: kamburluk m, yeri p, kalınlık t (kirişe oranla).
function naca(m, p, t, kiris) {
  const ust = [], alt = [], n = 60;
  for (let i = 0; i <= n; i++) {
    const x = (1 - Math.cos((Math.PI * i) / n)) / 2;
    const y = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const on = x < p;
    const c = !m ? 0 : on ? (m / p ** 2) * (2 * p * x - x * x) : (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x);
    const a = !m ? 0 : Math.atan(on ? ((2 * m) / p ** 2) * (p - x) : ((2 * m) / (1 - p) ** 2) * (p - x));
    ust.push([x - y * Math.sin(a), c + y * Math.cos(a)]);
    alt.push([x + y * Math.sin(a), c - y * Math.cos(a)]);
  }
  const nokta = [...ust, ...alt.reverse()].map(([x, y]) => `${((x - 0.4) * kiris).toFixed(4)} ${(y * kiris).toFixed(4)}`);
  return `M${nokta.join("L")}Z`;
}

const daire = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const KOYU = "#12161b";

// yol: havanın çarptığı kesit. cam, parca ve teker yalnızca çizimdir: kesit aracın
// ortasından geçer, orada tekerlek yoktur ve hava altından akar.
export const SEKILLER = {
  araba: {
    ad: "Araba", yer: true, kutu: [-2.3, 0, 4.6, 1.5],
    yol: "M-2.13 .3C-2.24 .46-2.22 .64-2.1 .71C-1.75 .86-1.3 .92-1 .96C-.66 1.16-.36 1.38.05 1.41C.62 1.45 1.08 1.3 1.5 1.06C1.76 1.05 1.98 1.03 2.1.98C2.2.8 2.2.5 2.12.32L1.9.19L-1.95.19Z",
    cam: "M-.72 .98C-.46 1.14-.24 1.29.02 1.31L.18 1.31L.18.98ZM.3 1.31C.68 1.3 1 1.17 1.26 1.01L1.2.98L.3.98Z",
    cizgi: "M-.78.96C-.86.7-.84.4-.74.24M.24.98L.22.24M1.2.98C1.16.8 1.02.68.98.5M-2.02.62C-1 .74 1 .76 2.1.72M-.02.82L.14.82M1 .82L1.14.82",
    lamba: [["M-2.13.68C-1.98.76-1.8.8-1.66.82C-1.72.72-1.9.64-2.17.62Z", "#eaf6ff"], ["M2.14.9C2.0.92 1.86.9 1.78.84C1.9.78 2.06.76 2.175.78Z", "#e5342b"]],
    parca: [
      ["M-1 .19L.96.19L.94.265L-.98.275Z", KOYU], ["M-2.2.43C-2.1.45-2 .44-1.93.4L-1.9.28L-2.13.31Z", KOYU], ["M2.14.36L1.86.33L1.84.19L1.9.19Z", KOYU],
      ["M-.68.955C-.7 1.03-.62 1.07-.52 1.06C-.46 1.05-.44 1-.46.955Z", "#aeb7c1", true],
    ],
    teker: [[-1.36, 0.33, 0.33], [1.32, 0.33, 0.33]],
  },
  spor: {
    ad: "Spor araba", yer: true, koyu: true, kutu: [-2.3, 0, 4.6, 1.2],
    yol: "M-2.2.2C-2.28.3-2.26.4-2.1.46C-1.6.62-1.2.7-.92.74C-.55.98-.2 1.11.12 1.12C.6 1.13 1.1.98 1.7.86L2.16.84C2.22.7 2.2.45 2.1.3L1.85.13L-1.95.13Z",
    cam: "M-.64.84C-.36 1-.1 1.06.1 1.065L.2 1.065L.2.82ZM.3 1.06C.6 1.05.85.97 1.1.9L1.05.82L.3.82Z",
    cizgi: "M-.7.8C-.8.6-.76.4-.62.18M.82.8C.8.6.7.4.62.18M-2 .42C-1 .56 0 .5.6.4M.9.62C1.2.7 1.8.7 2.18.66",
    lamba: [["M-2.08.47C-1.86.55-1.7.6-1.56.62C-1.66.52-1.86.44-2.12.41Z", "#eaf6ff"], ["M2.17.78L1.8.8L1.8.74L2.18.71Z", "#e5342b"]],
    parca: [
      ["M-1 .13L1 .13L.98.2L-.98.215Z", KOYU], ["M-2.24.32C-2.1.34-2 .33-1.9.29L-1.88.17L-2.16.19Z", KOYU], ["M2.13.36L1.86.31L1.82.13L1.85.13Z", KOYU],
      ["M.62.56L.93.6C.98.5.98.42.94.34Z", KOYU],
      ["M-.6.82C-.62.9-.54.93-.45.92C-.39.91-.37.87-.39.82Z", "#aeb7c1", true],
    ],
    teker: [[-1.38, 0.34, 0.34], [1.4, 0.34, 0.34]],
  },
  kamyon: {
    ad: "Kamyon", yer: true, kasa: true, emis: -6, kutu: [-2.6, 0, 5.2, 2.55],
    yol: "M-2.45.34L-2.45 1.02C-2.4 1.2-2.24 1.7-2.12 1.84C-2.06 1.9-2 1.92-1.92 1.92L-1.22 1.92L-1.22.62L-1.08.62L-1.08 2.5L2.5 2.5L2.5.5L2.3.34Z",
    cam: "M-2.28 1.13L-2.06 1.72L-1.5 1.72L-1.5 1.13Z",
    cizgi: "M-1.44 1.86L-1.44.5M-2.2 1.02L-1.44 1.02M-2.24 1.08L-2.02 1.76L-1.46 1.76M-1.4 1.7L-1.26 1.7M-1.4 1.62L-1.26 1.62M-1.4 1.54L-1.26 1.54", doku: kasaSaci,
    lamba: [["M-2.45.62L-2.28.62L-2.28.78L-2.45.78Z", "#eaf6ff"], ["M2.42.6L2.5.6L2.5.8L2.42.8Z", "#e5342b"]],
    parca: [
      ["M-2.45.34L-1.22.34L-1.22.46L-2.45.46Z", KOYU], ["M-2.45.84L-2.33.84L-2.31.98L-2.45.98Z", KOYU], ["M-1.08.34L2.3.34L2.5.5L2.5.56L-1.08.56Z", KOYU],
      ["M-2.17 1.12L-2.07 1.12L-2 1.46L-2.1 1.46Z", KOYU, true], ["M-1.72 1.06L-1.54 1.06L-1.54 1.09L-1.72 1.09Z", KOYU],
      ...[-0.9, -0.3, 0.3, 0.9, 1.5, 2.1].map((x) => [`M${x} .62h.09v.045h-.09Z`, "#ff9d2e"]),
    ],
    teker: [[-1.72, 0.4, 0.4, true], [1.2, 0.4, 0.4, true]],
  },
  // Kuvveti ölçülen araba, kamyon yalnızca önünde gider.
  arkasi: { ad: "Kamyon arkası", yer: true, emis: -6, kutu: [-8.4, 0, 10.6, 2.55], genis: 13.5, merkez: 9.2 },
  kanat: { ad: "Kanat", doku: kanatSaci, kutu: [-1.35, -0.5, 3.4, 1.1], yol: naca(0.04, 0.4, 0.12, 3.2), aci: 6 },
  top: { ad: "Top", kure: true, doku: futbolTopu, emis: -4.5, kutu: [-0.8, -0.8, 1.6, 1.6], yol: daire(0, 0, 0.75) },
  damla: { ad: "Damla", doku: suDamlasi, kutu: [-1.75, -0.8, 4.4, 1.6], yol: naca(0, 0.4, 0.3576, 4.2) },
  kutu: { ad: "Kutu", doku: sandik, emis: -4.5, kutu: [-0.8, -0.8, 1.6, 1.6], yol: "M-.75-.75L.75-.75L.75.75L-.75.75Z" },
  bos: { ad: "Kendin çiz", kutu: [-1, -0.7, 2, 1.4], yol: "" },
};

{
  const { yol, cam, cizgi, lamba, parca, teker, kutu } = SEKILLER.araba;
  Object.assign(SEKILLER.arkasi, { yol, cam, cizgi, lamba, parca, teker, renkKutu: kutu, onde: { sekil: SEKILLER.kamyon, x: -5.9 } });
}

// --- Yüzey dokuları: gövdeye kırpılmış tuvale çizilir, yalnızca ekranda görünür ---
// Kesik ikosahedron: 12 siyah beşgen ve aralarındaki dikişler.
function futbolTopu(ctx) {
  const R = 0.75, f = (1 + Math.sqrt(5)) / 2, uc = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) uc.push([0, a, b], [a, b, 0], [b, 0, a]);
  const cevir = ([x, y, z]) => {
    [x, z] = [x * 0.94 - z * 0.34, x * 0.34 + z * 0.94];
    [y, z] = [y * 0.91 - z * 0.41, y * 0.41 + z * 0.91];
    return [x, y, z];
  };
  const V = uc.map(cevir), nokta = (p, q, t) => {
    const n = p.map((v, i) => v + (q[i] - v) * t), l = Math.hypot(...n);
    return n.map((v) => v / l);
  };
  const g = ctx.createRadialGradient(-0.25, 0.32, 0.03, 0, 0, 0.8);
  g.addColorStop(0, "#fff"); g.addColorStop(0.45, "#dfe4e9"); g.addColorStop(0.8, "#97a1ac"); g.addColorStop(1, "#4b545e");
  ctx.fillStyle = g; ctx.fillRect(-R, -R, 2 * R, 2 * R);
  // Arkaya geçen noktalar kenara yapışır, beşgen kenarda düzgün kapanır.
  const yaz = ([x, y, z], ilk) => { const l = z < 0 ? Math.hypot(x, y) : 1; ctx[ilk ? "moveTo" : "lineTo"]((x / l) * R, (y / l) * R); };
  ctx.strokeStyle = "#59636e"; ctx.lineWidth = 0.014;
  ctx.fillStyle = "#1b1f25";
  for (const v of V) {
    const komsu = V.filter((w) => w !== v && Math.hypot(...w.map((q, i) => q - v[i])) < 2.1);
    for (const w of komsu) {
      if (V.indexOf(w) < V.indexOf(v)) continue;
      const d = Array.from({ length: 9 }, (_, i) => nokta(v, w, (1 + i / 8) / 3));
      if (d.some((n) => n[2] < 0)) continue;
      ctx.beginPath(); d.forEach((n, i) => yaz(n, !i)); ctx.stroke();
    }
    if (v[2] < -0.6) continue;
    // Köşeler merkezin çevresinde açıya göre dizilir.
    const m = nokta(v, v, 0), e = nokta(komsu[0].map((q, i) => q - m[i] * komsu[0].reduce((t, r, j) => t + r * m[j], 0)), [0, 0, 0], 0);
    const y = [m[1] * e[2] - m[2] * e[1], m[2] * e[0] - m[0] * e[2], m[0] * e[1] - m[1] * e[0]];
    const ic = (p, q) => p.reduce((t, r, i) => t + r * q[i], 0);
    const kose = komsu.map((w) => nokta(v, w, 1 / 3)).sort((p, q) => Math.atan2(ic(p, y), ic(p, e)) - Math.atan2(ic(q, y), ic(q, e)));
    ctx.beginPath();
    kose.forEach((n, i) => { for (let t = 0; t < 1; t += 0.25) yaz(nokta(n, kose[(i + 1) % 5], t), !i && !t); });
    ctx.closePath(); ctx.fill();
  }
  const golge = ctx.createRadialGradient(-0.18, 0.24, 0.1, 0, 0, 0.78);
  golge.addColorStop(0, "rgb(255 255 255 / .3)"); golge.addColorStop(0.4, "rgb(255 255 255 / 0)"); golge.addColorStop(0.7, "rgb(6 10 16 / .12)"); golge.addColorStop(1, "rgb(6 10 16 / .7)");
  ctx.fillStyle = golge; ctx.fillRect(-R, -R, 2 * R, 2 * R);
}

function sandik(ctx) {
  const tahta = (x, y, w, h, dik, i) => {
    const g = dik ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y + h, 0, y), t = [0, 7, -6, 4, -3][i % 5];
    const renk = (a) => `rgb(${a + 22 + t} ${a - 8 + t} ${a - 42 + t})`;
    g.addColorStop(0, renk(176)); g.addColorStop(0.12, renk(150)); g.addColorStop(0.88, renk(126)); g.addColorStop(1, renk(70));
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgb(40 24 10 / .22)"; ctx.lineWidth = 0.006;
    for (let j = 1; j < 4; j++) {
      const s = (j + 0.3 * Math.sin(i * 5 + j * 3)) / 4;
      ctx.beginPath();
      if (dik) { ctx.moveTo(x + w * s, y); ctx.bezierCurveTo(x + w * (s + 0.1), y + h * 0.3, x + w * (s - 0.1), y + h * 0.7, x + w * s, y + h); }
      else { ctx.moveTo(x, y + h * s); ctx.bezierCurveTo(x + w * 0.3, y + h * (s + 0.12), x + w * 0.7, y + h * (s - 0.12), x + w, y + h * s); }
      ctx.stroke();
    }
    ctx.strokeStyle = "rgb(20 12 6 / .8)"; ctx.lineWidth = 0.012; ctx.strokeRect(x, y, w, h);
  };
  for (let i = 0; i < 5; i++) tahta(-0.75, -0.75 + i * 0.3, 1.5, 0.3, false, i);
  ctx.save(); ctx.rotate(Math.PI / 4); tahta(-0.95, -0.08, 1.9, 0.16, false, 2); ctx.restore();
  tahta(-0.75, 0.57, 1.5, 0.18, false, 1); tahta(-0.75, -0.75, 1.5, 0.18, false, 3);
  tahta(-0.75, -0.75, 0.18, 1.5, true, 0); tahta(0.57, -0.75, 0.18, 1.5, true, 4);
  ctx.fillStyle = "#2a2118";
  for (const x of [-0.66, 0.66]) for (const y of [-0.66, -0.55, 0.55, 0.66]) ctx.fill(new Path2D(daire(x, y, 0.016)));
}

function kasaSaci(ctx) {
  // Oluklu sac: her olukta bir ışıklı, bir gölgeli yüz.
  const x0 = -1.02, x1 = 2.44, n = 26, w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * w, g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "rgb(12 18 26 / .42)"); g.addColorStop(0.2, "rgb(12 18 26 / .05)"); g.addColorStop(0.5, "rgb(255 255 255 / .2)"); g.addColorStop(0.72, "rgb(255 255 255 / .05)"); g.addColorStop(1, "rgb(12 18 26 / .3)");
    ctx.fillStyle = g; ctx.fillRect(x, 0.74, w, 1.66);
  }
  // Çerçeve: üst ve alt ray, köşe dikmeleri.
  const ray = (x, y, w, h) => {
    ctx.fillStyle = gecis(ctx, y + h, y, [0, "#f4f6f8"], [0.5, "#b4bdc6"], [1, "#6a747f"]); ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgb(10 14 19 / .6)"; ctx.lineWidth = 0.01; ctx.strokeRect(x, y, w, h);
  };
  ray(-1.08, 2.4, 3.58, 0.1); ray(-1.08, 0.66, 3.58, 0.08); ray(-1.08, 0.66, 0.07, 1.84); ray(2.42, 0.66, 0.08, 1.84);
}

function kanatSaci(ctx) {
  // Hücum kenarı, kanatçık ve sac ekleri; ekler boyunca perçin.
  ctx.fillStyle = "rgb(255 255 255 / .35)"; ctx.fillRect(-1.3, -0.5, 0.22, 1);
  ctx.fillStyle = "rgb(20 28 38 / .3)"; ctx.fillRect(1.02, -0.5, 1, 1);
  for (const x of [-1.08, -0.62, -0.1, 0.42, 1.02]) {
    ctx.strokeStyle = "rgb(10 14 19 / .7)"; ctx.lineWidth = x > 1 ? 0.022 : 0.01;
    ctx.beginPath(); ctx.moveTo(x, -0.5); ctx.lineTo(x, 0.5); ctx.stroke();
    ctx.fillStyle = "rgb(20 26 33 / .6)";
    for (let y = -0.2; y < 0.4; y += 0.045) ctx.fill(new Path2D(daire(x + 0.035, y, 0.007)));
  }
}

function suDamlasi(ctx) {
  const g = ctx.createLinearGradient(0, 0.75, 0, -0.75);
  g.addColorStop(0, "#d9f0ff"); g.addColorStop(0.22, "#6fa9d6"); g.addColorStop(0.55, "#1f4f7c"); g.addColorStop(0.85, "#2f78b0"); g.addColorStop(1, "#a5d8f7");
  ctx.fillStyle = g; ctx.fillRect(-2, -1, 5, 2);
  // Işık sudan geçip karşı kenarda toplanır; üstte pencere yansıması.
  const alt = ctx.createRadialGradient(0.1, -0.5, 0.02, 0.1, -0.5, 1.1);
  alt.addColorStop(0, "rgb(190 235 255 / .6)"); alt.addColorStop(1, "rgb(190 235 255 / 0)");
  ctx.fillStyle = alt; ctx.fillRect(-2, -1, 5, 2);
  ctx.fillStyle = "rgb(255 255 255 / .8)";
  ctx.beginPath(); ctx.ellipse(-0.85, 0.36, 0.34, 0.1, 0.42, 0, 7); ctx.fill();
  ctx.fillStyle = "rgb(255 255 255 / .5)";
  ctx.beginPath(); ctx.ellipse(-0.36, 0.53, 0.09, 0.045, 0.2, 0, 7); ctx.fill();
}

export const FIRCA = 0.16;

// Çizilen çizginin ucu başına yakınsa içi dolu bir şekil sayılır.
export function kapali(n) {
  if (n.length < 6) return false;
  let boy = 0;
  for (let i = 1; i < n.length; i++) boy += Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1]);
  const ara = Math.hypot(n[0][0] - n.at(-1)[0], n[0][1] - n.at(-1)[1]);
  return boy > 0.8 && ara < Math.max(0.25, boy * 0.12);
}

// Jant kolları birim yarıçapta, beş çift kol; ekranda yolla birlikte döner.
export const JANT = Array.from({ length: 5 }, (_, i) => {
  const n = (r, a) => { const t = (i * Math.PI * 2) / 5 + a; return `${(Math.sin(t) * r).toFixed(3)} ${(-Math.cos(t) * r).toFixed(3)}`; };
  return [-1, 1].map((y) => `M${n(0.1, y * 0.9)}L${n(0.65, y * 0.3)}L${n(0.65, y * 0.14)}L${n(0.16, 0)}Z`).join("");
}).join("") + daire(0, 0, 0.13);
export const JANT_RENK = "#c9d0d8";

// Kamyonun çelik jantı: dönen kısım koyu delikler ve bijonlardır.
export const JANT_CELIK = Array.from({ length: 8 }, (_, i) => {
  const t = (i * Math.PI) / 4;
  return daire(Math.sin(t) * 0.45, Math.cos(t) * 0.45, 0.085) + daire(Math.sin(t + 0.39) * 0.235, Math.cos(t + 0.39) * 0.235, 0.028);
}).join("");
export const CELIK_RENK = "#14181d";

function teker(ctx, x, y, r, celik) {
  const d = (k, renk) => { ctx.fillStyle = renk; ctx.fill(new Path2D(daire(x, y, r * k))); };
  const halka = (k, kalin, renk) => { ctx.strokeStyle = renk; ctx.lineWidth = r * kalin; ctx.stroke(new Path2D(daire(x, y, r * k))); };
  const lastik = ctx.createRadialGradient(x, y, r * 0.66, x, y, r);
  lastik.addColorStop(0, "#0c0e11"); lastik.addColorStop(0.35, "#262a30"); lastik.addColorStop(0.75, "#17191d"); lastik.addColorStop(1, "#08090b");
  d(1, lastik);
  d(0.7, "#0a0c0f");
  if (celik) {
    const tas = ctx.createLinearGradient(x, y + r * 0.6, x, y - r * 0.6);
    tas.addColorStop(0, "#dfe4e9"); tas.addColorStop(0.5, "#98a2ac"); tas.addColorStop(1, "#59626c");
    d(0.6, tas); halka(0.6, 0.07, "#c5ccd3"); halka(0.54, 0.02, "rgb(10 14 19 / .5)");
    d(0.3, "#7d8790"); halka(0.3, 0.025, "rgb(10 14 19 / .55)"); d(0.14, "#c9d0d7"); halka(0.14, 0.02, "#3b434b");
    return;
  }
  // Fren diski ve kaliper dönmez, kolların arasından görünür.
  d(0.46, "#4c545d"); halka(0.4, 0.025, "#6d7680"); halka(0.31, 0.025, "#2d3339"); d(0.2, "#1c2026");
  ctx.strokeStyle = "#c8281e"; ctx.lineWidth = r * 0.17; ctx.lineCap = "butt";
  ctx.beginPath(); ctx.arc(x, y, r * 0.42, -0.45, 0.45); ctx.stroke();
  const jant = ctx.createLinearGradient(x, y + r * 0.7, x, y - r * 0.7);
  jant.addColorStop(0, "#f4f6f8"); jant.addColorStop(0.5, "#8c959f"); jant.addColorStop(1, "#4b535c");
  halka(0.67, 0.07, jant);
}

const gecis = (ctx, y0, y1, ...renk) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [d, r] of renk) g.addColorStop(d, r);
  return g;
};

function boyaRengi(ctx, s) {
  const [x, y, w, h] = s.renkKutu || s.kutu;
  if (s.kure) {
    const g = ctx.createRadialGradient(-0.25, 0.32, 0.03, 0, 0, 0.8);
    g.addColorStop(0, "#fff"); g.addColorStop(0.2, "#dfe4e9"); g.addColorStop(0.55, "#7f8994"); g.addColorStop(0.85, "#343c45"); g.addColorStop(1, "#59636e");
    return g;
  }
  // Stüdyo ışığı: üst yüzler parlak, omuz çizgisinin altı koyu, kapılarda ufuk yansıması.
  if (s.koyu) return gecis(ctx, y + h * 0.95, y + 0.13, [0, "#c3ccd6"], [0.26, "#5f6b79"], [0.38, "#93a0ae"], [0.46, "#3d4753"], [0.62, "#232a33"], [0.72, "#151a20"], [0.86, "#333c47"], [1, "#0b0e12"]);
  if (s.cam && !s.kasa) return gecis(ctx, y + h * 0.95, y + 0.17, [0, "#fdfeff"], [0.28, "#d3d9e0"], [0.4, "#f2f5f7"], [0.47, "#a4adb7"], [0.62, "#78828d"], [0.7, "#525b66"], [0.86, "#6d7782"], [1, "#1d2228"]);
  return gecis(ctx, y + h, y, [0, "#f7f9fb"], [0.35, "#c0c8d0"], [0.6, "#86909b"], [0.85, "#4a535d"], [1, "#2b3138"]);
}

function ayrintiBoya(ctx, s) {
  const [x, , w, h] = s.renkKutu || s.kutu, govde = new Path2D(s.yol);
  ctx.save();
  ctx.clip(govde);
  s.doku?.(ctx);
  // Gövdenin iki ucu ışıktan uzaklaşır.
  if (!s.doku || s.kasa) {
    const kisa = s.kasa ? 0.05 : 0.17, uc = ctx.createLinearGradient(x, 0, x + w, 0);
    uc.addColorStop(0, "rgb(8 12 18 / .5)"); uc.addColorStop(kisa, "rgb(8 12 18 / 0)"); uc.addColorStop(1 - kisa, "rgb(8 12 18 / 0)"); uc.addColorStop(1, "rgb(8 12 18 / .5)");
    ctx.fillStyle = uc;
    ctx.fillRect(x, s.kutu[1], w, h);
  }
  if (s.cam) {
    const cam = new Path2D(s.cam);
    ctx.fillStyle = gecis(ctx, h * 0.95, h * 0.6, [0, "#4d6076"], [0.35, "#1d2733"], [1, "#0b0f14"]);
    ctx.fill(cam);
    ctx.save();
    ctx.clip(cam);
    ctx.fillStyle = "rgb(190 215 240 / .13)";
    for (const [a, b] of [[-0.35, 0.22], [0.0, 0.07], [0.62, 0.3]]) {
      ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(a + b, 0); ctx.lineTo(a + b + h * 0.55, h); ctx.lineTo(a + h * 0.55, h); ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 0.022; ctx.strokeStyle = "#0a0d11"; ctx.stroke(cam);
  }
  if (s.cizgi) {
    // Her ekin altında ince bir ışık çizgisi: sac kalınlığı.
    const cizgi = new Path2D(s.cizgi);
    ctx.lineWidth = 0.012;
    ctx.save(); ctx.translate(0.012, -0.012); ctx.strokeStyle = "rgb(255 255 255 / .28)"; ctx.stroke(cizgi); ctx.restore();
    ctx.strokeStyle = "rgb(10 14 19 / .75)"; ctx.stroke(cizgi);
  }
  for (const [yol, renk, kenar] of s.parca || []) {
    const p = new Path2D(yol);
    ctx.fillStyle = renk;
    ctx.fill(p);
    if (kenar) { ctx.lineWidth = 0.014; ctx.strokeStyle = "rgb(200 215 230 / .45)"; ctx.stroke(p); }
  }
  // Çamurluk boşluğu yalnızca gövdenin içinde görünür.
  ctx.fillStyle = "#05070a";
  for (const [tx, ty, r] of s.teker || []) ctx.fill(new Path2D(daire(tx, ty, r * 1.15)));
  // Kenar ışığı: arkadaki duvardan vuran ışık gövdenin üstünü çizer.
  ctx.lineWidth = 0.045;
  ctx.strokeStyle = gecis(ctx, s.kutu[1] + h, s.kutu[1], [0, "rgb(255 255 255 / .95)"], [0.5, "rgb(225 238 255 / .4)"], [1, "rgb(120 150 190 / .12)"]);
  ctx.stroke(govde);
  ctx.restore();
  for (const [yol, r] of s.lamba || []) {
    ctx.save();
    ctx.shadowColor = r; ctx.shadowBlur = Math.abs(ctx.getTransform().a) * 0.16;
    ctx.fillStyle = r;
    ctx.fill(new Path2D(yol));
    ctx.restore();
    ctx.lineWidth = 0.012; ctx.strokeStyle = "rgb(10 14 19 / .7)";
    ctx.stroke(new Path2D(yol));
  }
  for (const t of s.teker || []) teker(ctx, ...t);
}

// Şekli, üstüne yapılan çizim ve silmelerle birlikte boyar. ctx metreye ayarlı olmalı.
// ayrinti yoksa yalnızca havanın çarptığı kesit boyanır.
export function boya(ctx, sekil, isler, ayrinti) {
  const renk = ayrinti ? boyaRengi(ctx, sekil) : "#000";
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.fillStyle = renk;
  if (sekil.yol) ctx.fill(new Path2D(sekil.yol));
  if (ayrinti && sekil.yol) ayrintiBoya(ctx, sekil);
  ctx.lineCap = "round";
  for (const is of isler) {
    ctx.globalCompositeOperation = is.sil ? "destination-out" : "source-over";
    const yol = new Path2D();
    is.nokta.forEach(([x, y], i) => (i ? yol.lineTo(x, y) : yol.moveTo(x, y)));
    if (is.nokta.length === 1) yol.lineTo(is.nokta[0][0] + 0.001, is.nokta[0][1]);
    if (is.dolu) yol.closePath();
    const cek = (kalin, renk) => { ctx.lineWidth = kalin; ctx.strokeStyle = renk; ctx.stroke(yol); };
    const Y = is.nokta.map((n) => n[1]), ust = Math.max(...Y) + FIRCA / 2, alt = Math.min(...Y) - FIRCA / 2;
    const govde = ayrinti && !is.sil && is.dolu ? gecis(ctx, ust, alt, [0, "#eef2f5"], [0.4, "#a9b2bc"], [0.75, "#68727d"], [1, "#363e47"]) : "#8a949f";
    if (is.dolu) { ctx.fillStyle = govde; ctx.fill(yol); }
    cek(is.sil ? FIRCA * 2 : FIRCA, govde);
    if (!ayrinti || is.sil) continue;
    // Çubuk gibi yuvarlak görünsün: ışık üstten vurur.
    ctx.save();
    if (is.dolu) { ctx.translate(0, FIRCA * 0.2); cek(FIRCA * 0.3, gecis(ctx, ust, alt, [0, "rgb(255 255 255 / .75)"], [0.6, "rgb(255 255 255 / .12)"], [1, "rgb(255 255 255 / 0)"])); }
    else {
      cek(FIRCA, "#5b6570");
      for (const [y, w, r] of [[0.08, 0.74, "#8b95a0"], [0.15, 0.5, "#b9c1ca"], [0.21, 0.24, "#f2f5f8"]]) { ctx.save(); ctx.translate(0, FIRCA * y); cek(FIRCA * w, r); ctx.restore(); }
    }
    ctx.restore();
  }
  ctx.globalCompositeOperation = "source-over";
}
