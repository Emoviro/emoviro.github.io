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

// yol: havanın çarptığı kesit. cam ve teker yalnızca çizimdir: kesit aracın
// ortasından geçer, orada tekerlek yoktur ve hava altından akar.
export const SEKILLER = {
  araba: {
    ad: "Araba", yer: true, kutu: [-2.3, 0, 4.6, 1.5],
    yol: "M-2.13 .3C-2.24 .46-2.22 .64-2.1 .71C-1.75 .86-1.3 .92-1 .96C-.66 1.16-.36 1.38.05 1.41C.62 1.45 1.08 1.3 1.5 1.06C1.76 1.05 1.98 1.03 2.1.98C2.2.8 2.2.5 2.12.32L1.9.19L-1.95.19Z",
    cam: "M-.72 .98C-.46 1.14-.24 1.29.02 1.31L.18 1.31L.18.98ZM.3 1.31C.68 1.3 1 1.17 1.26 1.01L1.2.98L.3.98Z",
    cizgi: "M-.78.96C-.86.7-.84.4-.74.24M.24.98L.22.24M1.2.98C1.16.8 1.02.68.98.5M-2.02.62C-1 .74 1 .76 2.1.72M-.02.82L.14.82M1 .82L1.14.82",
    lamba: [["M-2.13.68C-1.98.76-1.8.8-1.66.82C-1.72.72-1.9.64-2.17.62Z", "#eaf6ff"], ["M2.14.9C2.0.92 1.86.9 1.78.84C1.9.78 2.06.76 2.175.78Z", "#e5342b"]],
    teker: [[-1.36, 0.33, 0.33], [1.32, 0.33, 0.33]],
  },
  spor: {
    ad: "Spor araba", yer: true, kutu: [-2.3, 0, 4.6, 1.2],
    yol: "M-2.2.2C-2.28.3-2.26.4-2.1.46C-1.6.62-1.2.7-.92.74C-.55.98-.2 1.11.12 1.12C.6 1.13 1.1.98 1.7.86L2.16.84C2.22.7 2.2.45 2.1.3L1.85.13L-1.95.13Z",
    cam: "M-.64.84C-.36 1-.1 1.06.1 1.065L.2 1.065L.2.82ZM.3 1.06C.6 1.05.85.97 1.1.9L1.05.82L.3.82Z",
    cizgi: "M-.7.8C-.8.6-.76.4-.62.18M.82.8C.8.6.7.4.62.18M-2 .42C-1 .56 0 .5.6.4M.9.62C1.2.7 1.8.7 2.18.66",
    lamba: [["M-2.08.47C-1.86.55-1.7.6-1.56.62C-1.66.52-1.86.44-2.12.41Z", "#eaf6ff"], ["M2.17.78L1.8.8L1.8.74L2.18.71Z", "#e5342b"]],
    teker: [[-1.38, 0.34, 0.34], [1.4, 0.34, 0.34]],
  },
  kamyon: {
    ad: "Kamyon", yer: true, kutu: [-2.6, 0, 5.2, 2.55],
    yol: "M-2.45.34L-2.45 1.02C-2.4 1.2-2.24 1.7-2.12 1.84C-2.06 1.9-2 1.92-1.92 1.92L-1.22 1.92L-1.22.62L-1.08.62L-1.08 2.5L2.5 2.5L2.5.5L2.3.34Z",
    cam: "M-2.28 1.13L-2.06 1.72L-1.5 1.72L-1.5 1.13Z",
    cizgi: "M-1.44 1.86L-1.44.5M-2.2 1.02L-1.44 1.02M-.6 2.44L-.6.56M0 2.44L0 .56M.6 2.44L.6.56M1.2 2.44L1.2.56M1.8 2.44L1.8.56M-1.06.7L2.48.7",
    lamba: [["M-2.45.62L-2.28.62L-2.28.78L-2.45.78Z", "#eaf6ff"], ["M2.42.6L2.5.6L2.5.8L2.42.8Z", "#e5342b"]],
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
  const { yol, cam, cizgi, lamba, teker, kutu } = SEKILLER.araba;
  Object.assign(SEKILLER.arkasi, { yol, cam, cizgi, lamba, teker, renkKutu: kutu, onde: { sekil: SEKILLER.kamyon, x: -5.9 } });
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

// Jant kolları birim yarıçapta; ekranda yolla birlikte döner.
export const JANT = Array.from({ length: 5 }, (_, i) => {
  const a = (i * Math.PI * 2) / 5;
  return `M0 0L${(Math.sin(a) * 0.62).toFixed(3)} ${(-Math.cos(a) * 0.62).toFixed(3)}`;
}).join("");

function teker(ctx, x, y, r) {
  const d = (k, renk) => { ctx.fillStyle = renk; ctx.fill(new Path2D(daire(x, y, r * k))); };
  d(1.13, "#0a0c0f"); d(1, "#1b1e23"); d(0.7, "#0d0f12");
  const jant = ctx.createLinearGradient(x, y + r * 0.7, x, y - r * 0.7);
  jant.addColorStop(0, "#eef1f4"); jant.addColorStop(1, "#6f7882");
  ctx.strokeStyle = jant;
  ctx.lineWidth = r * 0.09;
  ctx.stroke(new Path2D(daire(x, y, r * 0.64)));
}

function boyaRengi(ctx, s) {
  const [x, y, w, h] = s.renkKutu || s.kutu;
  if (s.kure) {
    const g = ctx.createRadialGradient(-0.25, 0.32, 0.03, 0, 0, 0.8);
    g.addColorStop(0, "#fff"); g.addColorStop(0.35, "#c3cad2"); g.addColorStop(0.8, "#626c77"); g.addColorStop(1, "#39414a");
    return g;
  }
  const g = ctx.createLinearGradient(x + w * 0.4, y + h, x + w * 0.44, y);
  g.addColorStop(0, "#f7f9fb"); g.addColorStop(0.35, "#c6cdd5"); g.addColorStop(0.55, "#929ba6"); g.addColorStop(1, "#3f4852");
  return g;
}

// Şekli, üstüne yapılan çizim ve silmelerle birlikte boyar. ctx metreye ayarlı olmalı.
// ayrinti yoksa yalnızca havanın çarptığı kesit boyanır.
export function boya(ctx, sekil, isler, ayrinti) {
  const renk = ayrinti ? boyaRengi(ctx, sekil) : "#000";
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.fillStyle = renk;
  if (sekil.yol) ctx.fill(new Path2D(sekil.yol));
  if (ayrinti) {
    if (sekil.cam) {
      const g = ctx.createLinearGradient(0, (sekil.renkKutu || sekil.kutu)[3], 0, (sekil.renkKutu || sekil.kutu)[3] * 0.6);
      g.addColorStop(0, "#5b6b7c"); g.addColorStop(1, "#141a21");
      ctx.fillStyle = g;
      ctx.fill(new Path2D(sekil.cam));
    }
    ctx.lineWidth = 0.014;
    ctx.strokeStyle = "rgb(20 26 33 / .55)";
    if (sekil.cizgi) ctx.stroke(new Path2D(sekil.cizgi));
    for (const [yol, r] of sekil.lamba || []) { ctx.fillStyle = r; ctx.fill(new Path2D(yol)); }
    for (const t of sekil.teker || []) teker(ctx, ...t);
  }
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
