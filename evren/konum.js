// Konumlar: metre, Güneş merkezli, galaktik eksenler (x galaksi merkezine, z kuzey kutbuna)

export const AB = 1.495978707e11, PC = 3.0856775814914e16, IY = 9.4607304725808e15;
export const KPC = PC * 1e3, MPC = PC * 1e6;
const RAD = Math.PI / 180;

export const topla = (u, v, k = 1) => [u[0] + v[0] * k, u[1] + v[1] * k, u[2] + v[2] * k];
export const carp = (u, k) => [u[0] * k, u[1] * k, u[2] * k];
export const nokta = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
export const boy = (v) => Math.hypot(v[0], v[1], v[2]);
// Galaksi merkezi ve q noktasının, kameradan bakınca Samanyolu diskinin arkasında kalıp kalmadığı (0 önde, 1 arkada)
export const GM = [8.178 * KPC, 0, -0.02 * KPC];
export function diskArdi(kamera, q) {
  const a = kamera[2] - GM[2], b = q[2] - GM[2];
  if (a * b >= 0) return 0;
  const t = a / (a - b), R = Math.hypot(kamera[0] + (q[0] - kamera[0]) * t - GM[0], kamera[1] + (q[1] - kamera[1]) * t);
  return 1 - yumusak(R / KPC, 13, 17);
}
export const birim = (v) => carp(v, 1 / boy(v));
export const capraz = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
export const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
export const yumusak = (x, a = 0, b = 1) => { x = sinirla((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// J2000 ekvator -> galaktik
const M = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.44482963, 0.7469822445], [-0.867666149, -0.1980763734, 0.4559837762]];
export const ekvatordan = (v) => M.map((s) => nokta(s, v));
const E0 = 23.43928 * RAD;
export const tutulumdan = ([x, y, z]) => ekvatordan([x, y * Math.cos(E0) - z * Math.sin(E0), y * Math.sin(E0) + z * Math.cos(E0)]);
export const galaktik = (l, b, r) => [r * Math.cos(b * RAD) * Math.cos(l * RAD), r * Math.cos(b * RAD) * Math.sin(l * RAD), r * Math.sin(b * RAD)];

// p yönünde gökyüzüne bakınca: fotoğrafın sağı, yukarısı ve bizden uzağa bakan yön.
// aci: fotoğrafın yukarısının konum açısı (derece, kuzeyden doğuya)
export function gokEksenleri(p, aci) {
  const u = birim(p), kutup = ekvatordan([0, 0, 1]);
  const kuzey = birim(topla(kutup, u, -nokta(kutup, u))), dogu = capraz(kuzey, u), c = Math.cos(aci * RAD), s = Math.sin(aci * RAD);
  return [topla(carp(kuzey, s), dogu, -c), topla(carp(kuzey, c), dogu, s), u];
}

/* ---------- Güneş Sistemi ---------- */

// Yörünge öğeleri, J2000 ve yüzyıllık değişim (E. M. Standish, JPL; 1800-2050 için)
// a (AB), e, eğim, ortalama boylam, günberi boylamı, düğüm (derece)
const YORUNGE = {
  merkur: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [3.7e-7, 1.906e-5, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [3.9e-6, -4.107e-5, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  dunya: [[1.00000261, 0.01671123, -1.531e-5, 100.46457166, 102.93768193, 0], [5.62e-6, -4.392e-5, -0.01294668, 35999.37244981, 0.32327364, 0]],
  mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [1.847e-5, 7.882e-5, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-1.1607e-4, -1.3253e-4, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -5.0991e-4, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  uranus: [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503], [-0.00196176, -4.397e-5, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  neptun: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [2.6291e-4, 5.105e-5, 3.5372e-4, 218.45945325, -0.32241464, -0.00508664]],
};
export const GEZEGENLER = Object.keys(YORUNGE);

const gun = (t) => t / 86400000 - 10957.5; // J2000'den bu yana gün

function yorungede(ad, T, E) {
  const [o, d] = YORUNGE[ad], [a, e, i, L, w, dug] = o.map((v, k) => v + d[k] * T);
  if (E === undefined) {
    const m = ((((L - w) % 360) + 540) % 360 - 180) * RAD;
    E = m + e * Math.sin(m);
    for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
  }
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos((w - dug) * RAD), sw = Math.sin((w - dug) * RAD), cd = Math.cos(dug * RAD), sd = Math.sin(dug * RAD);
  const ci = Math.cos(i * RAD), si = Math.sin(i * RAD);
  return carp(tutulumdan([
    (cw * cd - sw * sd * ci) * x + (-sw * cd - cw * sd * ci) * y,
    (cw * sd + sw * cd * ci) * x + (-sw * sd + cw * cd * ci) * y,
    sw * si * x + cw * si * y,
  ]), AB);
}
export const gezegen = (ad, t) => yorungede(ad, gun(t) / 36525);
export const yorungeCizgisi = (ad, t, n = 256) => {
  // Nokta sıklığı gezegenin bulunduğu yerde başlar, çizgi gezegenin üstünden geçer
  const T = gun(t) / 36525, [o, d] = YORUNGE[ad], e = o[1] + d[1] * T;
  const m = (((o[3] - o[4] + (d[3] - d[4]) * T) % 360) + 360) % 360 * RAD;
  let E = m;
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
  return Array.from({ length: n + 1 }, (_, i) => yorungede(ad, T, E + (i / n) * 2 * Math.PI));
};

// Ay'ın Dünya'ya göre yeri (Meeus'un kısaltılmış serisi, yaklaşık 0,3°)
export function ay(t) {
  const d = gun(t), s = (x) => Math.sin(x * RAD), c = (x) => Math.cos(x * RAD);
  const A = 134.963 + 13.064993 * d, D = 297.85 + 12.190749 * d, F = 93.272 + 13.22935 * d, G = 357.529 + 0.98560028 * d;
  // Son terim: günün ekinoksundan J2000 ekinoksuna
  const l = 218.316 + (13.176396 - 3.8247e-5) * d + 6.289 * s(A) + 1.274 * s(2 * D - A) + 0.658 * s(2 * D) + 0.214 * s(2 * A) - 0.186 * s(G) - 0.114 * s(2 * F);
  const b = 5.128 * s(F) + 0.281 * s(A + F) + 0.278 * s(A - F);
  const r = (385001 - 20905 * c(A) - 3699 * c(2 * D - A) - 2956 * c(2 * D)) * 1000;
  return tutulumdan([r * c(b) * c(l), r * c(b) * s(l), r * s(b)]);
}

// Dönme: kutbun yönü (sağ açıklık, dik açıklık), başlangıç meridyeni ve günlük dönüş (IAU)
const DONME = {
  gunes: [286.13, 63.87, 84.176, 14.1844], merkur: [281.01, 61.41, 329.5988, 6.1385108], venus: [272.76, 67.16, 160.2, -1.4813688],
  dunya: [0, 90, 190.147, 360.9856235], ay: [269.995, 66.539, 38.321, 13.17635815], mars: [317.681, 52.886, 176.63, 350.89198226],
  jupiter: [268.057, 64.495, 284.95, 870.536], saturn: [40.589, 83.537, 38.9, 810.7939024], uranus: [257.311, -15.175, 203.81, -501.1600928],
  neptun: [299.36, 43.46, 249.978, 541.1397757],
};
// Gövdenin eksenleri: başlangıç meridyeni, doğu, kutup
export function eksenler(ad, t) {
  const [a, d, w0, w] = DONME[ad], W = ((w0 + w * gun(t)) % 360) * RAD;
  const k = [Math.cos(d * RAD) * Math.cos(a * RAD), Math.cos(d * RAD) * Math.sin(a * RAD), Math.sin(d * RAD)];
  const n = [-Math.sin(a * RAD), Math.cos(a * RAD), 0], o = capraz(k, n);
  const x = topla(carp(n, Math.cos(W)), o, Math.sin(W));
  return [x, capraz(k, x), k].map(ekvatordan);
}

/* ---------- Veri dosyaları ---------- */

// yildiz*.bin: 8 baytlık kayıt (bkz. veri-yap.py). Tek yıldızın konumu, metre.
export function yildizKonumu(b, i) {
  const v = new DataView(b.buffer, b.byteOffset + i * 8, 8);
  let x = Math.max(v.getInt16(0, true) / 32767, -1), y = Math.max(v.getInt16(2, true) / 32767, -1);
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
  return carp(birim([x, y, z]), 2 ** (v.getUint16(4, true) / 4000 - 1) * PC);
}
export function galaksiKonumu(b, i) {
  const v = new DataView(b.buffer, b.byteOffset + i * 20, 20);
  return [0, 4, 8].map((k) => v.getFloat32(k, true) * MPC);
}

/* ---------- Uçuş ---------- */

// Yakınlaşma ve kaymayı birlikte yapan en kısa yol (van Wijk ve Nuij, 2003).
// w: görüş genişliği, u: iki odak arasındaki yol. Dönen fonksiyon [u/u1, w] verir.
export function ucus(w0, w1, u1, r = 1.35) {
  if (u1 < 1e-6 * Math.max(w0, w1)) {
    const S = Math.abs(Math.log(w1 / w0)) / r;
    return { S, git: (s) => [S ? s / S : 1, w0 * (w1 / w0) ** (S ? s / S : 1)] };
  }
  const a = (w1 / u1) ** 2 - (w0 / u1) ** 2, r4 = r ** 4;
  const b0 = (a + r4) / (2 * (w0 / u1) * r * r), b1 = (a - r4) / (2 * (w1 / u1) * r * r);
  const r0 = -Math.asinh(b0), r1 = -Math.asinh(b1), S = (r1 - r0) / r;
  return {
    S,
    git(s) {
      const x = r * s + r0, w = (w0 * Math.cosh(r0)) / Math.cosh(x);
      // Sona yakın yerde küçük farklar kaybolmasın diye yol sondan hesaplanır
      const u = s < S / 2
        ? ((w0 / u1) * (Math.cosh(r0) * Math.tanh(x) - Math.sinh(r0))) / (r * r)
        : 1 - ((w1 / u1) * Math.sinh(r1 - x)) / Math.cosh(x) / (r * r);
      return [u, w];
    },
  };
}

/* ---------- Uzunluk yazımı ---------- */

const bic = (v) => v.toLocaleString("tr-TR", { maximumSignificantDigits: v >= 100 ? 3 : 2 });
export function uzunluk(m) {
  const buyuk = (v, b) => (v >= 1e9 ? `${bic(v / 1e9)} milyar ${b}` : v >= 1e6 ? `${bic(v / 1e6)} milyon ${b}` : v >= 1e4 ? `${bic(v / 1e3)} bin ${b}` : `${bic(v)} ${b}`);
  if (m < 0.3 * AB) return buyuk(m / 1000, "km");
  if (m < 0.1 * IY) return buyuk(m / AB, "astronomik birim");
  return buyuk(m / IY, "ışık yılı");
}
