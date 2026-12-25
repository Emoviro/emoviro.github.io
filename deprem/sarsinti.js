// Büyük depremlerin tahmini sarsıntı şiddeti (USGS ShakeMap). Dosyaları sarsinti-yap.js üretir.
import { uzaklikKm } from "./veri.js";
import { enlemi } from "./harita.js";
import { izgaraOku } from "./izgara.js";

// Şiddet (MMI) renkleri, 4'ten 10'a. Tek yönlü koyulaşır; depremlerin yaş ve büyüklük renklerinden ayrılır.
export const RENKLER = { 4: [255, 243, 199], 5: [254, 222, 140], 6: [253, 187, 88], 7: [247, 139, 61], 8: [226, 84, 46], 9: [178, 31, 43], 10: [112, 8, 36] };
const SAYDAM = { 4: 70, 5: 125, 6: 165, 7: 185, 8: 200, 9: 210, 10: 215 };
export const ROMA = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

const json = async (u) => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${u}: ${r.status}`);
    return r.json();
};
export const sarsintiDizini = () => json("sarsinti/dizin.json");
// Dizinden sonraki depremler: { id, t, lat, lon }. Sunucu USGS'den alır, ziyaretçinin tarayıcısı USGS'ye bağlanmaz.
export const yeniSarsintilar = async () => (await json("api?sarsinti")).features.map((f) => ({
    id: f.id, t: f.properties.time, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1]
}));

// Kurumlar aynı depremin zamanını ve yerini biraz farklı verir.
export const sarsintiBul = (l, d) => l.reduce((en, s) => {
    const fark = Math.abs(s.t - d.t);
    return fark < 20e3 && uzaklikKm(s, d) < 80 && (!en || fark < Math.abs(en.t - d.t)) ? s : en;
}, null);

async function izgarasi(s, bolgeBul) {
    if (!s.iller) {
        const { x, y, v, iller, kutu } = izgaraOku(await json(`api?sarsinti=${s.id}`), bolgeBul);
        Object.assign(s, { iller, kutu });
        return { bati: x.start, guney: y.start, dogu: x.stop, kuzey: y.stop, nx: x.num, ny: y.num, v: v.map((m) => (m || 0) * 20) };
    }
    const r = await fetch(`sarsinti/${s.id}.gz`);
    if (!r.ok) throw new Error(`${s.id}: ${r.status}`);
    const b = await new Response((await r.blob()).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const bas = new DataView(b);
    const [bati, guney, dogu, kuzey] = [0, 4, 8, 12].map((i) => bas.getFloat32(i, true));
    return { bati, guney, dogu, kuzey, nx: bas.getUint16(16, true), ny: bas.getUint16(18, true), v: new Uint8Array(b, 20) };
}

// Izgaranın karesi birkaç km'dir; komşularıyla hafifçe ortalanır ki alanların kenarı basamak basamak olmasın.
function yumusat(v, nx, ny) {
    const c = new Float32Array(v.length);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        let [t, a] = [0, 0];
        for (let y = Math.max(0, j - 1); y <= Math.min(ny - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(nx - 1, i + 1); x++) {
            const o = (x === i ? 2 : 1) * (y === j ? 2 : 1);
            t += o * v[y * nx + x];
            a += o;
        }
        c[j * nx + i] = t / a;
    }
    return c;
}

// Döner: { tuval, x, y, en, boy }. Satırlar haritanın Mercator düzlemine göre dizilir. Yeni depremde s'nin il şiddetlerini de doldurur.
export async function sarsintiAl(s, py, bolgeBul) {
    const { bati, guney, dogu, kuzey, nx, ny, v: ham } = await izgarasi(s, bolgeBul);
    const v = yumusat(ham, nx, ny);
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
            // İki şiddetin sınırında renk ince bir şeritte geçer, çizgi tırtıklı görünmez.
            const g = Math.min(1, (m - kat + 0.5) / 0.09);
            const [r1, r0] = [RENKLER[kat], RENKLER[Math.max(4, kat - 1)]];
            for (let n = 0; n < 3; n++) im.data[(j * en + i) * 4 + n] = r0[n] + (r1[n] - r0[n]) * g;
            const saydam = (SAYDAM[kat - 1] || 0) * (1 - g) + SAYDAM[kat] * g;
            // Izgara deprem sahasının ortasında kesilebilir; kenarı yumuşak biter.
            const kenar = Math.min(i, en - 1 - i, j, boy - 1 - j) / (en * 0.07);
            im.data[(j * en + i) * 4 + 3] = saydam * Math.min(1, kenar);
        }
    }
    c.putImageData(im, 0, 0);
    return { tuval, x: bati, y: ust, en: dogu - bati, boy: alt - ust };
}
