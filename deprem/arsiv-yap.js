// Arşivi yeniden üretir: node deprem/arsiv-yap.js <ham klasör> [son gün]
// EMSC (1998'den beri, CC BY 4.0) ve USGS (1900'den beri, kamu malı) kataloglarını ham klasöre indirir, sonra arsiv/ dosyalarını yazar.
// İki katalogda da olan depremde EMSC kaydı kalır; USGS moment büyüklüğü (Mw) vermişse büyüklük ondan alınır,
// çünkü EMSC'nin eski kayıtları büyük depremleri küçük gösterir (17 Ağustos 1999 için 6,3).
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { SINIR, grupla, pencereMs, uzaklikKm } from "./veri.js";
import { BOS, BOY, BOYLAM, DERINLIK_YOK, ENLEM, SECME, SIFIR } from "./arsiv.js";
import { YURT_DISI, bolgeBulucu, ilNo } from "./bolge.js";

const [ham, sonGun = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)] = process.argv.slice(2);
const SON = Date.parse(`${sonGun}T00:00:00Z`);
const SINIR_KAYIT = 20000;
const utc = (t) => new Date(t).toISOString().slice(0, 19);
const ad = (t) => utc(t).replace(/\D/g, "").slice(0, 10);

async function indir(bas, son) {
    const yol = `${ham}/${ad(bas)}-${ad(son)}.txt`;
    if (existsSync(yol)) return;
    const q = new URLSearchParams({
        format: "text", limit: SINIR_KAYIT, orderby: "time-asc", starttime: utc(bas), endtime: utc(son),
        minlat: SINIR.guney, maxlat: SINIR.kuzey, minlon: SINIR.bati, maxlon: SINIR.dogu
    });
    const y = await fetch(`https://www.seismicportal.eu/fdsnws/event/1/query?${q}`);
    if (!y.ok) throw new Error(`EMSC ${y.status}: ${yol}`);
    const metin = await y.text();
    if (metin.trim().split("\n").length > SINIR_KAYIT) {
        const orta = Math.round((bas + son) / 2 / 3600e3) * 3600e3;
        await indir(bas, orta);
        await indir(orta, son);
    } else writeFileSync(yol, metin);
}

async function usgsIndir(bas, son, enAz) {
    const yol = `${ham}/usgs-${bas}.txt`;
    if (existsSync(yol)) return;
    const q = new URLSearchParams({
        format: "text", eventtype: "earthquake", limit: SINIR_KAYIT, orderby: "time-asc", starttime: bas, endtime: son, minmagnitude: enAz,
        minlatitude: SINIR.guney, maxlatitude: SINIR.kuzey, minlongitude: SINIR.bati, maxlongitude: SINIR.dogu
    });
    const y = await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?${q}`);
    if (!y.ok) throw new Error(`USGS ${y.status}: ${yol}`);
    writeFileSync(yol, await y.text());
}

mkdirSync(ham, { recursive: true });
if (!process.env.INDIRME) {
    for (let y = 1998; Date.UTC(y, 0, 1) < SON; y++) {
        for (const [a, b] of [[Date.UTC(y, 0, 1), Date.UTC(y, 6, 1)], [Date.UTC(y, 6, 1), Date.UTC(y + 1, 0, 1)]]) {
            if (a < SON) await indir(a, Math.min(b, SON));
        }
    }
    await usgsIndir("1900-01-01", "1990-01-01", 0);
    await usgsIndir("1990-01-01", "1998-01-01", 0);
    await usgsIndir("1998-01-01", "2005-01-01", 0);
    await usgsIndir("2005-01-01", sonGun, 5);
}

const harita = JSON.parse(readFileSync(new URL("harita.json", import.meta.url)));
const bolge = bolgeBulucu(harita);
const okunan = { emsc: new Map(), usgs: new Map() };
for (const d of readdirSync(ham).filter((x) => x.endsWith(".txt"))) {
    const usgs = d.startsWith("usgs");
    for (const satir of readFileSync(`${ham}/${d}`, "utf8").split("\n")) {
        const s = satir.split("|");
        if (satir[0] === "#" || s.length < 11) continue;
        const t = Date.parse(s[1].endsWith("Z") ? s[1] : `${s[1]}Z`);
        const [lat, lon, mag] = [s[2], s[3], s[10]].map(Number);
        if (![t, lat, lon].every(Number.isFinite) || !(mag > 0) || t >= SON) continue;
        if (lat < SINIR.guney || lat > SINIR.kuzey || lon < SINIR.bati || lon > SINIR.dogu) continue;
        const der = s[4] === "" ? DERINLIK_YOK : Math.min(254, Math.round(Math.abs(Number(s[4]))));
        okunan[usgs ? "usgs" : "emsc"].set(s[0], { t: Math.floor(t / 1000) * 1000, lat, lon, mag: Math.round(mag * 10) / 10, der, usgs, mw: /^mw/i.test(s[9]) });
    }
}
const zamanli = (m) => [...m.values()].sort((a, b) => a.t - b.t);
const emsc = zamanli(okunan.emsc);
const eklenen = [];
let ilk = 0;
for (const u of zamanli(okunan.usgs)) {
    while (ilk < emsc.length && emsc[ilk].t < u.t - 60e3) ilk++;
    let es = null;
    for (let i = ilk; i < emsc.length && emsc[i].t <= u.t + 60e3; i++) {
        const e = emsc[i];
        if (!e.usgs && uzaklikKm(e, u) <= 100 && (!es || Math.abs(e.mag - u.mag) < Math.abs(es.mag - u.mag))) es = e;
    }
    if (!es) eklenen.push(u);
    else if (u.mw) Object.assign(es, { mag: u.mag, usgs: true });
}
const hepsi = [...emsc, ...eklenen].sort((a, b) => a.t - b.t);
for (const d of hepsi) d.bolge = bolge(d.lon, d.lat);
const l = hepsi.filter((d) => d.bolge !== YURT_DISI);

const ana = grupla(l);
const artci = new Uint32Array(l.length);
for (const a of ana) if (a >= 0) artci[a]++;

const klasor = new URL("arsiv/", import.meta.url);
rmSync(klasor, { recursive: true, force: true });
mkdirSync(klasor);
// Yıllar Türkiye saatine göre ayrılır.
const yil = (t) => new Date(t + 3 * 3600e3).getUTCFullYear();
// Verilen sıralardaki depremleri arsiv.js'teki sütun düzeninde yazar.
function sutunla(siralar) {
    const n = siralar.length;
    const b = Buffer.alloc(n * BOY);
    siralar.forEach((i, k) => {
        const d = l[i];
        b.writeUInt32LE((d.t - SIFIR) / 1000, 4 * k);
        b.writeUInt32LE(ana[i] < 0 ? BOS : ana[i], 4 * n + 4 * k);
        b.writeUInt16LE(Math.round((d.lat - ENLEM.bas) * ENLEM.kat), 8 * n + 2 * k);
        b.writeUInt16LE(Math.round((d.lon - BOYLAM.bas) * BOYLAM.kat), 10 * n + 2 * k);
        b.writeUInt16LE(Math.min(65535, artci[i]), 12 * n + 2 * k);
        b.writeUInt8(Math.round(d.mag * 10), 14 * n + k);
        b.writeUInt8(d.der, 15 * n + k);
        b.writeUInt8(d.bolge, 16 * n + k);
        b.writeUInt8(d.usgs ? 1 : 0, 17 * n + k);
    });
    return b;
}
const yillar = [];
for (let i = 0; i < l.length;) {
    const y = yil(l[i].t);
    let j = i;
    while (j < l.length && yil(l[j].t) === y) j++;
    const n = j - i;
    const b = sutunla(Array.from({ length: n }, (_, k) => i + k));
    writeFileSync(new URL(`${y}.gz`, klasor), gzipSync(b, { level: 9 }));
    yillar.push({ yil: y, ilk: i, n });
    i = j;
}

// Artçıları sonraki yıla ya da arşivin sonrasına taşabilen ana depremler. Yıl dosyası açılmadan da bilinmeleri gerekir.
const sonArtci = new Map();
ana.forEach((a, i) => { if (a >= 0) sonArtci.set(a, i); });
const tasan = [];
l.forEach((d, i) => {
    if (ana[i] >= 0) return;
    const s = sonArtci.get(i);
    if ((s !== undefined && yil(l[s].t) !== yil(d.t)) || d.t + pencereMs(d.mag) > SON) {
        tasan.push([i, d.t, d.lat, d.lon, d.mag, d.der === DERINLIK_YOK ? null : d.der, d.bolge, artci[i], d.usgs ? 1 : 0]);
    }
});

const iller = harita.il.map(() => ({ n: 0, mag: 0, t: 0 }));
for (const d of l) {
    const o = iller[ilNo(d.bolge)];
    if (!o) continue;
    o.n++;
    if (d.mag > o.mag) { o.mag = d.mag; o.t = d.t; }
}
// Geçmiş özeti ve 4+ görünümler yıl dosyalarını indirmeden açılsın diye ayrıca yazılır.
const secme = l.flatMap((d, i) => (d.mag >= SECME ? [i] : []));
writeFileSync(new URL("secme.gz", klasor), gzipSync(Buffer.concat([Buffer.from(Uint32Array.from(secme).buffer), sutunla(secme)]), { level: 9 }));
writeFileSync(new URL("dizin.json", klasor), JSON.stringify({
    kaynak: "EMSC-CSEM, https://www.seismicportal.eu, CC BY 4.0; USGS, https://earthquake.usgs.gov", son: SON, yillar, tasan, iller
}));
console.log(`${l.length} deprem, ${hepsi.length - l.length} yurt dışı, ${yillar.length} yıl, ${tasan.length} taşan`);
