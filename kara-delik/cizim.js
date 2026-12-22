// WebGL2 çizim hattı: sahne -> biriktirme -> parıltı -> film eğrisi
import { KOSE, GURULTU, SAHNE, BIRIK, KUCULT, BUYUT, SON } from "./golge.js";

const KAT = 6;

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
  const gl = tuval.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("webgl");

  function program(kaynak) {
    const p = gl.createProgram();
    for (const [tur, k] of [[gl.VERTEX_SHADER, KOSE], [gl.FRAGMENT_SHADER, kaynak]]) {
      const s = gl.createShader(tur);
      gl.shaderSource(s, k);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const yer = {};
    return {
      p, kontrol() {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
          throw new Error(gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(p));
        }
      },
      u: (ad) => (yer[ad] ??= gl.getUniformLocation(p, ad)),
    };
  }
  const P = Object.fromEntries(
    Object.entries({ gurultu: GURULTU, sahne: SAHNE, birik: BIRIK, kucult: KUCULT, buyut: BUYUT, son: SON })
      .map(([k, v]) => [k, program(v)]));
  // Derleme arka planda sürerken sayfa donmasın
  const kos = gl.getExtension("KHR_parallel_shader_compile");
  if (kos) {
    while (Object.values(P).some((q) => !gl.getProgramParameter(q.p, kos.COMPLETION_STATUS_KHR))) {
      await new Promise((r) => setTimeout(r, 30));
    }
  }
  Object.values(P).forEach((q) => q.kontrol());

  gl.bindVertexArray(gl.createVertexArray());
  const cer = gl.createFramebuffer();

  function doku(hedef, mini, buyuk, sar) {
    const t = gl.createTexture();
    gl.bindTexture(hedef, t);
    gl.texParameteri(hedef, gl.TEXTURE_MIN_FILTER, mini);
    gl.texParameteri(hedef, gl.TEXTURE_MAG_FILTER, buyuk);
    for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(hedef, e, sar);
    return t;
  }
  const ucgen = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const bagla = (i, t, hedef = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(hedef, t); };

  // Gürültü
  const gurultu = doku(gl.TEXTURE_3D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT);
  gl.texStorage3D(gl.TEXTURE_3D, 8, gl.RGBA8, 128, 128, 128);
  gl.bindFramebuffer(gl.FRAMEBUFFER, cer);
  gl.viewport(0, 0, 128, 128);
  gl.useProgram(P.gurultu.p);
  for (let z = 0; z < 128; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gurultu, 0, z);
    gl.uniform1f(P.gurultu.u("uZ"), (z + 0.5) / 128);
    ucgen();
  }
  gl.generateMipmap(gl.TEXTURE_3D);

  // Işıma tablosu. Yarım duyarlıklı doku her cihazda yumuşatılabilir.
  const isima = doku(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 512, 1, 0, gl.RGBA, gl.FLOAT, isimaTablosu());

  // Gökyüzü dosyaları gelene kadar gök siyahtır
  const samanyolu = doku(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const yildiz = doku(gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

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

  let W = 0, H = 0, sahne, gecmis = [], zincir = [], kare = 0, bos = true;
  function boyutla(w, h) {
    if (w === W && h === H) return;
    W = w; H = h; bos = true;
    [sahne, ...gecmis, ...zincir].forEach((t) => t && gl.deleteTexture(t.t));
    const yap = (gw, gh) => {
      const t = doku(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, gw, gh);
      return { t, w: gw, h: gh };
    };
    sahne = yap(w, h);
    gecmis = [yap(w, h), yap(w, h)];
    zincir = Array.from({ length: KAT }, (_, i) => yap(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
  }
  function hedef(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? cer : null);
    if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0);
    gl.viewport(0, 0, t ? t.w : tuval.width, t ? t.h : tuval.height);
  }

  // d: kamera ve ayarlar, bkz. app.js
  function ciz(d) {
    kare = (kare + 1) % 4096;
    let { p, u } = P.sahne;
    gl.useProgram(p);
    const kesir = (i, t) => { let f = 1, s = 0; for (i += 1; i; i = Math.floor(i / t)) s += (f /= t) * (i % t); return s; };
    gl.uniform2f(u("uBoyut"), W, H);
    gl.uniform2f(u("uKayma"), kesir(kare % 16, 2) - 0.5, kesir(kare % 16, 3) - 0.5);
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
    hedef(sahne);
    ucgen();

    ({ p, u } = P.birik);
    gl.useProgram(p);
    gl.uniform1f(u("uOran"), bos ? 1 : d.oran);
    bagla(0, sahne.t); bagla(1, gecmis[0].t);
    gl.uniform1i(u("uYeni"), 0); gl.uniform1i(u("uEski"), 1);
    hedef(gecmis[1]);
    ucgen();
    gecmis.reverse();
    bos = false;

    ({ p, u } = P.kucult);
    gl.useProgram(p);
    gl.uniform1i(u("uKaynak"), 0);
    let kaynak = gecmis[0];
    zincir.forEach((t, i) => {
      gl.uniform2f(u("uAdimB"), 0.5 / t.w, 0.5 / t.h);
      gl.uniform1i(u("uIlk"), i ? 0 : 1);
      bagla(0, kaynak.t);
      hedef(t);
      ucgen();
      kaynak = t;
    });
    ({ p, u } = P.buyut);
    gl.useProgram(p);
    gl.uniform1i(u("uKaynak"), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = KAT - 1; i > 0; i--) {
      const k = zincir[i], h = zincir[i - 1];
      gl.uniform2f(u("uHedef"), h.w, h.h);
      gl.uniform2f(u("uAdimB"), 1 / k.w, 1 / k.h);
      gl.uniform1f(u("uGuc"), 0.85);
      bagla(0, k.t);
      hedef(h);
      ucgen();
    }
    gl.disable(gl.BLEND);

    ({ p, u } = P.son);
    gl.useProgram(p);
    bagla(0, gecmis[0].t); bagla(1, zincir[0].t);
    gl.uniform1i(u("uSahne"), 0); gl.uniform1i(u("uParilti"), 1);
    gl.uniform2f(u("uHedef"), tuval.width, tuval.height);
    gl.uniform1f(u("uPoz"), d.poz);
    gl.uniform1f(u("uKarart"), d.karart);
    gl.uniform1f(u("uKare"), kare % 61);
    hedef(null);
    ucgen();
  }
  return { gl, ciz, boyutla, gokYukle, sifirla: () => { bos = true; } };
}
