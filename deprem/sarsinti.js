// Büyük depremlerin tahmini sarsıntı şiddeti (USGS ShakeMap). Dosyaları sarsinti-yap.js üretir.
import { uzaklikKm } from "./veri.js";
import { enlemi } from "./harita.js";

// Şiddet (MMI) renkleri, 4'ten 10'a. Tek yönlü koyulaşır; depremlerin yaş ve büyüklük renklerinden ayrılır.
export const RENKLER = { 4: [255, 243, 199], 5: [254, 222, 140], 6: [253, 187, 88], 7: [247, 139, 61], 8: [226, 84, 46], 9: [178, 31, 43], 10: [112, 8, 36] };
const SAYDAM = { 4: 70, 5: 125, 6: 165, 7: 185, 8: 200, 9: 210, 10: 215 };
export const ROMA = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

let dizin = null;
export const sarsintiDizini = () => (dizin ||= fetch("sarsinti/dizin.json").then((r) => {
    if (!r.ok) throw new Error(`sarsinti: ${r.status}`);
    return r.json();
}).catch((e) => { dizin = null; throw e; }));

// Kurumlar aynı depremin zamanını ve yerini biraz farklı verir.
export const sarsintiBul = (l, d) => l.reduce((en, s) => {
    const fark = Math.abs(s.t - d.t);
    return fark < 20e3 && uzaklikKm(s, d) < 80 && (!en || fark < Math.abs(en.t - d.t)) ? s : en;
}, null);

// Döner: { tuval, kutu: [batı, güney, doğu, kuzey] }. Satırlar haritanın Mercator düzlemine göre dizilir.
export async function sarsintiAl(s, py) {
    const r = await fetch(`sarsinti/${s.id}.gz`);
    if (!r.ok) throw new Error(`${s.id}: ${r.status}`);
    const b = await new Response((await r.blob()).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const bas = new DataView(b);
    const [bati, guney, dogu, kuzey] = [0, 4, 8, 12].map((i) => bas.getFloat32(i, true));
    const [nx, ny] = [bas.getUint16(16, true), bas.getUint16(18, true)];
    const v = new Uint8Array(b, 20);
    const en = Math.min(900, nx * 4);
    const [ust, alt] = [py(kuzey), py(guney)];
    const boy = Math.round((en * (alt - ust)) / (dogu - bati));
    const tuval = Object.assign(document.createElement("canvas"), { width: en, height: boy });
    const c = tuval.getContext("2d");
    const im = c.createImageData(en, boy);
    for (let j = 0; j < boy; j++) {
        const y = Math.max(0, Math.min(ny - 1.001, ((enlemi(ust + ((j + 0.5) / boy) * (alt - ust)) - guney) / (kuzey - guney)) * (ny - 1)));
        const y0 = Math.floor(y);
        const fy = y - y0;
        for (let i = 0; i < en; i++) {
            const x = Math.min(nx - 1.001, (i / (en - 1)) * (nx - 1));
            const x0 = Math.floor(x);
            const fx = x - x0;
            const o = y0 * nx + x0;
            const m = ((v[o] * (1 - fx) + v[o + 1] * fx) * (1 - fy) + (v[o + nx] * (1 - fx) + v[o + nx + 1] * fx) * fy) / 20;
            const kat = Math.min(10, Math.round(m));
            if (kat < 4) continue;
            im.data.set(RENKLER[kat], (j * en + i) * 4);
            // Izgara deprem sahasının ortasında kesilebilir; kenarı yumuşak biter.
            const kenar = Math.min(i, en - 1 - i, j, boy - 1 - j) / (en * 0.07);
            im.data[(j * en + i) * 4 + 3] = SAYDAM[kat] * Math.min(1, kenar);
        }
    }
    c.putImageData(im, 0, 0);
    return { tuval, x: bati, y: ust, en: dogu - bati, boy: alt - ust };
}
