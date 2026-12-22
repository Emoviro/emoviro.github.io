// Geçmiş depremler: arsiv/dizin.json ve yıl başına gzip ile sıkıştırılmış bir ikili dosya. Dosyaları arsiv-yap.js üretir.
// Yıl dosyası sütun sütundur (little-endian): t u32 (1900'den beri saniye), ana u32 (ana depremin sırası, yoksa BOS),
// enlem u16, boylam u16, artçı sayısı u16, büyüklük u8 (x10), derinlik u8 (km), bölge kodu u8, kaynak u8 (0 EMSC, 1 USGS).
export const BOS = 0xffffffff;
export const SIFIR = Date.UTC(1900, 0, 1);
export const ENLEM = { bas: 30, kat: 4000 };
export const BOYLAM = { bas: 20, kat: 2000 };
export const DERINLIK_YOK = 255;
export const BOY = 18;

export async function ikiliAl(ad) {
    const r = await fetch(`arsiv/${ad}.gz`);
    if (!r.ok) throw new Error(`arsiv/${ad}: ${r.status}`);
    return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

// secme.gz: 4 ve üzeri bütün depremler. Başında arşiv sıraları (u32), ardından yıl dosyasıyla aynı sütunlar.
// Ana deprem artçısından küçük olamayacağı için her artçının ana depremi de içindedir.
export const SECME = 4;
export function secmeCoz(tampon) {
    const n = tampon.byteLength / (BOY + 4);
    const no = new Uint32Array(tampon, 0, n);
    return yilCoz(tampon.slice(4 * n), 0).map((d, i) => Object.assign(d, { no: no[i] }));
}

export function yilCoz(tampon, ilk) {
    const n = tampon.byteLength / BOY;
    const t = new Uint32Array(tampon, 0, n);
    const ana = new Uint32Array(tampon, 4 * n, n);
    const lat = new Uint16Array(tampon, 8 * n, n);
    const lon = new Uint16Array(tampon, 10 * n, n);
    const artci = new Uint16Array(tampon, 12 * n, n);
    const mag = new Uint8Array(tampon, 14 * n, n);
    const der = new Uint8Array(tampon, 15 * n, n);
    const bolge = new Uint8Array(tampon, 16 * n, n);
    const usgs = new Uint8Array(tampon, 17 * n, n);
    return Array.from(t, (s, i) => ({
        no: ilk + i,
        t: SIFIR + s * 1000,
        anaNo: ana[i],
        lat: lat[i] / ENLEM.kat + ENLEM.bas,
        lon: lon[i] / BOYLAM.kat + BOYLAM.bas,
        artci: artci[i],
        mag: mag[i] / 10,
        der: der[i] === DERINLIK_YOK ? null : der[i],
        bolge: bolge[i],
        usgs: usgs[i] === 1
    }));
}
