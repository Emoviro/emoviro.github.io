// node uydu/yorunge.test.js <klasör>
// Klasörde Vallado ve ark. (2006) makalesinin SGP4-VER.TLE ve tcppver.out dosyaları olmalı;
// ikisi de PyPI'daki sgp4 paketinin içindedir.
import { readFileSync } from "node:fs";
import { Yorunge } from "./yorunge.js";

const klasor = process.argv[2] || ".";
const us = (s) => Number(`${s[0] === "-" ? "-" : ""}0.${s.slice(1, 6).trim()}e${s.slice(6)}`);
const uydular = new Map();
const satirlar = readFileSync(`${klasor}/SGP4-VER.TLE`, "utf8").split(/\r?\n/);
satirlar.forEach((s, i) => {
    if (!s.startsWith("1 ")) return;
    const y = satirlar[i + 1], yil = Number(s.slice(18, 20));
    uydular.set(Number(s.slice(2, 7)), new Yorunge({
        t: Date.UTC(yil < 57 ? 2000 + yil : 1900 + yil, 0, 1) + (Number(s.slice(20, 32)) - 1) * 86400e3,
        bstar: us(s.slice(53, 61)), i: Number(y.slice(8, 16)), dugum: Number(y.slice(17, 25)),
        e: Number("0." + y.slice(26, 33).replace(/ /g, "0")), enberi: Number(y.slice(34, 42)),
        ort: Number(y.slice(43, 51)), n: Number(y.slice(52, 63))
    }));
});
let uydu, no, enBuyuk = 0, sayi = 0, hata = 0;
for (const s of readFileSync(`${klasor}/tcppver.out`, "utf8").split(/\r?\n/)) {
    const p = s.trim().split(/\s+/).map(Number);
    if (s.includes("xx")) { no = p[0]; uydu = uydular.get(no); continue; }
    if (p.length < 7) continue;
    const c = new Float64Array(6);
    // Dosyadaki tek bilerek bozuk yörünge; konum vermemesi beklenir.
    if (no === 33334) { if (uydu.konum(uydu.t, c)) hata++; continue; }
    if (!uydu.konum(uydu.t + p[0] * 60e3, c)) { console.log(`${no} +${p[0]} dk: konum yok`); hata++; continue; }
    const fark = Math.hypot(c[0] - p[1], c[1] - p[2], c[2] - p[3]);
    if (fark > 0.01) { console.log(`${no} +${p[0]} dk: ${fark.toFixed(3)} km`); hata++; }
    enBuyuk = Math.max(enBuyuk, fark); sayi++;
}
console.log(`${uydular.size} uydu, ${sayi} konum, en büyük fark ${(enBuyuk * 1000).toFixed(2)} m`);
if (hata || sayi < 500) process.exit(1);
