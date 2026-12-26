// node notron/fizik.test.js
import assert from "node:assert/strict";
import { R, RS, siyirmaAcisi, gorunenOran, izle } from "./fizik.js";

const yakin = (a, b, t, ad) => assert.ok(Math.abs(a - b) <= t, `${ad}: ${a}, beklenen ${b}`);

yakin(siyirmaAcisi(R, 0), Math.PI / 2, 1e-3, "düz uzayda yarım küre görünür");
// Beloborodov (2002) yaklaşımı: 1 - cos a = (1 - cos psi)(1 - rs/R)
yakin(gorunenOran(), 1 / (2 * (1 - RS / R)), 0.03, "görünen yüz");

// Yüzeyden teğet çıkan ışın, izlenince aynı açıyı vermeli
const { v } = izle([R, 0], [0, 1], (x) => Math.hypot(...x) > 1e5, 0.01);
yakin(Math.atan2(v[1], v[0]), siyirmaAcisi(), 0.02, "teğet ışın");

// Uzaktan geçen ışının sapması 2 rs / b
const b = 3000, u = izle([-1e6, b], [1, 0], (x) => x[0] > 1e6, 0.01).v;
yakin(-Math.atan2(u[1], u[0]) / ((2 * RS) / b), 1, 0.02, "zayıf alan");

console.log("tamam");
