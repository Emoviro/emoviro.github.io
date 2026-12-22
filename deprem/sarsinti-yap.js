// Sarsıntı haritaları: node deprem/sarsinti-yap.js <ara klasör>
// USGS ShakeMap'in tahmini şiddet (MMI) ızgaralarını indirir, haritada bulunan depremlerle eşler,
// sarsinti/dizin.json ile deprem başına bir sarsinti/<t>.gz yazar. Ara klasördeki dosyalar yeniden indirilmez.
// Vekil sunucu arkasında NODE_USE_ENV_PROXY=1 gerekir.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { secmeCoz } from "./arsiv.js";
import { bolgeBulucu } from "./bolge.js";
import { EN_AZ, izgaraOku } from "./izgara.js";
import { uzaklikKm } from "./veri.js";

const ara = process.argv[2];
const burada = new URL(".", import.meta.url).pathname;
const SORGU = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&";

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
const tampon = gunzipSync(readFileSync(`${burada}arsiv/secme.gz`));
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
    const { x, y, adim, v, iller, kutu, enCok } = izgaraOku(izgara, bolgeBul);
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
    cikti.push({ id: f.id, t, lat: +lat.toFixed(3), lon: +lon.toFixed(3), kutu: kutu.map((s) => +s.toFixed(2)), iller });
    // Satır sırası denetimi: en yüksek değer merkez üssünün yakınında olmalı
    const tepe = v.indexOf(v.reduce((p, q) => Math.max(p, q), 0));
    const uzak = uzaklikKm({ lat, lon }, { lon: x.start + (tepe % x.num) * adim[0], lat: y.start + Math.floor(tepe / x.num) * adim[1] });
    if (uzak > 60) console.log("tepe uzakta", f.id, mag, Math.round(uzak), "km");
}
writeFileSync(`${klasor}/dizin.json`, JSON.stringify(cikti.sort((a, b) => a.t - b.t)));
console.log(cikti.length, "deprem", Math.round(boy / 1e3), "kB");
