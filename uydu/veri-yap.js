// Katalog dosyasını (veri/katalog.gz) üretir.
//   node uydu/veri-yap.js <klasör>
// Klasörde GCAT dosyaları olmalı (planet4589.org/space/gcat/tsv/...):
//   satcat.tsv, psatcat.tsv, launch.tsv, orgs.tsv
// ve yörünge öğeleri için sunucu.gz: yayındaki /uydu/api yanıtı.
// Öğesi bulunmayan cisimler de yazılır; sunucu CelesTrak'tan aldığı öğeleri bunlara ekler.
import { readFileSync, writeFileSync } from "node:fs";
import { TUR, addan, coz, kodla, nesneler } from "./katalog.js";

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

const sunucu = new Map(nesneler(await coz(readFileSync(`${klasor}/sunucu.gz`))).map((o) => [o.no, o]));

const sayi = (s, bayrak) => Number(s) ? (bayrak === "?" ? "~" : "") + Number(s) : "";
// İstasyonlara bağlı modüller tek nokta olduğu için yalnızca ilk modülleri alınır.
const ISTASYON = new Set([25544, 48274, 20580]);
const kisalt = (ad) => ad.replace(/^\[(.*)\]$/, "$1");
const cisimler = [], atla = [], kurumAd = {}, ucus = {};
const ucusEkle = (f) => {
    ucus[f.Launch_Tag] = [f.LV_Type, f.Agency, f.Launch_Site, gun(f.Launch_Date)];
    kurumAd[f.Agency] = kisaAd(f.Agency);
};
// GCAT'e henüz girmemiş uyduların da kim tarafından atıldığı bilinsin.
for (const f of firlatma.values()) if (/^202[6-9]-\d/.test(f.Launch_Tag)) ucusEkle(f);

for (const o of oku("satcat.tsv")) {
    const no = Number(o.Satcat), p = yuk.get(o.JCAT);
    if (!no) continue;
    // O, OX: yörüngede; N: yörüngede ama uzun süredir izlenmiyor
    if (!["O", "OX", "N"].includes(o.Status) && !ISTASYON.has(no)) { if (sunucu.has(no) || !/^[RD]/.test(o.Status)) atla.push(no); continue; }
    let tur = { P: TUR.calisan, R: TUR.roket }[o.Type[0]] ?? TUR.enkaz, son = "";
    if (tur === TUR.calisan && p && p.TOp !== "*" && p.TDate !== "*") { tur = TUR.islevsiz; son = gun(p.TDate === "-" ? p.TOp : p.TDate); }
    const f = firlatma.get(o.Launch_Tag);
    if (f && !ucus[o.Launch_Tag]) ucusEkle(f);
    if (tur < 2) kurumAd[o.Owner] = kisaAd(o.Owner);
    cisimler.push({
        no, tur, ad: kisalt(o.Name), cospar: o.Piece, sahip: tur < 2 ? o.Owner : "", ulke: o.State, ucusNo: o.Launch_Tag, son,
        amac: (p?.Category || "").replace(/[/?*].*$/, ""), askeri: p?.Class.includes("D") ? "1" : "", program: tur < 2 && p?.Program !== "-" ? p?.Program || "" : "",
        ana: tur === TUR.enkaz && o.Parent.startsWith("S") ? String(Number(o.Parent.slice(1, 6)) || "") : "",
        sekil: o.Shape === "-" ? "" : o.Shape, bus: o.Bus === "-" ? "" : o.Bus,
        olcu: [sayi(o.Length, o.LFlag), sayi(o.Diameter, o.DFlag), sayi(o.Span, o.SpanFlag), sayi(o.Mass, o.MassFlag)].join("|"),
        og: sunucu.get(no)?.og || null
    });
}
const var_ = new Set(cisimler.map((c) => c.no).concat(atla));
for (const o of sunucu.values()) if (!var_.has(o.no)) cisimler.push({ ...o, ...(o.tur < 2 && addan(o.ad)) });
const zaman = cisimler.reduce((a, c) => c.og && c.og[0] < Date.now() ? Math.max(a, c.og[0]) : a, 0);
const gz = await kodla(cisimler, { zaman, kurumAd, ucus, atla });
writeFileSync(new URL("veri/katalog.gz", import.meta.url), new Uint8Array(gz));
const say = (t) => { const l = cisimler.filter((c) => c.tur === t); return `${l.length} (öğesi olan ${l.filter((c) => c.og).length})`; };
console.log(`çalışan ${say(0)}, işlevsiz ${say(1)}, roket ${say(2)}, enkaz ${say(3)}; ${(gz.byteLength / 1e6).toFixed(2)} MB`);
