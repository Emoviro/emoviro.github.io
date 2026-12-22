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
    teker: [[-1.36, 0.33, 0.33], [1.32, 0.33, 0.33]],
  },
  kamyon: {
    ad: "Kamyon", yer: true, kutu: [-2.6, 0, 5.2, 2.55],
    yol: "M-2.45.34L-2.45 1.02C-2.4 1.2-2.24 1.7-2.12 1.84C-2.06 1.9-2 1.92-1.92 1.92L-1.22 1.92L-1.22.62L-1.08.62L-1.08 2.5L2.5 2.5L2.5.5L2.3.34Z",
    cam: "M-2.28 1.13L-2.06 1.72L-1.5 1.72L-1.5 1.13Z",
    teker: [[-1.72, 0.4, 0.4], [1.2, 0.4, 0.4]],
  },
  kanat: { ad: "Kanat", kutu: [-1.35, -0.5, 3.4, 1.1], yol: naca(0.04, 0.4, 0.12, 3.2), aci: 6 },
  top: { ad: "Top", kutu: [-0.8, -0.8, 1.6, 1.6], yol: daire(0, 0, 0.75) },
  damla: { ad: "Damla", kutu: [-1.75, -0.8, 4.4, 1.6], yol: naca(0, 0.4, 0.3576, 4.2) },
  kutu: { ad: "Kutu", kutu: [-0.8, -0.8, 1.6, 1.6], yol: "M-.75-.75L.75-.75L.75.75L-.75.75Z" },
  bos: { ad: "Kendin çiz", kutu: [-1, -0.7, 2, 1.4], yol: "" },
};

export const FIRCA = 0.16;

// Çizilen çizginin ucu başına yakınsa içi dolu bir şekil sayılır.
export function kapali(n) {
  if (n.length < 6) return false;
  let boy = 0;
  for (let i = 1; i < n.length; i++) boy += Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1]);
  const ara = Math.hypot(n[0][0] - n.at(-1)[0], n[0][1] - n.at(-1)[1]);
  return boy > 0.8 && ara < Math.max(0.25, boy * 0.12);
}

// Şekli, üstüne yapılan çizim ve silmelerle birlikte boyar. ctx metreye ayarlı olmalı.
export function boya(ctx, sekil, isler, renk, ayrinti) {
  ctx.fillStyle = ctx.strokeStyle = renk;
  ctx.lineCap = ctx.lineJoin = "round";
  if (sekil.yol) ctx.fill(new Path2D(sekil.yol));
  if (ayrinti) {
    ctx.fillStyle = ayrinti;
    if (sekil.cam) ctx.fill(new Path2D(sekil.cam));
    for (const [x, y, r] of sekil.teker || []) {
      ctx.fillStyle = ayrinti;
      ctx.fill(new Path2D(daire(x, y, r)));
      ctx.fillStyle = renk;
      ctx.fill(new Path2D(daire(x, y, r * 0.5)));
    }
  }
  ctx.fillStyle = renk;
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
