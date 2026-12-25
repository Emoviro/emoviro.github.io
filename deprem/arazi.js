// Yükseklik karoları (arazi/z-x-y.gz). Dosyaları ve biçimi arazi-yap.js üretir.
// Düzlem: harita.js'teki Mercator düzlemi (derece; y güneye artar).
export const N = 256;

// Kestirim farklarından yüksekliğe (km)
export function karoCoz(b) {
    const q = new Int16Array(N * N);
    for (let i = 0; i < q.length; i++) {
        const z = b[i] | (b[N * N + i] << 8);
        const f = (z >>> 1) ^ -(z & 1);
        const sol = i % N ? q[i - 1] : 0;
        const ust = i >= N ? q[i - N] : 0;
        q[i] = f + (i % N && i >= N ? sol + ust - q[i - N - 1] : sol + ust);
    }
    return Float32Array.from(q, (v) => v / 100);
}

const karolar = new Map();
export function karo(ad) {
    if (!karolar.has(ad)) {
        karolar.set(ad, (async () => {
            const y = await fetch(`arazi/${ad}.gz`);
            if (y.status === 404) return null;
            if (!y.ok) throw new Error(`${ad}: ${y.status}`);
            const b = await y.blob();
            const akis = b.stream().pipeThrough(new DecompressionStream("gzip"));
            return karoCoz(new Uint8Array(await new Response(akis).arrayBuffer()));
        })().catch((e) => { karolar.delete(ad); throw e; }));
    }
    return karolar.get(ad);
}

// Verilen dikdörtgenin yükseklikleri, bir kenarı enCok örneği geçmeyecek en ayrıntılı düzeyden.
// Döner: { v (km), w, h, x0, y0, adim }: i. sütunun düzlemdeki yeri x0 + (i + 0,5) * adim
export async function yukseklik(x0, y0, x1, y1, enCok) {
    let z = 8;
    while (z > 6 && ((x1 - x0) / 360) * N * 2 ** z > enCok) z--;
    const boy = N * 2 ** z;
    const p = (v) => ((v + 180) / 360) * boy;
    const [i0, j0, i1, j1] = [Math.floor(p(x0)) - 1, Math.floor(p(y0)) - 1, Math.ceil(p(x1)) + 1, Math.ceil(p(y1)) + 1];
    const [w, h] = [i1 - i0, j1 - j0];
    const v = new Float32Array(w * h);
    const isler = [];
    for (let X = Math.floor(i0 / N); X * N < i1; X++) for (let Y = Math.floor(j0 / N); Y * N < j1; Y++) {
        isler.push(karo(`${z}-${X}-${Y}`).then((k) => {
            if (!k) return;
            const a = Math.max(i0, X * N);
            const b = Math.min(i1, (X + 1) * N);
            for (let j = Math.max(j0, Y * N); j < Math.min(j1, (Y + 1) * N); j++) {
                v.set(k.subarray((j - Y * N) * N + a - X * N, (j - Y * N) * N + b - X * N), (j - j0) * w + a - i0);
            }
        }));
    }
    await Promise.all(isler);
    const adim = 360 / boy;
    return { v, w, h, x0: i0 * adim - 180, y0: j0 * adim - 180, adim };
}

// Düzlemdeki bir noktanın yüksekliği (km)
export function yukseklikte(a, x, y) {
    const i = Math.min(a.w - 1, Math.max(0, Math.floor((x - a.x0) / a.adim)));
    const j = Math.min(a.h - 1, Math.max(0, Math.floor((y - a.y0) / a.adim)));
    return a.v[j * a.w + i];
}

// Seyreltilmiş verinin iğne gibi tek örneklik sivrilerini yumuşatır. Yalnızca karayı karayla ortalar, kıyı yerinde kalır.
function yumusat({ v, w, h }) {
    const s = v.slice();
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
        const k = j * w + i;
        if (v[k] <= 0) continue;
        let [t, n] = [0, 0];
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
            const u = v[k + b * w + a];
            const g = u > 0 ? (2 - Math.abs(a)) * (2 - Math.abs(b)) : 0;
            t += g * u;
            n += g;
        }
        s[k] = t / n;
    }
    return s;
}

// Alanı k kat sıklaştırır (Catmull-Rom): yakından bakınca örnekler köşeli durmasın.
export function siklastir(a, k) {
    if (k < 2) return a;
    const yonde = (v, w, h) => {      // satır boyunca sıklaştırır ve devriğini verir
        const s = new Float32Array(w * k * h);
        for (let j = 0; j < h; j++) for (let i = 0; i < w * k; i++) {
            const x = (i + 0.5) / k - 0.5;
            const t = Math.floor(x);
            const f = x - t;
            const [p, q, r, u] = [-1, 0, 1, 2].map((n) => v[j * w + Math.min(w - 1, Math.max(0, t + n))]);
            const m = q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - u + f * (3 * (q - r) + u - p)));
            s[i * h + j] = q <= 0 && r <= 0 ? Math.min(0, m) : m; // eğrinin taşması denizde ada çıkarmasın
        }
        return s;
    };
    return { ...a, v: yonde(yonde(yumusat(a), a.w, a.h), a.h, a.w * k), w: a.w * k, h: a.h * k, adim: a.adim / k };
}

// Güneydoğudan gelen alçak güneşin dağ gölgeleri ve vadi loşluğu. adimKm: bir örneğin boyu.
// Döner: her örnek için yükseklik ve ışık (0-1), art arda.
export function golgele({ v, w, h }, adimKm) {
    const BUYUTME = 2.2; // dağlar çizimde büyütülür, gölgeleri de ona göre uzar
    const inis = (adimKm * Math.SQRT2 * 0.5) / BUYUTME;
    // Gölgenin üst sınırı güneşin geldiği köşegen boyunca taşınır; tek geçiş yeter.
    const sinir = new Float32Array(w * h);
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) {
        const k = j * w + i;
        sinir[k] = Math.max(0, v[k], i < w - 1 && j < h - 1 ? sinir[k + w + 1] - inis : 0);
    }
    // Çevresinin ortalamasından alçakta kalan yer loştur (toplam tablosuyla ortalama).
    const r = Math.max(2, Math.round(2.5 / adimKm));
    const t = new Float64Array((w + 1) * (h + 1));
    for (let j = 0; j < h; j++) for (let i = 0, s = 0; i < w; i++) {
        s += Math.max(0, v[j * w + i]);
        t[(j + 1) * (w + 1) + i + 1] = t[j * (w + 1) + i + 1] + s;
    }
    const cikti = new Float32Array(w * h * 2);
    for (let j = 0; j < h; j++) {
        const [a, b] = [Math.max(0, j - r) * (w + 1), Math.min(h, j + r + 1) * (w + 1)];
        for (let i = 0; i < w; i++) {
            const [c, d] = [Math.max(0, i - r), Math.min(w, i + r + 1)];
            const k = j * w + i;
            const yer = Math.max(0, v[k]);
            const ort = (t[b + d] - t[b + c] - t[a + d] + t[a + c]) / ((d - c) * ((b - a) / (w + 1)));
            const golge = Math.min(1, (sinir[k] - yer) / 0.12);
            const los = Math.min(1, Math.max(0, (ort - yer) / 0.45));
            cikti[2 * k] = v[k];
            cikti[2 * k + 1] = (1 - 0.42 * golge) * (1 - 0.3 * los);
        }
    }
    return cikti;
}
