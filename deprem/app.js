import { KAYNAKLAR, eslestir } from "./veri.js";
import { sonGun, cevresi, emscGecmis, emscAkis } from "./kaynak.js";
import { Harita } from "./harita.js";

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
const hazir = {};          // kaynak -> son başarılı alım
const bakildi = new Set(); // Kandilli ve AFAD kaydı sorulmuş eski depremler
let depremler = [];
let enAz = 0;
let an = null;             // null: canlı
let secili = null;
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
    secili = seciliKayit ? depremler.find((d) => d.kayitlar.some((k) => k.id === seciliKayit)) || null : null;
    // Hiçbir kaydı önceden bilinmeyen ve taze olan deprem yenidir.
    if (!ilkYukleme) {
        const yeni = depremler.filter((d) => Date.now() - d.t < SAAT && !d.kayitlar.some((k) => bilinen.has(k.id)));
        if (an === null) for (const d of yeni) if (d.mag >= enAz) harita?.halka(d.id);
        if (yeni.length) $("duyuru").textContent = `Yeni deprem: ${yerYaz(yeni[0])}, ${sayiB.format(yeni[0].mag)}`;
    }
    goster();
}

// Sayfa art arda yenilenirse aynı veri yeniden istenmez.
async function sakli(anahtar, tam, iste) {
    if (tam) {
        try {
            const v = JSON.parse(sessionStorage.getItem(anahtar));
            if (v && Date.now() - v.t < YOKLA) return v.l;
        } catch (e) { /* depo kapalı */ }
    }
    const l = await iste();
    if (tam) try { sessionStorage.setItem(anahtar, JSON.stringify({ t: Date.now(), l })); } catch (e) { /* depo kapalı */ }
    return l;
}

// Alınan aralıktaki eski kayıtları yenisiyle değiştirir: düzeltilen ve silinenler de güncellenir.
async function turkiyeAl(kaynak, tam) {
    const l = await sakli(`deprem-${kaynak}`, tam, () => sonGun(kaynak, tam));
    if (l.length) {
        const bas = Math.min(...l.map((o) => o.t));
        for (const [id, o] of kayitlar) if (o.kaynak === kaynak && o.t >= bas) kayitlar.delete(id);
        ekle(l);
    }
    hazir[kaynak] = Date.now();
}

async function emscAl(gun) {
    ekle(await emscGecmis(gun));
    hazir.emsc = Date.now();
}

async function al(tam) {
    const isler = [turkiyeAl("kandilli", tam), turkiyeAl("afad", tam)];
    if (tam || !hazir.emsc || (!akis && Date.now() - hazir.emsc > 5 * 60e3)) isler.push(emscAl(tam || !hazir.emsc ? 7 : 1));
    for (const i of isler) i.then(yenile, (e) => console.warn(e));
    await Promise.allSettled(isler);
    ilkYukleme = false;
    durumYaz();
}

/* ---------- Görünüm ---------- */

const simdi = () => (an === null ? Date.now() : an);
const pencere = () => {
    const s = simdi();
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
    if (secili && !p.some((d) => d.id === secili.id)) secili = null;
    harita?.ayarla(p.map((d) => ({ d, yas: yas(d, s) })), secili?.id);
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
    const gelen = KAYNAKLAR.filter((k) => hazir[k]);
    const eksik = KAYNAKLAR.filter((k) => !hazir[k] || Date.now() - hazir[k] > 10 * 60e3 && !(k === "emsc" && akis));
    let m;
    if (!gelen.length) m = ilkYukleme ? "Yükleniyor" : "Veri alınamadı, yeniden deneniyor";
    else {
        m = `Güncellendi ${saatB.format(Math.max(...gelen.map((k) => hazir[k])))}`;
        if (!ilkYukleme && eksik.length) m += `. Alınamayan: ${eksik.map((k) => ADLAR[k]).join(", ")}`;
    }
    if ($("durum").textContent !== m) $("durum").textContent = m;
}

let listeAnahtar = "";
function listeYaz(p) {
    // Oynatırken yalnızca başlık değişir; liste durunca yazılır.
    $("sayi").textContent = an === null ? `Son 24 saat: ${p.length} deprem` : `24 saatte ${p.length} deprem`;
    if (oynuyor) return;
    const anahtar = p.map((d) => d.id + d.mag).join() + secili?.id + !!harita + Math.floor(Date.now() / 60e3) + ilkYukleme;
    if (anahtar === listeAnahtar) return;
    listeAnahtar = anahtar;
    const odak = document.activeElement?.dataset?.id;
    $("liste").replaceChildren(...p.map((d) => {
        const b = el("button", { type: "button", onclick: () => { harita?.goster(d); sec(d); } },
            el("b", { textContent: sayiB.format(d.mag) }),
            el("span", {}, yerYaz(d), el("small", { textContent: an === null ? `${saatB.format(d.t)}, ${gecen(d.t)}` : gunSaatB.format(d.t) })));
        b.dataset.id = d.id;
        if (d.id === secili?.id) b.setAttribute("aria-current", "true");
        return el("li", {}, b);
    }));
    if (!p.length && !ilkYukleme) $("liste").append(el("li", { className: "bos", textContent: "Deprem yok." }));
    if (odak) [...$("liste").querySelectorAll("button")].find((b) => b.dataset.id === odak)?.focus({ preventScroll: true });
}

function kartYaz() {
    const k = $("kart");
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
    k.replaceChildren(
        el("h2", { textContent: yerYaz(d) }),
        el("p", { textContent: `${gunSaatB.format(d.t)}${Date.now() - d.t < GUN ? `, ${gecen(d.t)}` : ""}` }),
        dl,
        el("button", { type: "button", className: "kapat", ariaLabel: "Kapat", textContent: "×", onclick: () => sec(null) }));
    harita?.kartiYerlestir(k, d);
}

async function sec(d) {
    secili = d;
    goster();
    if (!d) return;
    document.querySelector("#liste [aria-current]")?.scrollIntoView({ block: "nearest" });
    // Son 24 saatten eski depremde Kandilli ve AFAD kaydı ayrıca sorulur.
    if (d.kayitlar.length === 1 && d.kayitlar[0].kaynak === "emsc" && Date.now() - d.t > GUN - SAAT && !bakildi.has(d.id)) {
        bakildi.add(d.id);
        try {
            ekle(await cevresi(d));
            yenile();
        } catch (e) {
            bakildi.delete(d.id);
            console.warn(e);
        }
    }
}

/* ---------- Zaman şeridi ---------- */

const serit = $("serit");
const sc = serit.getContext("2d");
// Sürgünün düğmesi genişliğinin yarısı kadar içeride durur; çizim de aynı payı kullanır.
const PAY = 8;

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
    const son = Date.now();
    const bas = son - 7 * GUN;
    const x = (t) => PAY + ((t - bas) / (7 * GUN)) * (w - 2 * PAY);
    const taban = h - 18;
    sc.setTransform(dpr, 0, 0, dpr, 0, 0);
    sc.clearRect(0, 0, w, h);
    const s = simdi();
    sc.fillStyle = v("--card");
    sc.fillRect(x(s - GUN), 0, x(s) - x(s - GUN), taban);
    sc.font = "13px Geist, system-ui, sans-serif";
    sc.textBaseline = "alphabetic";
    // Türkiye saatiyle gün başları
    for (let t = Math.ceil((bas + 3 * SAAT) / GUN) * GUN - 3 * SAAT; t < son; t += GUN) {
        sc.fillStyle = v("--line");
        sc.fillRect(Math.round(x(t)), 0, 1, h);
        const ad = gunB.format(t);
        if (x(t) + 5 + sc.measureText(ad).width < Math.min(w, x(t + GUN))) {
            sc.fillStyle = v("--soft");
            sc.fillText(ad, x(t) + 5, h - 3);
        }
    }
    const tonlar = [v("--yeni"), v("--orta"), v("--soft")];
    for (const d of depremler) {
        if (d.mag < enAz) continue;
        const icinde = d.t <= s && d.t > s - GUN;
        sc.fillStyle = icinde ? tonlar[yas(d, s)] : v("--eski");
        const b = Math.min(1, d.mag / 6) * (taban - 2);
        sc.fillRect(x(d.t) - 0.75, taban - b, 1.5, b);
    }
    sc.fillStyle = v("--line");
    sc.fillRect(0, taban, w, 1);
    sc.fillStyle = v("--ink");
    sc.fillRect(x(s) - 1, 0, 2, taban);
}

const surgu = $("an");
surgu.min = 0;
surgu.max = 7 * 24 * 6; // 10 dakikalık adımlar
surgu.step = 1;
surgu.value = surgu.max;

function anAyarla(t) {
    const son = Date.now();
    an = t >= son - 60e3 ? null : Math.max(t, son - 7 * GUN);
    surgu.value = an === null ? surgu.max : Math.round((an - son + 7 * GUN) / 600e3);
    const yazi = an === null ? "Şimdi" : gunSaatB.format(an);
    $("anYazi").value = yazi;
    surgu.setAttribute("aria-valuetext", yazi);
    $("canli").hidden = an === null;
    goster();
}

surgu.addEventListener("input", () => {
    dur();
    const v = Number(surgu.value);
    anAyarla(v >= surgu.max ? Date.now() : Date.now() - 7 * GUN + v * 600e3);
});

let kare = 0;
function dur() {
    oynuyor = false;
    cancelAnimationFrame(kare);
    $("oynat").textContent = "Oynat";
}
function oynat() {
    oynuyor = true;
    $("oynat").textContent = "Durdur";
    let t = an === null ? Date.now() - 7 * GUN : an;
    let once = performance.now();
    const adim = (z) => {
        if (!oynuyor) return;
        const ileri = Math.min(z - once, 100) * (6 * SAAT / 1000); // saniyede 6 saat
        once = z;
        for (const d of depremler) if (d.t > t && d.t <= t + ileri && d.mag >= Math.max(enAz, 3)) harita?.halka(d.id);
        t += ileri;
        if (t >= Date.now()) { dur(); anAyarla(Date.now()); return; }
        anAyarla(t);
        kare = requestAnimationFrame(adim);
    };
    kare = requestAnimationFrame(adim);
}
$("oynat").addEventListener("click", () => { if (oynuyor) { dur(); goster(); } else oynat(); });
$("canli").addEventListener("click", () => { dur(); anAyarla(Date.now()); surgu.focus(); });

/* ---------- Düğmeler ---------- */

$("filtre").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    enAz = Number(b.dataset.m);
    for (const x of $("filtre").children) x.setAttribute("aria-pressed", x === b);
    goster();
});
$("arti").addEventListener("click", () => harita?.yakinlas(1.6));
$("eksi").addEventListener("click", () => harita?.yakinlas(1 / 1.6));
addEventListener("keydown", (e) => { if (e.key === "Escape" && secili) sec(null); });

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
let akis = false;
anAyarla(Date.now());
fetch("harita.json").then((y) => y.json()).then((v) => {
    harita = new Harita($("tuval"), v, sec);
    goster();
    document.fonts?.ready.then(() => harita.ciz());
});

await al(true);
emscAkis((o, islem) => {
    if (islem === "delete") kayitlar.delete(o.id);
    else kayitlar.set(o.id, o);
    hazir.emsc = Date.now();
    yenile();
}, (acik) => { akis = acik; });

// Sekme gizliyken istek atılmaz.
let sonAlim = Date.now();
setInterval(() => {
    if (document.hidden) return;
    if (Date.now() - sonAlim >= YOKLA) {
        const uzun = Date.now() - sonAlim > 30 * 60e3;
        sonAlim = Date.now();
        al(uzun || !hazir.kandilli || !hazir.afad);
    } else if (!oynuyor) goster();
}, 15e3);
document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - sonAlim >= YOKLA) { sonAlim = Date.now(); al(true); }
});
