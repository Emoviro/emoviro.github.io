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
    ad: "Spor araba", yer: true, kutu: [-2.3, 0, 4.6, 1.2],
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
    ad: "Kamyon", yer: true, kasa: true, kutu: [-2.6, 0, 5.2, 2.55],
    yol: "M-2.45.34L-2.45 1.02C-2.4 1.2-2.24 1.7-2.12 1.84C-2.06 1.9-2 1.92-1.92 1.92L-1.22 1.92L-1.22.62L-1.08.62L-1.08 2.5L2.5 2.5L2.5.5L2.3.34Z",
    cam: "M-2.28 1.13L-2.06 1.72L-1.5 1.72L-1.5 1.13Z",
    cizgi: "M-1.44 1.86L-1.44.5M-2.2 1.02L-1.44 1.02M-.6 2.44L-.6.56M0 2.44L0 .56M.6 2.44L.6.56M1.2 2.44L1.2.56M1.8 2.44L1.8.56M-1.06.7L2.48.7",
    lamba: [["M-2.45.62L-2.28.62L-2.28.78L-2.45.78Z", "#eaf6ff"], ["M2.42.6L2.5.6L2.5.8L2.42.8Z", "#e5342b"]],
    parca: [
      ["M-2.45.34L-1.22.34L-1.22.46L-2.45.46Z", KOYU], ["M-2.45.84L-2.33.84L-2.31.98L-2.45.98Z", KOYU], ["M-1.08.34L2.3.34L2.5.5L2.5.56L-1.08.56Z", KOYU],
      ["M-2.17 1.12L-2.07 1.12L-2 1.46L-2.1 1.46Z", KOYU, true], ["M-1.72 1.06L-1.54 1.06L-1.54 1.09L-1.72 1.09Z", KOYU],
      ...[-0.9, -0.3, 0.3, 0.9, 1.5, 2.1].map((x) => [`M${x} .62h.09v.045h-.09Z`, "#ff9d2e"]),
    ],
    teker: [[-1.72, 0.4, 0.4], [1.2, 0.4, 0.4]],
  },
  // Kuvveti ölçülen araba, kamyon yalnızca önünde gider.
  arkasi: { ad: "Kamyon arkası", yer: true, kutu: [-8.4, 0, 10.6, 2.55], genis: 13.5, merkez: 9.2 },
  kanat: { ad: "Kanat", kutu: [-1.35, -0.5, 3.4, 1.1], yol: naca(0.04, 0.4, 0.12, 3.2), aci: 6 },
  top: { ad: "Top", kure: true, kutu: [-0.8, -0.8, 1.6, 1.6], yol: daire(0, 0, 0.75) },
  damla: { ad: "Damla", kutu: [-1.75, -0.8, 4.4, 1.6], yol: naca(0, 0.4, 0.3576, 4.2) },
  kutu: { ad: "Kutu", kutu: [-0.8, -0.8, 1.6, 1.6], yol: "M-.75-.75L.75-.75L.75.75L-.75.75Z" },
  bos: { ad: "Kendin çiz", kutu: [-1, -0.7, 2, 1.4], yol: "" },
};

{
  const { yol, cam, cizgi, lamba, parca, teker, kutu } = SEKILLER.araba;
  Object.assign(SEKILLER.arkasi, { yol, cam, cizgi, lamba, parca, teker, renkKutu: kutu, onde: { sekil: SEKILLER.kamyon, x: -5.9 } });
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

function teker(ctx, x, y, r) {
  const d = (k, renk) => { ctx.fillStyle = renk; ctx.fill(new Path2D(daire(x, y, r * k))); };
  const halka = (k, kalin, renk) => { ctx.strokeStyle = renk; ctx.lineWidth = r * kalin; ctx.stroke(new Path2D(daire(x, y, r * k))); };
  const lastik = ctx.createRadialGradient(x, y, r * 0.66, x, y, r);
  lastik.addColorStop(0, "#0c0e11"); lastik.addColorStop(0.35, "#262a30"); lastik.addColorStop(0.75, "#17191d"); lastik.addColorStop(1, "#08090b");
  d(1, lastik);
  d(0.7, "#0a0c0f");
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
  if (s.cam && !s.kasa) return gecis(ctx, y + h * 0.95, y + 0.17, [0, "#fdfeff"], [0.28, "#d3d9e0"], [0.4, "#f2f5f7"], [0.47, "#a4adb7"], [0.62, "#78828d"], [0.7, "#525b66"], [0.86, "#6d7782"], [1, "#1d2228"]);
  return gecis(ctx, y + h, y, [0, "#f7f9fb"], [0.35, "#c0c8d0"], [0.6, "#86909b"], [0.85, "#4a535d"], [1, "#2b3138"]);
}

function ayrintiBoya(ctx, s) {
  const [x, , w, h] = s.renkKutu || s.kutu, govde = new Path2D(s.yol);
  ctx.save();
  ctx.clip(govde);
  // Gövdenin iki ucu ışıktan uzaklaşır.
  if (!s.kure) {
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
  ctx.fillStyle = ctx.strokeStyle = renk;
  for (const is of isler) {
    ctx.globalCompositeOperation = is.sil ? "destination-out" : "source-over";
    ctx.lineWidth = is.sil ? FIRCA * 2 : FIRCA;
    ctx.beginPath();
    is.nokta.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (is.nokta.length === 1) ctx.lineTo(is.nokta[0][0] + 0.001, is.nokta[0][1]);
    if (is.dolu) { ctx.closePath(); ctx.fill(); }
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
}
