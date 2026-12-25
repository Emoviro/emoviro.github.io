// Bir noktanın hangi ile ait olduğunu harita.json sınırlarından bulur. Tarayıcıda ve arşiv hazırlanırken kullanılır.
// Kod: 0-80 ilin içi, 100-180 o ilin açıkları, ACIK_DENIZ, yurt dışı için YURT_DISI.
export const ACIK = 100;
export const ACIK_DENIZ = 200;
export const YURT_DISI = 255;
// Denizdeki deprem, kıyısı bu kadar yakınsa o ilin açıkları sayılır.
const KIYI_KM = 50;

export const ilNo = (kod) => (kod < ACIK ? kod : kod < ACIK_DENIZ ? kod - ACIK : -1);

const kutu = (halkalar) => {
    const k = [Infinity, Infinity, -Infinity, -Infinity];
    for (const h of halkalar) for (let i = 0; i < h.length; i += 2) {
        k[0] = Math.min(k[0], h[i]);
        k[1] = Math.min(k[1], h[i + 1]);
        k[2] = Math.max(k[2], h[i]);
        k[3] = Math.max(k[3], h[i + 1]);
    }
    return k;
};

function iceride({ h: halkalar, kutu: k }, x, y) {
    if (x < k[0] || y < k[1] || x > k[2] || y > k[3]) return false;
    let ic = false;
    for (const h of halkalar) {
        for (let i = 0, j = h.length - 2; i < h.length; j = i, i += 2) {
            if (h[i + 1] > y !== h[j + 1] > y && x < ((h[j] - h[i]) * (y - h[i + 1])) / (h[j + 1] - h[i + 1]) + h[i]) ic = !ic;
        }
    }
    return ic;
}

function uzaklik({ h: halkalar, kutu: k }, x, y, enAz) {
    const kx = 111.2 * Math.cos((y * Math.PI) / 180);
    const ky = 111.2;
    if (Math.hypot(Math.max(k[0] - x, 0, x - k[2]) * kx, Math.max(k[1] - y, 0, y - k[3]) * ky) >= enAz) return enAz;
    for (const h of halkalar) {
        for (let i = 0, j = h.length - 2; i < h.length; j = i, i += 2) {
            const [ax, ay] = [(h[j] - x) * kx, (h[j + 1] - y) * ky];
            const [dx, dy] = [(h[i] - x) * kx - ax, (h[i + 1] - y) * ky - ay];
            const u = dx * dx + dy * dy;
            const o = u ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / u)) : 0;
            enAz = Math.min(enAz, Math.hypot(ax + o * dx, ay + o * dy));
        }
    }
    return enAz;
}

export function bolgeBulucu({ il, ulke }) {
    const iller = il.map((u) => ({ h: u.h, kutu: kutu(u.h) }));
    const ulkeler = ulke.map((u) => ({ h: u.h, kutu: kutu(u.h) }));
    return (lon, lat) => {
        const i = iller.findIndex((u) => iceride(u, lon, lat));
        if (i >= 0) return i;
        if (ulkeler.some((u) => iceride(u, lon, lat))) return YURT_DISI;
        let en = -1;
        let km = KIYI_KM;
        iller.forEach((u, n) => {
            const d = uzaklik(u, lon, lat, km);
            if (d < km) { km = d; en = n; }
        });
        return en < 0 ? ACIK_DENIZ : ACIK + en;
    };
}

export const denizAdi = (lon, lat) => (lat > 40.8 && lon > 28 ? "Karadeniz" : lon < 28.3 && lat > 36.2 ? "Ege Denizi" : "Akdeniz");
