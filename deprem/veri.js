// Üç kaynağın kayıtlarını ortak biçime çevirir ve aynı depremin kayıtlarını birleştirir.
// Ortak biçim: { id, kaynak, t (ms, UTC), lat, lon, der (km), mag, tur, yer, aktaran, rev }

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

const ILLER = ("Adana Adıyaman Afyonkarahisar Ağrı Aksaray Amasya Ankara Antalya Ardahan Artvin Aydın Balıkesir Bartın Batman " +
    "Bayburt Bilecik Bingöl Bitlis Bolu Burdur Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Düzce Edirne Elazığ Erzincan " +
    "Erzurum Eskişehir Gaziantep Giresun Gümüşhane Hakkari Hatay Iğdır Isparta İstanbul İzmir Kahramanmaraş Karabük Karaman " +
    "Kars Kastamonu Kayseri Kırıkkale Kırklareli Kırşehir Kilis Kocaeli Konya Kütahya Malatya Manisa Mardin Mersin Muğla Muş " +
    "Nevşehir Niğde Ordu Osmaniye Rize Sakarya Samsun Siirt Sinop Sivas Şanlıurfa Şırnak Tekirdağ Tokat Trabzon Tunceli Uşak " +
    "Van Yalova Yozgat Zonguldak").split(" ");
const sade = (s) => s.replace(/[ıİ]/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const IL_YAZIMI = new Map(ILLER.map((a) => [sade(a), a]));
const DENIZ = [[/Korfezi/, "Körfezi"], [/Aciklari/, "Açıkları"], [/Kusadasi/, "Kuşadası"], [/Gokova/, "Gökova"], [/Iskenderun/, "İskenderun"]];

export function yerAdi(kaynak, ham) {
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
    const duzelt = (a) => IL_YAZIMI.get(sade(a)) || DENIZ.reduce((x, [r, y]) => x.replace(r, y), basHarf(a));
    const ilce = duzelt(bas.split("-").filter(Boolean).pop() || "");
    const ust = son ? duzelt(son) : "";
    return ust && ust !== ilce ? `${ilce} (${ust})` : ilce;
}

// Kandilli'nin düz metin listesi. Saatler Türkiye saatidir.
// 2026.12.21 15:40:34  38.8985   43.8448        5.0      -.-  5.4  5.3   GULTEPE-MURADIYE (VAN)    REVIZE01 (...)
const SATIR = /^\s*(\d{4})\.(\d\d)\.(\d\d)\s+(\d\d:\d\d:\d\d)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+([\d.]+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.+?)(?:\s{2,}(.*?))?\s*$/;

export function kandilliListesi(metin) {
    const say = new Map();
    const l = [];
    for (const satir of metin.split(/\r?\n/)) {
        const m = satir.match(SATIR);
        if (!m) continue;
        const [md, ml, mw] = [m[8], m[9], m[10]].map(Number);
        const [mag, tur] = mw > 0 ? [mw, "Mw"] : ml > 0 ? [ml, "ML"] : [md, "MD"];
        const t = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}+03:00`);
        // Kandilli kimlik vermez; aynı saniyedeki ikinci kayıt sıra numarasıyla ayrılır.
        const n = say.get(t) || 0;
        say.set(t, n + 1);
        const o = {
            id: `kandilli:${t}${n ? `-${n}` : ""}`,
            kaynak: "kandilli",
            t,
            lat: Number(m[5]),
            lon: Number(m[6]),
            der: Number(m[7]),
            mag,
            tur,
            yer: yerAdi("kandilli", m[11]),
            aktaran: "",
            rev: /REV/i.test(`${m[11]} ${m[12] || ""}`)
        };
        if (gecerli(o)) l.push(o);
    }
    return l;
}

// AFAD deprem web servisi. Saatler UTC.
export function afadKaydi(k) {
    const o = {
        id: `afad:${k.eventID}`,
        kaynak: "afad",
        t: Date.parse(`${k.date}Z`),
        lat: Number(k.latitude),
        lon: Number(k.longitude),
        der: Number(k.depth),
        mag: Number(k.magnitude),
        tur: String(k.type || ""),
        yer: yerAdi("afad", k.location),
        aktaran: ""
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

// Hatta göre konum: { boy: A'dan uzaklık, yan: hattan sapma }
export function izdusum(h, d) {
    const c = Math.cos(((h.a.lat + h.b.lat) / 2) * Math.PI / 180);
    const v = (p) => [(p.lon - h.a.lon) * c * 111.195, (p.lat - h.a.lat) * 111.195];
    const [bx, by] = v(h.b);
    const [x, y] = v(d);
    const u = Math.hypot(bx, by) || 1;
    return { boy: (x * bx + y * by) / u, yan: (x * by - y * bx) / u, uzunluk: u };
}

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

/* ---------- Olası artçılar ----------
   Gardner ve Knopoff (1974) pencereleri, van Stiphout ve ark. (2012) formülüyle. */
export const pencereKm = (m) => 10 ** (0.1238 * m + 0.983);
export const pencereMs = (m) => (m >= 6.5 ? 10 ** (0.032 * m + 2.7389) : 10 ** (0.5409 * m - 0.547)) * 864e5;

// Zamana göre sıralı depremlerde her birinin ana depreminin sırasını verir; artçı değilse -1.
// Büyükten küçüğe gidilir: her deprem, kendinden sonra penceresine düşen ve henüz sahipsiz olanları alır.
export function grupla(l) {
    const ana = new Int32Array(l.length).fill(-1);
    const sira = l.map((_, i) => i).sort((a, b) => l[b].mag - l[a].mag || a - b);
    for (const i of sira) {
        if (ana[i] >= 0) continue;
        const d = l[i];
        const km = pencereKm(d.mag);
        const son = d.t + pencereMs(d.mag);
        const enlem = km / 111;
        for (let j = i + 1; j < l.length && l[j].t <= son; j++) {
            if (ana[j] >= 0 || l[j].mag > d.mag || Math.abs(l[j].lat - d.lat) > enlem) continue;
            if (uzaklikKm(d, l[j]) <= km) ana[j] = i;
        }
    }
    return ana;
}
