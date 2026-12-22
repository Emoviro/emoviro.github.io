// node evren/konum.test.js
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AB, PC, IY, MPC, gezegen, ay, eksenler, ekvatordan, birim, boy, topla, nokta, yildizKonumu, galaksiKonumu, ucus, uzunluk } from "./konum.js";

const yakin = (a, b, h, ad) => assert.ok(Math.abs(a - b) <= h, `${ad}: ${a}, beklenen ${b}`);
const RAD = Math.PI / 180;
const gok = (ra, dec) => ekvatordan([Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)]);
const aci = (u, v) => Math.acos(nokta(birim(u), birim(v))) / RAD;

// 2020-12-21 18:20 UTC: Jüpiter ile Satürn'ün büyük kavuşumu, aralarında yaklaşık 0,1°
{
  const t = Date.UTC(2020, 11, 21, 18, 20), d = gezegen("dunya", t);
  yakin(aci(topla(gezegen("jupiter", t), d, -1), topla(gezegen("saturn", t), d, -1)), 0.1, 0.08, "büyük kavuşum");
}
// 2024-04-08 18:18 UTC: tam Güneş tutulması. Ay ile Güneş aynı yönde.
{
  const t = Date.UTC(2024, 3, 8, 18, 18);
  yakin(aci(ay(t), topla([0, 0, 0], gezegen("dunya", t), -1)), 0, 0.45, "2024 tutulması");
  yakin(boy(gezegen("dunya", t)) / AB, 1.0014, 0.001, "Güneş'e uzaklık");
}
// Ekinoksta Greenwich öğlesi: başlangıç meridyeni Güneş'e bakar
{
  const t = Date.UTC(2024, 2, 20, 12, 7), g = birim(topla([0, 0, 0], gezegen("dunya", t), -1));
  yakin(aci(eksenler("dunya", t)[0], g), 0, 1, "Greenwich öğlesi");
}
// Veri dosyaları: bilinen gökcisimleri yerinde mi?
const oku = (ad) => readFileSync(new URL(`veri/${ad}`, import.meta.url));
const ad = JSON.parse(oku("adlar.json")), y = oku("yildiz1.bin"), g = oku("galaksi.bin");
const sirius = yildizKonumu(y, ad.yildiz[32349]);
yakin(boy(sirius) / IY, 8.6, 0.05, "Sirius uzaklığı");
yakin(aci(sirius, gok(101.287, -16.716)), 0, 0.01, "Sirius yönü");
yakin(boy(galaksiKonumu(g, ad.galaksi.M31)) / MPC, 0.778, 0.01, "Andromeda uzaklığı");
yakin(aci(galaksiKonumu(g, ad.galaksi.M87), gok(187.706, 12.391)), 0, 0.01, "M87 yönü");
// Uçuş: uçlar tam tutmalı, Dünya'dan M87'ye bile
for (const [w0, w1, u1] of [[1e7, 1e15, 16 * MPC], [1e27, 1e7, 1e11], [1e10, 1e8, 4e8], [1e12, 1e12, 10 * PC]]) {
  const { S, git } = ucus(w0, w1, u1), [u, w] = git(S);
  yakin(git(0)[0], 0, 1e-12, "uçuş başı"); yakin(git(0)[1] / w0, 1, 1e-6, "uçuş başı genişlik");
  yakin((u - 1) * u1 / w1, 0, 1e-3, "uçuş sonu"); yakin(w / w1, 1, 1e-6, "uçuş sonu genişlik");
}
assert.equal(uzunluk(3.844e8), "384 bin km");
console.log("tamam");
