// Katalog dosyasını (veri/katalog.gz) üretir.
//   node uydu/veri-yap.js <klasör>
// Klasörde GCAT dosyaları olmalı (planet4589.org/space/gcat/tsv/...):
//   satcat.tsv, psatcat.tsv, launch.tsv, orgs.tsv
// ve yörünge öğeleri: tle/*.json (tle.ivanstanojevic.me/api/tle sayfaları),
//   satnogs.json (db.satnogs.org/api/tle) ve *.csv (CelesTrak GP); hangisi varsa.
// Öğesi bulunmayan cisimler de yazılır; sunucu CelesTrak'tan aldığı öğeleri bunlara ekler.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { TUR, csv, kodla, ogeler } from "./katalog.js";

const klasor = process.argv[2];
const oku = (f) => {
    const [bas, ...l] = readFileSync(`${klasor}/${f}`, "utf8").split("\n");
    const alan = bas.slice(1).split("\t");
    return l.filter((s) => s && s[0] !== "#").map((s) => {
        const d = s.split("\t");
        return Object.fromEntries(alan.map((a, i) => [a, (d[i] || "").trim()]));
    });
};
const harita = (l, a) => new Map(l.map((o) => [o[a], o]));

// "1998 Nov 20" -> "1998-11-20", "1988?" -> "1988?"
const AY = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
const gun = (s) => {
    const m = /^(\d{4})(?: (\w{3})(?: +(\d+))?)?/.exec(s);
    return m ? [m[1], AY[m[2]], m[3]?.padStart(2, "0")].filter(Boolean).join("-") + (s.includes("?") ? "?" : "") : "";
};

const kurumlar = harita(oku("orgs.tsv"), "Code"), firlatma = harita(oku("launch.tsv"), "Launch_Tag"), yuk = harita(oku("psatcat.tsv"), "JCAT");
const kisaAd = (kod) => kod.split("/").map((k) => {
    const o = kurumlar.get(k);
    return !o ? k : o.ShortEName && o.ShortEName !== "-" ? o.ShortEName : o.ShortName;
}).join(" / ");

const simdi = Date.now(), ESKI = 30 * 86400e3;
const oge = new Map();
// Bazı öğeler planlanan manevralar için ileri tarihlidir; başka öğe yoksa en yakını kullanılır.
const uzak = (l) => Math.abs(simdi - l[0]);
const ekle = (no, l) => { if (l && !(oge.has(no) && uzak(oge.get(no)) < uzak(l))) oge.set(no, l); };
const us = (s) => Number(`${s[0] === "-" ? "-" : ""}0.${s.slice(1, 6).trim()}e${s.slice(6)}`);
const tle = (no, a, b) => {
    const yil = Number(a.slice(18, 20));
    ekle(no, [Date.UTC(yil < 57 ? 2000 + yil : 1900 + yil, 0, 1) + (Number(a.slice(20, 32)) - 1) * 86400e3, Number(b.slice(52, 63)),
        Number("0." + b.slice(26, 33)), Number(b.slice(8, 16)), Number(b.slice(17, 25)), Number(b.slice(34, 42)), Number(b.slice(43, 51)), us(a.slice(53, 61))]);
};
if (existsSync(`${klasor}/tle`)) for (const f of readdirSync(`${klasor}/tle`)) {
    for (const o of JSON.parse(readFileSync(`${klasor}/tle/${f}`, "utf8")).member) tle(o.satelliteId, o.line1, o.line2);
}
if (existsSync(`${klasor}/satnogs.json`)) for (const o of JSON.parse(readFileSync(`${klasor}/satnogs.json`, "utf8"))) tle(o.norad_cat_id, o.tle1, o.tle2);
for (const f of readdirSync(klasor).filter((f) => f.endsWith(".csv"))) {
    for (const o of csv(readFileSync(`${klasor}/${f}`, "utf8"))) if (o.EPOCH) ekle(Number(o.NORAD_CAT_ID), ogeler(o));
}
const gecerli = (l) => l && uzak(l) < ESKI;

// İstasyonlara bağlı modüller tek nokta olduğu için yalnızca ilk modülleri alınır.
const ISTASYON = new Set([25544, 48274, 20580]);
const kisalt = (ad) => ad.replace(/^\[(.*)\]$/, "$1");
const cisimler = [], kurumAd = {}, ucus = {};
for (const o of oku("satcat.tsv")) {
    const no = Number(o.Satcat), p = yuk.get(o.JCAT);
    if (!no || (!["O", "OX"].includes(o.Status) && !ISTASYON.has(no))) continue;
    let tur = { P: TUR.calisan, R: TUR.roket }[o.Type[0]] ?? TUR.enkaz, son = "";
    if (tur === TUR.calisan && p && p.TOp !== "*" && p.TDate !== "*") { tur = TUR.islevsiz; son = gun(p.TDate === "-" ? p.TOp : p.TDate); }
    const f = firlatma.get(o.Launch_Tag);
    if (f && !ucus[o.Launch_Tag]) {
        ucus[o.Launch_Tag] = [f.LV_Type, f.Agency, f.Launch_Site, gun(f.Launch_Date)];
        kurumAd[f.Agency] = kisaAd(f.Agency);
    }
    if (tur < 2) kurumAd[o.Owner] = kisaAd(o.Owner);
    const oz = oge.get(no);
    cisimler.push({
        no, tur, ad: kisalt(o.Name), cospar: o.Piece, sahip: tur < 2 ? o.Owner : "", ulke: o.State, ucusNo: o.Launch_Tag, son,
        amac: (p?.Category || "").replace(/[/?*].*$/, ""), askeri: p?.Class.includes("D") ? "1" : "", program: tur < 2 && p?.Program !== "-" ? p?.Program || "" : "",
        ana: tur === TUR.enkaz && o.Parent.startsWith("S") ? String(Number(o.Parent.slice(1, 6)) || "") : "",
        og: gecerli(oz) ? oz : null
    });
}
const zaman = cisimler.reduce((a, c) => c.og && c.og[0] < simdi ? Math.max(a, c.og[0]) : a, 0);
const gz = await kodla(cisimler, { zaman, kurumAd, ucus });
writeFileSync(new URL("veri/katalog.gz", import.meta.url), new Uint8Array(gz));
const say = (t) => { const l = cisimler.filter((c) => c.tur === t); return `${l.length} (öğesi olan ${l.filter((c) => c.og).length})`; };
console.log(`çalışan ${say(0)}, işlevsiz ${say(1)}, roket ${say(2)}, enkaz ${say(3)}; ${(gz.byteLength / 1e6).toFixed(2)} MB`);
