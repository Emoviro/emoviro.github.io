// Haritaların ve simülasyonların ortak WebGL2 parçaları: program, doku, HDR sahne,
// biriktirme, parıltı ve film eğrisi.
import { KOSE, BIRIK, KUCULT, BUYUT, SON } from "./golge.js";

const KAT = 6;

export function glAc(tuval) {
  const gl = tuval.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("webgl");
  return gl;
}

function program(gl, kose, parca) {
  const p = gl.createProgram();
  for (const [tur, k] of [[gl.VERTEX_SHADER, kose], [gl.FRAGMENT_SHADER, parca]]) {
    const s = gl.createShader(tur);
    gl.shaderSource(s, k);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  const yer = {};
  return {
    p,
    kontrol() {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(p));
      }
    },
    u: (ad) => (yer[ad] ??= gl.getUniformLocation(p, ad)),
  };
}

// kaynaklar: { ad: parça kodu } ya da { ad: [köşe kodu, parça kodu] }
export async function programlar(gl, kaynaklar) {
  const P = {};
  for (const [ad, k] of Object.entries({ birik: BIRIK, kucult: KUCULT, buyut: BUYUT, son: SON, ...kaynaklar })) {
    P[ad] = Array.isArray(k) ? program(gl, ...k) : program(gl, KOSE, k);
  }
  // Derleme arka planda sürerken sayfa donmasın
  const kos = gl.getExtension("KHR_parallel_shader_compile");
  if (kos) {
    while (Object.values(P).some((q) => !gl.getProgramParameter(q.p, kos.COMPLETION_STATUS_KHR))) {
      await new Promise((r) => setTimeout(r, 30));
    }
  }
  Object.values(P).forEach((q) => q.kontrol());
  return P;
}

export function doku(gl, hedef, kucuk, buyuk, sar) {
  const t = gl.createTexture();
  gl.bindTexture(hedef, t);
  gl.texParameteri(hedef, gl.TEXTURE_MIN_FILTER, kucuk);
  gl.texParameteri(hedef, gl.TEXTURE_MAG_FILTER, buyuk);
  for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(hedef, e, sar);
  return t;
}

// Kendini tekrarlayan 128³ gürültü; açılışta bir kez ekran kartında üretilir
export function gurultuYap(gl, P) {
  const t = doku(gl, gl.TEXTURE_3D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT);
  gl.texStorage3D(gl.TEXTURE_3D, 8, gl.RGBA8, 128, 128, 128);
  const cer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, cer);
  gl.viewport(0, 0, 128, 128);
  gl.useProgram(P.p);
  for (let z = 0; z < 128; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z);
    gl.uniform1f(P.u("uZ"), (z + 0.5) / 128);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.deleteFramebuffer(cer);
  gl.generateMipmap(gl.TEXTURE_3D);
  return t;
}

// Halton dizisi: kareden kareye piksel içi kayma
const kesir = (i, t) => { let f = 1, s = 0; for (i += 1; i; i = Math.floor(i / t)) s += (f /= t) * (i % t); return s; };
export const kayma = (kare) => [kesir(kare % 16, 2) - 0.5, kesir(kare % 16, 3) - 0.5];

// Sahne HDR dokuya çizilir (basla), sonra biriktirilip ekrana verilir (bitir)
export function hdrHatti(gl, P) {
  const tuval = gl.canvas, cer = gl.createFramebuffer();
  let W = 0, H = 0, sahne, gecmis = [], zincir = [], bos = true;
  const ucgen = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const bagla = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };

  function hedef(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? cer : null);
    if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0);
    gl.viewport(0, 0, t ? t.w : tuval.width, t ? t.h : tuval.height);
  }

  return {
    sifirla: () => { bos = true; },
    boyutla(w, h) {
      if (w === W && h === H) return;
      W = w; H = h; bos = true;
      [sahne, ...gecmis, ...zincir].forEach((t) => t && gl.deleteTexture(t.t));
      const yap = (gw, gh) => {
        const t = doku(gl, gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, gw, gh);
        return { t, w: gw, h: gh };
      };
      sahne = yap(w, h);
      gecmis = [yap(w, h), yap(w, h)];
      zincir = Array.from({ length: KAT }, (_, i) => yap(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
    },
    basla: () => hedef(sahne),
    // oran: yeni karenin payı, poz: pozlama, karart: 0-1, kare: gren için sayaç
    bitir({ oran, poz, karart, kare }) {
      let { p, u } = P.birik;
      gl.useProgram(p);
      gl.uniform1f(u("uOran"), bos ? 1 : oran);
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
      gl.uniform1f(u("uGuc"), 0.85);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = KAT - 1; i > 0; i--) {
        const k = zincir[i], h = zincir[i - 1];
        gl.uniform2f(u("uHedef"), h.w, h.h);
        gl.uniform2f(u("uAdimB"), 1 / k.w, 1 / k.h);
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
      gl.uniform1f(u("uPoz"), poz);
      gl.uniform1f(u("uKarart"), karart);
      gl.uniform1f(u("uKare"), kare % 61);
      hedef(null);
      ucgen();
    },
  };
}

// Kare süresine göre çözünürlük seçer. ilk: başlangıç kademesi.
export function hizAyari(ilk) {
  const KADEME = [0.35, 0.5, 0.65, 0.8, 1, 1.25, 1.5];
  const tavan = () => KADEME.findLastIndex((k) => k <= Math.max(1, devicePixelRatio));
  let kademe = ilk, sureler = [], bekle = 0, yasak = Infinity, yasakSure = 20000;
  return {
    get olcek() { return KADEME[kademe]; },
    get dusuk() { return kademe < 2; },
    olc(ms, simdi) {
      if (ms > 400) { sureler = []; return; }
      sureler.push(ms);
      if (sureler.length < 24) return;
      const orta = sureler.sort((p, q) => p - q)[12];
      sureler = [];
      if (orta > 24 && kademe > 0) {
        yasak = kademe;
        bekle = simdi + yasakSure;
        yasakSure *= 2;
        kademe -= orta > 45 && kademe > 1 ? 2 : 1;
      } else if (orta < 18.5 && kademe < tavan() && (kademe + 1 < yasak || simdi > bekle)) kademe++;
    },
  };
}
