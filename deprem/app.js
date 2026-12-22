import { KAYNAKLAR, eslestir, anaDeprem, olasiArtcilar } from "./veri.js";
import { kayitlariAl, emscAkis } from "./kaynak.js";
import { Harita, yaricap } from "./harita.js";

const $ = (id) => document.getElementById(id);
const SAAT = 3600e3;
const GUN = 24 * SAAT;
const YOKLA = 60e3;
const ADLAR = { afad: "AFAD", kandilli: "Kandilli", emsc: "EMSC" };

const bicim = (o) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", ...o });
const saatB = bicim({ hour: "2-digit", minute: "2-digit" });
const gunSaatB = bicim({ day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const gunB = bicim({ weekday: "short", day: "numeric" });
const sayiB = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const kayitlar = new Map();
let alindi = {};           // kaynak -> sunucunun son başarılı alımı
let depremler = [];
let enAz = 0;
let sira = "t";
let an = null;             // null: canlı
let secili = null;         // kartı açık deprem
let dizi = null;           // { ana, uyeler, basladi }: seçilen deprem ve olası artçıları
let sure = SAAT;           // dizinin oynatılacak süresi
let oynuyor = false;
let ilkYukleme = true;

const el = (ad, ozellik = {}, ...cocuk) => {
    const e = Object.assign(document.createElement(ad), ozellik);
    e.append(...cocuk);
    return e;
};

/* ---------- Veri ---------- */

function ekle(liste) {
    for (const o of liste) kayitlar.set(o.id, o);
}

function yenile() {
    const sinir = Date.now() - 7 * GUN;
    for (const [id, o] of kayitlar) if (o.t < sinir) kayitlar.delete(id);
    const bilinen = new Set(depremler.flatMap((d) => d.kayitlar.map((k) => k.id)));
    const seciliKayit = secili?.kayitlar[0].id;
    depremler = eslestir(kayitlar.values()).sort((a, b) => b.t - a.t);
    const bul = (id) => depremler.find((d) => d.kayitlar.some((k) => k.id === id)) || null;
    secili = seciliKayit ? bul(seciliKayit) : null;
    if (dizi) {
        const ana = bul(dizi.ana.kayitlar[0].id);
        dizi = ana && { ...dizi, ana, uyeler: new Set(olasiArtcilar(ana, depremler)) };
    }
    // Hiçbir kaydı önceden bilinmeyen ve taze olan deprem yenidir.
    if (!ilkYukleme) {
        const yeni = depremler.filter((d) => Date.now() - d.t < SAAT && !d.kayitlar.some((k) => bilinen.has(k.id)));
        if (an === null) for (const d of yeni) if (d.mag >= enAz) harita?.halka(d.id);
        if (yeni.length) $("duyuru").textContent = `Yeni deprem: ${yerYaz(yeni[0])}, ${sayiB.format(yeni[0].mag)}`;
    }
    goster();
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
        ekle(v.kayitlar);
        alindi = v.alindi;
        yenile();
        ilkYukleme = false;
        goster();
        return true;
    } catch (e) {
        console.warn(e);
        ilkYukleme = false;
        durumYaz();
        return false;
    }
}

/* ---------- Görünüm ---------- */

const simdi = () => (an === null ? Date.now() : an);
// Oynatılan dizi: yalnızca ana deprem ve olası artçıları, ana depremden bu yana hepsi.
const diziAcik = () => Boolean(dizi?.basladi);
const pencere = () => {
    const s = simdi();
    if (diziAcik()) return depremler.filter((d) => (d === dizi.ana || dizi.uyeler.has(d)) && d.t <= s && d.mag >= enAz);
    return depremler.filter((d) => d.t <= s && d.t > s - GUN && d.mag >= enAz);
};

// EMSC yalnızca geniş bölge adı verir; nokta bir ilin içindeyse il adı yazılır.
const yerler = new Map();
function yerYaz(d) {
    const o = d.kayitlar[0];
    if (o.kaynak !== "emsc" || !harita) return d.yer;
    const a = `${o.lon},${o.lat}`;
    if (!yerler.has(a)) yerler.set(a, harita.ilBul(o.lon, o.lat));
    return yerler.get(a) || d.yer;
}
const yas = (d, s) => (s - d.t < SAAT ? 0 : s - d.t < 6 * SAAT ? 1 : 2);

function goster() {
    const s = simdi();
    const p = pencere();
    if (secili && !p.includes(secili)) secili = null;
    if (!secili && dizi && !diziAcik()) dizi = null;
    // Dizi seçiliyken ötekiler soluk çizilir.
    const soluk = (d) => Boolean(dizi?.uyeler.size) && d !== secili && d !== dizi.ana && !dizi.uyeler.has(d);
    harita?.ayarla(p.map((d) => ({ d, yas: yas(d, s), soluk: soluk(d) })), secili?.id);
    zamanYaz();
    seritCiz();
    kartYaz();
    listeYaz(p);
    durumYaz();
}

function gecen(t) {
    const dk = Math.max(0, Math.round((Date.now() - t) / 60e3));
    if (dk < 60) return `${dk} dk önce`;
    if (dk < 24 * 60) return `${Math.floor(dk / 60)} sa önce`;
    return gunSaatB.format(t);
}

function durumYaz() {
    const gelen = KAYNAKLAR.filter((k) => alindi[k]);
    const eksik = KAYNAKLAR.filter((k) => !(Date.now() - alindi[k] < 10 * 60e3));
    let m;
    if (!gelen.length) m = ilkYukleme ? "Yükleniyor" : "Veri alınamadı, yeniden deneniyor";
    else {
        m = `Güncellendi ${saatB.format(Math.max(...gelen.map((k) => alindi[k])))}`;
        if (eksik.length) m += `. Alınamayan: ${eksik.map((k) => ADLAR[k]).join(", ")}`;
    }
    if ($("durum").textContent !== m) $("durum").textContent = m;
}

let listeAnahtar = "";
let listeZamani = 0;
function listeYaz(p) {
    $("sayi").textContent = diziAcik() ? `${p.filter((d) => d !== dizi.ana).length} olası artçı` : an === null ? `Son 24 saat: ${p.length} deprem` : `24 saatte ${p.length} deprem`;
    // Oynatırken liste saniyede en çok iki kez yazılır.
    if (oynuyor && performance.now() - listeZamani < 500) return;
    listeZamani = performance.now();
    if (sira === "mag") p = [...p].sort((a, b) => b.mag - a.mag || b.t - a.t);
    const s = simdi();
    const anahtar = sira + p.map((d) => d.id + d.mag).join() + secili?.id + !!harita + Math.floor(Date.now() / 60e3) + ilkYukleme;
    if (anahtar === listeAnahtar) return;
    listeAnahtar = anahtar;
    const odak = document.activeElement?.dataset?.id;
    $("liste").replaceChildren(...p.map((d) => {
        const b = el("button", { type: "button", onclick: () => { harita?.goster(d); sec(d); } },
            el("i", { className: ["yeni", "orta", ""][yas(d, s)] }),
            el("b", { textContent: sayiB.format(d.mag) }),
            el("span", {}, yerYaz(d), el("small", { textContent: an === null ? `${saatB.format(d.t)}, ${gecen(d.t)}` : gunSaatB.format(d.t) })));
        b.dataset.id = d.id;
        if (d.id === secili?.id) b.setAttribute("aria-current", "true");
        return el("li", {}, b);
    }));
    if (!p.length && !ilkYukleme) $("liste").append(el("li", { className: "bos", textContent: "Deprem yok." }));
    if (odak) [...$("liste").querySelectorAll("button")].find((b) => b.dataset.id === odak)?.focus({ preventScroll: true });
}

function ipucuYaz(d, x, y) {
    const i = $("ipucu");
    i.hidden = !d || d === secili;
    if (i.hidden) return;
    i.textContent = `${sayiB.format(d.mag)}  ${yerYaz(d)}, ${gecen(d.t)}`;
    const sag = Math.min(x + 14, i.parentNode.clientWidth - i.offsetWidth - 8);
    i.style.transform = `translate(${sag}px, ${Math.max(y - 38, 6)}px)`;
}

function kartYaz() {
    const k = $("kart");
    k.classList.toggle("dizide", diziAcik());
    k.hidden = !secili;
    if (!secili) return;
    const d = secili;
    const dl = el("dl");
    for (const o of d.kayitlar) {
        const der = Number.isFinite(o.der) ? `${sayiB.format(o.der)} km` : "";
        const dd = el("dd", {}, el("b", { textContent: sayiB.format(o.mag) }), der);
        // EMSC, AFAD ya da Kandilli ölçümünü aktarmış olabilir; ayrı ölçüm gibi görünmesin.
        if (o.kaynak === "emsc" && o.aktaran && !/^EMSC/i.test(o.aktaran)) {
            const a = { KAN: "Kandilli", KOERI: "Kandilli", ISK: "Kandilli", DDA: "AFAD" }[o.aktaran.toUpperCase()] || o.aktaran;
            dd.append(el("br"), `${a} verisi`);
        }
        dl.append(el("div", {}, el("dt", { textContent: ADLAR[o.kaynak] }), dd));
    }
    const ek = el("div", { className: "artci" });
    if (dizi && dizi.ana !== d) {
        ek.append("Olası ana deprem: ", el("button", {
            type: "button",
            textContent: `${sayiB.format(dizi.ana.mag)}, ${gunSaatB.format(dizi.ana.t)}`,
            onclick: () => anayaGit()
        }));
    } else if (dizi) {
        ek.append(dizi.uyeler.size ? `Olası artçı: ${dizi.uyeler.size}` : "Olası artçısı yok");
    }
    k.replaceChildren(
        el("h2", { textContent: yerYaz(d) }),
        el("p", { textContent: `${gunSaatB.format(d.t)}${Date.now() - d.t < GUN ? `, ${gecen(d.t)}` : ""}` }),
        dl,
        ek,
        el("button", { type: "button", className: "kapat", ariaLabel: "Kapat", textContent: "×", onclick: () => sec(null) }));
    harita?.kartiYerlestir(k, d);
}

function sec(d) {
    // Kart kapanınca oynatılan dizi de kapanır ve bütün depremler geri gelir.
    if (!d) {
        const acik = diziAcik();
        secili = null;
        dizi = null;
        if (acik) { dur(); harita?.tumu(); anAyarla(Date.now()); } else goster();
        return;
    }
    secili = d;
    if (!diziAcik()) {
        const ana = anaDeprem(d, depremler);
        dizi = { ana, uyeler: new Set(olasiArtcilar(ana, depremler)), basladi: false };
    }
    goster();
    document.querySelector("#liste [aria-current]")?.scrollIntoView({ block: "nearest" });
}

function anayaGit() {
    const { ana } = dizi;
    if (!pencere().includes(ana)) anAyarla(Math.min(ana.t + 60e3, Date.now()));
    harita?.goster(ana);
    sec(ana);
}

/* ---------- Zaman şeridi ---------- */

const serit = $("serit");
const sc = serit.getContext("2d");
// Sürgünün düğmesi genişliğinin yarısı kadar içeride durur; çizim de aynı payı kullanır.
const PAY = 8;
const HAFTA = 7 * GUN;

// Şeridin gösterdiği aralık: olağan halde son 7 gün, dizi seçiliyken ana depremden sonraki süre.
function aralik() {
    const son = Date.now();
    if (!dizi) return [son - HAFTA, son];
    return [dizi.ana.t, Math.min(dizi.ana.t + sure, son)];
}

function seritCiz() {
    const r = serit.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    if (serit.width !== Math.round(r.width * dpr) || serit.height !== Math.round(r.height * dpr)) {
        serit.width = Math.round(r.width * dpr);
        serit.height = Math.round(r.height * dpr);
    }
    const w = r.width;
    const h = r.height;
    const st = getComputedStyle(document.documentElement);
    const v = (a) => st.getPropertyValue(a);
    const [bas, son] = aralik();
    const x = (t) => PAY + ((t - bas) / (son - bas)) * (w - 2 * PAY);
    const taban = h - 18;
    sc.setTransform(dpr, 0, 0, dpr, 0, 0);
    sc.clearRect(0, 0, w, h);
    const s = simdi();
    sc.fillStyle = v("--card");
    if (!dizi) sc.fillRect(x(s - GUN), 0, x(s) - x(s - GUN), taban);
    sc.font = "13px Geist, system-ui, sans-serif";
    sc.textBaseline = "alphabetic";
    // Türkiye saatiyle bölmeler: haftada gün, kısa sürede saat ya da 10 dakika
    const adim = son - bas > 2 * GUN ? GUN : son - bas > 2 * SAAT ? 3 * SAAT : SAAT / 6;
    for (let t = Math.ceil((bas + 3 * SAAT) / adim) * adim - 3 * SAAT; t < son; t += adim) {
        sc.fillStyle = v("--line");
        sc.fillRect(Math.round(x(t)), 0, 1, h);
        const ad = adim === GUN ? gunB.format(t) : saatB.format(t);
        if (x(t) + 5 + sc.measureText(ad).width < Math.min(w, x(t + adim))) {
            sc.fillStyle = v("--soft");
            sc.fillText(ad, x(t) + 5, h - 3);
        }
    }
    const tonlar = [v("--yeni"), v("--orta"), v("--eski")];
    for (const d of depremler) {
        if (d.mag < enAz || d.t < bas || d.t > son) continue;
        if (dizi && d !== dizi.ana && !dizi.uyeler.has(d)) continue;
        const icinde = d.t <= s && (dizi ? diziAcik() : d.t > s - GUN);
        sc.fillStyle = icinde ? tonlar[yas(d, s)] : v("--sonuk");
        const b = Math.min(1, d.mag / 6) * (taban - 2);
        sc.fillRect(x(d.t) - 0.75, taban - b, 1.5, b);
    }
    sc.fillStyle = v("--line");
    sc.fillRect(0, taban, w, 1);
    if (dizi && !diziAcik()) return;
    sc.fillStyle = v("--ink");
    sc.fillRect(Math.min(x(s), w - PAY) - 1, 0, 2, taban);
}

const surgu = $("an");
surgu.min = 0;
surgu.max = 1000;
surgu.step = 1;

function anAyarla(t) {
    const son = Date.now();
    an = t >= son - 60e3 && !diziAcik() ? null : Math.min(Math.max(t, son - HAFTA), son);
    goster();
}

// Şeridin yanındaki yazılar ve düğmeler
function zamanYaz() {
    const [bas, son] = aralik();
    const s = simdi();
    const bekliyor = Boolean(dizi) && !diziAcik();
    surgu.value = bekliyor ? 0 : Math.round(((s - bas) / (son - bas)) * 1000);
    const yazi = bekliyor ? gunSaatB.format(dizi.ana.t) : an === null ? "Şimdi" : gunSaatB.format(s);
    if ($("anYazi").value !== yazi) {
        $("anYazi").value = yazi;
        surgu.setAttribute("aria-valuetext", yazi);
    }
    $("canli").hidden = an === null && !dizi;
    $("canli").textContent = dizi ? "Tümünü göster" : "Şimdiye dön";
    $("sure").hidden = !dizi;
    oynatYaz();
    $("eskiYazi").textContent = diziAcik() ? "6 saatten eski" : "6-24 saat";
}

surgu.addEventListener("input", () => {
    dur();
    if (dizi) dizi.basladi = true;
    const [bas, son] = aralik();
    anAyarla(bas + (Number(surgu.value) / 1000) * (son - bas));
});

function diziyeYaklas() {
    const [, son] = aralik();
    const dar = innerWidth <= 860;
    harita?.sigdir([dizi.ana, ...[...dizi.uyeler].filter((d) => d.t <= son)],
        dar ? { sol: 40, sag: 60, ust: 40, alt: 120 } : { sol: 390, sag: 90, ust: 70, alt: 70 });
}

function oynatYaz() {
    const m = oynuyor ? "Durdur" : dizi ? "Artçıları oynat" : "Son 7 günü oynat";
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
    // Sonda ya da aralık dışındaysa baştan başlar.
    let t = an === null || (dizi && !diziAcik()) || an < bas || an >= son - 1000 ? bas : an;
    if (dizi) {
        dizi.basladi = true;
        secili ||= dizi.ana;
        if (t === bas) { secili = dizi.ana; harita?.halka(dizi.ana.id); }
        diziyeYaklas();
    }
    const hiz = (son - bas) / (dizi ? 15e3 : 28e3);
    let once = performance.now();
    oynuyor = true;
    oynatYaz();
    const adim = (z) => {
        if (!oynuyor) return;
        const ileri = Math.min(z - once, 100) * hiz;
        once = z;
        for (const d of pencereSonrasi(t, t + ileri)) if (d.mag >= (dizi ? enAz : Math.max(enAz, 3))) harita?.halka(d.id);
        t += ileri;
        if (t >= son) { dur(); anAyarla(son); return; }
        anAyarla(t);
        kare = requestAnimationFrame(adim);
    };
    kare = requestAnimationFrame(adim);
}
const pencereSonrasi = (a, b) => depremler.filter((d) => d.t > a && d.t <= b && (!dizi || dizi.uyeler.has(d)));

$("oynat").addEventListener("click", () => { if (oynuyor) { dur(); goster(); } else oynat(); });
$("canli").addEventListener("click", () => {
    dur();
    if (diziAcik()) harita?.tumu();
    secili = null;
    dizi = null;
    anAyarla(Date.now());
    $("oynat").focus();
});
$("sure").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    dur();
    sure = Number(b.dataset.s) * SAAT;
    for (const x of $("sure").children) x.setAttribute("aria-pressed", x === b);
    dizi.basladi = false;
    secili = dizi.ana;
    an = null;
    if (!pencere().includes(dizi.ana)) an = Math.min(dizi.ana.t + 60e3, Date.now());
    goster();
});

/* ---------- Düğmeler ---------- */

$("filtre").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    enAz = Number(b.dataset.m);
    for (const x of $("filtre").children) x.setAttribute("aria-pressed", x === b);
    goster();
});
$("sira").addEventListener("change", () => { sira = $("sira").value; goster(); $("liste").scrollTop = 0; });
$("tum").addEventListener("click", () => harita?.tumu());
const fayYaz = (acik) => {
    $("fay").setAttribute("aria-pressed", acik);
    harita?.fayGoster(acik);
};
$("fay").addEventListener("click", () => {
    const acik = $("fay").getAttribute("aria-pressed") !== "true";
    try { localStorage.setItem("deprem-fay", acik ? "1" : "0"); } catch (e) { /* kaydedilemedi */ }
    fayYaz(acik);
});
try { if (localStorage.getItem("deprem-fay") === "0") $("fay").setAttribute("aria-pressed", "false"); } catch (e) { /* depo kapalı */ }
$("arti").addEventListener("click", () => harita?.yakinlas(1.6));
$("eksi").addEventListener("click", () => harita?.yakinlas(1 / 1.6));
addEventListener("keydown", (e) => { if (e.key === "Escape" && (secili || dizi)) sec(null); });

const kok = document.documentElement;
const temaYaz = () => { $("tema").textContent = kok.dataset.theme === "dark" ? "Açık tema" : "Koyu tema"; };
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

let harita = null;
anAyarla(Date.now());
fetch("harita.json").then((y) => y.json()).then((v) => {
    harita = new Harita($("tuval"), v, sec);
    harita.varinca = kartYaz;
    harita.uzerinde = ipucuYaz;
    $("boy").replaceChildren(...[2, 3, 4, 5].map((m) => {
        const i = el("i");
        i.style.width = i.style.height = `${yaricap(m) * 2}px`;
        return el("li", {}, i, String(m));
    }));
    fetch("fay.json").then((y) => y.json()).then((f) => {
        harita.fayYukle(f);
        fayYaz($("fay").getAttribute("aria-pressed") === "true");
    });
    goster();
    document.fonts?.ready.then(() => harita.ciz());
});

await al(168);
emscAkis((o, islem) => {
    if (islem === "delete") kayitlar.delete(o.id);
    else kayitlar.set(o.id, { ...o, akis: Date.now() });
    yenile();
});

// Sekme gizliyken istek atılmaz.
let sonAlim = Date.now();
let hafta = depremler.length > 0;
async function yokla() {
    if (document.hidden || Date.now() - sonAlim < YOKLA) return;
    const uzun = !hafta || Date.now() - sonAlim > 12 * SAAT;
    sonAlim = Date.now();
    if (await al(uzun ? 168 : 24)) hafta = true;
}
setInterval(() => { yokla(); if (!oynuyor) goster(); }, 15e3);
document.addEventListener("visibilitychange", yokla);
