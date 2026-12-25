// USGS ShakeMap şiddet ızgarasını (CoverageJSON) okur. Tarayıcıda ve sarsinti-yap.js'te kullanılır.
export const EN_AZ = 5; // Türkiye'de bu şiddete ulaşmayan depremin haritası alınmaz

// Döner: eksenler, şiddetler (güneyden kuzeye), il içindeki en yüksek şiddetler, belirgin sarsılan alanın kutusu
export function izgaraOku(izgara, bolgeBul) {
    const { x, y } = izgara.domain.axes;
    const v = izgara.ranges.MMI.values;
    const adim = [(x.stop - x.start) / (x.num - 1), (y.stop - y.start) / (y.num - 1)];
    const iller = {};
    let kutu = [180, 90, -180, -90];
    const esik = v.some((m) => m >= 7) ? 6 : EN_AZ;
    let enCok = 0;
    for (let j = 0; j < y.num; j++) for (let i = 0; i < x.num; i++) {
        const m = v[j * x.num + i];
        if (!(m >= 3.5)) continue;
        const [b, e] = [x.start + i * adim[0], y.start + j * adim[1]];
        const bolge = bolgeBul(b, e);
        if (bolge < 81) {
            iller[bolge] = Math.max(iller[bolge] || 0, m);
            enCok = Math.max(enCok, m);
        }
        if (m >= esik) kutu = [Math.min(kutu[0], b), Math.min(kutu[1], e), Math.max(kutu[2], b), Math.max(kutu[3], e)];
    }
    if (kutu[0] > kutu[2]) kutu = [x.start, y.start, x.stop, y.stop];
    for (const k of Object.keys(iller)) iller[k] = Math.round(iller[k]);
    return { x, y, adim, v, iller, kutu, enCok };
}
