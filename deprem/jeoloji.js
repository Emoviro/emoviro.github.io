// Yüzey jeolojisi (BGR, IGME5000) ve yer kabuğu katmanları (CRUST1.0). Dosyaları jeoloji-yap.py üretir.
// Kayaç grubu: 1 gevşek tortul, 2 kırıntılı, 3 karbonat, 4 volkanik, 5 granit türü, 6 ofiyolit türü, 7 metamorfik, 8 ayrılmamış
const RENK = [[120, 118, 110], [204, 180, 128], [160, 126, 88], [200, 195, 176], [124, 78, 74], [188, 158, 148], [84, 118, 92], [126, 134, 152], [176, 154, 118]];
const N = 256;
const KN = 32;

let soz;
export function jeolojiAl() {
    soz ||= (async () => {
        const [v, b] = await Promise.all([
            fetch("jeoloji.json").then((r) => r.json()),
            fetch("jeoloji.gz").then((r) => r.blob()).then((b) => new Response(b.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())
        ]);
        return { ...v, no: new Uint8Array(b) };
    })().catch((e) => { soz = null; throw e; });
    return soz;
}

// Düzlemdeki (harita.js) bir noktanın birimi: [grup, yaş, ad]
export function birimi({ yuzey: y, no }, px, py) {
    const i = Math.min(y.w - 1, Math.max(0, Math.floor((px - y.x0) / y.adim)));
    const j = Math.min(y.h - 1, Math.max(0, Math.floor((py - y.y0) / y.adim)));
    const k = j * y.w + i;
    return y.birimler[no[k] | (no[y.w * y.h + k] << 8)];
}

// Kabuk katmanlarının tabanları [tortul, üst, orta, alt], km; bir derecelik gözlerin arasında doğrusal
export function tabanlar({ kabuk: k }, lon, lat) {
    const tut = (v, n) => Math.min(n - 1.001, Math.max(0, v));
    const [x, y] = [tut(lon - k.lon, k.w), tut(k.lat - lat, k.h)];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [f, g] = [x - i, y - j];
    return [0, 1, 2, 3].map((n) => (k.taban[j][i][n] * (1 - f) + k.taban[j][i + 1][n] * f) * (1 - g) + (k.taban[j + 1][i][n] * (1 - f) + k.taban[j + 1][i + 1][n] * f) * g);
}

// Bir kenarı 2r derece olan bloğun dokuları; enlem(y): düzlemden enleme
export function blokJeolojisi(v, x, y, r, enlem) {
    const renk = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const [grup, yas] = birimi(v, x - r + ((i + 0.5) * 2 * r) / N, y - r + ((j + 0.5) * 2 * r) / N);
        const koyu = 1 - 0.22 * Math.min(1, yas / 400); // yaşlı kayaç biraz daha koyu
        renk.set([...RENK[grup].map((c) => c * koyu), grup * 255 / 8], (j * N + i) * 4);
    }
    const taban = new Float32Array(KN * KN * 4);
    for (let j = 0; j < KN; j++) for (let i = 0; i < KN; i++) taban.set(tabanlar(v, x - r + (i * 2 * r) / (KN - 1), enlem(y - r + (j * 2 * r) / (KN - 1))), (j * KN + i) * 4);
    return { n: N, renk, kn: KN, taban };
}
