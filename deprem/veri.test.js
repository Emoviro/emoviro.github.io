// node deprem/veri.test.js
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { HIKAYELER } from "./hikaye.js";
import { kirp, yuzdelik } from "./derinlik.js";
import { readFileSync } from "node:fs";
import { BOS, SECME, secmeCoz, yilCoz } from "./arsiv.js";
import { ACIK, ACIK_DENIZ, YURT_DISI, bolgeBulucu, ilNo } from "./bolge.js";
import { afadKaydi, kandilliListesi, emscKaydi, eslestir, yerAdi, grupla, pencereKm, pencereMs } from "./veri.js";

const satir = (gun, saat, lon, lat, mag, yer, nitelik = "İlksel") =>
    `${gun.replaceAll("-", ".")} ${saat}  ${lat.toFixed(4)}   ${lon.toFixed(4)}        7.0      -.-  ${mag.toFixed(1)}  -.-   ${yer.padEnd(48)}  ${nitelik}`;
// Saatler Türkiye saatiyle yazılır; AFAD servisi UTC verir.
const tr = (kaynak, id, saat, lon, lat, mag, yer = "X (Y)") => {
    const [g, s] = saat.split(" ");
    if (kaynak === "afad") {
        const t = Date.parse(`${g}T${s}+03:00`);
        return afadKaydi({ eventID: id, location: yer, latitude: `${lat}`, longitude: `${lon}`, depth: "7", type: "ML", magnitude: `${mag}`, date: Number.isNaN(t) ? "bozuk" : new Date(t).toISOString().slice(0, 19) });
    }
    return { ...kandilliListesi(satir(g, s, lon, lat, mag, yer))[0], id: `kandilli:${id}` };
};
const em = (id, time, lon, lat, mag, auth = "EMSC") => emscKaydi({
    id, properties: { unid: id, time, lon, lat, depth: 7, mag, magtype: "ml", auth, evtype: "ke", flynn_region: "WESTERN TURKEY" }
});

// Saat dilimi: 12:45:07 TSİ = 09:45:07 UTC
const a = tr("afad", "a1", "2026-03-05 12:45:07", 28.54, 40.11, 3.4, "Balık Gölü - [03.80 km] Doğubayazıt (Ağrı)");
const k = tr("kandilli", "k1", "2026-03-05 12:45:09", 28.5, 40.15, 3.6);
const e = em("e1", "2026-03-05T09:45:07.0Z", 28.538, 40.115, 3.4, "AFAD");
assert.equal(a.t, e.t);

// Üç kaynak tek deprem olur, AFAD öndedir.
let g = eslestir([e, k, a]);
assert.equal(g.length, 1);
assert.deepEqual(g[0].kayitlar.map((o) => o.kaynak), ["afad", "kandilli", "emsc"]);

// Aynı kaynağın iki kaydı asla birleşmez; her biri kendi eşini bulur.
const a2 = tr("afad", "a2", "2026-03-05 12:45:27", 28.54, 40.11, 2.1);
const k2 = tr("kandilli", "k2", "2026-03-05 12:45:28", 28.55, 40.12, 2.2);
g = eslestir([a, a2, k, k2]);
assert.equal(g.length, 2);
assert.ok(g.every((d) => d.kayitlar.length === 2));
assert.ok(g.some((d) => d.kayitlar.map((o) => o.id).join() === "afad:a2,kandilli:k2"));

// Uzak ya da geç kayıt ayrı kalır.
assert.equal(eslestir([a, tr("kandilli", "k3", "2026-03-05 12:45:07", 30, 40.11, 3.4)]).length, 2);
assert.equal(eslestir([a, tr("kandilli", "k4", "2026-03-05 12:46:07", 28.54, 40.11, 3.4)]).length, 2);

// Bölge dışı, deprem olmayan ve bozuk kayıt atılır.
assert.equal(em("x", "2026-03-05T09:45:07Z", 10, 40, 3), null);
assert.equal(emscKaydi({ properties: { evtype: "qb", time: "2026-03-05T09:45:07Z", lon: 28, lat: 40, mag: 2 } }), null);
assert.equal(tr("afad", "b", "bozuk", 28, 40, 2), null);

assert.equal(a.yer, "Doğubayazıt (Ağrı)");
assert.equal(e.yer, "Türkiye'nin batısı");
assert.equal(yerAdi("kandilli", "CULHALAR-SIMAV (KUTAHYA)"), "Simav (Kütahya)");
assert.equal(yerAdi("kandilli", "KUSADASI KORFEZI (EGE DENIZI)"), "Kuşadası Körfezi (Ege Denizi)");
assert.equal(yerAdi("kandilli", "TURKIYE-IRAN SINIR BOLGESI"), "Türkiye-İran sınırı");
assert.equal(yerAdi("kandilli", "ALTINTEPE-(SANLIURFA)"), "Altintepe (Şanlıurfa)");

// Kandilli'nin çift yayımladığı deprem bir kez sayılır, düzeltilmiş kayıt kalır.
g = eslestir(kandilliListesi([
    "Tarih      Saat      Enlem(N)  Boylam(E) Derinlik(km)  MD   ML   Mw    Yer",
    "---------- --------  --------  -------   ----------    ------------    --------------",
    satir("2026-12-21", "15:40:34", 28.13, 39.13, 3.4, "GULTEPE-SINDIRGI (BALIKESIR)"),
    satir("2026-12-21", "15:40:34", 28.14, 39.13, 3.3, "GULTEPE-SINDIRGI (BALIKESIR)", "REVIZE01 (2026.12.21 15:50:00)")
].join("\r\n")));
assert.deepEqual(g.map((d) => [d.mag, d.yer, d.kayitlar[0].rev]), [[3.3, "Sindirgi (Balıkesir)", true]]);
// Mw varsa o kullanılır.
assert.deepEqual(kandilliListesi("2026.12.21 15:40:34  38.8985   43.8448        5.0      -.-  5.4  5.3   GULTEPE-MURADIYE (VAN)   İlksel").map((o) => [o.mag, o.tur, o.der, o.yer]), [[5.3, "Mw", 5, "Muradiye (Van)"]]);
// Yazım AFAD'dan alınır.
g = eslestir([tr("kandilli", "r3", "2026-12-21 15:40:34", 28.13, 39.13, 3.4, "GULTEPE-SINDIRGI (BALIKESIR)"), tr("afad", "s1", "2026-12-21 10:00:00", 28.1, 39.1, 2, "Sındırgı (Balıkesir)")]);
assert.ok(g.every((d) => d.yer === "Sındırgı (Balıkesir)"));
// Gardner-Knopoff pencereleri: 5,4 için yaklaşık 45 km ve 237 gün.
assert.equal(Math.round(pencereKm(5.4)), 45);
assert.equal(Math.round(pencereMs(5.4) / 864e5), 237);
const dep = (id, saat, lon, lat, mag) => ({ id, t: saat * 3600e3, lon, lat, mag });
const once = dep("once", 0, 43.8, 38.9, 3.5);
const ana = dep("ana", 1, 43.8, 38.9, 5.7);
const buyukArtci = dep("buyuk", 2, 43.9, 38.95, 5.4);
const artci = dep("artci", 3, 43.9, 38.95, 1.4);
const uzak = dep("uzak", 2, 28, 39, 2);
const komsu = dep("komsu", 3, 28, 39, 1);
// Büyük artçı kendi grubunu kurmaz; önceki ve uzak depremler gruba girmez. Küçük depremin de artçısı olabilir.
const dizi = [once, ana, buyukArtci, uzak, artci, komsu];
assert.deepEqual([...grupla(dizi)], [-1, -1, 1, -1, 1, 3]);

// İl sınırları
const bolge = bolgeBulucu(JSON.parse(readFileSync(new URL("harita.json", import.meta.url))));
const iller = JSON.parse(readFileSync(new URL("harita.json", import.meta.url))).il.map((u) => u.ad);
assert.equal(iller[bolge(32.85, 39.93)], "Ankara");
assert.equal(iller[bolge(43.8, 38.95)], "Van");
assert.equal(bolge(23.72, 37.98), YURT_DISI); // Atina
assert.equal(bolge(44.4, 33.3), YURT_DISI); // Bağdat
// 30 Ekim 2020 depremi Sisam ile İzmir arasında, denizdedir.
const izmir = bolge(26.79, 37.9);
assert.ok(izmir >= ACIK && iller[ilNo(izmir)] === "İzmir");
assert.equal(bolge(33, 43), ACIK_DENIZ);

// Arşiv
const dizin = JSON.parse(readFileSync(new URL("arsiv/dizin.json", import.meta.url)));
const oku = (y) => {
    const b = gunzipSync(readFileSync(new URL(`arsiv/${y}.gz`, import.meta.url)));
    return yilCoz(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), dizin.yillar.find((x) => x.yil === y).ilk);
};
const o2023 = oku(2023);
const izmit = oku(1999).reduce((x, d) => (d.mag > x.mag ? d : x));
assert.deepEqual([izmit.mag, izmit.usgs, iller[ilNo(izmit.bolge)]], [7.6, true, "Kocaeli"]); // EMSC'de 6,3
assert.equal(Math.max(...oku(1939).map((d) => d.mag)), 7.8); // Erzincan
const maras = o2023.reduce((x, d) => (d.mag > x.mag ? d : x));
assert.equal(new Date(maras.t).toISOString().slice(0, 13), "2023-02-06T01");
assert.ok(maras.artci > 4000 && o2023.filter((d) => d.anaNo === maras.no).length <= maras.artci);
assert.ok(dizin.tasan.some((d) => d[0] === maras.no));

// Seçme: 4 ve üzeri depremler, ana depremleriyle birlikte
const sb = gunzipSync(readFileSync(new URL("arsiv/secme.gz", import.meta.url)));
const secme = secmeCoz(sb.buffer.slice(sb.byteOffset, sb.byteOffset + sb.length));
const secmeNo = new Set(secme.map((d) => d.no));
assert.ok(secme.every((d) => d.mag >= SECME && (d.anaNo === BOS || secmeNo.has(d.anaNo))));
assert.deepEqual(secme.filter((d) => new Date(d.t + 3 * 3600e3).getUTCFullYear() === 2023), o2023.filter((d) => d.mag >= SECME));

// Anlatılarda adı geçen depremler arşivde ve anlatının kutusunda
for (const h of HIKAYELER) {
    const k = {
        say: () => 1,
        km: (a, b) => {
            for (const t of [a, b]) {
                const d = secme.find((x) => Math.abs(x.t - Date.parse(t)) < 2000);
                assert.ok(d && d.lon > h.kutu[0] && d.lon < h.kutu[2] && d.lat > h.kutu[1] && d.lat < h.kutu[3], `${h.id} ${t}`);
            }
            return 1;
        }
    };
    h.adimlar.forEach((a, i) => { a.yazi(k); assert.ok(!i || Date.parse(a.t) > Date.parse(h.adimlar[i - 1].t)); });
}

// Üç boyutlu görünüm: 2 birimlik karenin sağ yarısı kesilince 1 x 2 kalır
const yarim = kirp([-1, -1, 1, -1, 1, 1, -1, 1], (x) => -x);
assert.deepEqual([Math.max(...yarim.filter((_, i) => i % 2 === 0)), yarim.length], [0, 8]);
assert.deepEqual(kirp([1, 1, 2, 1, 2, 2], (x) => -x), []);
assert.equal(yuzdelik([5, 1, 9], 1), 9);
console.log("tamam");
