// Web Worker: bütün cisimlerin konumunu ana sayfayı bekletmeden hesaplar.
import { YARICAP, Yorunge } from "./yorunge.js";

let liste = [];
onmessage = ({ data }) => {
    if (data.og) {
        const o = data.og;
        liste = [];
        for (let k = 0; k < o.length; k += 8) {
            liste.push(new Yorunge({ t: o[k], n: o[k + 1], e: o[k + 2], i: o[k + 3], dugum: o[k + 4], enberi: o[k + 5], ort: o[k + 6], bstar: o[k + 7] }));
        }
        return;
    }
    // Her cisim için konum ve hız, Dünya yarıçapı cinsinden. Konumu bilinmeyen cisim merkezde kalır ve görünmez.
    const c = data.tampon || new Float32Array(liste.length * 6);
    const g = new Float64Array(6);
    for (let k = 0; k < liste.length; k++) {
        const var_ = liste[k].konum(data.t, g);
        for (let j = 0; j < 6; j++) c[k * 6 + j] = var_ ? g[j] / YARICAP : 0;
    }
    postMessage({ t: data.t, c }, [c.buffer]);
};
