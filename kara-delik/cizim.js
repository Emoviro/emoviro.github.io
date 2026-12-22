// Kara delik sahnesi: ışık izleme, gökyüzü ve ortak HDR hattı
import { SAHNE } from "./golge.js";
import { GURULTU } from "../ortak/golge.js";
import { glAc, programlar, doku, gurultuYap, hdrHatti, kayma } from "../ortak/gl.js";

// Kara cisim renkleri (500 K - 64000 K): Planck eğrisi, CIE 1931 göz duyarlılığı
// (Wyman, Sloan, Shirley 2013 yaklaşımı), doğrusal sRGB. Alfa: log2(parlaklık).
export function isimaTablosu(n = 512) {
  const g = (x, m, a, b) => Math.exp(-0.5 * ((x - m) / (x < m ? a : b)) ** 2);
  const t = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const T = 500 * 2 ** ((i / (n - 1)) * 7);
    let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) {
      const B = (l / 560) ** -5 / Math.expm1(1.4387769e7 / (l * T));
      X += B * (1.056 * g(l, 599.8, 37.9, 31) + 0.362 * g(l, 442, 16, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2));
      Y += B * (0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1));
      Z += B * (1.217 * g(l, 437, 11.8, 36) + 0.681 * g(l, 459, 26, 13.8));
    }
    const c = [
      3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z,
    ].map((q) => Math.max(0, q / Y));
    t.set([...c, Math.log2(Y)], i * 4);
  }
  return t;
}

export async function cizimKur(tuval) {
  const gl = glAc(tuval);
  const P = await programlar(gl, { gurultu: GURULTU, sahne: SAHNE });
  gl.bindVertexArray(gl.createVertexArray());
  const gurultu = gurultuYap(gl, P.gurultu), hat = hdrHatti(gl, P);

  // Yarım duyarlıklı doku her cihazda yumuşatılabilir
  const isima = doku(gl, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 512, 1, 0, gl.RGBA, gl.FLOAT, isimaTablosu());

  // Gökyüzü dosyaları gelene kadar gök siyahtır
  const samanyolu = doku(gl, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const yildiz = doku(gl, gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const bagla = (i, t, hedef = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(hedef, t); };

  function gokYukle(resim, liste) {
    if (resim) {
      bagla(0, samanyolu);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, resim);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    if (liste) {
      bagla(0, yildiz);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 96, 576, 0, gl.RGBA, gl.UNSIGNED_BYTE, liste);
    }
  }

  let kare = 0, en = 1, boy = 1;
  // w, h: ışık izlemenin çözünürlüğü; tuvalden küçük olabilir
  function boyutla(w, h) { hat.boyutla((en = w), (boy = h)); }
  // d: kamera ve ayarlar, bkz. app.js
  function ciz(d) {
    kare = (kare + 1) % 4096;
    const kay = kayma(kare);
    const { p, u } = P.sahne;
    gl.useProgram(p);
    gl.uniform2f(u("uBoyut"), en, boy);
    gl.uniform2f(u("uKayma"), ...kay);
    gl.uniform1f(u("uAci"), d.aci);
    d.taban.forEach((v, i) => gl.uniform4f(u("uT" + i), v[1], v[2], v[3], v[0]));
    gl.uniform3fv(u("uKonum"), d.konum);
    for (const [ad, v] of Object.entries(d.sayilar)) gl.uniform1f(u(ad), v);
    gl.uniform1f(u("uKare"), kare % 64);
    gl.uniform1i(u("uIcte"), d.icte ? 1 : 0);
    gl.uniform1i(u("uAdim"), d.adim);
    gl.uniformMatrix3fv(u("uGok"), false, d.gok);
    bagla(0, gurultu, gl.TEXTURE_3D); bagla(1, samanyolu); bagla(2, yildiz); bagla(3, isima);
    ["uGurultu", "uSamanyolu", "uYildiz", "uIsima"].forEach((ad, i) => gl.uniform1i(u(ad), i));
    hat.basla();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    hat.bitir({ oran: d.oran, hareket: d.hareket, kay, poz: d.poz, karart: d.karart, kare });
  }
  return { gl, ciz, boyutla, gokYukle, sifirla: hat.sifirla };
}
