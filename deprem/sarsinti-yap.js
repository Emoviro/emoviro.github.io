// Sarsıntı haritaları: node deprem/sarsinti-yap.js <ara klasör>
// USGS ShakeMap'in tahmini şiddet (MMI) ızgaralarını indirir, haritada bulunan depremlerle eşler,
// sarsinti/dizin.json ile deprem başına bir sarsinti/<t>.gz yazar. Ara klasördeki dosyalar yeniden indirilmez.
// Vekil sunucu arkasında NODE_USE_ENV_PROXY=1 gerekir.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { secmeCoz } from "./arsiv.js";
import { bolgeBulucu } from "./bolge.js";
import { uzaklikKm } from "./veri.js";

const ara = process.argv[2];
const burada = new URL(".", import.meta.url).pathname;
const SORGU = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&";
const EN_AZ = 5; // Türkiye'de bu şiddete ulaşmayan depremin haritası alınmaz

const al = async (u) => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${u}: ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
};
async function sakla(ad, uret) {
    const yol = `${ara}/${ad}`;
    if (!existsSync(yol)) writeFileSync(yol, await uret());
    return JSON.parse(readFileSync(yol, "utf8"));
}

mkdirSync(ara, { recursive: true });
const liste = await sakla("liste.json", async () => JSON.stringify(JSON.parse(await al(`${SORGU}starttime=1900-01-01&minmagnitude=5.5&minlatitude=34.5&maxlatitude=43&minlongitude=24.5&maxlongitude=46&producttype=shakemap`)).features));
const dizin = JSON.parse(readFileSync(`${burada}arsiv/dizin.json`, "utf8"));
const tampon = readFileSync(`${burada}arsiv/secme.bin`);
const secme = secmeCoz(tampon.buffer.slice(tampon.byteOffset, tampon.byteOffset + tampon.byteLength));
const bolgeBul = bolgeBulucu(JSON.parse(readFileSync(`${burada}harita.json`, "utf8")));

const klasor = `${burada}sarsinti`;
mkdirSync(klasor, { recursive: true });
for (const f of readdirSync(klasor)) rmSync(`${klasor}/${f}`);
const cikti = [];
let boy = 0;
for (const f of liste) {
    const [lon, lat] = f.geometry.coordinates;
    const { time: t, mag } = f.properties;
    // Arşivden sonraki depremler tarayıcıda canlı kayıtla eşlenir.
    if (t < dizin.son && !secme.some((d) => Math.abs(d.t - t) < 20e3 && uzaklikKm(d, { lat, lon }) < 80)) continue;
    let izgara;
    try {
        izgara = await sakla(`${f.id}.cov`, async () => {
            const urunler = JSON.parse(await al(`${SORGU}eventid=${f.id}`)).properties.products.shakemap;
            const urun = urunler.reduce((a, b) => (b.preferredWeight > a.preferredWeight ? b : a));
            const dosya = urun.contents["download/coverage_mmi_low_res.covjson"];
            if (!dosya) throw new Error("ızgara yok");
            return al(dosya.url);
        });
    } catch (e) {
        console.log(f.id, mag, e.message);
        continue;
    }
    const { x, y } = izgara.domain.axes;
    const v = izgara.ranges.MMI.values;
    const adim = [(x.stop - x.start) / (x.num - 1), (y.stop - y.start) / (y.num - 1)];
    // İl içindeki en yüksek şiddet ve belirgin sarsılan alanın kutusu
    const iller = {};
    const kutu = [180, 90, -180, -90];
    const esik = v.some((m) => m >= 7) ? 6 : EN_AZ;
    let enCok = 0;
    for (let j = 0; j < y.num; j++) for (let i = 0; i < x.num; i++) {
        const m = v[j * x.num + i];
        if (!(m >= 3.5)) continue;
        const [b, e] = [x.start + i * adim[0], y.start + j * adim[1]];
        const bolge = bolgeBul(b, e);
        if (bolge < 81) {
            iller[bolge] = Math.max(iller[bolge] || 0, m);
            enCok = Math.max(enCok, m);
        }
        if (m >= esik) {
            kutu[0] = Math.min(kutu[0], b); kutu[1] = Math.min(kutu[1], e);
            kutu[2] = Math.max(kutu[2], b); kutu[3] = Math.max(kutu[3], e);
        }
    }
    if (enCok < EN_AZ) continue;
    // Başlık: batı, güney, doğu, kuzey (f32), sütun, satır (u16); ardından şiddet x20 (u8), güneyden kuzeye
    const b = Buffer.alloc(20 + v.length);
    [x.start, y.start, x.stop, y.stop].forEach((s, i) => b.writeFloatLE(s, 4 * i));
    b.writeUInt16LE(x.num, 16);
    b.writeUInt16LE(y.num, 18);
    v.forEach((m, i) => { b[20 + i] = Math.round((m || 0) * 20); });
    const gz = gzipSync(b, { level: 9 });
    boy += gz.length;
    writeFileSync(`${klasor}/${f.id}.gz`, gz);
    cikti.push({ id: f.id, t, lat: +lat.toFixed(3), lon: +lon.toFixed(3), kutu: kutu.map((s) => +s.toFixed(2)), iller: Object.fromEntries(Object.entries(iller).map(([k, m]) => [k, Math.round(m)])) });
    // Satır sırası denetimi: en yüksek değer merkez üssünün yakınında olmalı
    const tepe = v.indexOf(v.reduce((p, q) => Math.max(p, q), 0));
    const uzak = uzaklikKm({ lat, lon }, { lon: x.start + (tepe % x.num) * adim[0], lat: y.start + Math.floor(tepe / x.num) * adim[1] });
    if (uzak > 60) console.log("tepe uzakta", f.id, mag, Math.round(uzak), "km");
}
writeFileSync(`${klasor}/dizin.json`, JSON.stringify(cikti.sort((a, b) => a.t - b.t)));
console.log(cikti.length, "deprem", Math.round(boy / 1e3), "kB");
