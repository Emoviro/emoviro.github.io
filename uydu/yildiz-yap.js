// veri/yildiz.bin dosyasını kurar: çıplak gözle görülen yıldızlar (Hipparcos, d3-celestial paketindeki stars.6.json).
//   node uydu/yildiz-yap.js <stars.6.json>
// Yıldız başına 8 bayt: yön (3 x int16), kadir (0,05 adım, -2'den başlar), renk (B-V, 0,01 adım, -0,4'ten başlar).
import { readFileSync, writeFileSync } from "node:fs";

const SINIR = 5.6, RAD = Math.PI / 180;
const l = JSON.parse(readFileSync(process.argv[2])).features
    .map((f) => ({ m: f.properties.mag, bv: Number(f.properties.bv) || 0, k: f.geometry.coordinates }))
    .filter((y) => y.m <= SINIR).sort((a, b) => a.m - b.m);
const g = new DataView(new ArrayBuffer(l.length * 8));
l.forEach(({ m, bv, k: [boy, en] }, i) => {
    const d = [Math.cos(en * RAD) * Math.cos(boy * RAD), Math.cos(en * RAD) * Math.sin(boy * RAD), Math.sin(en * RAD)];
    d.forEach((x, j) => g.setInt16(i * 8 + j * 2, Math.round(x * 32767), true));
    g.setUint8(i * 8 + 6, Math.round((m + 2) / 0.05));
    g.setUint8(i * 8 + 7, Math.max(0, Math.min(255, Math.round((bv + 0.4) / 0.01))));
});
writeFileSync(new URL("veri/yildiz.bin", import.meta.url), Buffer.from(g.buffer));
console.log(l.length, "yıldız");
