// Uydu görüntüsü karoları (goruntu/z-x-y.webp). Dosyaları uydu-yap.py üretir.
// Düzlem: harita.js'teki Mercator düzlemi (derece; y güneye artar).
const N = 256;
const ALT = 5;
const UST = 10;
// Görüntünün kapladığı karolar: 8. düzey ve üstü, 6. düzey ve altı (uydu-yap.py ile aynı)
const ALAN = { z: 8, x: [144, 162], y: [92, 104] };
const GENIS = { z: 6, x: [34, 42], y: [21, 27] };

const karolar = new Map();
let onlar = null; // 10. düzeyde hangi karolar var
const hazir = fetch("goruntu/var.json").then((r) => r.json()).then((v) => { onlar = v; }, () => {});

function varMi(z, x, y) {
    if (z === 10) return onlar?.satir[y - onlar.y]?.[x - onlar.x] === "1";
    const alan = z > 7 ? ALAN : GENIS;
    const o = 2 ** (z - alan.z);
    return x >= Math.floor(alan.x[0] * o) && x < alan.x[1] * o && y >= Math.floor(alan.y[0] * o) && y < alan.y[1] * o;
}

function karo(z, x, y, bitince) {
    const ad = `${z}-${x}-${y}`;
    let k = karolar.get(ad);
    if (!k) {
        k = { im: new Image(), tamam: false };
        k.soz = new Promise((coz) => {
            k.im.onload = () => { k.tamam = true; coz(); };
            // İnmeyen karo yarım dakika sonra, o da yeniden çizim olursa bir daha istenir.
            k.im.onerror = () => { k.yok = true; setTimeout(() => karolar.delete(ad), 30e3); };
        });
        k.im.src = `goruntu/${ad}.webp`;
        karolar.set(ad, k);
        if (karolar.size > 500) karolar.delete(karolar.keys().next().value);
    }
    if (!k.tamam && bitince) k.soz.then(bitince);
    return k;
}

// Düzlemin [x0, y0]'dan başlayan parçasını c'ye çizer; olcek: derece başına tuval pikseli.
// İnmemiş karonun yerine üst düzeyden varsa o çizilir. Döner: çizilen bir şey var mı
export function uyduCiz(c, x0, y0, en, boy, olcek, bitince) {
    const z = Math.min(UST, Math.max(ALT, Math.ceil(Math.log2((olcek * 360) / N) - 0.35)));
    const d = 360 / 2 ** z;
    let cizildi = false;
    const [a0, b0] = [Math.floor((x0 + 180) / d), Math.floor((y0 + 180) / d)];
    const [a1, b1] = [Math.floor((x0 + en / olcek + 180) / d), Math.floor((y0 + boy / olcek + 180) / d)];
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
        // Kenarlar tam piksele oturur, karolar arasında çizgi kalmaz.
        const [l, r] = [x, x + 1].map((v) => Math.round((v * d - 180 - x0) * olcek));
        const [u, a] = [y, y + 1].map((v) => Math.round((v * d - 180 - y0) * olcek));
        for (let g = 0; z - g >= ALT; g++) {
            const [X, Y] = [x >> g, y >> g];
            if (!varMi(z - g, X, Y)) continue;
            const k = karo(z - g, X, Y, bitince);
            if (!k.tamam) continue;
            const s = N / 2 ** g;
            c.drawImage(k.im, (x - (X << g)) * s, (y - (Y << g)) * s, s, s, l, u, r - l, a - u);
            cizildi = true;
            break;
        }
    }
    return cizildi;
}

// Düzlemin bir dikdörtgenini, bütün karoları inmiş olarak ayrı bir tuvale çizer.
export async function uyduTuvali(x0, y0, x1, y1, enCok) {
    await hazir;
    const t = document.createElement("canvas");
    const olcek = enCok / Math.max(x1 - x0, y1 - y0);
    t.width = Math.round((x1 - x0) * olcek);
    t.height = Math.round((y1 - y0) * olcek);
    const c = t.getContext("2d");
    for (let i = 0; i < 8; i++) {
        const bekle = [];
        const once = karolar.size;
        uyduCiz(c, x0, y0, t.width, t.height, olcek, () => {});
        for (const k of karolar.values()) if (!k.tamam && !k.yok) bekle.push(Promise.race([k.soz, new Promise((r) => k.im.addEventListener("error", r))]));
        if (!bekle.length && karolar.size === once) return t;
        await Promise.all(bekle);
    }
    return t;
}
