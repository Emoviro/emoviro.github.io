// Nötron yıldızının ölçüleri ve ışığın sapması. Uzunluklar kilometre.
export const KUTLE = 1.4;                  // Güneş kütlesi
export const R = 12;                       // yarıçap
export const RS = 2.95325 * KUTLE;         // Schwarzschild yarıçapı
export const FREKANS = 29.6;               // Yengeç Atarcası, saniyede tur
export const ISIK_SILINDIRI = 299792.458 / (2 * Math.PI * FREKANS); // alan burada ışık hızında döner

// Yüzeyi sıyırıp çıkan ışının yıldızın çevresinde aldığı açı (radyan).
// Düz uzayda 90 derecedir; fazlası arka yüzden görünen kısımdır.
export function siyirmaAcisi(r = R, rs = RS, n = 20000) {
  // u = (1/r)(1 - s²) dönüşümü alt sınırdaki sonsuzu giderir
  const b2 = (r * r) / (1 - rs / r), u0 = 1 / r;
  let t = 0;
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n, u = u0 * (1 - s * s);
    t += (2 * s * u0) / Math.sqrt(1 / b2 - u * u * (1 - rs * u));
  }
  return t / n;
}
export const gorunenOran = (...a) => (1 - Math.cos(siyirmaAcisi(...a))) / 2;

// Gölgelendiricideki izleme: Schwarzschild ışığının x-y düzlemindeki yolu
export function izle(X, V, dur, adim = 0.02) {
  const h2 = (X[0] * V[1] - X[1] * V[0]) ** 2;
  const ivme = (x) => { const r = Math.hypot(...x), k = (-1.5 * RS * h2) / r ** 5; return [x[0] * k, x[1] * k]; };
  let x = X, v = V;
  for (let i = 0; i < 2e5 && !dur(x); i++) {
    const dt = adim * Math.hypot(...x) / Math.hypot(...v), a = ivme(x);
    const xo = x.map((q, j) => q + (v[j] * dt) / 2), vo = v.map((q, j) => q + (a[j] * dt) / 2), ao = ivme(xo);
    x = x.map((q, j) => q + vo[j] * dt);
    v = v.map((q, j) => q + ao[j] * dt);
  }
  return { x, v };
}
