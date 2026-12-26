// node kara-delik/fizik.test.js
import assert from "node:assert/strict";
import { metrik, carp, ufuk, icKenar, duran, dusen, eksenler, isin, izle, enerjiSapmasi } from "./fizik.js";

const yakin = (a, b, h, ad) => assert.ok(Math.abs(a - b) <= h, `${ad}: ${a}, beklenen ${b}`);

// Bilinen yarıçaplar
yakin(icKenar(0), 6, 1e-9, "dönmeyen deliğin iç kenarı");
yakin(icKenar(0.998), 1.237, 1e-3, "a = 0,998 iç kenarı");
yakin(ufuk(0), 2, 1e-12, "ufuk");

// Gözlemciler: norm -1, serbest düşüşte enerji 1 ve açısal momentum 0
for (const a of [0, 0.6, 0.95]) {
  for (const x of [[9, 2, 3], [2.2, 0.4, 0.5], [0.8, 0.3, 0.6]]) {
    const m = metrik(x, a), u = dusen(x, a, m);
    yakin(carp(m, u, u), -1, 1e-9, "düşenin normu");
    yakin(carp(m, u, [1, 0, 0, 0]), -1, 1e-9, "düşenin enerjisi");
    yakin(carp(m, u, [0, -x[1], x[0], 0]), 0, 1e-9, "düşenin açısal momentumu");
    const e = eksenler(m, u, [[0, 1, 0], [0, 0, 1], [-1, 0, 0]]);
    e.forEach((p, i) => e.forEach((q, j) => yakin(carp(m, p, q), i !== j ? 0 : i ? 1 : -1, 1e-8, "eksenler")));
  }
}

// Ekvatordaki duran kameradan, bakış doğrultusundan aci kadar sapan ışın
const at = (R, a, aci, oran) => {
  const X = [R, 0, 0], m = metrik(X, a);
  const t = eksenler(m, duran(m), [[0, 1, 0], [0, 0, 1], [-1, 0, 0]]);
  const { pt, p } = isin(m, t, [Math.sin(aci), 0, Math.cos(aci)]);
  return { pt, L: X[0] * p[1] - X[1] * p[0], son: izle(X, p, pt, a, { oran }) };
};
// Gölge kenarındaki etki parametresi (b = L/E), ikiye bölerek
const kenar = (a, yon, oran) => {
  let ic = 0, dis = 0.6;
  for (let i = 0; i < 40; i++) {
    const o = (ic + dis) / 2;
    if (at(30, a, yon * o, oran).son) dis = o; else ic = o;
  }
  const { L, pt } = at(30, a, yon * dis, oran);
  return Math.abs(L / pt);
};
yakin(kenar(0, 1, 1), 3 * Math.sqrt(3), 0.04, "gölge yarıçapı 3√3");
// Kerr, ekvator: b = -(r³ - 3r² + a²r + a²)/(a(r - 1)), foton yörüngesi r (Bardeen 1973)
{
  const a = 0.9, b = [-1, 1].map((s) => {
    const r = 2 * (1 + Math.cos((2 / 3) * Math.acos(s * a)));
    return Math.abs((r ** 3 - 3 * r * r + a * a * r + a * a) / (a * (r - 1)));
  }).sort((p, q) => p - q);
  const o = [kenar(a, 1, 1), kenar(a, -1, 1)].sort((p, q) => p - q);
  yakin(o[0], b[0], 0.04, "Kerr gölgesi, dar yan");
  yakin(o[1], b[1], 0.04, "Kerr gölgesi, geniş yan");
}
// Zayıf alanda sapma 4/b + 15π/4b² (iki yanı uzak ışın)
{
  const R = 3000, X = [R, 0, 0], m = metrik(X, 0);
  const t = eksenler(m, duran(m), [[0, 1, 0], [0, 0, 1], [-1, 0, 0]]);
  const aci = 60 / R, { pt, p } = isin(m, t, [Math.sin(aci), 0, Math.cos(aci)]);
  const b = Math.abs((X[0] * p[1]) / pt), son = izle(X, p, pt, 0, { oran: 0.2, uzak: 3000 });
  const sapma = Math.abs(Math.atan2(son.yon[1], -son.yon[0]) - aci);
  yakin(sapma, 4 / b + (15 * Math.PI) / (4 * b * b), 0.002, "zayıf alanda sapma");
}
// Kaba adım, ince adımla aynı yere varmalı; ışık ışık kalmalı
for (const [a, aci] of [[0.6, 0.3], [0.9, -0.32], [0, 0.25]]) {
  const k = at(30, a, aci, 1), i = at(30, a, aci, 0.1);
  const fark = Math.hypot(...k.son.yon.map((q, n) => q - i.son.yon[n]));
  yakin(fark, 0, 0.02, `adım hatası (a = ${a})`);
  yakin(enerjiSapmasi(k.son.X, k.son.P, k.pt, a), 0, 0.01, "null koşulu");
}
console.log("tamam");
