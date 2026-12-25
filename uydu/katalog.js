// Katalog dosyası: sunucu ve veri-yap.js yazar, sayfa okur.
// Düzen: 4 bayt JSON uzunluğu, JSON (metin sütunları), sonra cisim başına 44 bayt yörünge öğesi. Tamamı gzip'li.

export const TUR = { calisan: 0, islevsiz: 1, roket: 2, enkaz: 3 };
export const METIN = ["ad", "sahip", "ulke", "ucusNo", "son", "amac", "askeri", "program", "ana", "sekil", "olcu", "bus"];
// Dosyanın içeriği değişince artırılır; sunucu birleştirdiği kataloğu yeniden kurar.
export const SURUM = 2;
const KAYIT = 44;

// Tırnaklı alanları da olan CSV'yi satır satır nesneye çevirir.
export function* csv(metin) {
    const satirlar = metin.split(/\r?\n/);
    const bol = (s) => s.includes('"')
        ? [...s.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1] !== undefined ? m[1].replaceAll('""', '"') : m[2])
        : s.split(",");
    const bas = bol(satirlar[0]);
    for (let i = 1; i < satirlar.length; i++) {
        if (!satirlar[i]) continue;
        const d = bol(satirlar[i]), o = {};
        for (let k = 0; k < bas.length; k++) o[bas[k]] = d[k];
        yield o;
    }
}

// CelesTrak GP satırından yörünge öğeleri: [t, n, e, i, düğüm, enberi, ortalama ayrıklık, B*]
export function ogeler(o) {
    const l = [Date.parse(o.EPOCH.endsWith("Z") ? o.EPOCH : o.EPOCH + "Z"), Number(o.MEAN_MOTION), Number(o.ECCENTRICITY), Number(o.INCLINATION),
        Number(o.RA_OF_ASC_NODE), Number(o.ARG_OF_PERICENTER), Number(o.MEAN_ANOMALY), Number(o.BSTAR)];
    return l.every(Number.isFinite) && l[1] > 0 && l[2] < 1 ? l : null;
}

const akis = (b, s) => new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer();

// cisimler: [{ no, tur, cospar, og, ...METIN }]; og: yörünge öğeleri, yoksa null.
// ek: JSON'a olduğu gibi giren alanlar
export async function kodla(cisimler, ek) {
    const sozluk = (alan) => {
        const d = [], yer = new Map();
        const s = cisimler.map((o) => {
            const v = o[alan] || "";
            if (!yer.has(v)) { yer.set(v, d.length); d.push(v); }
            return yer.get(v);
        });
        return { d, s };
    };
    const ust = new TextEncoder().encode(JSON.stringify({
        ...ek, tur: cisimler.map((o) => o.tur).join(""), cospar: cisimler.map((o) => o.cospar),
        ...Object.fromEntries(METIN.map((a) => [a, sozluk(a)]))
    }));
    const b = new ArrayBuffer(4 + ust.length + cisimler.length * KAYIT), g = new DataView(b);
    g.setUint32(0, ust.length, true);
    new Uint8Array(b).set(ust, 4);
    cisimler.forEach(({ no, og }, i) => {
        const k = 4 + ust.length + i * KAYIT;
        g.setUint32(k, no, true);
        if (!og) return;
        g.setFloat64(k + 4, og[0], true);
        g.setFloat64(k + 12, og[1], true);
        for (let j = 2; j < 7; j++) g.setInt32(k + 12 + j * 4, Math.round(og[j] * (j === 2 ? 1e8 : 1e6)), true);
        g.setFloat32(k + 40, og[7], true);
    });
    return akis(b, new CompressionStream("gzip"));
}

export async function coz(gz) {
    const b = await akis(gz, new DecompressionStream("gzip")), g = new DataView(b);
    const uz = g.getUint32(0, true);
    const j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, uz)));
    const n = j.tur.length, no = new Uint32Array(n), og = new Float64Array(n * 8);
    for (let i = 0; i < n; i++) {
        const k = 4 + uz + i * KAYIT;
        no[i] = g.getUint32(k, true);
        og[i * 8] = g.getFloat64(k + 4, true);
        og[i * 8 + 1] = g.getFloat64(k + 12, true);
        for (let j = 2; j < 7; j++) og[i * 8 + j] = g.getInt32(k + 12 + j * 4, true) / (j === 2 ? 1e8 : 1e6);
        og[i * 8 + 7] = g.getFloat32(k + 40, true);
    }
    for (const a of METIN) j[a] = j[a] ? j[a].s.map((x) => j[a].d[x]) : Array(n).fill("");
    return { ...j, n, no, og, tur: Uint8Array.from(j.tur, Number) };
}

// coz'un verdiği sütunları kodla'nın istediği nesnelere çevirir.
export const nesneler = (k) => Array.from(k.no, (no, i) => {
    const o = { no, tur: k.tur[i], cospar: k.cospar[i], og: k.og[i * 8] ? [...k.og.subarray(i * 8, i * 8 + 8)] : null };
    for (const a of METIN) o[a] = k[a][i];
    return o;
});

// GCAT'e henüz girmemiş yeni uyduların bilgisi adından çıkarılır.
const YENI = [
    // 40000 ve sonrası Starship ile atılan yeni model, ölçüleri henüz katalogda yok.
    [/^STARLINK-[1-3]?\d{1,4}$/, { program: "Starlink", sahip: "SPXS", ulke: "US", sekil: "Box + pan", olcu: "0.3|4.1|29|575", bus: "Starlink V2MO" }],
    [/^STARLINK/, { program: "Starlink", sahip: "SPXS", ulke: "US" }],
    [/^KUIPER/, { program: "Kuiper", sahip: "KUIP", ulke: "US", sekil: "Box + 2 pan", olcu: "~1.8|0.7|5|490", bus: "Kuiper" }],
    [/^ONEWEB/, { program: "OneWeb", sahip: "ONEWEB", ulke: "UK", sekil: "Trapezoid+2 pan", olcu: "1.3|1|5|148", bus: "ARROW" }],
    [/^QIANFAN/, { program: "Qianfan", sahip: "YUANX", ulke: "CN", sekil: "Box+pan", olcu: "~0.3|3|10|", bus: "Qianfan" }],
    [/^HULIANWANG/, { program: "HWD", sahip: "ZXW", ulke: "CN" }],
    [/^FLOCK/, { program: "Flock", sahip: "PLAN", ulke: "US", sekil: "Box+ 2 pan", olcu: "0.3|0.1|1|5", bus: "Cubesat 3U" }],
    [/^LEMUR/, { program: "Spire", sahip: "SPIRE", ulke: "US" }],
    [/^RASSVET/, { program: "Rassvet", sahip: "B1440", ulke: "RU" }],
    [/^YAOGAN/, { amac: "IMG", askeri: "1", ulke: "CN" }]
];
export const addan = (ad) => YENI.find(([r]) => r.test(ad))?.[1];
