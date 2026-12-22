import { METIN, coz } from "./katalog.js";
import { Sahne } from "./cizim.js";
import { Vitrin } from "./model.js";
import { eslestirici } from "./esleme.js";
import { anahtar, olculer } from "./sekil.js";
import { altNokta, sonrakiGecis, yonAdi } from "./gok.js";
import { SAHA, ULKE, adi, gorev, kurumAdi, ortakSahip } from "./sozluk.js";
import { RAD, YARICAP, Yorunge, yildizZamani } from "./yorunge.js";

const $ = (s) => document.querySelector(s);
const sayi = (n, k = 0) => n.toLocaleString("tr-TR", { maximumFractionDigits: k });
const TUR_ADI = ["Çalışan uydu", "İşlevsiz uydu", "Roket parçası", "Enkaz"];
// Arama kutusu boşken önerilenler
const ONERI = [25544, 20580, 48274, 60233, 56178, 27386, 5];
// Çıplak gözle rahat görülen büyük uydular. Diğerlerinin parlaklığı bilinmediği için geçiş saati verilmez.
const PARLAK = new Set([25544, 48274, 20580]);
const RENK = [[143, 211, 255, 0.85], [255, 209, 102, 0.95], [255, 150, 64, 0.95], [242, 80, 59, 0.9]].map(([r, g, b, a]) => [r / 255, g / 255, b / 255, a]);

const tuval = $("#tuval");
const hareketAz = matchMedia("(prefers-reduced-motion: reduce)");
const dar = matchMedia("(max-width: 820px)");
let sahne, kat, sira, adlar, aranan, secili = -1, seciliYor = null, uzerinde = -1;
// Enkazın şekli bilinmez, nokta olarak çizilir. Harita kalabalıklaşmasın diye yalnızca istenince görünür.
const acik = [true, true, true, false];

// ---- Zaman ----
let hiz = 1, bagT = Date.now(), bagG = performance.now();
const simdi = () => hiz === 1 ? Date.now() : bagT + (performance.now() - bagG) * hiz;
function hizla(h) {
    bagT = h === 1 ? Date.now() : simdi();
    bagG = performance.now();
    hiz = h;
    for (const d of document.querySelectorAll(".zaman button")) d.setAttribute("aria-pressed", Number(d.dataset.h) === h);
    iste();
}
const saatBicim = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

// ---- Konum hesabı ----
const isci = new Worker("hesap.js", { type: "module" });
let bekliyor = false, tampon = null, sonIstek = 0, sure = 100;
function iste() {
    if (bekliyor || !kat) return;
    bekliyor = true;
    sonIstek = performance.now();
    // Hesap bitene kadar geçecek süre de katılır.
    isci.postMessage({ t: simdi() + sure * hiz, tampon }, tampon ? [tampon.buffer] : []);
    tampon = null;
}
isci.onmessage = ({ data }) => {
    bekliyor = false;
    sure = performance.now() - sonIstek;
    tampon = sahne.c || null;
    sahne.konumlar(data.c, data.t);
    if (!hazir) hazirla();
};
let hazir = false;

// ---- Kamera ----
const hedef = { en: 32, boy: 32, uzak: 4.2 };
let ucusta = false, donuk = 0;
const sinirla = () => {
    hedef.en = Math.max(-88, Math.min(88, hedef.en));
    hedef.uzak = Math.max(1.25, Math.min(16, hedef.uzak));
};
function yaklas(k) { hedef.uzak = 1 + (hedef.uzak - 1) * k; sinirla(); }
function git(en, boy, uzak) {
    ucusta = true;
    hedef.en = en;
    hedef.boy = sahne.kam.boy + ((boy - sahne.kam.boy + 540) % 360 + 360) % 360 - 180;
    hedef.uzak = uzak;
    sinirla();
}
function kamera(dt) {
    const k = sahne.kam, a = hareketAz.matches ? 1 : 1 - Math.exp(-dt / (ucusta ? 350 : 70));
    for (const x of ["en", "boy", "uzak"]) k[x] += (hedef[x] - k[x]) * a;
    if (Math.abs(hedef.en - k.en) + Math.abs(hedef.boy - k.boy) < 0.1) ucusta = false;
}
// Panellerin örttüğü yer düşülünce görünen alanın ortası
function kayma() {
    const g = innerWidth, y = innerHeight;
    if (dar.matches) {
        const alt = ($("#kart").hidden ? $("#panel") : $("#kart")).getBoundingClientRect().top;
        return [0, 1 - (alt + 70) / y];
    }
    return [((320) - ($("#kart").hidden ? 0 : 352)) / g, 0];
}
let kay = null;

// ---- Çizim döngüsü ----
let onceki = 0, sonYazi = 0, sonYakin = 0, vitrin = null, model = [];
function kare(g) {
    const dt = Math.min(100, g - onceki);
    onceki = g;
    const t = simdi();
    if (kat && g - sonIstek > (hiz === 1 ? 2000 : 50)) iste();
    kamera(dt);
    const y = kayma();
    if (!kay || hareketAz.matches) kay = y; else kay = kay.map((v, i) => v + (y[i] - v) * (1 - Math.exp(-dt / 160)));
    if (sahne.c && sahne.m && sahne.oncelik && g - sonYakin > 200) { sonYakin = g; sahne.yakinlar(t, acik, secili); }
    sahne.ciz(t, renkler, noktaTur[3] ? noktaRenk : null, { k: secili, renk: [...(secili < 0 ? [1, 1, 1] : RENK[kat.tur[secili]].slice(0, 3)), 0.75] }, kay);
    halkala(t);
    if (secili >= 0 && sahne.anahtar[secili]) vitrin.ciz(sahne.anahtar[secili], hareketAz.matches ? 0 : dt);
    if (g - sonYazi > 250) { sonYazi = g; canliYaz(t); }
    requestAnimationFrame(kare);
}
let renkler, noktaRenk, noktaTur;
function renkle() {
    // Yalnızca çöp gösterilirken ölü uydularla roket parçaları da nokta olur ki kalabalık görülsün.
    noktaTur = [false, acik[3] && !acik[0] && acik[1], acik[3] && !acik[0] && acik[2], acik[3]];
    const sec = (l) => { const d = new Float32Array(20); RENK.forEach((r, i) => { if (l[i]) d.set(r, i * 4); }); return d; };
    renkler = sec(acik); noktaRenk = sec(noktaTur);
}
renkle();

function halkala(t) {
    const e = secili >= 0 && sahne.c ? sahne.ekran(secili, t) : null;
    $("#halka").toggleAttribute("hidden", !e);
    if (e) $("#halka").style.transform = `translate(${e[0]}px,${e[1]}px)`;
    if (e) $("#halka circle").setAttribute("r", sahne.anahtar[secili] ? sahne.boyu(secili, secili) + 6 : 13);
    const u = uzerinde >= 0 ? sahne.ekran(uzerinde, t) : null;
    $("#ipucu").hidden = !u;
    if (u) {
        const i = $("#ipucu");
        if (i.dataset.k !== String(uzerinde)) { i.textContent = adlar[uzerinde]; i.dataset.k = uzerinde; }
        i.style.transform = `translate(${Math.min(u[0] + 12, innerWidth - i.offsetWidth - 8)}px,${u[1] - 34}px)`;
    }
}

// ---- Seçim ----
const konum = new Float64Array(6);
function yorungeCiz(t) {
    const N = 256, p = new Float32Array((N + 1) * 3), tur = 1440 / (seciliYor.n * 1440 / (2 * Math.PI)) * 60e3;
    for (let i = 0; i <= N; i++) {
        if (!seciliYor.konum(t + (i / N - 0.5) * tur, konum)) return sahne.yorunge(null);
        for (let j = 0; j < 3; j++) p[i * 3 + j] = konum[j] / YARICAP;
    }
    sahne.yorunge(p);
}
const tarih = (s) => {
    const m = /^(\d{4})(?:-(\d\d))?(?:-(\d\d))?(\?)?$/.exec(s || "");
    if (!m) return "";
    if (m[4]) return `${m[1]} dolayları`;
    return new Date(Date.UTC(m[1], (m[2] || 1) - 1, m[3] || 1)).toLocaleDateString("tr-TR", { timeZone: "UTC", year: "numeric", month: m[2] ? "long" : undefined, day: m[3] ? "numeric" : undefined });
};
function satirlar(l) {
    return l.filter(([, v]) => v).flatMap(([a, v]) => {
        const t = document.createElement("dt"), d = document.createElement("dd");
        t.textContent = a; d.textContent = v;
        return [t, d];
    });
}
const buyuk = (s) => s[0].toLocaleUpperCase("tr") + s.slice(1);

const metre = (m) => m < 1 ? `${sayi(m * 100)} cm` : `${sayi(m, 1)} m`;
function boyut(k) {
    if (kat.no[k] === 25544) return "109 m";
    const [L, D, S] = olculer(kat.olcu[k]), g = Math.max(L, D), y = /~/.test(kat.olcu[k].split("|").slice(0, 3).join("")) ? "yaklaşık " : "";
    if (!g) return "";
    return y + metre(g) + (S > g * 1.15 ? `, panel ve antenlerle ${metre(S)}` : "");
}
function agirlik(k) {
    if (kat.no[k] === 25544) return "yaklaşık 420 ton";
    const m = olculer(kat.olcu[k])[3];
    if (!m) return "";
    return (kat.olcu[k].split("|")[3].startsWith("~") ? "yaklaşık " : "") + (m < 1000 ? `${sayi(m, m < 10 ? 1 : 0)} kg` : `${sayi(m / 1000, 1)} ton`);
}

// Modelin gerçeğe ne kadar yakın olduğu
function sekilNotu(k) {
    const a = sahne.anahtar[k], m = model[k];
    if (!a) return kat.tur[k] === 3 ? "" : "Şekli bilinmiyor.";
    if (!m) return /^[ob]/.test(a) ? "Bilinen düzenine göre çizildi." : "Gerçek görüntüsü elimizde yok, yalnızca ölçülerinden çizildi.";
    if (m.yakinlik === 2) return "Görüntüsü yayımlanmadı, temsilî çizim.";
    if (m.yakinlik === 1) return "Aynı türün modeli, ayrıntıları farklı olabilir.";
    return m.dosya.startsWith("n-") ? "NASA'nın kendi modeli." : "";
}

function sec(k, uc) {
    secili = k;
    const kart = $("#kart");
    kart.hidden = k < 0;
    document.body.classList.toggle("secili", k >= 0);
    if (k < 0) {
        seciliYor = null;
        sahne.yorunge(null);
        history.replaceState(null, "", location.pathname + location.search);
        return;
    }
    const no = kat.no[k], tur = kat.tur[k];
    history.replaceState(null, "", "#" + no);
    if (!acik[tur]) { acik[tur] = true; turYaz(); }
    seciliYor = yor(k);
    yorungeCiz(simdi());

    const n = document.createElement("i");
    n.className = "nokta";
    $("#kTur").replaceChildren(n, TUR_ADI[tur]);
    $("#kTur").dataset.t = tur;
    $("#kAd").textContent = adlar[k];
    const is = gorev({ no, tur, program: kat.program[k], amac: kat.amac[k], askeri: !!kat.askeri[k], ana: kat.ana[k] });
    $("#kGorev").textContent = is || "Görevi katalogda yazmıyor.";

    const [arac, ajans, saha, gun] = kat.ucus[kat.ucusNo[k]] || [];
    const ulke = ULKE[kat.ulke[k]] || "";
    const sahip = tur < 2 ? kurumAdi(kat.sahip[k], kat.kurumAd[kat.sahip[k]]) : "";
    const atan = ajans ? kurumAdi(ajans, kat.kurumAd[ajans]) : "";
    $("#kBilgi").replaceChildren(...satirlar([
        [tur < 2 ? "Sahibi" : "Ülke", ortakSahip(no) || (sahip && ulke && !sahip.startsWith(ulke) ? `${sahip}, ${ulke}` : sahip || ulke)],
        ["Kim attı", atan && arac ? `${atan}, ${arac} roketiyle` : atan],
        ["Ne zaman", tarih(gun)],
        ["Nereden", SAHA[saha] && buyuk(SAHA[saha])],
        ["Sustuğu yıl", tur === 1 && kat.son[k] ? kat.son[k].slice(0, 4) + (kat.son[k].endsWith("?") ? " dolayları" : "") : ""],
        ["Boyut", boyut(k)],
        ["Ağırlık", agirlik(k)],
        ["Katalog no", String(no)]
    ]));
    $("#kModel").hidden = !sahne.anahtar[k];
    if (sahne.anahtar[k]) vitrin ||= new Vitrin($("#kModel"));
    $("#kSekil").textContent = sekilNotu(k);
    kart.scrollTop = 0;
    canliYaz(simdi());
    $("#kGecis").hidden = !PARLAK.has(no);
    if (PARLAK.has(no)) gecisYaz();
    if (uc && seciliYor.konum(simdi(), konum)) {
        const [en, boy, h] = altNokta(konum, simdi());
        git(en * 0.95, boy, Math.max(1.9, Math.min(14, (1 + h / YARICAP) * 1.9)));
    }
}
const yor = (k) => {
    const o = kat.og, i = k * 8;
    return new Yorunge({ t: o[i], n: o[i + 1], e: o[i + 2], i: o[i + 3], dugum: o[i + 4], enberi: o[i + 5], ort: o[i + 6], bstar: o[i + 7] });
};

const sureYaz = (dk) => dk < 120 ? `${Math.round(dk)} dk` : `${sayi(dk / 60, 1)} saat`;
function canliYaz(t) {
    $("#saat").textContent = saatBicim.format(t);
    if (!seciliYor || !seciliYor.konum(t, konum)) return;
    if (hiz > 1) yorungeCiz(t);
    const [, , h] = altNokta(konum, t);
    const v = Math.hypot(konum[3], konum[4], konum[5]) * 3600;
    const l = [["Yükseklik", `${sayi(Math.round(h))} km`], ["Hız", `${sayi(Math.round(v / 10) * 10)} km/sa`], ["Bir turu", sureYaz(2 * Math.PI / seciliYor.n)]];
    const dl = $("#kCanli");
    if (!dl.children.length) dl.replaceChildren(...l.map(([a]) => { const d = document.createElement("div"); d.append(...satirlar([[a, " "]])); return d; }));
    l.forEach(([, y], i) => { dl.children[i].lastChild.textContent = y; });
}

// ---- Gökyüzünde görünme saati ----
let iller = [];
const IL = "uydu-il";
function gecisYaz() {
    const il = iller.find((x) => x[0] === $("#il").value);
    if (!il || !seciliYor) return;
    const g = sonrakiGecis(seciliYor, il[1], il[2], Date.now());
    if (!g) { $("#kSonuc").textContent = "Önümüzdeki 10 gün içinde görünmüyor."; return; }
    const gun = new Date(g.bas.t).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", weekday: "long" });
    const saat = new Date(g.bas.t).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
    const dk = Math.max(1, Math.round((g.son.t - g.bas.t) / 60e3));
    $("#kSonuc").textContent = `${gun}, saat ${saat}. ${buyuk(yonAdi(g.bas.yon))} yönünde belirir, ${dk} dakika görünür, en çok ${Math.round(g.tepe.yuk)}° yükselir.`;
}
$("#il").addEventListener("change", (e) => { try { localStorage.setItem(IL, e.target.value); } catch {} gecisYaz(); });

// ---- Türler ----
function turYaz() {
    for (const d of document.querySelectorAll("#turler button")) d.setAttribute("aria-pressed", acik[d.dataset.t]);
    $("#cop").setAttribute("aria-pressed", !acik[0] && acik[1] && acik[2] && acik[3]);
    renkle();
}
$("#turler").addEventListener("click", (e) => {
    const d = e.target.closest("button");
    if (!d) return;
    acik[d.dataset.t] = !acik[d.dataset.t];
    if (secili >= 0 && !acik[kat.tur[secili]]) sec(-1);
    turYaz();
});
$("#cop").addEventListener("click", () => {
    const yalniz = $("#cop").getAttribute("aria-pressed") !== "true";
    acik.fill(true);
    acik[yalniz ? 0 : 3] = false;
    if (secili >= 0 && !acik[kat.tur[secili]]) sec(-1);
    turYaz();
});

// ---- Arama ----
const sade = (s) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("ı", "i").replace(/[^a-z0-9]+/g, " ").trim();
function ara() {
    const s = sade($("#ara").value), ul = $("#sonuc");
    ul.classList.toggle("oneri", !s);
    document.body.classList.toggle("arar", dar.matches && !!s);
    let l;
    if (!s) l = ONERI.map((n) => sira.get(n)).filter((k) => k !== undefined);
    else {
        const p = [];
        for (let k = 0; k < kat.n; k++) {
            const i = aranan[k].indexOf(s);
            if (i >= 0) p.push([(i ? aranan[k][i - 1] === " " ? 1 : 2 : 0) + kat.tur[k] * 3, aranan[k].length, k]);
            else if (String(kat.no[k]) === s) p.push([-1, 0, k]);
        }
        l = p.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).slice(0, 40).map((x) => x[2]);
    }
    ul.replaceChildren(...l.map((k) => {
        const li = document.createElement("li"), d = document.createElement("button"), n = document.createElement("i");
        d.type = "button"; n.className = "nokta"; d.dataset.t = kat.tur[k]; d.dataset.k = k;
        d.append(n, adlar[k]);
        li.append(d);
        return li;
    }));
    if (!l.length) {
        const li = document.createElement("li");
        li.className = "bos";
        li.textContent = "Bulunamadı.";
        ul.append(li);
    }
}
$("#ara").addEventListener("input", ara);
$("#ara").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#sonuc button")?.click();
    if (e.key === "ArrowDown") { e.preventDefault(); $("#sonuc button")?.focus(); }
});
$("#sonuc").addEventListener("keydown", (e) => {
    const y = { ArrowDown: "nextElementSibling", ArrowUp: "previousElementSibling" }[e.key];
    if (!y) return;
    e.preventDefault();
    (e.target.closest("li")[y]?.firstChild || $("#ara")).focus();
});
$("#sonuc").addEventListener("pointerdown", (e) => e.preventDefault());
$("#sonuc").addEventListener("click", (e) => {
    const d = e.target.closest("button");
    if (!d) return;
    if (dar.matches) { $("#ara").value = ""; document.activeElement?.blur(); }
    sec(Number(d.dataset.k), true);
    if (dar.matches) ara();
    $("#kAd").focus({ preventScroll: true });
});
$("#kart .kapat").addEventListener("click", () => { sec(-1); tuval.focus({ preventScroll: true }); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && secili >= 0) sec(-1); });

// ---- Dokunma, fare, klavye ----
const parmak = new Map();
let basla = null, tasindi = false, ara2 = 0;
tuval.addEventListener("pointerdown", (e) => {
    tuval.setPointerCapture(e.pointerId);
    parmak.set(e.pointerId, [e.clientX, e.clientY]);
    if (parmak.size === 1) { basla = [e.clientX, e.clientY]; tasindi = false; } else tasindi = true;
    ucusta = false; uzerinde = -1;
    ara2 = 0;
});
tuval.addEventListener("pointermove", (e) => {
    const o = parmak.get(e.pointerId);
    if (!o) {
        if (e.pointerType === "mouse" && kat && sahne.c) {
            uzerinde = sahne.bul(e.clientX, e.clientY, simdi(), noktaTur, 9);
            tuval.classList.toggle("uzerinde", uzerinde >= 0);
        }
        return;
    }
    const y = [e.clientX, e.clientY];
    if (parmak.size === 1) {
        if (!tasindi && Math.hypot(y[0] - basla[0], y[1] - basla[1]) < 6) return;
        tasindi = true;
        tuval.classList.add("tut");
        // Dünya parmağın altında kayar.
        const k = Math.min(0.5, 1 / sahne.yaricap / RAD * Math.min(1, (sahne.kam.uzak - 1) / 2 + 0.15));
        hedef.boy -= (y[0] - o[0]) * k;
        hedef.en += (y[1] - o[1]) * k;
        sinirla();
    }
    parmak.set(e.pointerId, y);
    if (parmak.size === 2) {
        const [a, b] = [...parmak.values()], u = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (ara2) yaklas(ara2 / u);
        ara2 = u;
    }
});
const birak = (e) => {
    if (!parmak.delete(e.pointerId)) return;
    ara2 = 0;
    tuval.classList.remove("tut");
    if (e.type === "pointerup" && !tasindi && kat && sahne.c) {
        const k = sahne.bul(e.clientX, e.clientY, simdi(), noktaTur, e.pointerType === "mouse" ? 10 : 22);
        if (k >= 0 || secili >= 0) sec(k);
        if (dar.matches) document.activeElement?.blur();
    }
};
tuval.addEventListener("pointerup", birak);
tuval.addEventListener("pointercancel", birak);
tuval.addEventListener("pointerleave", () => { uzerinde = -1; });
tuval.addEventListener("wheel", (e) => { e.preventDefault(); ucusta = false; yaklas(Math.exp(e.deltaY * (e.deltaMode ? 0.04 : 0.0012))); }, { passive: false });
tuval.addEventListener("keydown", (e) => {
    const o = { ArrowLeft: [0, -8], ArrowRight: [0, 8], ArrowUp: [8, 0], ArrowDown: [-8, 0] }[e.key];
    if (o) { hedef.en += o[0]; hedef.boy += o[1]; sinirla(); e.preventDefault(); }
    if (e.key === "+" || e.key === "=") yaklas(0.8);
    if (e.key === "-") yaklas(1.25);
});
$("#arti").addEventListener("click", () => yaklas(0.7));
$("#eksi").addEventListener("click", () => yaklas(1.43));
$(".zaman").addEventListener("click", (e) => { const d = e.target.closest("button"); if (d) hizla(Number(d.dataset.h)); });
addEventListener("hashchange", () => { const k = sira?.get(Number(location.hash.slice(1))); if (k !== undefined && k !== secili) sec(k, true); });

// ---- Başlangıç ----
async function indir() {
    for (const adres of ["/uydu/api", "veri/katalog.gz"]) {
        try {
            const y = await fetch(adres);
            if (y.ok) return await coz(await y.arrayBuffer());
        } catch (e) { console.warn(adres, e); }
    }
    throw new Error("katalog indirilemedi");
}

// Yörünge öğesi olmayan cisimler çıkarılır.
function sikistir(k) {
    const var_ = [];
    for (let i = 0; i < k.n; i++) if (k.og[i * 8]) var_.push(i);
    const og = new Float64Array(var_.length * 8);
    var_.forEach((i, j) => og.set(k.og.subarray(i * 8, i * 8 + 8), j * 8));
    const s = { ...k, n: var_.length, og, no: Uint32Array.from(var_, (i) => k.no[i]), tur: Uint8Array.from(var_, (i) => k.tur[i]) };
    for (const a of METIN) s[a] = var_.map((i) => k[a][i]);
    s.toplam = k.n;
    return s;
}

function hazirla() {
    hazir = true;
    const say = [0, 0, 0, 0];
    for (let k = 0; k < kat.n; k++) if (sahne.c[k * 6]) say[kat.tur[k]]++;
    const top = say.reduce((a, b) => a + b), cop = top - say[0];
    const b = (n) => { const e = document.createElement("b"); e.textContent = sayi(n); return e; };
    $("#ozet").replaceChildren("Yörüngede ", b(top), " cisim izleniyor, ", b(cop), " tanesi çöp.");
    document.querySelectorAll("#turler b").forEach((e, i) => { e.textContent = sayi(say[i]); });
    $("#kaynak").textContent = `Katalogdaki ${sayi(kat.toplam)} cisimden yörünge verisi güncel olanlar gösteriliyor. Son veri: ${saatBicim.format(kat.zaman)}.`;
    for (const s of ["#turler", "#cop", "#araKutu"]) $(s).hidden = false;
    ara();
    const k = sira.get(Number(location.hash.slice(1)));
    if (k !== undefined) sec(k, true);
}

try {
    sahne = new Sahne(tuval);
    requestAnimationFrame(kare);
    fetch("veri/iller.json").then((y) => y.json()).then((l) => {
        iller = l;
        let il = "İstanbul";
        try { il = localStorage.getItem(IL) || il; } catch {}
        $("#il").replaceChildren(...l.map(([a]) => new Option(a, a, false, a === il)));
        if (secili >= 0 && PARLAK.has(kat.no[secili])) gecisYaz();
    });
    const [ham, tablo] = await Promise.all([indir(), fetch("veri/modeller.json").then((y) => y.json())]);
    const k = sikistir(ham), esle = eslestirici(tablo);
    adlar = k.ad.map((a, i) => adi(k.no[i], a, k.tur[i]));
    aranan = adlar.map((a, i) => sade(`${a} ${k.ad[i]} ${k.no[i] === 25544 ? "iss" : ""}`));
    sira = new Map(Array.from(k.no, (n, i) => [n, i]));
    kat = k;
    isci.postMessage({ og: k.og });
    sahne.turler(k.tur);
    model = adlar.map((_, i) => esle({ no: k.no[i], ad: k.ad[i] || "", bus: k.bus[i] || "", tur: k.tur[i], sekil: k.sekil[i] || "", cospar: k.cospar[i] }));
    sahne.anahtar = model.map((m, i) => m ? `m:${m.dosya}` : anahtar(k.no[i], k.sekil[i], k.olcu[i], k.bus[i], k.tur[i]));
    sahne.genislik = k.olcu.map((o, i) => k.no[i] === 25544 ? 109 : Math.max(...olculer(o).slice(0, 3)));
    // Yer darken kim öne geçer: önce bilinen uydular, sonra kendi modeli olanlar ve büyükler. Karışım her açılışta aynıdır.
    const puan = adlar.map((_, i) => (ONERI.includes(k.no[i]) ? 9 : 0) + (model[i]?.yakinlik === 0 ? 0.35 : 0) + [0.1, 0.2, -0.45][k.tur[i] % 3]
        + Math.log10(1 + sahne.genislik[i]) * 0.35 + (Math.imul(k.no[i], 2654435761) >>> 0) / 2 ** 32 * 0.8);
    sahne.oncelik = adlar.map((_, i) => i).filter((i) => sahne.anahtar[i] && k.tur[i] < 3).sort((a, b) => puan[b] - puan[a]);
    iste();
} catch (e) {
    console.error(e);
    $("#ozet").textContent = sahne ? "Uydu verisi alınamadı. Sayfayı yenile." : "Tarayıcın 3B çizimi desteklemiyor.";
}
