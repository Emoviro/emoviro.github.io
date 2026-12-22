// Üç kaynağın kayıtlarını ortak biçime çevirir ve aynı depremin kayıtlarını birleştirir.
// Ortak biçim: { id, kaynak, t (ms, UTC), lat, lon, der (km), mag, tur, yer, aktaran }

export const SINIR = { bati: 24.5, dogu: 46, guney: 34, kuzey: 43.5 };
export const KAYNAKLAR = ["afad", "kandilli", "emsc"];

const icinde = (o) =>
    o.lon >= SINIR.bati && o.lon <= SINIR.dogu && o.lat >= SINIR.guney && o.lat <= SINIR.kuzey;
const gecerli = (o) =>
    [o.t, o.lat, o.lon, o.mag].every(Number.isFinite) && o.mag > 0 && icinde(o);

const basHarf = (s) =>
    s.toLowerCase().replace(/(^|[\s(\-/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

// EMSC bölge adları İngilizce gelir.
const BOLGE = {
    "WESTERN TURKEY": "Türkiye'nin batısı",
    "CENTRAL TURKEY": "Türkiye'nin ortası",
    "EASTERN TURKEY": "Türkiye'nin doğusu",
    "TURKEY": "Türkiye",
    "TURKEY-SYRIA BORDER REGION": "Türkiye-Suriye sınırı",
    "TURKEY-IRAN BORDER REGION": "Türkiye-İran sınırı",
    "TURKEY-IRAQ BORDER REGION": "Türkiye-Irak sınırı",
    "GEORGIA (SAK'ART'VELO)": "Gürcistan",
    "ARMENIA": "Ermenistan",
    "AZERBAIJAN": "Azerbaycan",
    "ARMENIA-AZERBAIJAN-IRAN BORD REG": "Ermenistan-Azerbaycan-İran sınırı",
    "AEGEAN SEA": "Ege Denizi",
    "DODECANESE ISLANDS, GREECE": "On İki Ada",
    "DODECANESE IS.-TURKEY BORDER REG": "On İki Ada-Türkiye sınırı",
    "GREECE-TURKEY BORDER REGION": "Yunanistan-Türkiye sınırı",
    "GREECE": "Yunanistan",
    "GREECE-BULGARIA BORDER REGION": "Yunanistan-Bulgaristan sınırı",
    "SOUTHERN GREECE": "Yunanistan'ın güneyi",
    "CRETE, GREECE": "Girit",
    "BULGARIA": "Bulgaristan",
    "NEAR THE COAST OF WESTERN TURKEY": "Türkiye'nin batı kıyısı",
    "TURKEY-SYRIA-IRAQ BORDER REGION": "Türkiye-Suriye-Irak sınırı",
    "BLACK SEA": "Karadeniz",
    "CYPRUS REGION": "Kıbrıs",
    "EASTERN MEDITERRANEAN SEA": "Doğu Akdeniz",
    "SYRIA": "Suriye",
    "IRAQ": "Irak",
    "LEBANON - SYRIA REGION": "Lübnan-Suriye",
    "NORTHWESTERN IRAN": "İran'ın kuzeybatısı",
    "WESTERN IRAN": "İran'ın batısı",
    "IRAN-IRAQ BORDER REGION": "İran-Irak sınırı",
    "CAUCASUS REGION, RUSSIA": "Kafkasya"
};

export function yerAdi(kaynak, ham, il) {
    const s = String(ham || "").trim();
    if (kaynak === "emsc") {
        const b = s.toUpperCase().replace(/TÜRKIYE|TÜRKİYE|TURKIYE/g, "TURKEY");
        return BOLGE[b] || basHarf(s);
    }
    // "Balık Gölü - [03.80 km] Doğubayazıt (Ağrı)" gibi başlıklarda ilçe yeterli.
    if (kaynak === "afad") return s.replace(/^.*\[[^\]]*\]\s*/, "");
    // "CULHALAR-SIMAV (KUTAHYA)": köy atlanır, AFAD'daki gibi ilçe kalır.
    const [, bas, son] = s.match(/^(.*?)\s*(?:\(([^)]*)\))?$/);
    if (/SINIR BOLGESI/.test(bas)) return bas.includes("IRAN") ? "Türkiye-İran sınırı" : bas.includes("IRAK") ? "Türkiye-Irak sınırı" : "Türkiye-Suriye sınırı";
    const ilce = basHarf(bas.split("-").filter(Boolean).pop() || "").replace(/Korfezi/, "Körfezi").replace(/Kusadasi/, "Kuşadası").replace(/Gokova/, "Gökova").replace(/Iskenderun/, "İskenderun").replace(/Aciklari/, "Açıkları").replace(/Denizi?$/, "Denizi");
    const ust = il || (son ? basHarf(son) : "");
    return ust && ust !== ilce ? `${ilce} (${ust})` : ilce;
}

// Kandilli ve AFAD kayıtları: api.orhanaydogdu.com.tr. Saatler Türkiye saatidir.
export function turkiyeKaydi(k) {
    const kaynak = k.provider === "afad" ? "afad" : "kandilli";
    const [lon, lat] = k.geojson?.coordinates || [];
    const o = {
        id: `${kaynak}:${k.earthquake_id}`,
        kaynak,
        t: Date.parse(String(k.date_time).replace(" ", "T") + "+03:00"),
        lat: Number(lat),
        lon: Number(lon),
        der: Number(k.depth),
        mag: Number(k.mag),
        tur: "",
        yer: yerAdi(kaynak, k.title, k.location_properties?.epiCenter?.name),
        aktaran: "",
        rev: Boolean(k.rev)
    };
    return gecerli(o) ? o : null;
}

export function emscKaydi(f) {
    const p = f?.properties;
    if (!p || (p.evtype && p.evtype !== "ke")) return null;
    const o = {
        id: `emsc:${p.unid || f.id}`,
        kaynak: "emsc",
        t: Date.parse(p.time),
        lat: Number(p.lat),
        lon: Number(p.lon),
        der: Math.abs(Number(p.depth)),
        mag: Number(p.mag),
        tur: String(p.magtype || ""),
        yer: yerAdi("emsc", p.flynn_region),
        aktaran: String(p.auth || "")
    };
    return gecerli(o) ? o : null;
}

export function uzaklikKm(a, b) {
    const r = Math.PI / 180;
    const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r);
    const y = (b.lat - a.lat) * r;
    return Math.hypot(x, y) * 6371;
}

const sade = (s) => s.replace(/[ıİ]/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Kandilli adları Türkçe harfsiz gelir; aynı ilçe AFAD kayıtlarında varsa yazımı oradan alınır.
function yazimDuzelt(kayitlar) {
    const dogru = new Map(kayitlar.filter((o) => o.kaynak === "afad").map((o) => [sade(o.yer), o.yer]));
    return kayitlar.map((o) => {
        const ad = o.kaynak === "kandilli" && dogru.get(sade(o.yer));
        return ad ? { ...o, yer: ad } : o;
    });
}

// Kandilli bazı depremleri iki kez yayımlar (ilk çözüm ve düzeltme). Biri kalır, düzeltilmiş olan önceliklidir.
function tekrarsiz(s) {
    const at = new Set();
    for (let i = 0; i < s.length; i++) {
        if (s[i].kaynak !== "kandilli") continue;
        for (let j = i + 1; j < s.length && s[j].t - s[i].t <= 2e3; j++) {
            if (s[j].kaynak !== "kandilli" || at.has(s[i]) || at.has(s[j])) continue;
            if (uzaklikKm(s[i], s[j]) > 20 || Math.abs(s[i].mag - s[j].mag) > 0.25) continue;
            at.add(s[j].rev && !s[i].rev ? s[i] : s[j]);
        }
    }
    return s.filter((o) => !at.has(o));
}

const DT = 30e3;
const DKM = 60;
const DMAG = 1.5;

// En yakın çiftten başlayarak birleştirir; bir grupta her kaynaktan en fazla bir kayıt bulunur.
export function eslestir(kayitlar) {
    const s = tekrarsiz(yazimDuzelt([...kayitlar].sort((a, b) => a.t - b.t)));
    const ciftler = [];
    for (let i = 0; i < s.length; i++) {
        for (let j = i + 1; j < s.length && s[j].t - s[i].t <= DT; j++) {
            if (s[i].kaynak === s[j].kaynak) continue;
            const km = uzaklikKm(s[i], s[j]);
            const dm = Math.abs(s[i].mag - s[j].mag);
            if (km > DKM || dm > DMAG) continue;
            ciftler.push([(s[j].t - s[i].t) / DT + km / DKM + dm / DMAG, i, j]);
        }
    }
    ciftler.sort((a, b) => a[0] - b[0]);
    const grup = s.map((o) => [o]);
    for (const [, i, j] of ciftler) {
        const a = grup[i];
        const b = grup[j];
        if (a === b || a.some((x) => b.some((y) => y.kaynak === x.kaynak))) continue;
        a.push(...b);
        for (const o of b) grup[s.indexOf(o)] = a;
    }
    return [...new Set(grup)].map(deprem);
}

// Haritadaki yer ve boyut için sıra: AFAD, Kandilli, EMSC.
function deprem(kayitlar) {
    const k = [...kayitlar].sort((a, b) => KAYNAKLAR.indexOf(a.kaynak) - KAYNAKLAR.indexOf(b.kaynak));
    const { t, lat, lon, mag, der, yer } = k[0];
    return { id: k.map((o) => o.id).join("|"), t, lat, lon, mag, der, yer, kayitlar: k };
}
