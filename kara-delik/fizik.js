// Dönen (Kerr) kara deliğin uzay-zamanı. Kerr-Schild koordinatları, G = c = M = 1.
// Bu koordinatlar olay ufkunda bozulmaz; kamera ufkun içinden de bakabilir.
// Dönme ekseni z. Dört vektörler [t, x, y, z] sırasındadır.

// Metrik: g = düz uzay + f·l·l
export function metrik([x, y, z], a) {
  const b = x * x + y * y + z * z - a * a;
  const r2 = 0.5 * (b + Math.sqrt(b * b + 4 * a * a * z * z));
  const r = Math.sqrt(r2), R = r2 + a * a;
  return {
    r,
    f: (2 * r * r2) / (r2 * r2 + a * a * z * z),
    l: [1, (r * x + a * y) / R, (r * y - a * x) / R, z / r],
  };
}

const lNokta = (l, u) => l[0] * u[0] + l[1] * u[1] + l[2] * u[2] + l[3] * u[3];

export function carp(m, u, v) {
  return -u[0] * v[0] + u[1] * v[1] + u[2] * v[2] + u[3] * v[3] + m.f * lNokta(m.l, u) * lNokta(m.l, v);
}

export const ufuk = (a) => 1 + Math.sqrt(1 - a * a);

// Diskin iç kenarı: en içteki kararlı dairesel yörünge (Bardeen 1972)
export function icKenar(a) {
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  return 3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
}

// Verilen uzay hızı için zaman bileşenini normdan bulur (u·u = -1)
function zamanla(m, dx, dy, dz) {
  const L = m.l[1] * dx + m.l[2] * dy + m.l[3] * dz;
  const b = m.f * L, c = m.f * L * L + dx * dx + dy * dy + dz * dz + 1;
  return [c / (-b + Math.sqrt(b * b - (m.f - 1) * c)), dx, dy, dz];
}

// Yerinde duran gözlemci. Yalnızca f < 1 iken vardır.
export const duran = (m) => [1 / Math.sqrt(1 - m.f), 0, 0, 0];

// Çok uzaktan durgun bırakılmış, serbest düşen gözlemci
export function dusen(x, a, m = metrik(x, a)) {
  const { r } = m, R = r * r + a * a, S = r * r + (a * a * x[2] * x[2]) / (r * r);
  const k = Math.sqrt(2 * r), dr = -(k * Math.sqrt(R)) / S;
  const dfi = (-a * k) / ((Math.sqrt(R) + k) * S);
  // x + iy = (r - ia)·e^{iφ}·sinθ; düşerken θ sabit
  const s = dr / R;
  return zamanla(m,
    (r * x[0] + a * x[1]) * s - x[1] * dfi,
    (r * x[1] - a * x[0]) * s + x[0] * dfi,
    (x[2] / r) * dr);
}

// İki gözlemci arasında geçiş: zamansı vektörlerin karışımı yine zamansıdır
export function karistir(m, u, v, w) {
  const k = u.map((q, i) => q * (1 - w) + v[i] * w);
  const n = Math.sqrt(-carp(m, k, k));
  return k.map((q) => q / n);
}

// Gözlemcinin yerel eksenleri: hızına ve birbirine dik üç birim vektör
export function eksenler(m, u, yonler) {
  const taban = [u], isaret = [-1];
  for (const y of yonler) {
    let e = [0, ...y];
    taban.forEach((t, i) => {
      const k = carp(m, e, t) * isaret[i];
      e = e.map((q, j) => q - k * t[j]);
    });
    const n = Math.sqrt(carp(m, e, e));
    taban.push(e.map((q) => q / n));
    isaret.push(1);
  }
  return taban;
}

// Kamerada n yönünde görülen ışığın geçmişe doğru izi: q = -u + n (alt indisli)
export function isin(m, taban, n) {
  const q = [0, 1, 2, 3].map((j) => -taban[0][j] + n[0] * taban[1][j] + n[1] * taban[2][j] + n[2] * taban[3][j]);
  const L = m.f * lNokta(m.l, q);
  return { pt: -q[0] + L, p: [q[1] + L * m.l[1], q[2] + L * m.l[2], q[3] + L * m.l[3]] };
}

// Hamilton denklemleri. golge.js içindeki GLSL kodunun aynısı; testler bununla yapılır.
export function turev(X, P, pt, a) {
  const [x, y, z] = X, [px, py, pz] = P, a2 = a * a;
  const b = x * x + y * y + z * z - a2;
  const k = Math.sqrt(b * b + 4 * a2 * z * z);
  const r2 = 0.5 * (b + k), r = Math.sqrt(r2), R = r2 + a2;
  const Q = r2 * r2 + a2 * z * z, f = (2 * r * r2) / Q;
  const l = [(r * x + a * y) / R, (r * y - a * x) / R, z / r];
  const s = -pt + l[0] * px + l[1] * py + l[2] * pz;
  const dr = [(x * r) / k, (y * r) / k, (z * (r2 + a2)) / (r * k)];
  const fr = (6 * r2) / Q - (8 * r2 * r2 * r2) / (Q * Q), fz = (-4 * r * r2 * a2 * z) / (Q * Q);
  const N = r * (x * px + y * py) + a * (y * px - x * py);
  const sr = (x * px + y * py) / R - (2 * r * N) / (R * R) - (z * pz) / r2;
  const A = 0.5 * s * s, B = f * s;
  return {
    r, dx: [px - B * l[0], py - B * l[1], pz - B * l[2]],
    dp: [
      A * fr * dr[0] + B * ((r * px - a * py) / R + sr * dr[0]),
      A * fr * dr[1] + B * ((r * py + a * px) / R + sr * dr[1]),
      A * (fr * dr[2] + fz) + B * (pz / r + sr * dr[2]),
    ],
  };
}

const topla = (u, v, k) => [u[0] + v[0] * k, u[1] + v[1] * k, u[2] + v[2] * k];
const boy = (v) => Math.hypot(v[0], v[1], v[2]);

export const adim = (r) => r * (0.045 + 0.13 * Math.min(1, Math.max(0, (r - 6) / 54)));

// Işını izler; kaçtıysa yönünü, kaçmadıysa null döndürür
export function izle(X, P, pt, a, { oran = 1, uzak = 300 } = {}) {
  for (let i = 0; i < 1000 / oran; i++) {
    const d = turev(X, P, pt, a);
    if (d.r > uzak && d.dx[0] * X[0] + d.dx[1] * X[1] + d.dx[2] * X[2] > 0) {
      const n = boy(d.dx);
      return { yon: d.dx.map((q) => q / n), X, P, i };
    }
    if (boy(P) > 60 * Math.max(1, Math.abs(pt)) || !(d.r > 0.05)) return null;
    const h = (adim(d.r) * oran) / boy(d.dx);
    const o = turev(topla(X, d.dx, h / 2), topla(P, d.dp, h / 2), pt, a);
    X = topla(X, o.dx, h);
    P = topla(P, o.dp, h);
  }
  return null;
}

export const enerjiSapmasi = (X, P, pt, a) => {
  const m = metrik(X, a), s = -pt + m.l[1] * P[0] + m.l[2] * P[1] + m.l[3] * P[2];
  return -pt * pt + P[0] ** 2 + P[1] ** 2 + P[2] ** 2 - m.f * s * s;
};
