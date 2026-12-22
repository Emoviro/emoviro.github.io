import { KAYNAKLAR, eslestir, grupla, pencereMs } from "./veri.js";
import { BOS, yilCoz } from "./arsiv.js";
import { ACIK, ACIK_DENIZ, YURT_DISI, bolgeBulucu, denizAdi, ilNo } from "./bolge.js";
import { araAl, emscAkis, kayitlariAl } from "./kaynak.js";
import { Harita, konum, sinifi, yaricap, yasi } from "./harita.js";

const $ = (id) => document.getElementById(id);
const SAAT = 3600e3;
const GUN = 24 * SAAT;
const YOKLA = 60e3;
const SAYFA = 100;
const ADLAR = { afad: "AFAD", kandilli: "Kandilli", emsc: "EMSC", usgs: "USGS" };
const OZEL = /^\d{4}-\d\d-\d\d_\d{4}-\d\d-\d\d$/;
const DONEMLER = { "24s": ["Son 24 saat", GUN], "7g": ["Son 7 gün", 7 * GUN], "30g": ["Son 30 gün", 30 * GUN] };

const bicim = (o) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", ...o });
const saatB = bicim({ hour: "2-digit", minute: "2-digit" });
const gunSaatB = bicim({ day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const gunSaatYilB = bicim({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const tarihB = bicim({ day: "numeric", month: "long", year: "numeric" });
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
let illerAd = [];
let bolgeBul = null;
let surum = 0;                // veri değiştikçe artar

let il = -1;                  // seçili ilin sırası, -1: Türkiye
let donem = "24s";            // "24s", "7g", "30g", "tum", "2011" gibi bir yıl ya da "2011-10-01_2011-12-31"
// fay, fayTur: haritadaki fay çizgileri. artci: "" ana depremin altında toplu, "ayri", "gizle". der: "0-10" gibi km aralığı. yer: "kara", "deniz"
const BOS_FILTRE = { enAz: 0, enCok: Infinity, der: "", artci: "", yer: "", artcili: false, fay: "", fayTur: "" };
let filtre = { ...BOS_FILTRE };
let sira = "yeni";
let sekme = "deprem";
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
    // Hiçbir kaydı önceden bilinmeyen ve taze olan deprem yenidir.
    if (!ilkYukleme) {
        const yeni = canli.filter((d) => Date.now() - d.t < SAAT && d.kayitlar && !d.kayitlar.some((k) => bilinen.has(k.id)));
        goster();
        if (an === null) for (const d of yeni) {
            const h = adaylar().gorunen.includes(d) ? d : d.ana;
            if (h && adaylar().gorunen.includes(h)) harita.halka(h);
        }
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

function dizinKur(v) {
    dizin = v;
    for (const [no, t, lat, lon, mag, der, bolge, artci, usgs] of v.tasan) {
        tasan.set(no, konum({ no, t, lat, lon, mag, der, bolge, ana: null, artci, arsivArtci: artci, usgs: usgs === 1 }));
    }
    const ilk = v.yillar[0].yil;
    $("yil").append(...Array.from({ length: yilNo(Date.now()) - ilk + 1 }, (_, i) => el("option", { value: String(ilk + i), textContent: String(ilk + i) })));
}

const inen = new Map();
function yilAl(y) {
    if (!inen.has(y.yil)) {
        inen.set(y.yil, (async () => {
            const r = await fetch(`arsiv/${y.yil}.bin`);
            if (!r.ok) throw new Error(`${y.yil}: ${r.status}`);
            const l = yilCoz(await r.arrayBuffer(), y.ilk).map((d) => tasan.get(d.no) || konum(Object.assign(d, { ana: null })));
            for (const d of l) if (d.anaNo !== undefined && d.anaNo !== BOS) d.ana = tasan.get(d.anaNo) || l[d.anaNo - y.ilk];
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
        const l = yillar.get(y.yil);
        if (!l || yilBasi(y.yil) > son || yilBasi(y.yil + 1) <= bas) continue;
        for (let i = altSinir(l, bas); i < l.length && l[i].t <= son; i++) yield l[i];
    }
    for (let i = altSinir(canli, bas); i < canli.length && canli[i].t <= son; i++) yield canli[i];
}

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
const ildeMi = (d) => il < 0 || ilNo(d.bolge) === il;

// Dönemde görünen depremler. Artçılar ana depremin altında sayılır; ana deprem dönemden eskiyse de durur.
// İl seçiliyken ana depremi başka ilde olan artçı kendi başına görünür.
function gecer(d) {
    if (d.mag < filtre.enAz || d.mag > filtre.enCok) return false;
    if (filtre.der) {
        const [a, b] = filtre.der.split("-");
        if (!Number.isFinite(d.der) || d.der < Number(a) || (b && d.der >= Number(b))) return false;
    }
    return !filtre.yer || (filtre.yer === "kara") === (d.bolge < ACIK);
}

let bellek = {};
function adaylar() {
    const anahtar = [surum, il, donem, JSON.stringify(filtre), filtre.enCok, sure, ana?.t, Math.floor(Date.now() / 15e3)].join();
    if (bellek.anahtar === anahtar) return bellek;
    const [bas, son] = dizin ? aralik() : [0, 0];
    const gorunen = [];
    const eski = new Set();
    const ilSay = new Uint32Array(81);
    let gizli = 0;
    if (dizin) for (const d of aralikta(bas, son)) {
        if (ana) {
            if (d === ana || (d.ana === ana && gecer(d))) gorunen.push(d);
            continue;
        }
        if (!gecer(d) || (filtre.artcili && !d.artci) || (filtre.artci === "gizle" && d.ana)) continue;
        const no = ilNo(d.bolge);
        if (no >= 0) ilSay[no]++;
        if (!ildeMi(d)) continue;
        if (!filtre.artci && d.ana && ildeMi(d.ana) && gecer(d.ana)) {
            gizli++;
            if (d.ana.t < bas) eski.add(d.ana);
        } else gorunen.push(d);
    }
    if (ana && !gorunen.includes(ana)) gorunen.push(ana);
    const adet = gorunen.length;
    gorunen.push(...eski);
    gorunen.sort((a, b) => b.mag - a.mag || b.t - a.t);
    bellek = { anahtar, gorunen, adet, gizli, ilSay, bas, son };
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
    harita.ayarla(a.gorunen, { secili, an: s, rozet: !ana && an === null && !filtre.artci, renkli: renkli(), ana });
    kalabalikYaz(a);
    baslikYaz(a, s);
    zamanYaz();
    seritCiz();
    kartYaz();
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

const donemAdi = () => (DONEMLER[donem]?.[0] || (donem === "tum" ? "Tüm yıllar" : OZEL.test(donem) ? donem.split("_").map((g) => kisaGunB.format(Date.parse(`${g}T12:00:00Z`))).join(" - ") : donem));

// Çok sık görünümde küçükleri tek basışla ayıklama önerisi
function kalabalikYaz(a) {
    const esik = a.gorunen.length > 3000 && an === null && [2, 3, 4, 5].find((m) => m > filtre.enAz && a.gorunen.findIndex((d) => d.mag < m) <= 1500);
    $("kalabalik").hidden = !esik;
    if (esik) {
        $("kalabalik").textContent = `Çok kalabalık: yalnızca ${esik}+ göster`;
        $("kalabalik").onclick = () => filtreSec({ enAz: esik });
    }
}

const magYazi = () => (filtre.enCok === Infinity ? `${filtre.enAz.toLocaleString("tr-TR")}+` : filtre.enAz ? `${filtre.enAz.toLocaleString("tr-TR")}-${filtre.enCok.toLocaleString("tr-TR")}` : `En çok ${filtre.enCok.toLocaleString("tr-TR")}`);
const secenekAdi = (k) => document.querySelector(`[data-f="${k}"] [data-v="${filtre[k]}"]`).textContent;
// Filtre düğmelerinde seçili değer yazar; varsayılandan farklı olanlar belirginleşir.
function etkinYaz() {
    const degerler = {
        aDonem: [donemAdi(), donem !== "24s"],
        aBuyukluk: filtre.enAz || filtre.enCok !== Infinity ? [magYazi(), true] : ["Tümü", false],
        aDerinlik: [secenekAdi("der"), Boolean(filtre.der)],
        aArtci: [filtre.artcili ? "Artçısı olanlar" : secenekAdi("artci"), filtre.artcili || Boolean(filtre.artci)],
        aYer: [secenekAdi("yer"), Boolean(filtre.yer)],
        aFay: [filtre.fayTur && filtre.fay !== "yok" ? `${secenekAdi("fayTur")}${filtre.fay ? ", büyük" : ""}` : secenekAdi("fay"), Boolean(filtre.fay || filtre.fayTur)]
    };
    let n = 0;
    for (const [id, [yazi, etkin]] of Object.entries(degerler)) {
        $(id).querySelector(".ac span").textContent = yazi;
        $(id).classList.toggle("etkin", etkin);
        if (etkin && id !== "aDonem") n++;
    }
    $("filtreAc").replaceChildren(el("span", { textContent: donemAdi() }), el("b", { textContent: n ? `Filtreler, ${n} seçili` : "Filtreler" }));
    $("temizle").hidden = !n && donem === "24s";
}

function filtreYaz() {
    const bas = (kap, ad, v) => { for (const b of kap.children) b.setAttribute("aria-pressed", b.dataset[ad] === v); };
    bas($("donem"), "d", donem);
    $("yil").value = /^\d{4}$/.test(donem) ? donem : "";
    const [a, b] = OZEL.test(donem) ? donem.split("_") : ["", ""];
    $("tarihBas").value = a;
    $("tarihSon").value = b;
    bas($("filtre"), "m", filtre.enCok === Infinity ? String(filtre.enAz) : "yok");
    $("enAz").value = String(filtre.enAz);
    $("enCok").value = filtre.enCok === Infinity ? "" : String(filtre.enCok);
    for (const k of document.querySelectorAll("[data-f]")) bas(k, "v", filtre[k.dataset.f]);
    $("artcili").checked = filtre.artcili;
    harita?.fayFiltre({ goster: filtre.fay, tur: filtre.fayTur });
    etkinYaz();
}

function filtreSec(yeni) {
    // Artçı ayarı bütün haritayı ilgilendirir; açık dizi kapanır.
    if (ana && ("artci" in yeni || "artcili" in yeni)) ilAc(il, false);
    dur();
    an = null;
    filtre = { ...filtre, ...yeni };
    if (filtre.enCok < filtre.enAz) filtre["enAz" in yeni ? "enCok" : "enAz"] = "enAz" in yeni ? Infinity : 0;
    sayfa = SAYFA;
    filtreYaz();
    goster();
    adresYaz(false);
}

function sekmeSec(s) {
    sekme = s;
    for (const x of $("sekme").children) x.setAttribute("aria-pressed", x.dataset.s === s);
    goster();
    $("liste").scrollTop = 0;
}

function baslikYaz(a, s) {
    $("geri").hidden = !ana && il < 0;
    $("geri").textContent = ana && il >= 0 ? illerAd[il] : "Türkiye";
    $("baslik").textContent = ana ? `${sayiB.format(ana.mag)} ${yerYaz(ana)}` : il >= 0 ? illerAd[il] : "Türkiye";
    const iller = sekme === "il";
    $("ilAra").hidden = !iller;
    $("sira").hidden = sekme !== "deprem";

    const say = an === null ? a.adet : a.gorunen.reduce((n, d) => n + (d.t <= s && d.t >= a.bas), 0);
    let ozet;
    if (yukleniyor) ozet = "Yükleniyor";
    else if (ana) ozet = `${adetB.format(say - 1)} olası artçı`;
    else ozet = `${adetB.format(say)} deprem${a.gizli && an === null ? ` ve ${adetB.format(a.gizli)} olası artçı` : ""}`;
    $("uygula").textContent = ana ? "Artçıları göster" : `${adetB.format(a.adet + a.gizli)} depremi göster`;
    if ($("sayi").textContent !== ozet) $("sayi").textContent = ozet;

    const g = $("gecmis");
    g.hidden = Boolean(ana) || il < 0;
    if (!g.hidden && g.dataset.il !== String(il)) {
        g.dataset.il = il;
        const o = dizin.iller[il];
        const ilk = dizin.yillar[0].yil;
        g.replaceChildren(`${ilk}-${yilNo(dizin.son)}: ${adetB.format(o.n)} kayıt. En büyüğü `,
            el("button", { type: "button", textContent: `${sayiB.format(o.mag)}, ${tarihB.format(o.t)}`, onclick: () => depremeGit(o.t) }));
    }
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
const SIRALAR = {
    yeni: (a, b) => b.t - a.t,
    eski: (a, b) => a.t - b.t,
    buyuk: (a, b) => b.mag - a.mag || b.t - a.t
};
function listeYaz(a, s) {
    // Oynatırken liste saniyede en çok iki kez yazılır.
    if (oynuyor && performance.now() - listeZamani < 500) return;
    listeZamani = performance.now();
    const iller = sekme === "il";
    const aranan = $("ilAra").value.trim().toLocaleLowerCase("tr");
    const anahtar = [a.anahtar, iller, aranan, sira, sayfa, an === null ? "" : Math.floor(s / 1000), secili?.t, yukleniyor, ilkYukleme].join();
    if (anahtar === listeAnahtar) return;
    listeAnahtar = anahtar;
    const odak = document.activeElement?.dataset?.id;
    if (iller) {
        const l = illerAd.map((ad, no) => ({ ad, no, n: a.ilSay[no] }))
            .filter((u) => u.ad.toLocaleLowerCase("tr").includes(aranan))
            .sort((x, y) => y.n - x.n || x.ad.localeCompare(y.ad, "tr"));
        $("liste").replaceChildren(...l.map((u) => {
            const b = el("button", { type: "button", className: "ilSatir", onclick: () => ilAc(u.no) }, el("span", { textContent: u.ad }), el("b", { textContent: adetB.format(u.n) }));
            b.dataset.id = `il${u.no}`;
            b.onpointerenter = () => harita.ilVurgula(u.no);
            b.onpointerleave = () => harita.ilVurgula(-1);
            return el("li", {}, b);
        }));
        if (!l.length) $("liste").append(el("li", { className: "bos", textContent: "Böyle bir il yok." }));
    } else {
        const l = a.gorunen.filter((d) => d.t <= s).sort(SIRALAR[sira]);
        $("liste").replaceChildren(...l.slice(0, sayfa).map((d) => {
            const b = el("button", { type: "button", onclick: () => { harita.goster(d); sec(d); } },
                el("i", { className: renkli() ? ["yeni", "orta", "", "sonuk"][yasi(d.t, s)] : `b${sinifi(d.mag)}` }),
                magEl(d.mag),
                el("span", {}, yerYaz(d),
                    el("small", { textContent: an === null && Date.now() - d.t < GUN ? `${saatB.format(d.t)}, ${gecen(d.t)}` : zamanYazi(d.t) }),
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
            $("liste").append(el("li", { className: "bos" }, "Bu dönemde deprem yok.",
                ...(uzun && an === null ? [el("button", { type: "button", textContent: `${uzun === "tum" ? "Tüm yıllara" : "Son 30 güne"} bak`, onclick: () => donemSec(uzun) })] : [])));
        }
    }
    if (odak) [...$("liste").querySelectorAll("button")].find((b) => b.dataset.id === odak)?.focus({ preventScroll: true });
}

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

function kartYaz() {
    const k = $("kart");
    k.classList.toggle("dizide", Boolean(ana));
    k.hidden = !secili;
    if (!secili) return;
    const d = secili;
    const dl = el("dl");
    for (const o of d.kayitlar || [{ kaynak: d.usgs ? "usgs" : "emsc", mag: d.mag, der: d.der }]) {
        const der = Number.isFinite(o.der) ? `${d.kayitlar ? sayiB.format(o.der) : o.der} km` : "";
        const dd = el("dd", {}, el("b", { textContent: sayiB.format(o.mag) }), der);
        // EMSC, AFAD ya da Kandilli ölçümünü aktarmış olabilir; ayrı ölçüm gibi görünmesin.
        if (o.kaynak === "emsc" && o.aktaran && !/^EMSC/i.test(o.aktaran)) {
            const a = { KAN: "Kandilli", KOERI: "Kandilli", ISK: "Kandilli", DDA: "AFAD" }[o.aktaran.toUpperCase()] || o.aktaran;
            dd.append(el("br"), `${a} verisi`);
        }
        dl.append(el("div", {}, el("dt", { textContent: ADLAR[o.kaynak] }), dd));
    }
    const ek = el("div", { className: "artci" });
    if (d === ana) {
        const l = adaylar().gorunen.filter((x) => x !== ana);
        if (l.length) ek.append(`En büyük olası artçı ${sayiB.format(l[0].mag)}`);
    } else if (d.ana) {
        ek.append(`${sayiB.format(d.ana.mag)} büyüklüğündeki depremin olası artçısı`);
        if (!ana) ek.append(el("br"), el("button", { type: "button", textContent: "Ana depremi aç", onclick: () => diziAc(d.ana) }));
    }
    k.replaceChildren(
        el("h2", { textContent: yerYaz(d) }),
        el("p", { textContent: `${zamanYazi(d.t)}${Date.now() - d.t < GUN ? `, ${gecen(d.t)}` : ""}` }),
        dl,
        ek,
        el("button", { type: "button", className: "kapat", ariaLabel: "Kapat", textContent: "×", onclick: () => (d === ana ? geri() : kartKapat()) }));
    harita.kartiYerlestir(k, d);
}

/* ---------- Gezinme: Türkiye, il, deprem ---------- */

const dar = () => innerWidth <= 860;
const pay = () => (dar() ? { sol: 24, sag: 60, ust: 30, alt: ana ? 100 : 40 } : { sol: ana ? 380 : 60, sag: 80, ust: 70, alt: 80 });
const temizle = () => {
    dur();
    an = null;
    sayfa = SAYFA;
    harita.fayVurgula(null);
    ipucuYaz(null);
    $("liste").scrollTop = 0;
};

function sec(d) {
    if (!ana && d.artci) { diziAc(d); return; }
    harita.fayVurgula(null);
    ipucuYaz(null);
    secili = d;
    goster();
    adresYaz(false);
    if (!dar()) document.querySelector("#liste [aria-current]")?.scrollIntoView({ block: "nearest" });
}
function kartKapat() {
    secili = null;
    goster();
    adresYaz(false);
}

async function diziAc(d, adres = true) {
    temizle();
    ana = d;
    secili = d;
    if (sekme === "il") sekmeSec("deprem");
    etkinYaz();
    sure = Infinity;
    sureYaz();
    if (adres) adresYaz(true);
    goster();
    await getir(...aralik());
    if (ana === d) diziyeYaklas();
}

function ilAc(no, adres = true) {
    temizle();
    il = no;
    ana = secili = null;
    $("ilAra").value = "";
    if (sekme === "il" && no >= 0) sekmeSec("deprem");
    etkinYaz();
    harita.ilSec(no);
    if (no >= 0) harita.ileGit(no, pay());
    else harita.tumu();
    goster();
    if (adres) adresYaz(true);
}

// Bir üst görünüme döner: artçılardan ile ya da Türkiye'ye, ilden Türkiye'ye.
function geri() {
    if (ana) ilAc(il);
    else if (il >= 0) ilAc(-1);
}

async function donemSec(d, adres = true) {
    if (ana) ilAc(il, false);
    temizle();
    donem = d;
    secili = null;
    filtreYaz();
    if (adres) adresYaz(false);
    goster();
    await getir(...aralik());
}

// Zamanı bilinen bir arşiv depremini yılıyla birlikte açar.
async function depremeGit(t) {
    if (t < dizin.son) await donemSec(String(yilNo(t)), false);
    const d = [...aralikta(t - 1500, t + 1500)][0];
    if (!d) return;
    if (d.artci) diziAc(d);
    else { harita.goster(d); sec(d); }
}

function adresYaz(yeni) {
    const q = new URLSearchParams();
    if (il >= 0) q.set("il", illerAd[il]);
    if (donem !== "24s") q.set("donem", donem);
    if (filtre.enAz) q.set("enaz", filtre.enAz);
    if (filtre.enCok !== Infinity) q.set("encok", filtre.enCok);
    for (const k of ["der", "artci", "yer", "fay", "fayTur"]) if (filtre[k]) q.set(k, filtre[k]);
    if (filtre.artcili) q.set("artcili", 1);
    if (ana || secili) q.set("d", Math.floor((ana || secili).t / 1000));
    const u = `${location.pathname}${q.size ? `?${q}` : ""}`;
    if (u !== location.pathname + location.search) history[yeni ? "pushState" : "replaceState"](null, "", u);
}
async function adresOku() {
    const q = new URLSearchParams(location.search);
    ilAc(illerAd.indexOf(q.get("il")), false);
    const secenek = (k) => (document.querySelector(`[data-f="${k}"] [data-v="${CSS.escape(q.get(k) || "")}"]`) ? q.get(k) || "" : "");
    filtre = {
        enAz: Number(q.get("enaz")) || 0, enCok: Number(q.get("encok")) || Infinity,
        der: secenek("der"), artci: secenek("artci"), yer: secenek("yer"), fay: secenek("fay"), fayTur: secenek("fayTur"), artcili: q.has("artcili")
    };
    const d = q.get("donem");
    const gecerli = DONEMLER[d] || (OZEL.test(d) && d.split("_").every((g) => Date.parse(g))) || d === "tum" || dizin.yillar.some((y) => String(y.yil) === d) || d === String(yilNo(Date.now()));
    await donemSec(gecerli ? d : "24s", false);
    const t = Number(q.get("d")) * 1000;
    if (!t) return;
    if (t < dizin.son) await getir(t, t);
    const l = [...aralikta(t - 1500, t + 1500)];
    const x = l.find((y) => Math.floor(y.t / 1000) * 1000 === t) || l[0];
    if (x?.artci) diziAc(x, false);
    else if (x) { secili = x; harita.goster(x); goster(); }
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
    const taban = h - 18;
    sc.setTransform(dpr, 0, 0, dpr, 0, 0);
    sc.clearRect(0, 0, w, h);
    const s = simdi();
    sc.font = "13px Archivo, system-ui, sans-serif";
    sc.textBaseline = "alphabetic";
    let bos = -Infinity;
    for (const [t, ad] of bolmeler(bas, son)) {
        sc.fillStyle = v("--line");
        sc.fillRect(Math.round(x(t)), 0, 1, h);
        const en = sc.measureText(ad).width;
        if (x(t) < bos || x(t) + 5 + en > w) continue;
        bos = x(t) + en + 12;
        sc.fillStyle = v("--soft");
        sc.fillText(ad, x(t) + 5, h - 3);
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
        const b = Math.max(2, Math.min(1, (d.mag / 7.5) ** 1.5) * (orta - 1));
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
    $("yasRenk").hidden = $("boy").hidden = !renkli();
    $("buyRenk").hidden = renkli();
    $("dahaEski").hidden = donem === "24s" && !ana && !adaylar().gorunen.some((d) => yasi(d.t, s) === 3);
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
    if ($("oynat").textContent !== m) $("oynat").textContent = m;
}

let kare = 0;
function dur() {
    oynuyor = false;
    cancelAnimationFrame(kare);
    oynatYaz();
}
function oynat() {
    const [bas, son] = aralik();
    // Sondaysa baştan başlar.
    let t = an === null ? bas : an;
    const zamanli = [...adaylar().gorunen].sort((a, b) => a.t - b.t);
    // Çok deprem varsa yalnızca büyükler halkayla belirir.
    const esik = [...zamanli].sort((a, b) => b.mag - a.mag)[Math.min(zamanli.length - 1, 150)]?.mag || 0;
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
$("yil").addEventListener("change", () => donemSec($("yil").value || "24s"));
for (const id of ["tarihBas", "tarihSon"]) $(id).addEventListener("change", () => {
    let [a, b] = [$("tarihBas").value, $("tarihSon").value];
    if (!a || !b) return;
    if (a > b) [a, b] = [b, a];
    donemSec(`${a}_${b}`);
});
$("filtre").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) filtreSec({ enAz: Number(b.dataset.m), enCok: Infinity });
});
const buyuklukler = Array.from({ length: 15 }, (_, i) => 1 + i / 2);
const secenekler = (l) => l.map((m) => el("option", { value: String(m), textContent: m.toLocaleString("tr-TR") }));
$("enAz").append(el("option", { value: "0", textContent: "Sınır yok" }), ...secenekler(buyuklukler));
$("enCok").append(el("option", { value: "", textContent: "Sınır yok" }), ...secenekler(buyuklukler));
$("enAz").addEventListener("change", () => filtreSec({ enAz: Number($("enAz").value) }));
$("enCok").addEventListener("change", () => filtreSec({ enCok: Number($("enCok").value) || Infinity }));
for (const k of document.querySelectorAll("[data-f]")) k.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) filtreSec({ [k.dataset.f]: b.dataset.v });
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
$("sira").addEventListener("change", () => { sira = $("sira").value; sayfa = SAYFA; goster(); $("liste").scrollTop = 0; });
$("tum").addEventListener("click", () => {
    if (ana) diziyeYaklas();
    else if (il >= 0) harita.ileGit(il, pay());
    else harita.tumu();
});

// Geniş ekranda her filtre kendi düğmesinin altında, telefonda hepsi alttan açılan sayfada durur.
function alanKapat(odak) {
    const b = document.querySelector('.ac[aria-expanded="true"]');
    if (!b) return false;
    b.setAttribute("aria-expanded", "false");
    if (odak) b.focus();
    return true;
}
for (const b of document.querySelectorAll(".ac")) b.addEventListener("click", () => {
    const acik = b.getAttribute("aria-expanded") === "true";
    alanKapat();
    b.setAttribute("aria-expanded", String(!acik));
});
document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".alan")) alanKapat();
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
    kok.classList.add("filtreAcik");
    $("filtreAc").setAttribute("aria-expanded", "true");
    $("filtreKapat").focus();
});
$("filtreKapat").addEventListener("click", sayfaKapat);
$("bilgiAc").addEventListener("click", () => $("bilgi").showModal());
$("arti").addEventListener("click", () => harita?.yakinlas(1.6));
$("eksi").addEventListener("click", () => harita?.yakinlas(1 / 1.6));
addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !harita || $("bilgi").open) return;
    if (alanKapat(true) || sayfaKapat()) return;
    if (secili && secili !== ana) kartKapat();
    else geri();
});

const kok = document.documentElement;
const temaYaz = () => { $("tema").title = $("tema").ariaLabel = kok.dataset.theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"; };
$("tema").addEventListener("click", () => {
    kok.dataset.theme = kok.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", kok.dataset.theme); } catch (e) { /* kaydedilemedi */ }
    temaYaz();
    harita?.renkOku();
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
const [sinirlar, arsivDizini] = await Promise.all([json("harita.json"), json("arsiv/dizin.json")]);
illerAd = sinirlar.il.map((u) => u.ad);
bolgeBul = bolgeBulucu(sinirlar);
dizinKur(arsivDizini);
harita = new Harita($("tuval"), sinirlar, {
    secildi: sec,
    ilSecildi(no) {
        if (no >= 0 && no !== il) ilAc(no);
        // Artçılar açıkken aynı ilde boş yere basmak görünümü bozmaz.
        else if (secili && !ana) kartKapat();
    },
    uzerinde: ipucuYaz,
    varinca: kartYaz,
    // Kalabalıkta ve yakınlaşınca noktaların boyu değişir; gösterge de ona uyar.
    boyut(kat) {
        $("boy").replaceChildren(...[2, 3, 4, 5].map((m) => {
            const i = el("i");
            i.style.width = i.style.height = `${yaricap(m) * 2 * kat}px`;
            return el("li", {}, i, String(m));
        }));
        $("buyRenk").replaceChildren(...[["3'ten küçük", 2.5], ["3-4", 3.5], ["4-5", 4.5], ["5+", 5]].map(([ad, m], n) => {
            const i = el("i", { className: `b${n}` });
            i.style.width = i.style.height = `${Math.max(7, yaricap(m) * 2 * kat)}px`;
            return el("li", {}, i, ad);
        }));
    }
});
json("fay.json").then((f) => {
    harita.fayYukle(f);
});
document.fonts?.ready.then(() => harita.ciz());
goster();

let hafta = false;
[hafta] = await Promise.all([
    al(168),
    araAl().then((l) => { ara = l.map(([id, t, lat, lon, mag, der]) => kur({ id, t, lat, lon, mag, der })).filter((d) => d.bolge !== YURT_DISI); yenile(); }, console.warn)
]);
await adresOku();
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
