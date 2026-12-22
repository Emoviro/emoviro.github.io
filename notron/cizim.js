import { SAHNE } from "./golge.js";
import { R, RS, ISIK_SILINDIRI } from "./fizik.js";
import { GURULTU } from "../ortak/golge.js";
import { glAc, programlar, doku, gurultuYap, hdrHatti, kayma } from "../ortak/gl.js";

export async function cizimKur(tuval) {
  const gl = glAc(tuval);
  const P = await programlar(gl, { gurultu: GURULTU, sahne: SAHNE });
  gl.bindVertexArray(gl.createVertexArray());
  const gurultu = gurultuYap(gl, P.gurultu), hat = hdrHatti(gl, P);
  const bagla = (i, t, hedef = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(hedef, t); };
  const bosDoku = (f) => {
    const t = doku(gl, gl.TEXTURE_2D, f, f, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return t;
  };
  const samanyolu = bosDoku(gl.LINEAR), yildiz = bosDoku(gl.NEAREST);
  gl.bindTexture(gl.TEXTURE_2D, samanyolu);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);

  function samanyoluYukle(resim) {
    bagla(0, samanyolu);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, resim);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  function yildizYukle(liste) {
    bagla(0, yildiz);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 96, 576, 0, gl.RGBA, gl.UNSIGNED_BYTE, liste);
  }

  let kare = 0, en = 1, boy = 1;
  // w, h: ışık izlemenin çözünürlüğü; tuvalden küçük olabilir
  function boyutla(w, h) { hat.boyutla((en = w), (boy = h)); }

  // d: { konum, kam, manyetik, gok, aci, zaman, alan, demet, adim, oran, hareket }
  function ciz(d) {
    kare = (kare + 1) % 4096;
    const { p, u } = P.sahne, kay = kayma(kare);
    gl.useProgram(p);
    gl.uniform2f(u("uBoyut"), en, boy);
    gl.uniform2f(u("uKayma"), ...kay);
    gl.uniform3f(u("uKonum"), ...d.konum);
    for (const [ad, v] of [["uKam", d.kam], ["uManyetik", d.manyetik], ["uGok", d.gok]]) gl.uniformMatrix3fv(u(ad), false, v);
    for (const [ad, v] of Object.entries({ uAci: d.aci, uR: R, uRs: RS, uSilindir: ISIK_SILINDIRI, uKare: kare % 64, uZaman: d.zaman, uAlan: d.alan, uDemet: d.demet })) gl.uniform1f(u(ad), v);
    gl.uniform1i(u("uAdim"), d.adim);
    bagla(0, gurultu, gl.TEXTURE_3D); bagla(1, samanyolu); bagla(2, yildiz);
    ["uGurultu", "uSamanyolu", "uYildiz"].forEach((ad, i) => gl.uniform1i(u(ad), i));
    hat.basla();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    hat.bitir({ oran: d.oran, hareket: d.hareket, kay, poz: 1.1, karart: 1, kare });
  }
  return { gl, ciz, boyutla, samanyoluYukle, yildizYukle };
}
