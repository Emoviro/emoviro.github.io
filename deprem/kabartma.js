// Ana haritadaki dağ kabartması: yükseklik karolarından (arazi/) üretilen ışık ve gölge, uydu görüntüsünün üstüne çizilir.
import { N, karo } from "./arazi.js";

const ALT = 6;
const UST = 8;
const ISIK = [-0.55, -0.55, 0.63]; // kuzeybatıdan; haritalarda alışılan yön, tersi dağı çukur gösterir

const resimler = new Map();

const komsu = (k, a, b) => resimler.get(`${k.z}-${k.x + a}-${k.y + b}`)?.v;

// Karonun [i0, i1) x [j0, j1) parçasının ışığı: aydınlık yamaç beyaz, gölgeli yamaç siyah; düz yer ve deniz saydam
function isikla(k, i0 = 0, j0 = 0, i1 = N, j1 = N) {
    const { v, z, y } = k;
    const c = k.t.getContext("2d");
    const im = c.createImageData(i1 - i0, j1 - j0);
    const boy = N * 2 ** z;
    // Kenardaki örneğin komşusu yandaki karodadır; o inmemişse kendi değeri kullanılır.
    const yan = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => komsu(k, a, b));
    for (let j = j0; j < j1; j++) {
        const enlem = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y * N + j)) / boy)));
        const km = (40075 * Math.cos(enlem)) / boy; // bir örneğin boyu
        const kat = (1.7 * 2 ** ((UST - z) * 0.6)) / km; // uzaktan bakışta eğim yumuşar, biraz büyütülür
        for (let i = i0; i < i1; i++) {
            const o = j * N + i;
            if (v[o] <= 0) continue;
            const sol = i ? v[o - 1] : yan[0]?.[o + N - 1];
            const sag = i < N - 1 ? v[o + 1] : yan[1]?.[o - N + 1];
            const ust = j ? v[o - N] : yan[2]?.[(N - 1) * N + i];
            const alt = j < N - 1 ? v[o + N] : yan[3]?.[i];
            const egim = (a, b) => ((Math.max(0, b ?? v[o]) - Math.max(0, a ?? v[o])) * kat) / (a === undefined || b === undefined ? 1 : 2);
            const [gx, gy] = [egim(sol, sag), egim(ust, alt)];
            const fark = (-gx * ISIK[0] - gy * ISIK[1] + ISIK[2]) / Math.sqrt(gx * gx + gy * gy + 1) - ISIK[2];
            const p = ((j - j0) * (i1 - i0) + i - i0) * 4;
            if (fark > 0) im.data.fill(255, p, p + 3);
            im.data[p + 3] = Math.min(150, fark > 0 ? fark * 230 : -fark * 300);
        }
    }
    c.putImageData(im, i0, j0);
}

function resim(z, x, y, bitince) {
    const ad = `${z}-${x}-${y}`;
    let k = resimler.get(ad);
    if (!k) {
        k = { z, x, y };
        resimler.set(ad, k);
        karo(ad).then((v) => {
            k.tamam = true;
            if (!v) return;
            k.v = v;
            k.t = Object.assign(document.createElement("canvas"), { width: N, height: N });
            isikla(k);
            // Daha önce inmiş komşuların bu karoya değen kenarı yenilenir, arada çizgi kalmaz.
            for (const [a, b, ...yer] of [[-1, 0, N - 1, 0, N, N], [1, 0, 0, 0, 1, N], [0, -1, 0, N - 1, N, N], [0, 1, 0, 0, N, 1]]) {
                const n = resimler.get(`${z}-${x + a}-${y + b}`);
                if (n?.t) isikla(n, ...yer);
            }
            k.bitince?.();
        }, () => { setTimeout(() => resimler.delete(ad), 30e3); });
        if (resimler.size > 120) resimler.delete(resimler.keys().next().value);
    }
    k.bitince = bitince;
    return k;
}

// Düzlemin [x0, y0]'dan başlayan parçasını c'ye çizer; olcek: derece başına tuval pikseli. İnmeyen yer boş kalır.
export function kabartmaCiz(c, x0, y0, en, boy, olcek, bitince) {
    const z = Math.min(UST, Math.max(ALT, Math.round(Math.log2((olcek * 360) / N) - 0.6)));
    const d = 360 / 2 ** z;
    const [a0, b0] = [Math.floor((x0 + 180) / d), Math.floor((y0 + 180) / d)];
    const [a1, b1] = [Math.floor((x0 + en / olcek + 180) / d), Math.floor((y0 + boy / olcek + 180) / d)];
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
        const [l, r] = [x, x + 1].map((v) => Math.round((v * d - 180 - x0) * olcek));
        const [u, a] = [y, y + 1].map((v) => Math.round((v * d - 180 - y0) * olcek));
        for (let g = 0; z - g >= ALT; g++) {
            const [X, Y] = [x >> g, y >> g];
            const k = g ? resimler.get(`${z - g}-${X}-${Y}`) : resim(z, X, Y, bitince);
            if (!k?.t) { if (k?.tamam) break; continue; }
            const s = N / 2 ** g;
            c.drawImage(k.t, (x - (X << g)) * s, (y - (Y << g)) * s, s, s, l, u, r - l, a - u);
            break;
        }
    }
}
