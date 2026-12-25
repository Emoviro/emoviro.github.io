import { KAYNAKLAR, eslestir, grupla, pencereMs, uzaklikKm } from "./veri.js";
import { BOS, SECME, ikiliAl, secmeCoz, yilCoz } from "./arsiv.js";
import { ACIK, ACIK_DENIZ, YURT_DISI, bolgeBulucu, denizAdi, ilNo } from "./bolge.js";
import { araAl, emscAkis, kayitlariAl } from "./kaynak.js";
import { Harita, konum, py, sinifi, yasi } from "./harita.js";
import { Derinlik, VARSAYILAN } from "./derinlik.js";
import { HIKAYELER } from "./hikaye.js";
import { RENKLER, ROMA, sarsintiAl, sarsintiBul, sarsintiDizini, yeniSarsintilar } from "./sarsinti.js";

const $ = (id) => document.getElementById(id);
const SAAT = 3600e3;
const GUN = 24 * SAAT;
const YOKLA = 60e3;
const SAYFA = 100;
const CEVRE_KM = 100;
const ADLAR = { afad: "AFAD", kandilli: "Kandilli", emsc: "EMSC", usgs: "USGS" };
const OZEL = /^\d{4}-\d\d-\d\d_\d{4}-\d\d-\d\d$/;
const DONEMLER = { "24s": ["Son 24 saat", GUN], "7g": ["Son 7 gün", 7 * GUN], "30g": ["Son 30 gün", 30 * GUN] };

const bicim = (o) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", ...o });
const saatB = bicim({ hour: "2-digit", minute: "2-digit" });
const gunSaatB = bicim({ day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const gunSaatYilB = bicim({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const kisaGunB = bicim({ day: "numeric", month: "short", year: "numeric" });
const gunB = bicim({ weekday: "short", day: "numeric" });
const gunAyB = bicim({ day: "numeric", month: "short" });
const ayB = bicim({ month: "short" });
const ayYilB = bicim({ month: "short", year: "numeric" });
const sayiB = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const adetB = new Intl.NumberFormat("tr-TR");
// Türkiye saatiyle yıl başı. 2016'dan önceki saat farkları arşivde de aynı kuralla +3 sayılır.
const yilBasi = (y) => Date.UTC(y, 0, 1) - 3 * SAAT;
const yilNo = (t) => new Date(t + 3 * SAAT).getUTCFullYear();
const zamanYazi = (t) => (yilNo(t) === yilNo(Date.now()) ? gunSaatB : gunSaatYilB).format(t);

// Deprem: { t, lat, lon, x, y, mag, der, bolge, ana (deprem | null), artci (sayı), kayitlar | no }
const kayitlar = new Map();   // canlı kayıtlar, kaynak kaynak
let alindi = {};              // kaynak -> sunucunun son başarılı alımı
let canli = [];               // arşivden sonraki depremler, eskiden yeniye
let ara = [];                 // arşiv ile son hafta arası
let dizin = null;             // arsiv/dizin.json
const yillar = new Map();     // yıl -> depremler, eskiden yeniye
const tasan = new Map();      // sıra -> artçıları başka yıla ya da canlı veriye taşan ana deprem
let secme = [];               // arşivdeki 4 ve üzeri depremler, eskiden yeniye
const secmeNo = new Map();    // sıra -> aynı depremler
let illerAd = [];
let bolgeBul = null;
let surum = 0;                // veri değiştikçe artar

let il = -1;                  // seçili ilin sırası, -1: Türkiye
let nokta = null;             // geçmişine bakılan yer { lat, lon, ben (kullanıcının yeri mi) }; il ile birlikte seçilmez
let derin = null;             // üç boyutlu görünüm (Derinlik); derin.acik iken açık
let sarsintilar = [];         // sarsıntı haritası olan depremler
let sarsinti = null;          // açık sarsıntı haritası { deprem, iller, resim }; yalnızca depremin kartıyla birlikte durur
let hikaye = null;            // açık anlatım { h, no }
let onceki = null;            // nokta ya da anlatım kapanınca dönülecek { donem, filtre }
let donem = "24s";            // "24s", "7g", "30g", "tum", "2011" gibi bir yıl ya da "2011-10-01_2011-12-31"
// fay: "" kapalı, "buyuk", "tumu". fayTur: "" hepsi, "yanal", "normal", "ters". artci: "" ya da "gizle". derAz, derCok: km. yer: "kara", "deniz"
const BOS_FILTRE = { enAz: 0, enCok: Infinity, derAz: 0, derCok: Infinity, artci: "", yer: "", artcili: false, fay: "", fayTur: "" };
let filtre = { ...BOS_FILTRE };
let sira = "yeni";
let sekme = "deprem";
let ben = null;               // kullanıcının yeri { lat, lon }; yalnızca bu sekmede durur
let an = null;                // null: dönemin sonu
let secili = null;            // kartı açık deprem
let ana = null;               // artçıları açılmış ana deprem
let sure = Infinity;          // artçıların gösterilen süresi
let oynuyor = false;
let ilkYukleme = true;
let yukleniyor = 0;

const el = (ad, ozellik = {}, ...cocuk) => {
    const e = Object.assign(document.createElement(ad), ozellik);
    e.append(...cocuk);
    return e;
};

/* ---------- Kaydırıcı ---------- */

// İki uçlu kaydırıcı. degerler: durakların değerleri. Sürüklerken yazi hemen, degis kısa bir aradan sonra çalışır.
function kaydirici(id, yazi, degis) {
    const kap = $(id);
    const [a, b] = kap.querySelectorAll("input");
    const ray = kap.querySelector(".ray");
    let degerler = [];
    let bekleyen = 0;
    const cizgi = (secili = true) => {
        const [i, j] = [Number(a.value), Number(b.value)];
        const n = degerler.length - 1;
        ray.style.setProperty("--a", i / n);
        ray.style.setProperty("--b", j / n);
        // Uçlar üst üste gelince hareket edebilen uç üstte kalır.
        a.style.zIndex = i > n / 2 ? 2 : 1;
        b.style.zIndex = i > n / 2 ? 1 : 2;
        const m = yazi(degerler[i], degerler[j], secili);
        kap.querySelector("output").value = m;
        a.setAttribute("aria-valuetext", m);
        b.setAttribute("aria-valuetext", m);
    };
    for (const x of [a, b]) x.addEventListener("input", () => {
        if (x === a) a.value = Math.min(a.value, b.value, degerler.length - (degerler.at(-1) === Infinity ? 2 : 1));
        else b.value = Math.max(a.value, b.value);
        cizgi();
        clearTimeout(bekleyen);
        bekleyen = setTimeout(() => degis(degerler[a.value], degerler[b.value]), 120);
    });
    // Çubuğa basınca yakın uç oraya gider.
    ray.addEventListener("click", (e) => {
        if (e.target !== ray) return;
        const r = ray.getBoundingClientRect();
        const v = Math.round(((e.clientX - r.left - 11) / (r.width - 22)) * (degerler.length - 1));
        const x = Math.abs(v - a.value) < Math.abs(v - b.value) || (a.value === b.value && v < a.value) ? a : b;
        x.value = v;
        x.dispatchEvent(new Event("input"));
        x.focus();
    });
    return {
        kur(l) {
            degerler = l;
            a.max = b.max = l.length - 1;
            this.yaz(-Infinity, Infinity, false);
        },
        yaz(az, cok, secili) {
            clearTimeout(bekleyen);
            const i = degerler.findIndex((v) => v >= az);
            a.value = i < 0 ? degerler.length - 1 : i;
            b.value = degerler.findLastIndex((v) => v <= cok);
            cizgi(secili);
        }
    };
}
const magKay = kaydirici("kayMag", (a, b) => aralikYazi(a, b), (enAz, enCok) => filtreSec({ enAz, enCok }));
magKay.kur([...Array.from({ length: 80 }, (_, i) => i / 10), Infinity]);
const derKay = kaydirici("kayDer", (a, b) => aralikYazi(a, b, " km"), (derAz, derCok) => filtreSec({ derAz, derCok }));
derKay.kur([0, 2, 4, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, Infinity]);
const yilKay = kaydirici("kayYil", (a, b, secili) => (secili ? (a === b ? String(a) : `${a}-${b}`) : ""),
    (a, b) => donemSec(a === b ? String(a) : `${a}-01-01_${b}-12-31`));

/* ---------- Veri ---------- */

const bolgeler = new Map();
function bolgesi(o) {
    const a = `${o.lon},${o.lat}`;
    if (!bolgeler.has(a)) bolgeler.set(a, bolgeBul(o.lon, o.lat));
    return bolgeler.get(a);
}
const kur = (d) => konum(Object.assign(d, { bolge: bolgesi(d), ana: null, artci: 0 }));

function yenile() {
    if (!bolgeBul || !dizin) return;
    for (const [id, o] of kayitlar) if (o.t < dizin.son) kayitlar.delete(id);
    const bilinen = new Set(canli.flatMap((d) => (d.kayitlar || []).map((k) => k.id)));
    canli = [...ara, ...eslestir(kayitlar.values()).map(kur).filter((d) => d.bolge !== YURT_DISI)].sort((a, b) => a.t - b.t);
    // Arşivdeki bir ana depremin artçısı bugün de olabilir.
    const acik = [...tasan.values()].filter((d) => d.t + pencereMs(d.mag) > dizin.son);
    for (const d of acik) d.artci = d.arsivArtci;
    const l = [...acik, ...canli].sort((a, b) => a.t - b.t);
    for (const d of ara) Object.assign(d, { ana: null, artci: 0 });
    grupla(l).forEach((a, i) => {
        if (a < 0) return;
        l[i].ana = l[a];
        l[a].artci++;
    });
    // Birleşme değişmiş olabilir: açık kart ve artçı dizisi aynı kaydın yeni nesnesine geçer.
    const guncel = (d) => {
        if (!d?.kayitlar) return d;
        return canli.find((x) => x.kayitlar?.some((k) => k.id === d.kayitlar[0].id)) || null;
    };
    secili = guncel(secili);
    ana = guncel(ana);
    surum++;
    yeniSarsintiBak();
    // Hiçbir kaydı önceden bilinmeyen ve taze olan deprem yenidir.
    if (!ilkYukleme) {
        const yeni = canli.filter((d) => Date.now() - d.t < SAAT && d.kayitlar && !d.kayitlar.some((k) => bilinen.has(k.id)));
        goster();
        if (an === null) for (const d of yeni) if (adaylar().gorunen.includes(d)) harita.halka(d);
        // Hissedilebilecek büyüklükte ve haritada görünen yeni deprem ekranda da yazar; basınca açılır.
        const buyuk = yeni.filter((d) => d.mag >= 3 && adaylar().gorunen.includes(d)).at(-1);
        if (buyuk && an === null && !hikaye && !derin?.acik) bildir(`Yeni deprem: ${sayiB.format(buyuk.mag)} ${yerYaz(buyuk)}${ilkOlcum(buyuk) ? ", EMSC ilk ölçümü" : ""}`, () => { harita.goster(buyuk); sec(buyuk); });
        if (yeni.length) $("duyuru").textContent = `Yeni deprem: ${yerYaz(yeni.at(-1))}, ${sayiB.format(yeni.at(-1).mag)}`;
    } else goster();
}

// Sunucudan gelen aralık eskisinin yerine geçer: düzeltilen ve silinenler de güncellenir.
async function al(saat) {
    try {
        const v = await kayitlariAl(saat);
        const bas = Date.now() - saat * SAAT;
        for (const [id, o] of kayitlar) {
            // Akıştan yeni gelen EMSC kaydı sunucuya henüz ulaşmamış olabilir.
            if (o.t >= bas && !(o.akis && Date.now() - o.akis < 5 * 60e3)) kayitlar.delete(id);
        }
        for (const o of v.kayitlar) kayitlar.set(o.id, o);
        alindi = v.alindi;
        yenile();
        return true;
    } catch (e) {
        console.warn(e);
        return false;
    } finally {
        ilkYukleme = false;
        goster();
    }
}

function dizinKur(v, tampon) {
    dizin = v;
    for (const [no, t, lat, lon, mag, der, bolge, artci, usgs] of v.tasan) {
        tasan.set(no, konum({ no, t, lat, lon, mag, der, bolge, ana: null, artci, arsivArtci: artci, usgs: usgs === 1 }));
    }
    // Yıl dosyaları da bu nesneleri kullanır; aynı deprem iki kez oluşmaz.
    secme = secmeCoz(tampon).map((d) => tasan.get(d.no) || konum(Object.assign(d, { ana: null })));
    for (const d of secme) secmeNo.set(d.no, d);
    for (const d of secme) if (d.anaNo !== undefined && d.anaNo !== BOS) d.ana = secmeNo.get(d.anaNo);
    const ilk = v.yillar[0].yil;
    yilKay.kur(Array.from({ length: yilNo(Date.now()) - ilk + 1 }, (_, i) => ilk + i));
}

const inen = new Map();
function yilAl(y) {
    if (!inen.has(y.yil)) {
        inen.set(y.yil, (async () => {
            const l = yilCoz(await ikiliAl(y.yil), y.ilk).map((d) => tasan.get(d.no) || secmeNo.get(d.no) || konum(Object.assign(d, { ana: null })));
            for (const d of l) if (d.anaNo !== undefined && d.anaNo !== BOS) d.ana = tasan.get(d.anaNo) || secmeNo.get(d.anaNo) || l[d.anaNo - y.ilk];
            yillar.set(y.yil, l);
            surum++;
        })().catch((e) => { inen.delete(y.yil); throw e; }));
    }
    return inen.get(y.yil);
}

// Aralığa düşen arşiv yıllarını indirir.
async function getir(bas, son) {
    const gerek = dizin.yillar.filter((y) => !yillar.has(y.yil) && yilBasi(y.yil) <= son && yilBasi(y.yil + 1) > bas && bas < dizin.son);
    if (!gerek.length) return;
    yukleniyor++;
    goster();
    try {
        await Promise.all(gerek.map(yilAl));
    } catch (e) {
        console.warn(e);
        $("duyuru").textContent = "Geçmiş depremler alınamadı.";
    } finally {
        yukleniyor--;
        goster();
    }
}

// t'ye göre sıralı listede bas'tan küçük olmayan ilk sıra
function altSinir(l, t) {
    let a = 0;
    let b = l.length;
    while (a < b) {
        const o = (a + b) >> 1;
        if (l[o].t < t) a = o + 1;
        else b = o;
    }
    return a;
}
function* aralikta(bas, son) {
    for (const y of dizin.yillar) {
        if (yilBasi(y.yil) > son || yilBasi(y.yil + 1) <= bas) continue;
        const l = yillar.get(y.yil);
        // İnmekte olan yılın yerini 4 ve üzeri depremleri tutar; harita beklerken boş kalmaz.
        if (!l && !yukleniyor) continue;
        const [k, bit] = l ? [l, son] : [secme, Math.min(son, yilBasi(y.yil + 1) - 1)];
        for (let i = altSinir(k, l ? bas : Math.max(bas, yilBasi(y.yil))); i < k.length && k[i].t <= bit; i++) yield k[i];
    }
    for (let i = altSinir(canli, bas); i < canli.length && canli[i].t <= son; i++) yield canli[i];
}

// 4 ve üzeri istenince yıl dosyaları gerekmez.
const hafif = () => !ana && filtre.enAz >= SECME;
function* secmede(bas, son) {
    for (const l of [secme, canli]) for (let i = altSinir(l, bas); i < l.length && l[i].t <= son; i++) yield l[i];
}
const donemGetir = () => (hafif() ? undefined : getir(...aralik()));

/* ---------- Görünüm ---------- */

// Zaman şeridinin aralığı: seçili dönem ya da ana depremden sonraki süre
function aralik() {
    const son = Date.now();
    if (ana) return [ana.t, Math.min(ana.t + Math.min(sure, pencereMs(ana.mag)), son)];
    if (donem === "tum") return [yilBasi(dizin.yillar[0].yil), son];
    if (DONEMLER[donem]) return [son - DONEMLER[donem][1], son];
    if (OZEL.test(donem)) {
        const [a, b] = donem.split("_").map((g) => Date.parse(`${g}T00:00:00+03:00`));
        return [a, Math.min(b + GUN - 1, son)];
    }
    return [yilBasi(Number(donem)), Math.min(yilBasi(Number(donem) + 1) - 1, son)];
}
const simdi = () => (an === null ? aralik()[1] : an);
const kapsamda = (d) => (nokta ? uzaklikKm(nokta, d) <= CEVRE_KM : il < 0 || ilNo(d.bolge) === il);

function gecer(d) {
    if (d.mag < filtre.enAz || d.mag > filtre.enCok) return false;
    // Derinliği bilinmeyen deprem, derinlik seçilince elenir.
    if ((filtre.derAz || filtre.derCok !== Infinity) && !(Number.isFinite(d.der) && d.der >= filtre.derAz && d.der <= filtre.derCok)) return false;
    return !filtre.yer || (filtre.yer === "kara") === (d.bolge < ACIK);
}

// Dönemde görünen depremler, büyükten küçüğe. Artçılar da kendi merkez üssünde durur.
let bellek = {};
let kare = 0;                 // süren oynatmanın çizim isteği
function adaylar() {
    const anahtar = [surum, Boolean(yukleniyor), il, nokta?.lat, nokta?.lon, hikaye?.h.id, donem, JSON.stringify(filtre), filtre.enCok, filtre.derCok, sure, ana?.t, Math.floor(Date.now() / 15e3)].join();
    if (bellek.anahtar === anahtar) return bellek;
    const [bas, son] = dizin ? aralik() : [0, 0];
    const zamanli = [];
    const ilSay = new Uint32Array(81);
    const dizide = hikaye?.h.yalniz && hikaye.h.adimlar.map((x) => Date.parse(x.t));
    if (dizin) for (const d of (hafif() ? secmede : aralikta)(bas, son)) {
        if (ana) {
            if (d === ana || (d.ana === ana && gecer(d))) zamanli.push(d);
            continue;
        }
        if (dizide && !dizide.some((t) => Math.abs(t - d.t) < 2000)) continue;
        if (!gecer(d) || (filtre.artcili && !d.artci) || (filtre.artci === "gizle" && d.ana)) continue;
        const no = ilNo(d.bolge);
        if (no >= 0) ilSay[no]++;
        if (kapsamda(d)) zamanli.push(d);
    }
    if (ana && !zamanli.includes(ana)) zamanli.unshift(ana);
    // Yüz binlerce kayıtta sort yavaş kalır; büyüklük 0,1 adımlı olduğundan kovalara dağıtmak yeter.
    const kova = [];
    for (let i = zamanli.length - 1; i >= 0; i--) (kova[Math.round(zamanli[i].mag * 10)] ||= []).push(zamanli[i]);
    const gorunen = kova.reverse().flat();
    bellek = { anahtar, gorunen, zamanli, ilSay, bas, son };
    return bellek;
}

const acikDeniz = (d) => denizAdi(d.lon, d.lat);
function yerYaz(d) {
    const o = d.kayitlar?.[0];
    if (o && o.kaynak !== "emsc") return d.yer;
    if (d.bolge >= ACIK_DENIZ) return acikDeniz(d);
    return d.bolge >= ACIK ? `${illerAd[d.bolge - ACIK]} açıkları` : illerAd[d.bolge];
}

// Geçmiş yıllara bakarken yaş renkleri anlamsızdır.
const renkli = () => Boolean(ana ? Date.now() - ana.t < 30 * GUN : DONEMLER[donem]);

function goster() {
    if (!harita || !dizin) return;
    const a = adaylar();
    const s = simdi();
    if (secili && (secili.t > s || !a.gorunen.includes(secili))) secili = null;
    if (sarsinti && secili !== sarsinti.deprem) sarsintiKapat();
    harita.ayarla(a.gorunen, { secili, an: s, renkli: renkli(), ana });
    kalabalikYaz(a);
    baslikYaz(a, s);
    zamanYaz();
    seritCiz();
    kartYaz();
    anlatiYaz();
    derinYaz(a, s);
    listeYaz(a, s);
    durumYaz();
}

function gecen(t) {
    const dk = Math.max(0, Math.round((Date.now() - t) / 60e3));
    if (dk < 60) return `${dk} dk önce`;
    if (dk < 24 * 60) return `${Math.floor(dk / 60)} sa önce`;
    return zamanYazi(t);
}

function durumYaz() {
    const gelen = KAYNAKLAR.filter((k) => alindi[k]);
    const eksik = KAYNAKLAR.filter((k) => !(Date.now() - alindi[k] < 10 * 60e3));
    let m;
    if (!gelen.length) m = ilkYukleme ? "Yükleniyor" : "Canlı veri alınamadı, yeniden deneniyor";
    else {
        m = `Güncellendi ${saatB.format(Math.max(...gelen.map((k) => alindi[k])))}`;
        if (eksik.length) m += `. Alınamayan: ${eksik.map((k) => ADLAR[k]).join(", ")}`;
    }
    if ($("durum").textContent !== m) $("durum").textContent = m;
}

// Dönem tam yıllardan oluşuyorsa [ilk, son]
function tamYillar() {
    if (/^\d{4}$/.test(donem)) return [Number(donem), Number(donem)];
    const m = donem.match(/^(\d{4})-01-01_(\d{4})-12-31$/);
    return m && [Number(m[1]), Number(m[2])];
}
const donemAdi = () => (tamYillar() ? [...new Set(tamYillar())].join("-") : DONEMLER[donem]?.[0] || (donem === "tum" ? "Tüm yıllar" : donem.split("_").map((g) => kisaGunB.format(Date.parse(`${g}T12:00:00Z`))).join(" - ")));

// Çok sık görünümde küçükleri tek basışla ayıklama önerisi, deprem sayısının yanında
function kalabalikYaz(a) {
    const esik = a.gorunen.length > 3000 && an === null && [2, 3, 4, 5].find((m) => m > filtre.enAz && a.gorunen.findIndex((d) => d.mag < m) <= 1500);
    $("kalabalik").hidden = !esik;
    if (esik) {
        $("kalabalik").textContent = `Yalnızca ${esik}+ göster`;
        $("kalabalik").onclick = () => filtreSec({ enAz: esik });
    }
}

// "Tümü", "3+", "En çok 4", "3-4"
function aralikYazi(a, b, birim = "") {
    const f = (n) => n.toLocaleString("tr-TR");
    if (b === Infinity) return a ? `${f(a)}+${birim}` : "Tümü";
    if (a === b) return f(a) + birim;
    return `${a ? `${f(a)}-` : "En çok "}${f(b)}${birim}`;
}
const kucuk = (m) => m.replace(/^\p{L}/u, (h) => h.toLocaleLowerCase("tr"));
const secenekAdi = (k) => document.querySelector(`[data-f="${k}"] [data-v="${filtre[k]}"]`).textContent;
// Üst çubukta yalnızca varsayılandan farklı filtreler durur; üstüne basınca o filtre kalkar.
function etkinYaz() {
    const { enAz, enCok, derAz, derCok, artci, artcili, yer, fay, fayTur } = filtre;
    const l = [
        !DONEMLER[donem] && donem !== "tum" && [donemAdi(), () => donemSec("24s")],
        (enAz || enCok !== Infinity) && [`Büyüklük ${kucuk(aralikYazi(enAz, enCok))}`, () => filtreSec({ enAz: 0, enCok: Infinity })],
        (derAz || derCok !== Infinity) && [`Derinlik ${kucuk(aralikYazi(derAz, derCok, " km"))}`, () => filtreSec({ derAz: 0, derCok: Infinity })],
        artci && ["Olası artçılar gizli", () => filtreSec({ artci: "" })],
        artcili && ["Artçısı olanlar", () => filtreSec({ artcili: false })],
        yer && [secenekAdi("yer"), () => filtreSec({ yer: "" })],
        fay && [fayTur ? `${fay === "buyuk" ? "Büyük " : ""}${fay === "buyuk" ? kucuk(secenekAdi("fayTur")) : secenekAdi("fayTur")} faylar` : fay === "buyuk" ? "Büyük faylar" : "Fay hatları", () => filtreSec({ fay: "", fayTur: "" })]
    ].filter(Boolean);
    const kap = $("etkinler");
    const anahtar = l.map(([m]) => m).join();
    if (kap.dataset.anahtar !== anahtar) {
        kap.dataset.anahtar = anahtar;
        kap.replaceChildren(...l.map(([m]) => el("button", { type: "button", textContent: m, ariaLabel: `${m}, kaldır` })));
    }
    // Yazı aynı kalsa da işlev güncel duruma bağlanır.
    l.forEach(([, kaldir], i) => { kap.children[i].onclick = () => { kaldir(); (kap.children[0] || $("filtreAc")).focus(); }; });
    kap.hidden = !l.length;
    $("temizle").hidden = !l.length;
}

function filtreYaz() {
    const bas = (kap, ad, v) => { for (const b of kap.children) b.setAttribute("aria-pressed", b.dataset[ad] === v); };
    bas($("donem"), "d", donem);
    yilKay.yaz(...(tamYillar() || [-Infinity, Infinity]), Boolean(tamYillar()));
    magKay.yaz(filtre.enAz, filtre.enCok);
    derKay.yaz(filtre.derAz, filtre.derCok);
    const [a, b] = OZEL.test(donem) ? donem.split("_") : ["", ""];
    $("tarihBas").value = a;
    $("tarihSon").value = b;
    for (const k of document.querySelectorAll("[data-f]")) bas(k, "v", filtre[k.dataset.f]);
    $("artcili").checked = filtre.artcili;
    harita?.fayFiltre({ goster: filtre.fay, tur: filtre.fayTur });
    etkinYaz();
}

function filtreSec(yeni) {
    // Artçı ayarı bütün haritayı ilgilendirir; açık dizi kapanır.
    if (ana && ("artci" in yeni || "artcili" in yeni)) ilAc(il, false, nokta);
    hikaye = null;
    dur();
    an = null;
    filtre = { ...filtre, ...yeni };
    if (filtre.enCok < filtre.enAz) filtre.enCok = Infinity;
    sayfa = SAYFA;
    filtreYaz();
    goster();
    adresYaz(false);
    donemGetir();
}

const kapsamAdi = () => (nokta ? (nokta.ben ? "Bulunduğun yer" : "Seçtiğin yer") : il >= 0 ? illerAd[il] : "Türkiye");

function sekmeSec(s) {
    sekme = s;
    for (const x of $("sekme").children) x.setAttribute("aria-pressed", x.dataset.s === s);
    goster();
    $("liste").scrollTop = 0;
}

function baslikYaz(a, s) {
    $("geri").hidden = !ana && il < 0 && !nokta;
    $("geri").textContent = ana ? kapsamAdi() : "Türkiye";
    $("baslik").textContent = ana ? `${sayiB.format(ana.mag)} ${yerYaz(ana)}` : kapsamAdi();
    const iller = sekme === "il";
    $("ilAra").hidden = !iller;
    $("sira").hidden = sekme !== "deprem";
    $("konumum").setAttribute("aria-pressed", sira === "yakin");

    const say = an === null ? a.gorunen.length : a.gorunen.reduce((n, d) => n + (d.t <= s && d.t >= a.bas), 0);
    let ozet;
    if (yukleniyor) ozet = "Yükleniyor";
    else if (ana) ozet = `${adetB.format(say - 1)} olası artçı`;
    else ozet = `${adetB.format(say)} deprem`;
    $("uygula").textContent = ana ? "Artçıları göster" : `${adetB.format(a.gorunen.length)} depremi göster`;
    if (nokta && !ana && !yukleniyor) ozet += `, ${CEVRE_KM} km çevresinde`;
    if ($("sayi").textContent !== ozet) $("sayi").textContent = ozet;
}

// Büyüklük rakamı depremle birlikte büyür ve kalınlaşır.
function magEl(mag) {
    const b = el("b", { textContent: sayiB.format(mag) });
    b.style.setProperty("--m", Math.max(0, Math.min(1, (mag - 1) / 6)).toFixed(2));
    return b;
}

let listeAnahtar = "";
let listeZamani = 0;
let sayfa = SAYFA;
function listeYaz(a, s) {
    // Oynatırken liste saniyede en çok iki kez yazılır.
    if (oynuyor && performance.now() - listeZamani < 500) return;
    listeZamani = performance.now();
    if (sekme === "gecmis") return gecmisYaz();
    const iller = sekme === "il";
    const aranan = $("ilAra").value.trim().toLocaleLowerCase("tr");
    const anahtar = [a.anahtar, iller, hikaye?.h.id, ben?.lat, ben?.lon, aranan, sira, sayfa, an === null ? "" : Math.floor(s / 1000), secili?.t, yukleniyor, ilkYukleme].join();
    if (anahtar === listeAnahtar) return;
    listeAnahtar = anahtar;
    const odak = document.activeElement?.dataset?.id;
    if (iller) {
        const l = illerAd.map((ad, no) => ({ ad, no, n: a.ilSay[no] }))
            .filter((u) => u.ad.toLocaleLowerCase("tr").includes(aranan))
            .sort((x, y) => y.n - x.n || x.ad.localeCompare(y.ad, "tr"));
        const enCok = Math.max(1, ...a.ilSay);
        $("liste").replaceChildren(...l.map((u) => {
            const b = el("button", { type: "button", className: "ilSatir", onclick: () => ilAc(u.no) }, el("span", { textContent: u.ad }), el("b", { textContent: adetB.format(u.n) }));
            b.dataset.id = `il${u.no}`;
            b.style.setProperty("--oran", u.n / enCok);
            b.onpointerenter = () => harita.ilVurgula(u.no);
            b.onpointerleave = () => harita.ilVurgula(-1);
            return el("li", {}, b);
        }));
        if (!l.length) $("liste").append(el("li", { className: "bos", textContent: "Böyle bir il yok." }));
    } else {
        const l = (sira === "buyuk" ? a.gorunen : a.zamanli).filter((d) => d.t <= s);
        if (sira === "yeni") l.reverse();
        if (sira === "yakin") {
            const km = new Map(l.map((d) => [d, uzaklikKm(nokta || ben, d)]));
            l.sort((x, y) => km.get(x) - km.get(y));
        }
        $("liste").replaceChildren(...l.slice(0, sayfa).map((d) => {
            const b = el("button", { type: "button", onclick: () => { harita.goster(d); sec(d); } },
                el("i", { className: renkli() ? ["yeni", "orta", "", "sonuk"][yasi(d.t, s)] : `b${sinifi(d.mag)}` }),
                magEl(d.mag),
                el("span", {}, yerYaz(d),
                    el("small", { textContent: an === null ? gecen(d.t) : zamanYazi(d.t) }),
                    ...(ilkOlcum(d) ? [el("small", { textContent: "EMSC ilk ölçümü" })] : []),
                    ...(ben || nokta ? [el("small", { textContent: uzakYazi(d) })] : []),
                    ...(!ana && d.artci && an === null ? [el("small", { className: "grup", textContent: `${adetB.format(d.artci)} olası artçı` })] : [])));
            b.dataset.id = d.t;
            if (d === secili) b.setAttribute("aria-current", "true");
            return el("li", {}, b);
        }));
        if (l.length > sayfa) {
            $("liste").append(el("li", {}, el("button", { type: "button", className: "dahasi", textContent: `Daha fazla göster (${adetB.format(l.length - sayfa)})`, onclick: () => { sayfa += SAYFA; goster(); } })));
        }
        if (!l.length && !ilkYukleme && !yukleniyor) {
            const uzun = { "24s": "30g", "7g": "30g", "30g": "tum" }[donem];
            const { fay, fayTur } = filtre;
            const suzulu = Object.keys(BOS_FILTRE).some((k) => k !== "fay" && k !== "fayTur" && filtre[k] !== BOS_FILTRE[k]);
            const dugme = (textContent, onclick) => el("button", { type: "button", textContent, onclick });
            $("liste").append(el("li", { className: "bos" },
                an !== null ? "Bu ana kadar deprem yok." : suzulu ? "Bu filtrelere uyan deprem yok." : "Bu dönemde deprem yok.",
                ...(suzulu && an === null ? [dugme("Filtreleri temizle", () => filtreSec({ ...BOS_FILTRE, fay, fayTur }))] : []),
                ...(uzun && an === null ? [dugme(`${uzun === "tum" ? "Tüm yıllara" : "Son 30 güne"} bak`, () => donemSec(uzun))] : [])));
        }
    }
    if (odak) [...$("liste").querySelectorAll("button")].find((b) => b.dataset.id === odak)?.focus({ preventScroll: true });
}

const uzakYazi = (d) => `${nokta && !nokta.ben ? "Seçtiğin yere" : "Sana"} ${adetB.format(Math.round(uzaklikKm(nokta || ben, d)))} km uzakta`;

/* ---------- Geçmiş sekmesi ---------- */

// Türkiye, il ya da seçilen yer için 1904'ten bugüne özet. Dönem ve filtrelerden bağımsızdır.
function gecmisYaz() {
    const l = [...secme, ...canli.filter((d) => d.mag >= SECME)].filter(kapsamda);
    const anahtar = ["gecmis", il, nokta?.lat, nokta?.lon, l.length, l.at(-1)?.t].join();
    if (anahtar === listeAnahtar) return;
    listeAnahtar = anahtar;
    const turkiye = il < 0 && !nokta;
    const parca = [];
    parca.push(el("li", { className: "ozet bitisik" }, el("button", { type: "button", id: "noktaSec", textContent: "Haritadan yer seç", onclick: () => modSec("nokta") })));
    if (turkiye) parca.push(el("li", { className: "ozet" }, el("h3", { textContent: "Adım adım izle" }),
        el("div", { className: "hikayeler" }, ...HIKAYELER.map((h) => el("button", { type: "button", textContent: h.ad, onclick: () => hikayeAc(h) })))));
    if (l.length) parca.push(el("li", { className: "ozet" }, ...yilGrafigi(l)));
    if (nokta) {
        const yakin = l.filter((d) => d.mag >= 5).reduce((x, d) => (!x || uzaklikKm(nokta, d) < uzaklikKm(nokta, x) ? d : x), null);
        if (yakin) parca.push(el("li", { className: "ozet bitisik" }, el("h3", { textContent: "5 ve üzeri en yakın deprem" })), satir(yakin));
    }
    const enler = turkiye ? l.filter((d) => d.mag >= 6).reverse() : [...l].sort((a, b) => b.mag - a.mag || b.t - a.t).slice(0, 10);
    parca.push(el("li", { className: enler.length ? "ozet bitisik" : "bos" }, enler.length
        ? el("h3", { textContent: turkiye ? `6 ve üzeri ${enler.length} deprem` : "En büyükler" })
        : `${nokta ? "Bu çevrede" : "Bu ilde"} 1904'ten beri 4 ve üzeri kayıtlı deprem yok.`), ...enler.map(satir));
    $("liste").replaceChildren(...parca);
}
const satir = (d) => el("li", {}, el("button", { type: "button", onclick: () => depremeGit(d.t) },
    el("i", { className: `b${sinifi(d.mag)}` }),
    magEl(d.mag),
    el("span", {}, yerYaz(d),
        el("small", { textContent: gunSaatYilB.format(d.t) }),
        ...(nokta || ben ? [el("small", { textContent: uzakYazi(d) })] : []),
        ...(d.artci ? [el("small", { className: "grup", textContent: `${adetB.format(d.artci)} olası artçı` })] : []))));

// Yıl başına 4 ve üzeri deprem sayısı. Grafiğin üstündeki görünmez sürgüyle yıl seçilir, düğme o yılı haritada açar.
function yilGrafigi(l) {
    const ilk = dizin.yillar[0].yil;
    const yil = Array.from({ length: yilNo(Date.now()) - ilk + 1 }, () => ({ n: 0, mag: 0 }));
    for (const d of l) {
        const y = yil[yilNo(d.t) - ilk];
        y.n++;
        y.mag = Math.max(y.mag, d.mag);
    }
    const enCok = Math.max(...yil.map((y) => y.n));
    const cizim = (i, y) => `M${i + 0.12} 100V${100 - (y.n / enCok) * 100}H${i + 0.88}V100Z`;
    const kap = el("div", { className: "yillar" });
    kap.innerHTML = `<svg viewBox="0 0 ${yil.length} 100" preserveAspectRatio="none" aria-hidden="true"><path class="tum"/><path class="secili"/></svg>`;
    kap.querySelector(".tum").setAttribute("d", yil.map((y, i) => (y.n ? cizim(i, y) : "")).join(""));
    const surgu = el("input", { type: "range", min: ilk, max: ilk + yil.length - 1, ariaLabel: "Yıl" });
    surgu.value = ilk + yil.findIndex((y) => y.n === enCok);
    kap.append(surgu);
    const yazi = el("output");
    const ac = el("button", { type: "button", onclick() {
        // Daha dar bir büyüklük filtresi grafikte sayılan depremleri gizlemesin.
        if (filtre.enAz > SECME) filtreSec({ enAz: SECME });
        donemSec(surgu.value);
        sekmeSec("deprem");
    } });
    const yaz = () => {
        const y = yil[surgu.value - ilk];
        yazi.replaceChildren(el("b", { textContent: surgu.value }), y.n ? `: ${adetB.format(y.n)} deprem, en büyüğü ${sayiB.format(y.mag)}` : ": kayıtlı deprem yok");
        surgu.setAttribute("aria-valuetext", yazi.textContent);
        ac.textContent = `${surgu.value} yılını aç`;
        kap.querySelector(".secili").setAttribute("d", y.n ? cizim(surgu.value - ilk, y) : "");
    };
    surgu.addEventListener("input", yaz);
    yaz();
    return [
        el("h3", { textContent: "Yıllara göre 4 ve üzeri depremler" }),
        el("div", { className: "yilUst" }, yazi, ac),
        kap,
        el("div", { className: "yilAlt" }, el("span", { textContent: ilk }), el("span", { textContent: yilNo(Date.now()) })),
        el("p", { textContent: `Toplam ${adetB.format(l.length)}. 1970'lerden önce çoğu küçük deprem kaydedilmemiş, eski yıllardaki az sayı sakinlik demek değil.` })
    ];
}

/* ---------- Seçilen yerin geçmişi ---------- */

// mod: "nokta" ya da null
function modSec(mod) {
    harita.modSec(mod);
    ipucuYaz(null);
    $("yonerge").hidden = !mod;
    if (!mod) return;
    if (secili) kartKapat();
    $("yonergeYazi").textContent = "Haritada bir yere bas.";
    $("yonergeKisa").textContent = "Konumumu kullan";
    $("yonergeKisa").focus({ preventScroll: true });
}

async function noktaAc(yer) {
    modSec(null);
    onceki ||= { donem, filtre };
    filtre = { ...filtre, enAz: Math.max(SECME, filtre.enAz), enCok: Infinity };
    donem = "tum";
    filtreYaz();
    ilAc(-1, false, yer);
    sekmeSec("gecmis");
    adresYaz(true);
}

// Nokta ya da anlatım kapanınca önceki dönem ve filtrelere dönülür.
function oncekineDon() {
    const o = onceki || { donem: "24s", filtre: { ...BOS_FILTRE } };
    onceki = null;
    filtre = o.filtre;
    donem = o.donem;
    filtreYaz();
    ilAc(-1);
    donemGetir();
}

/* ---------- Üç boyutlu görünüm ---------- */

let derinGecmis = [];
// Sol yanda kartlar durur; dar pencerede blok küçülmesin diye bir kısmı kartın altına girer.
const derinPay = () => (dar()
    ? { sol: 58, sag: 24, ust: 44, alt: 16 }
    : { sol: Math.min(385, document.querySelector(".harita").clientWidth * 0.55), sag: 70, ust: 40, alt: 40 });
function derinAc(d, adres = true) {
    dur();
    ipucuYaz(null);
    harita.fayVurgula(null);
    harita.gecis = null;
    if (sarsinti) sarsintiKapat();
    // Telefonda harita bu görünümde büyür; ölçüler çizimden önce yenilensin.
    document.querySelector(".harita").classList.add("ucBoyut");
    if (dar()) scrollTo({ top: document.querySelector(".harita").offsetTop, behavior: "instant" });
    secili = d;
    derinGecmis = [...secme].sort((a, b) => b.mag - a.mag);
    derin.ac(d, ana ? adaylar().gorunen.filter((x) => x !== d) : [], derinPay());
    goster();
    if (!adres) return;
    adresYaz(false);
    $("derin").focus({ preventScroll: true });
}
// Eğilme tersine oynar, harita kaldığı yerden sürer. hemen: başka bir görünüme geçiliyor.
function derinKapat(hemen = false) {
    if (derin?.acik) derin.kapat(hemen);
}
function derinYaz(a, s) {
    $("derinNot").hidden = !derin?.acik;
    if (!derin?.acik) return;
    const { eski, disarida, kat, en, arazi } = derin.ayarla(a.gorunen, derinGecmis, { an: s, renkli: renkli(), secili });
    const buyuk = [kat > 1.05 && `derinlik ${sayiB.format(kat)} kat`, arazi && `dağlar ${sayiB.format(arazi.kat)} kat`].filter(Boolean).join(", ");
    const m = [arazi?.yuzey && `Yüzey: ${arazi.yuzey}`, `Genişlik: ${Math.round(en)} km`, buyuk && `Büyütme: ${buyuk}`, eski && "Gri: 1904'ten beri 4 ve üzeri", disarida && `Daha derinde, çizilmeyen: ${adetB.format(disarida)}`].filter(Boolean).join("\n");
    const not = $("derinNot").querySelector("p");
    const yazi = derin.hazir ? m : "Yer şekilleri yükleniyor.";
    if (not.textContent !== yazi) not.textContent = yazi;
}

/* ---------- Sarsıntı ---------- */

async function sarsintiAc(d, adres = true) {
    const s = sarsintiBul(sarsintilar, d);
    if (!s) return;
    dur();
    try {
        const resim = await sarsintiAl(s, py, bolgeBul);
        // İnerken başka bir deprem seçilmiş olabilir.
        if (secili !== d || derin.acik) return;
        sarsinti = { deprem: d, iller: s.iller, resim };
        sarsintiBoyu(true);
    } catch (e) {
        console.warn(e);
        bildir("Sarsıntı haritası alınamadı.");
        return;
    }
    harita.sarsintiAyarla(sarsinti);
    harita.kutuyuGoster(s.kutu, dar() ? { sol: 10, sag: 10, ust: 20, alt: 215 } : { sol: 350, sag: 70, ust: 20, alt: 20 });
    goster();
    if (adres) adresYaz(false);
}
// Dizin yayımlandıktan sonraki büyük depremlerin haritası çıkmış mı, on dakikada bir bakılır.
// USGS 5,5 ve üzerini hazırlar; kurumların büyüklüğü biraz farklı olabildiği için eşik daha düşüktür.
let sarsintiBakis = 0;
let sarsintiIs = null;        // süren ya da son bakış
function yeniSarsintiBak() {
    if (Date.now() - sarsintiBakis < 10 * 60e3 || !sarsintilar.length) return sarsintiIs;
    const son = sarsintilar.at(-1).t + 60e3;
    if (!canli.some((d) => d.mag >= 5.2 && d.t > son && !sarsintiBul(sarsintilar, d))) return sarsintiIs;
    sarsintiBakis = Date.now();
    sarsintiIs = yeniSarsintilar().then((l) => {
        const yeni = l.filter((s) => !sarsintilar.some((x) => x.id === s.id));
        sarsintilar.push(...yeni);
        if (yeni.length) goster();
    }).catch(console.warn);
    return sarsintiIs;
}

// Telefonda kart büyür; harita da uzar ki sarsıntı alanı görünsün.
function sarsintiBoyu(acik) {
    document.querySelector(".harita").classList.toggle("sarsintili", acik);
    harita.boyutla();
}
function sarsintiKapat() {
    sarsinti = null;
    sarsintiBoyu(false);
    harita.sarsintiAyarla(null);
}
function sarsintiAciklama() {
    const olcek = el("ol", { className: "siddet" }, ...Object.entries(RENKLER).map(([m, r]) => {
        const li = el("li", { textContent: ROMA[m] });
        li.style.setProperty("--r", `rgb(${r})`);
        return li;
    }));
    return el("div", { className: "sarsinti" }, olcek, el("p", { textContent: "USGS'nin şiddet tahmini, her ilde en yüksek değer" }));
}

/* ---------- Adım adım anlatım ---------- */

function hikayeAc(h, adres = true) {
    onceki ||= { donem, filtre };
    filtre = { ...BOS_FILTRE, enAz: h.enAz || 0, fay: h.fay || "" };
    donem = h.donem;
    filtreYaz();
    ilAc(-1, false);
    hikaye = { h, no: 0 };
    an = Date.parse(h.adimlar[0].t) - 1000;
    if (sekme !== "deprem") sekmeSec("deprem");
    if (dar()) scrollTo({ top: 0 });
    harita.kutuyuGoster(h.kutu, hikayePay());
    goster();
    if (adres) adresYaz(true);
    const bekle = donemGetir();
    if (bekle) bekle.then(() => { if (hikaye?.h === h && !hikaye.no) adimSec(0); });
    else adimSec(0);
}
const hikayePay = () => (dar() ? { sol: 14, sag: 58, ust: 50, alt: 170 } : { sol: 370, sag: 80, ust: 70, alt: 50 });

// Zaman, önceki adımdan yenisine akarak ilerler.
function adimSec(no) {
    dur();
    hikaye.no = no;
    secili = null;
    const hedef = Date.parse(hikaye.h.adimlar[no].t) + 1000;
    const { zamanli, gorunen } = adaylar();
    const bas = no ? Date.parse(hikaye.h.adimlar[no - 1].t) + 1000 : hedef - 2000;
    const vurgu = (d) => { if (d.mag >= 5.5) harita.halka(d); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !gorunen.length) { an = hedef; goster(); return; }
    let i = altSinir(zamanli, bas);
    const t0 = performance.now();
    const boy = no ? 2500 : 1;
    const adim = (z) => {
        const f = Math.max(0, Math.min(1, (z - t0) / boy));
        an = bas + (hedef - bas) * f;
        for (; i < zamanli.length && zamanli[i].t <= an; i++) vurgu(zamanli[i]);
        goster();
        if (f < 1) kare = requestAnimationFrame(adim);
    };
    kare = requestAnimationFrame(adim);
    goster();
}

function anlatiYaz() {
    $("anlati").hidden = !hikaye || Boolean(secili);
    if (!hikaye) return;
    const { h, no } = hikaye;
    const adim = h.adimlar[no];
    const [b, g, d, k] = h.kutu;
    const bul = (t) => secme.find((x) => Math.abs(x.t - Date.parse(t)) < 2000);
    const yazi = yukleniyor ? "Yükleniyor" : adim.yazi({
        say: (t0, t1) => adetB.format(adaylar().zamanli.filter((x) => x.t > Date.parse(t0) + 1000 && x.t <= Date.parse(t1) && x.lon >= b && x.lon <= d && x.lat >= g && x.lat <= k).length),
        km: (t1, t2) => adetB.format(Math.round(uzaklikKm(bul(t1), bul(t2))))
    });
    for (const [id, m] of [["anlatiAd", h.ad], ["adimAd", adim.ad], ["adimYazi", yazi], ["adimNo", `${no + 1} / ${h.adimlar.length}`], ["adimIleri", no === h.adimlar.length - 1 ? "Bitir" : "Sonraki"]])
        if ($(id).textContent !== m) $(id).textContent = m;
    $("adimGeri").disabled = !no;
}
const hikayeKapat = () => { hikaye = null; oncekineDon(); sekmeSec("gecmis"); };

// d: deprem, { fay } ya da { il }
function ipucuYaz(d, x, y) {
    const i = $("ipucu");
    i.hidden = !d || d === secili;
    if (i.hidden) return;
    if (d.fay) {
        const { ad, tur, hiz } = d.fay;
        i.replaceChildren(el("b", { textContent: ad || "Adı kayıtlı olmayan fay" }), el("br"),
            [tur, hiz && `yılda yaklaşık ${sayiB.format(hiz)} mm`].filter(Boolean).join(", "));
    } else if (d.il !== undefined) {
        i.replaceChildren(el("b", { textContent: illerAd[d.il] }), ...(ana ? [] : [`  ${adetB.format(adaylar().ilSay[d.il])} deprem`]));
    } else {
        i.textContent = `${sayiB.format(d.mag)}  ${yerYaz(d)}, ${gecen(d.t)}`;
    }
    const sag = Math.max(8, Math.min(x + 14, i.parentNode.clientWidth - i.offsetWidth - 8));
    i.style.transform = `translate(${sag}px, ${Math.max(y - i.offsetHeight - 12, 6)}px)`;
}

// Depremin adresini panoya koyar; adres çubuğundaki adresle aynıdır.
async function paylas(e) {
    try {
        await navigator.clipboard.writeText(location.href);
        bildir("Bağlantı kopyalandı");
    } catch (hata) {
        bildir("Kopyalanamadı. Bağlantıyı adres çubuğundan alabilirsin.");
    }
}

let bildirimSil = 0;
function bildir(m, ac) {
    $("bildirim").replaceChildren(ac ? el("button", { type: "button", textContent: m, onclick() { $("bildirim").hidden = true; ac(); } }) : m);
    $("bildirim").hidden = false;
    clearTimeout(bildirimSil);
    bildirimSil = setTimeout(() => { $("bildirim").hidden = true; }, ac ? 12000 : 4000);
}

function siraSec(s) {
    sira = s;
    $("sira").value = s;
    sayfa = SAYFA;
    if (sekme !== "deprem") sekmeSec("deprem");
    goster();
    $("liste").scrollTop = 0;
}

// Konum yalnızca istenince sorulur; hiçbir yere gönderilmez ve kaydedilmez.
function yakinSec() {
    $("sira").value = sira;
    konumAl(() => siraSec("yakin"));
}
function konumAl(sonra) {
    if (ben) { sonra(); return; }
    if (!navigator.geolocation) { bildir("Bu tarayıcı konum vermiyor."); return; }
    bildir("Konumun alınıyor");
    navigator.geolocation.getCurrentPosition((p) => {
        ben = { lat: p.coords.latitude, lon: p.coords.longitude };
        $("bildirim").hidden = true;
        harita.benAyarla(ben);
        sonra();
    }, (e) => bildir(e.code === 1 ? "Konum izni verilmedi. Tarayıcı ayarlarından açabilirsin." : "Konumun alınamadı."), { maximumAge: 10 * 60e3, timeout: 15e3 });
}
// İkinci basışta konum haritadan kalkar.
function yakinKapat() {
    ben = null;
    harita.benAyarla(null);
    siraSec("yeni");
}

// Türkiye'deki kurumların kaydı gelene kadar EMSC'nin ilk değeri belirgin biçimde yanılabilir.
const ilkOlcum = (d) => Boolean(d.kayitlar) && Date.now() - d.t < GUN
    && d.kayitlar.every((o) => o.kaynak === "emsc" && (!o.aktaran || /^EMSC/i.test(o.aktaran)));

function kartYaz() {
    const k = $("kart");
    k.classList.toggle("dizide", Boolean(ana));
    k.hidden = !secili;
    if (!secili) return;
    const d = secili;
    const dl = el("dl");
    const aktaran = (o) => (o.kaynak === "emsc" && o.aktaran && !/^EMSC/i.test(o.aktaran) ? { KAN: "Kandilli", KOERI: "Kandilli", ISK: "Kandilli", DDA: "AFAD" }[o.aktaran.toUpperCase()] || o.aktaran : "");
    const adlar = new Set(d.kayitlar?.map((o) => ADLAR[o.kaynak]));
    for (const o of d.kayitlar || [{ kaynak: d.usgs ? "usgs" : "emsc", mag: d.mag, der: d.der }]) {
        const der = Number.isFinite(o.der) ? `${d.kayitlar ? sayiB.format(o.der) : o.der} km` : "";
        const dd = el("dd", {}, el("b", { textContent: sayiB.format(o.mag) }), der, ...(der ? [el("span", { textContent: " derinde" })] : []));
        // EMSC, AFAD ya da Kandilli ölçümünü aktarmış olabilir; kurumun kendi kaydı varken yinelenmez.
        const a = aktaran(o);
        if (adlar.has(a)) continue;
        if (a) dd.append(el("br"), `${a} verisi`);
        dl.append(el("div", {}, el("dt", { textContent: ADLAR[o.kaynak] }), dd));
    }
    const ek = el("div", { className: "artci" });
    if (d === ana) {
        const l = adaylar().gorunen.filter((x) => x !== ana);
        if (l.length) ek.append(`En büyük olası artçı ${sayiB.format(l[0].mag)}`);
    } else if (d.ana) {
        ek.append(`${sayiB.format(d.ana.mag)} büyüklüğündeki depremin olası artçısı`);
        // Telefonda yer dardır: aynı bilgiyi altındaki düğme verir.
        if (!ana && !derin.acik) ek.classList.add("tekrar");
    }
    const uc = derin.acik;
    const islem = el("div", { className: "islem" },
        ...(!uc && Number.isFinite(d.der) ? [el("button", { type: "button", id: "derinAc", textContent: "Yer altında göster", onclick: () => derinAc(d) })] : []),
        ...(!uc && sarsintiBul(sarsintilar, d) ? [el("button", { type: "button", id: "sarsintiAc", textContent: sarsinti ? "Sarsıntıyı gizle" : "Sarsıntıyı göster", onclick: () => (sarsinti ? (sarsintiKapat(), goster(), adresYaz(false)) : sarsintiAc(d)) })] : []),
        ...(d.artci && !ana ? [el("button", { type: "button", textContent: "Olası artçılarını aç", onclick: () => diziAc(d) })] : []),
        ...(d.ana && !ana ? [el("button", { type: "button", textContent: `Ana depremi aç (${sayiB.format(d.ana.mag)})`, onclick: () => diziAc(d.ana) })] : []));
    const kopya = el("button", { type: "button", id: "paylas", className: "kapat", ariaLabel: "Bağlantıyı kopyala", title: "Bağlantıyı kopyala", onclick: paylas });
    kopya.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M11.5 8.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"/></svg>';
    k.replaceChildren(
        el("h2", { textContent: yerYaz(d) }),
        el("p", { textContent: `${zamanYazi(d.t)}${Date.now() - d.t < GUN ? `, ${gecen(d.t)}` : ""}` }),
        ...(ben || nokta ? [el("p", { textContent: uzakYazi(d) })] : []),
        dl,
        ...(ilkOlcum(d) ? [el("p", { className: "ilk", textContent: "İlk ölçüm. AFAD ve Kandilli kaydı henüz yok, büyüklük değişebilir." })] : []),
        ...(uc && VARSAYILAN.has(d.der) ? [el("p", { textContent: `Derinliği ölçülmemiş olabilir; ${d.der} km kataloglarda sık yazılan varsayılan bir değerdir.` })] : []),
        ek,
        ...(sarsinti ? [sarsintiAciklama()] : []),
        ...(islem.childNodes.length ? [islem] : []),
        kopya,
        el("button", { type: "button", className: "kapat", ariaLabel: "Kapat", textContent: "×", onclick: () => (d === ana && !derin.acik ? geri() : kartKapat()) }));
    if (uc) k.classList.remove("yukari");
    else harita.kartiYerlestir(k, d);
}

/* ---------- Gezinme: Türkiye, il, deprem ---------- */

const dar = () => innerWidth <= 860;
const pay = () => (dar() ? { sol: 24, sag: 60, ust: 30, alt: 40 } : { sol: ana ? 380 : 60, sag: 80, ust: 70, alt: 80 });
const temizle = () => {
    derinKapat(true);
    hikaye = null;
    dur();
    an = null;
    sayfa = SAYFA;
    harita.fayVurgula(null);
    ipucuYaz(null);
    $("liste").scrollTop = 0;
};

function sec(d) {
    // Üç boyutlu görünüm açıkken listeden seçilen depremin kendi bloğuna geçilir.
    if (derin.acik) {
        if (Number.isFinite(d.der)) derinAc(d);
        else { secili = d; derinKapat(); goster(); }
        return;
    }
    if (!ana && !hikaye && d.artci) { diziAc(d); return; }
    harita.fayVurgula(null);
    ipucuYaz(null);
    secili = d;
    goster();
    adresYaz(false);
    if (!dar()) document.querySelector("#liste [aria-current]")?.scrollIntoView({ block: "nearest" });
}
function kartKapat() {
    if (derin.acik) { derinKapat(); return; }
    secili = null;
    goster();
    adresYaz(false);
}

async function diziAc(d, adres = true) {
    temizle();
    ana = d;
    secili = d;
    if (sekme !== "deprem") sekmeSec("deprem");
    etkinYaz();
    sure = Infinity;
    sureYaz();
    if (adres) adresYaz(true);
    goster();
    await getir(...aralik());
    if (ana === d) diziyeYaklas();
}

function ilAc(no, adres = true, yer = null) {
    temizle();
    il = no;
    nokta = yer;
    // Noktadan ile geçilince seçili dönem ve filtreler kalır.
    if (no >= 0) onceki = null;
    ana = secili = null;
    $("ilAra").value = "";
    if (sekme === "il" && no >= 0) sekmeSec("deprem");
    etkinYaz();
    harita.ilSec(no);
    harita.cevreAyarla(yer && { ...yer, km: CEVRE_KM });
    if (yer) harita.cevreyeGit(pay());
    else if (no >= 0) harita.ileGit(no, pay());
    else harita.tumu();
    goster();
    if (adres) adresYaz(true);
}

// Bir üst görünüme döner: artçılardan ile ya da Türkiye'ye, ilden Türkiye'ye.
function geri() {
    if (hikaye) hikayeKapat();
    else if (ana) ilAc(il, true, nokta);
    else if (nokta) oncekineDon();
    else if (il >= 0) ilAc(-1);
}

async function donemSec(d, adres = true) {
    if (ana) ilAc(il, false, nokta);
    temizle();
    donem = d;
    secili = null;
    filtreYaz();
    if (adres) adresYaz(false);
    goster();
    await donemGetir();
}

// Zamanı bilinen bir arşiv depremini yılıyla birlikte açar.
async function depremeGit(t) {
    if (t < dizin.son) {
        await donemSec(String(yilNo(t)), false);
        await getir(t, t);
    }
    const d = [...aralikta(t - 1500, t + 1500)][0];
    if (!d) return;
    // Açık filtreler bu depremi gizliyorsa temizlenir, yoksa basınca bir şey olmaz.
    if (!gecer(d) || (filtre.artcili && !d.artci) || (filtre.artci && d.ana)) filtreSec({ ...BOS_FILTRE, fay: filtre.fay, fayTur: filtre.fayTur });
    if (sekme !== "deprem") sekmeSec("deprem");
    if (d.artci) diziAc(d);
    else { harita.goster(d); sec(d); }
}

function adresYaz(yeni) {
    const q = new URLSearchParams();
    if (il >= 0) q.set("il", illerAd[il]);
    const yuvarla = (p) => `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
    // Kullanıcının kendi konumu adrese yazılmaz; paylaşılan bağlantıyla dışarı çıkmasın.
    if (nokta && !nokta.ben) q.set("nokta", yuvarla(nokta));
    if (hikaye) q.set("anlati", hikaye.h.id);
    if (donem !== "24s") q.set("donem", donem);
    if (filtre.enAz) q.set("enaz", filtre.enAz);
    if (filtre.enCok !== Infinity) q.set("encok", filtre.enCok);
    if (filtre.derAz) q.set("deraz", filtre.derAz);
    if (filtre.derCok !== Infinity) q.set("dercok", filtre.derCok);
    for (const k of ["artci", "yer", "fay", "fayTur"]) if (filtre[k]) q.set(k, filtre[k]);
    if (filtre.artcili) q.set("artcili", 1);
    if (ana || secili) q.set("d", Math.floor((ana || secili).t / 1000));
    if (derin?.acik && secili) q.set("derin", 1);
    if (sarsinti) q.set("sarsinti", 1);
    const u = `${location.pathname}${q.size ? `?${q}` : ""}`;
    if (u !== location.pathname + location.search) history[yeni ? "pushState" : "replaceState"](null, "", u);
}
async function adresOku() {
    const q = new URLSearchParams(location.search);
    const sayilar = (k, n) => { const l = (q.get(k) || "").split(",").map(Number); return l.length === n && q.has(k) && l.every((x) => x > 20 && x < 50) ? l : null; };
    const uc = q.has("derin");
    const sars = q.has("sarsinti");
    const yer = sayilar("nokta", 2);
    ilAc(yer ? -1 : illerAd.indexOf(q.get("il")), false, yer && { lat: yer[0], lon: yer[1] });
    onceki = null;
    const h = HIKAYELER.find((x) => x.id === q.get("anlati"));
    if (h) { hikayeAc(h, false); return; }
    const secenek = (k) => (document.querySelector(`[data-f="${k}"] [data-v="${CSS.escape(q.get(k) || "")}"]`) ? q.get(k) || "" : "");
    filtre = {
        enAz: Number(q.get("enaz")) || 0, enCok: Number(q.get("encok")) || Infinity,
        derAz: Number(q.get("deraz")) || 0, derCok: Number(q.get("dercok")) || Infinity, artci: secenek("artci"), yer: secenek("yer"), fay: secenek("fay"), fayTur: secenek("fayTur"), artcili: q.has("artcili")
    };
    const d = q.get("donem");
    const gecerli = DONEMLER[d] || (OZEL.test(d) && d.split("_").every((g) => Date.parse(g))) || d === "tum" || dizin.yillar.some((y) => String(y.yil) === d) || d === String(yilNo(Date.now()));
    await donemSec(gecerli ? d : "24s", false);
    if (yer && !q.has("d")) sekmeSec("gecmis");
    const t = Number(q.get("d")) * 1000;
    if (!t) return;
    if (t < dizin.son) await getir(t, t);
    // "Son 24 saat"teyken paylaşılan bağlantı ertesi gün de açılsın: deprem dönemin dışında kaldıysa yılına geçilir.
    if (t < aralik()[0] - 1000 || t > aralik()[1]) await donemSec(String(yilNo(t)), false);
    const l = [...aralikta(t - 1500, t + 1500)];
    const x = l.find((y) => Math.floor(y.t / 1000) * 1000 === t) || l[0];
    if (x?.artci) await diziAc(x, false);
    else if (x) { secili = x; harita.goster(x); goster(); }
    if (x && uc && Number.isFinite(x.der)) derinAc(x, false);
    else if (x && sars) { await dizinHazir; await yeniSarsintiBak(); sarsintiAc(x, false); }
}
addEventListener("popstate", adresOku);
$("geri").addEventListener("click", geri);

/* ---------- Zaman şeridi ---------- */

const serit = $("serit");
const sc = serit.getContext("2d");
// Sürgünün düğmesi genişliğinin yarısı kadar içeride durur; çizim de aynı payı kullanır.
const PAY = 8;

// Türkiye saatiyle bölmeler: [zaman, yazı]
function bolmeler(bas, son) {
    const boy = son - bas;
    const l = [];
    if (boy > 500 * GUN) {
        const enAzYil = boy / (365 * GUN) / (dar() ? 5 : 10);
        const yil = [1, 2, 5, 10, 20].find((x) => x >= enAzYil) || 50;
        const ay = boy < 1100 * GUN ? 6 : 12 * yil;
        for (let y = yilNo(bas); y <= yilNo(son); y++) for (let m = 0; m < 12; m += Math.min(ay, 12)) {
            if (ay > 12 && y % yil) continue;
            l.push([Date.UTC(y, m, 1) - 3 * SAAT, ay < 12 ? ayYilB : bicim({ year: "numeric" })]);
        }
    } else if (boy > 60 * GUN) {
        const adim = dar() ? 2 : 1;
        for (let m = 0, y = yilNo(bas); m < 30; m += adim) l.push([Date.UTC(y, m, 1) - 3 * SAAT, ayB]);
    } else {
        const adim = boy > 12 * GUN ? 5 * GUN : boy > 2 * GUN ? GUN : boy > 2 * SAAT ? 3 * SAAT : SAAT / 6;
        for (let t = Math.ceil((bas + 3 * SAAT) / adim) * adim - 3 * SAAT; t < son; t += adim) l.push([t, adim > GUN ? gunAyB : adim === GUN ? gunB : saatB]);
    }
    return l.filter(([t]) => t >= bas && t < son).map(([t, b]) => [t, b.format(son - bas > 60 * GUN ? t + 12 * SAAT : t)]);
}

function seritCiz() {
    const r = serit.getBoundingClientRect();
    if (!r.width || !dizin) return;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    if (serit.width !== Math.round(r.width * dpr) || serit.height !== Math.round(r.height * dpr)) {
        serit.width = Math.round(r.width * dpr);
        serit.height = Math.round(r.height * dpr);
    }
    const w = r.width;
    const h = r.height;
    const st = getComputedStyle(kok);
    const v = (a) => st.getPropertyValue(a);
    const [bas, son] = aralik();
    const x = (t) => PAY + ((t - bas) / (son - bas)) * (w - 2 * PAY);
    const taban = h - 20;
    sc.setTransform(dpr, 0, 0, dpr, 0, 0);
    sc.clearRect(0, 0, w, h);
    const s = simdi();
    sc.font = "13px Archivo, system-ui, sans-serif";
    sc.textBaseline = "alphabetic";
    let bos = -Infinity;
    for (const [t, ad] of bolmeler(bas, son)) {
        const en = sc.measureText(ad).width;
        const sol = x(t) - en / 2;
        if (sol < Math.max(bos, 0) || sol + en > w) continue;
        bos = sol + en + 24;
        sc.fillStyle = v("--soft");
        sc.fillText(ad, sol, h - 3);
    }
    // Aynı piksele düşenlerden en büyüğü çizilir.
    const sutun = new Map();
    for (const d of adaylar().gorunen) {
        if (d.t < bas || d.t > son) continue;
        const p = Math.round(x(d.t));
        if (!(sutun.get(p)?.mag >= d.mag)) sutun.set(p, d);
    }
    const tonlar = renkli() ? [v("--yeni"), v("--orta"), v("--eski-serit"), v("--soft")] : [v("--b0"), v("--b1"), v("--b2"), v("--b3")];
    // Sismograf izi gibi: orta çizgiden iki yana salınır, boyu büyüklük kadar.
    const orta = Math.round(taban / 2);
    sc.fillStyle = v("--iz");
    sc.fillRect(PAY, orta - 0.5, w - 2 * PAY, 1);
    for (const [p, d] of sutun) {
        sc.fillStyle = d.t <= s ? tonlar[renkli() ? yasi(d.t, s) : sinifi(d.mag)] : v("--iz");
        const b = Math.max(2, Math.min(1, (d.mag / 7.5) ** 1.2) * (orta - 1));
        sc.fillRect(p - 0.75, orta - b, 1.5, 2 * b);
    }
    // Kayıt iğnesi
    const ig = Math.min(x(s), w - PAY);
    sc.fillStyle = v("--ink");
    sc.fillRect(ig - 1, 0, 2, taban);
    sc.beginPath();
    sc.moveTo(ig - 5, 0);
    sc.lineTo(ig + 5, 0);
    sc.lineTo(ig, 7);
    sc.fill();
}

const surgu = $("an");
surgu.min = 0;
surgu.max = 1000;
surgu.step = 1;

function anAyarla(t) {
    an = t >= aralik()[1] - 1000 ? null : t;
    goster();
}

// Şeridin yanındaki yazılar ve düğmeler
function zamanYaz() {
    const [bas, son] = aralik();
    const s = simdi();
    surgu.value = Math.round(((s - bas) / (son - bas)) * 1000);
    const yazi = an !== null || ana && Date.now() - son > 60e3 ? zamanYazi(s) : Date.now() - son < 60e3 ? "Şimdi" : `${/^\d{4}$/.test(donem) ? donem : kisaGunB.format(son)} sonu`;
    if ($("anYazi").value !== yazi) {
        $("anYazi").value = yazi;
        surgu.setAttribute("aria-valuetext", yazi);
    }
    $("sonaDon").hidden = an === null;
    $("sure").hidden = !ana;
    oynatYaz();
}

surgu.addEventListener("input", () => {
    dur();
    const [bas, son] = aralik();
    anAyarla(bas + (Number(surgu.value) / 1000) * (son - bas));
});

function diziyeYaklas() {
    harita.sigdir(adaylar().gorunen, pay());
}

function oynatYaz() {
    const m = oynuyor ? "Durdur" : "Oynat";
    if ($("oynat").title === m && $("oynat").dataset.kurulu) return;
    $("oynat").dataset.kurulu = 1;
    $("oynat").title = $("oynat").ariaLabel = m;
    $("oynat").querySelector("path").setAttribute("d", oynuyor ? "M5 4h3.5v12H5zM11.5 4H15v12h-3.5z" : "M6 3.5v13L16.5 10z");
}

function dur() {
    oynuyor = false;
    cancelAnimationFrame(kare);
    oynatYaz();
}
function oynat() {
    if (sarsinti) sarsintiKapat();
    const [bas, son] = aralik();
    // Sondaysa baştan başlar.
    let t = an === null ? bas : an;
    const { zamanli, gorunen } = adaylar();
    // Çok deprem varsa yalnızca büyükler halkayla belirir.
    const esik = gorunen[Math.min(zamanli.length - 1, 150)]?.mag || 0;
    if (ana) {
        if (t === bas) { secili = ana; harita.halka(ana); }
        diziyeYaklas();
    }
    let i = altSinir(zamanli, t);
    const hiz = (son - bas) / (ana ? 15e3 : 25e3);
    let once = performance.now();
    oynuyor = true;
    oynatYaz();
    const adim = (z) => {
        if (!oynuyor) return;
        const ileri = Math.min(z - once, 100) * hiz;
        once = z;
        t += ileri;
        for (; i < zamanli.length && zamanli[i].t <= t; i++) if (zamanli[i].mag >= esik) harita.halka(zamanli[i]);
        if (t >= son) { dur(); anAyarla(son); return; }
        anAyarla(t);
        kare = requestAnimationFrame(adim);
    };
    kare = requestAnimationFrame(adim);
}

$("oynat").addEventListener("click", () => { if (oynuyor) { dur(); goster(); } else oynat(); });
$("sonaDon").addEventListener("click", () => { dur(); an = null; goster(); $("oynat").focus(); });

// Süre değişince o sürenin sonu gösterilir; oynatınca baştan başlar.
function sureYaz() {
    for (const x of $("sure").children) {
        const ms = Number(x.dataset.s) * SAAT || Infinity;
        x.setAttribute("aria-pressed", ms === sure);
        x.hidden = Boolean(ana) && ms !== Infinity && ms >= pencereMs(ana.mag);
    }
}
$("sure").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    dur();
    sure = Number(b.dataset.s) * SAAT || Infinity;
    secili = ana;
    an = null;
    sureYaz();
    goster();
});

/* ---------- Düğmeler ---------- */

$("donem").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) donemSec(b.dataset.d);
});
for (const id of ["tarihBas", "tarihSon"]) $(id).addEventListener("change", () => {
    let [a, b] = [$("tarihBas").value, $("tarihSon").value];
    if (!a || !b) return;
    if (a > b) [a, b] = [b, a];
    donemSec(`${a}_${b}`);
});
for (const k of document.querySelectorAll("[data-f]")) k.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const yeni = { [k.dataset.f]: b.dataset.v };
    // Faylar kapalıyken tür seçmek onları açar; kapatınca tür seçimi de sıfırlanır.
    if (yeni.fayTur && !filtre.fay) yeni.fay = "tumu";
    if (yeni.fay === "") yeni.fayTur = "";
    filtreSec(yeni);
});
$("artcili").addEventListener("change", () => filtreSec({ artcili: $("artcili").checked }));
$("temizle").addEventListener("click", () => {
    filtre = { ...BOS_FILTRE };
    donemSec("24s");
});
$("uygula").addEventListener("click", () => sayfaKapat());
$("filtreler").addEventListener("submit", (e) => e.preventDefault());
$("sekme").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) sekmeSec(b.dataset.s);
});
$("ilAra").addEventListener("input", goster);
$("sira").addEventListener("change", () => ($("sira").value === "yakin" && !nokta ? yakinSec() : siraSec($("sira").value)));
$("konumum").addEventListener("click", () => (sira === "yakin" ? yakinKapat() : yakinSec()));
$("tum").addEventListener("click", () => {
    if (derin.acik) derin.ortala();
    else if (hikaye) harita.kutuyuGoster(hikaye.h.kutu, hikayePay());
    else if (ana) diziyeYaklas();
    else if (nokta) harita.cevreyeGit(pay());
    else if (il >= 0) harita.ileGit(il, pay());
    else harita.tumu();
});

// Filtreler geniş ekranda düğmenin altında, telefonda alttan açılan sayfada durur.
document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#filtreler, #filtreAc")) sayfaKapat();
});
function sayfaKapat() {
    if (!kok.classList.contains("filtreAcik")) return false;
    kok.classList.remove("filtreAcik");
    $("filtreAc").setAttribute("aria-expanded", "false");
    $("filtreAc").focus();
    return true;
}
$("filtreAc").addEventListener("click", () => {
    if (sayfaKapat()) return;
    kok.classList.add("filtreAcik");
    $("filtreAc").setAttribute("aria-expanded", "true");
    $("filtreKapat").focus();
});
$("filtreKapat").addEventListener("click", sayfaKapat);
$("yonergeKapat").addEventListener("click", () => modSec(null));
$("yonergeKisa").addEventListener("click", () => {
    konumAl(() => noktaAc({ ...ben, ben: true }));
});
$("derinKapat").addEventListener("click", () => derinKapat());
$("adimGeri").addEventListener("click", () => adimSec(hikaye.no - 1));
$("adimIleri").addEventListener("click", () => (hikaye.no < hikaye.h.adimlar.length - 1 ? adimSec(hikaye.no + 1) : hikayeKapat()));
$("anlatiKapat").addEventListener("click", hikayeKapat);
$("bilgiAc").addEventListener("click", () => $("bilgi").showModal());
$("arti").addEventListener("click", () => (derin?.acik ? derin.yakinlas(1.3) : harita?.yakinlas(1.6)));
$("eksi").addEventListener("click", () => (derin?.acik ? derin.yakinlas(1 / 1.3) : harita?.yakinlas(1 / 1.6)));
addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !harita || $("bilgi").open) return;
    if (sayfaKapat()) return;
    if (derin.acik) derinKapat();
    else if (sarsinti) { sarsintiKapat(); goster(); adresYaz(false); }
    else if (harita.mod) { modSec(null); $("noktaSec")?.focus(); }
    else if (secili && secili !== ana) kartKapat();
    else geri();
});

const kok = document.documentElement;
const temaYaz = () => { $("tema").title = $("tema").ariaLabel = kok.dataset.theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"; };
$("tema").addEventListener("click", () => {
    kok.dataset.theme = kok.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", kok.dataset.theme); } catch (e) { /* kaydedilemedi */ }
    temaYaz();
    harita?.renkOku();
    derin?.ciz();
    seritCiz();
});
temaYaz();
new ResizeObserver(seritCiz).observe(serit);

/* ---------- Başlangıç ---------- */

const json = async (u) => {
    const y = await fetch(u);
    if (!y.ok) throw new Error(`${u}: ${y.status}`);
    return y.json();
};

let harita = null;
const [sinirlar, arsivDizini, secmeTampon] = await Promise.all([json("harita.json"), json("arsiv/dizin.json"), ikiliAl("secme")]);
illerAd = sinirlar.il.map((u) => u.ad);
bolgeBul = bolgeBulucu(sinirlar);
dizinKur(arsivDizini, secmeTampon);
harita = new Harita($("tuval"), sinirlar, {
    secildi: sec,
    ilSecildi(no) {
        if (no >= 0 && no !== il) ilAc(no);
        // Artçılar açıkken aynı ilde boş yere basmak görünümü bozmaz.
        else if (secili && !ana) kartKapat();
    },
    noktaSecildi: noktaAc,
    uzerinde: ipucuYaz,
    varinca: kartYaz
});
derin = new Derinlik($("derin"), $("derinAlt"), harita, {
    acildi: () => goster(),
    // Blokta başka bir deprem seçilince blok yerinde kalır. Griler o an listede olmayabilir, yalnızca listedekiler seçilir.
    secildi(d) { if (adaylar().gorunen.includes(d)) { secili = d; goster(); adresYaz(false); } },
    uzerinde: ipucuYaz,
    kapandi() {
        document.querySelector(".harita").classList.remove("ucBoyut");
        ipucuYaz(null);
        goster();
        adresYaz(false);
    }
});
const dizinHazir = sarsintiDizini().then((l) => { sarsintilar = l; yeniSarsintiBak(); goster(); }, console.warn);
json("fay.json").then((f) => {
    harita.fayYukle(f);
});
json("sinir.json").then((s) => { harita.sinirKur(s.il, s.ulke); harita.ciz(); }, console.warn);
document.fonts?.ready.then(() => harita.ciz());
goster();

let hafta = false;
[hafta] = await Promise.all([
    al(168),
    araAl().then((l) => { ara = l.map(([id, t, lat, lon, mag, der]) => kur({ id, t, lat, lon, mag, der })).filter((d) => d.bolge !== YURT_DISI); yenile(); }, console.warn)
]);
await adresOku();
// Kabartma en son iner; veri tasarrufu açıksa hiç inmez.
harita.kabartma = !navigator.connection?.saveData;
harita.ciz();
emscAkis((o, islem) => {
    if (islem === "delete") kayitlar.delete(o.id);
    else kayitlar.set(o.id, { ...o, akis: Date.now() });
    yenile();
});

// Sekme gizliyken istek atılmaz.
let sonAlim = Date.now();
async function yokla() {
    if (document.hidden || Date.now() - sonAlim < YOKLA) return;
    const uzun = !hafta || Date.now() - sonAlim > 12 * SAAT;
    sonAlim = Date.now();
    if (await al(uzun ? 168 : 24)) hafta = true;
}
setInterval(() => { yokla(); if (!oynuyor) goster(); }, 15e3);
document.addEventListener("visibilitychange", yokla);
