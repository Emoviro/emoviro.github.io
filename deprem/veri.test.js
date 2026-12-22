// node deprem/veri.test.js
import assert from "node:assert/strict";
import { turkiyeKaydi, emscKaydi, eslestir, yerAdi } from "./veri.js";

const tr = (provider, id, saat, lon, lat, mag, title = "X (Y)") => turkiyeKaydi({
    earthquake_id: id, provider, title, mag, depth: 7, date_time: saat,
    geojson: { type: "Point", coordinates: [lon, lat] }
});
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
assert.equal(yerAdi("kandilli", "CULHALAR-SIMAV (KUTAHYA)", "Kütahya"), "Simav (Kütahya)");
assert.equal(yerAdi("kandilli", "KUSADASI KORFEZI (EGE DENIZI)", "Ege Denizi"), "Kuşadası Körfezi (Ege Denizi)");
assert.equal(yerAdi("kandilli", "TURKIYE-IRAN SINIR BOLGESI", "Van"), "Türkiye-İran sınırı");
assert.equal(yerAdi("kandilli", "ALTINTEPE-(SANLIURFA)", "Şanlıurfa"), "Altintepe (Şanlıurfa)");

// Kandilli'nin çift yayımladığı deprem bir kez sayılır, düzeltilmiş kayıt kalır.
const ham = (id, mag, rev) => turkiyeKaydi({
    earthquake_id: id, provider: "kandilli", title: "GULTEPE-SINDIRGI (BALIKESIR)", mag, depth: 5, rev,
    date_time: "2026-12-21 15:40:34", geojson: { type: "Point", coordinates: [28.13, 39.13] },
    location_properties: { epiCenter: { name: "Balıkesir" } }
});
g = eslestir([ham("r1", 3.4, null), ham("r2", 3.3, "REVIZE01")]);
assert.deepEqual(g.map((d) => d.id), ["kandilli:r2"]);
// Yazım AFAD'dan alınır.
g = eslestir([ham("r3", 3.4, null), tr("afad", "s1", "2026-12-21 10:00:00", 28.1, 39.1, 2, "Sındırgı (Balıkesir)")]);
assert.ok(g.every((d) => d.yer === "Sındırgı (Balıkesir)"));
console.log("tamam");
