// Yükseklik karolarını yeniden üretir: node deprem/arazi-yap.js <ham klasör>
// AWS'deki açık "Terrain Tiles" setinin (terrarium) 8. düzeyini indirir, 7. ve 6. düzeyi ortalamayla üretir, arazi/ klasörüne yazar.
// Dosya: arazi/z-x-y.gz, 256x256, 10 metrelik adımlarla i16 (little-endian). Değer yerine soldan, üstten ve çaprazdan
// kestirimin farkı yazılır; önce bütün düşük baytlar, sonra yüksekler. Böylece çok daha iyi sıkışır.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync, inflateSync } from "node:zlib";

const ham = process.argv[2];
const N = 256;
const X = [144, 161];
const Y = [92, 103];
mkdirSync(ham, { recursive: true });

// 8 bitlik, taramasız RGB PNG
function pngCoz(b) {
    const parca = [];
    let en = 0;
    let kanal = 3;
    for (let i = 8; i < b.length;) {
        const n = b.readUInt32BE(i);
        const tur = b.toString("latin1", i + 4, i + 8);
        if (tur === "IHDR") { en = b.readUInt32BE(i + 8); kanal = b[i + 17] === 6 ? 4 : 3; }
        if (tur === "IDAT") parca.push(b.subarray(i + 8, i + 8 + n));
        i += n + 12;
    }
    const v = inflateSync(Buffer.concat(parca));
    const s = en * kanal;
    const o = new Uint8Array(s * en);
    for (let y = 0; y < en; y++) {
        const f = v[y * (s + 1)];
        for (let x = 0; x < s; x++) {
            const a = x >= kanal ? o[y * s + x - kanal] : 0;
            const u = y ? o[(y - 1) * s + x] : 0;
            const c = x >= kanal && y ? o[(y - 1) * s + x - kanal] : 0;
            const p = a + u - c;
            const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - u), Math.abs(p - c)];
            const ek = [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
            o[y * s + x] = v[y * (s + 1) + 1 + x] + ek;
        }
    }
    return Float32Array.from({ length: en * en }, (_, i) => o[i * kanal] * 256 + o[i * kanal + 1] + o[i * kanal + 2] / 256 - 32768);
}

const klasor = new URL("arazi/", import.meta.url);
rmSync(klasor, { recursive: true, force: true });
mkdirSync(klasor);
let boy = 0;
function yaz(ad, h) {
    // Karada en az 1 basamak kalır: kıyı ovaları deniz sayılmasın.
    const q = Int16Array.from(h, (m) => (m > 0 ? Math.max(1, Math.round(m / 10)) : Math.round(m / 40) * 4));
    const b = new Uint8Array(2 * N * N);
    for (let i = 0; i < q.length; i++) {
        const sol = i % N ? q[i - 1] : 0;
        const ust = i >= N ? q[i - N] : 0;
        const f = q[i] - (i % N && i >= N ? sol + ust - q[i - N - 1] : sol + ust);
        const z = (f << 1) ^ (f >> 31);
        b[i] = z & 255;
        b[N * N + i] = (z >> 8) & 255;
    }
    const g = gzipSync(b, { level: 9 });
    boy += g.length;
    writeFileSync(new URL(`${ad}.gz`, klasor), g);
}

let duzey = new Map();
const isler = [];
for (let x = X[0]; x <= X[1]; x++) for (let y = Y[0]; y <= Y[1]; y++) isler.push([x, y]);
await Promise.all(Array.from({ length: 12 }, async () => {
    for (let i; (i = isler.pop());) {
        const yol = `${ham}/8-${i[0]}-${i[1]}.png`;
        if (!existsSync(yol)) {
            const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/8/${i[0]}/${i[1]}.png`);
            if (!r.ok) throw new Error(`${yol}: ${r.status}`);
            writeFileSync(yol, Buffer.from(await r.arrayBuffer()));
        }
        duzey.set(i.join("-"), pngCoz(readFileSync(yol)));
    }
}));
for (let z = 8; z >= 6; z--) {
    for (const [ad, h] of duzey) yaz(`${z}-${ad}`, h);
    const ust = new Map();
    for (const [ad, h] of duzey) {
        const [x, y] = ad.split("-").map(Number);
        const u = `${x >> 1}-${y >> 1}`;
        if (!ust.has(u)) ust.set(u, new Float32Array(N * N));
        const o = ust.get(u);
        for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) {
            const k = j * N + i;
            o[((y & 1) * 128 + j / 2) * N + (x & 1) * 128 + i / 2] = (h[k] + h[k + 1] + h[k + N] + h[k + N + 1]) / 4;
        }
    }
    duzey = ust;
}
console.log(`${(boy / 1e6).toFixed(1)} MB`);
