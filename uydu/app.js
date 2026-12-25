import { METIN, coz } from "./katalog.js";
import { Sahne } from "./cizim.js";
import { Vitrin } from "./model.js";
import { eslestirici } from "./esleme.js";
import { anahtar, olculer } from "./sekil.js";
import { altNokta, gozlemci, gunes, sonrakiGecis, yonAdi } from "./gok.js";
import { OLAY } from "./olaylar.js";
import { SAHA, ULKE, adi, gorev, kaynak, kurumAdi, ortakSahip } from "./sozluk.js";
import { RAD, YARICAP, Yorunge, yildizZamani } from "./yorunge.js";

const $ = (s) => document.querySelector(s);
const sayi = (n, k = 0) => n.toLocaleString("tr-TR", { maximumFractionDigits: k });
const TUR_ADI = ["Çalışan uydu", "İşlevsiz uydu", "Roket parçası", "Enkaz"];
// Yer darken haritada öne geçen, herkesin bildiği uydular
const BILINEN = [25544, 20580, 48274, 60233, 56178, 27386, 5];
// Çıplak gözle rahat görülen büyük uydular. Diğerlerinin parlaklığı bilinmediği için geçiş saati verilmez.
const PARLAK = new Set([25544, 48274, 20580]);
const RENK = [[143, 211, 255, 0.85], [195, 201, 212, 0.9], [255, 150, 64, 0.95], [242, 80, 59, 0.9]].map(([r, g, b, a]) => [r / 255, g / 255, b / 255, a]);

const tuval = $("#tuval");
const hareketAz = matchMedia("(prefers-reduced-motion: reduce)");
const dar = matchMedia("(max-width: 820px)");
let sahne, kat, sira, adlar, aranan, secili = -1, seciliYor = null, uzerinde = -1, binek = null;
// Haritada ne gösteriliyor: null (uydular), "cop" (bütün çöp), "ust" (ilin üstündekiler) ya da OLAY'daki bir olay
let mod = null, ustte = new Set();

// ---- Zaman ----
let hiz = 1, bagT = Date.now(), bagG = performance.now();
const simdi = () => hiz === 1 ? Date.now() : bagT + (performance.now() - bagG) * hiz;
function hizla(h) {
    bagT = h === 1 ? Date.now() : simdi();
    bagG = performance.now();
    hiz = h;
    for (const d of document.querySelectorAll("[data-h]")) d.setAttribute("aria-pressed", Number(d.dataset.h) === h);
    iste();
}
// Sayfa arka plandayken hızlandırılmış zaman durur.
document.addEventListener("visibilitychange", () => {
    if (hiz === 1) return;
    if (document.hidden) bagT = simdi();
    bagG = performance.now();
});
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
isci.onerror = (e) => { console.error(e.message); if (!hazir) hataYaz(); };
let hazir = false;

// ---- Kamera ----
const hedef = { en: 32, boy: 32, uzak: 4.2 };
let ucusta = false, donuk = 0;
const sinirla = () => {
    hedef.en = Math.max(-88, Math.min(88, hedef.en));
    hedef.uzak = Math.max(1.25, Math.min(16, hedef.uzak));
};
function yaklas(k) {
    if (binek) { binek.aci = Math.max(0.12, Math.min(1.4, binek.aci * k)); return; }
    hedef.uzak = 1 + (hedef.uzak - 1) * k;
    sinirla();
}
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
    const fark = Math.abs(hedef.en - k.en) + Math.abs(hedef.boy - k.boy);
    if (fark < 0.1) ucusta = false;
    return fark > 0.01 || Math.abs(hedef.uzak - k.uzak) > 0.001;
}
// Panellerin örttüğü yer düşülünce görünen alanın ortası
function kayma() {
    const g = innerWidth, y = innerHeight;
    if (binek) return [0, 0];
    const acikP = document.querySelector(".pencere:not([hidden])"), kart = $("#kart");
    if (dar.matches) {
        const p = kart.hidden ? acikP : kart;
        return [0, 1 - ((p ? p.getBoundingClientRect().top : y) + 70) / y];
    }
    return [((acikP?.clientWidth ? 336 : 0) - (kart.hidden ? 0 : 372)) / g, 0];
}
let kay = null;

// ---- Çizim döngüsü ----
// Bir şey kımıldarken her karede, dururken saniyede yaklaşık 20 kez çizilir; gerçek zamanda uydular ekranda çok yavaş ilerler.
let onceki = 0, sonCizim = 0, sonVitrin = 0, sonUst = 0, sonYazi = 0, sonYakin = 0, vitrin = null, model = [];
function kare(g) {
    const dt = Math.min(100, g - onceki);
    onceki = g;
    const t = simdi();
    if (kat && g - sonIstek > (hiz === 1 ? 2000 : 50)) iste();
    let akici = (hazir && kamera(dt)) || !!binek || hiz > 1 || parmak.size > 0 || sahne.beliren || sahne.karoBeliren || g - sahne.noktaBas < 900;
    const y = kayma();
    requestAnimationFrame(kare);
    if (kay && Math.abs(kay[0] - y[0]) + Math.abs(kay[1] - y[1]) > 0.002) akici = true;
    // Sekme uzun süre arkada kaldıysa konumlar eskidir, yenisi gelene kadar son kare durur.
    if (sahne.c && Math.abs(t - sahne.t) > 20e3 * hiz) return iste();
    olc(akici ? dt : 0);
    if (!kay || hareketAz.matches) kay = y; else kay = kay.map((v, i) => v + (y[i] - v) * (1 - Math.exp(-dt / 160)));
    if (sahne.c && sahne.m && sahne.oncelik && g - sonYakin > 200) { sonYakin = g; sahne.yakinlar(t, uygun, secili); }
    if (akici || g - sonCizim > 45) {
        sonCizim = g;
        binekle(t);
        sahne.izSn = hiz > 1 ? hiz * 1.5 : 0;
        sahne.ciz(t, noktaTur.includes(true) ? noktaRenk : null, { k: secili, renk: [0.94, 0.72, 0.29, 1] }, kay);
        halkala(t);
    }
    if (secili >= 0 && sahne.anahtar[secili] && !binek && (vitrin.tutuluyor() || g - sonVitrin > 30)) {
        esyaKoy(vitrin.ciz(sahne.anahtar[secili], hareketAz.matches ? 0 : Math.min(100, g - sonVitrin), esyaOlcu()));
        sonVitrin = g;
    }
    if (mod === "ust" && g - sonUst > 2000) { sonUst = g; ustYaz(t); }
    if (g - sonYazi > 250) { sonYazi = g; canliYaz(t); }
}
// Kareler yavaşsa çizim çözünürlüğü düşürülür. İşe yaramazsa (ör. pil tasarrufu kare hızını sınırlıyorsa) geri alınır.
let kareler = [], onceNetlik = null, netlikBitti = false;
function olc(dt) {
    if (netlikBitti || !hazir) return;
    if (!dt || document.hidden) { kareler = []; return; }
    if (kareler.push(dt) < 50) return;
    const orta = kareler.sort((a, b) => a - b)[25], simdiki = Math.min(devicePixelRatio || 1, sahne.netlik);
    kareler = [];
    if (onceNetlik && orta > onceNetlik.orta * 0.88) { sahne.netlik = onceNetlik.netlik; netlikBitti = true; return; }
    onceNetlik = null;
    if (orta < 26) return;
    if (simdiki <= 1) { netlikBitti = true; return; }
    onceNetlik = { orta, netlik: sahne.netlik };
    sahne.netlik = Math.max(1, simdiki * 0.7);
}
let noktaRenk, noktaTur = [false, false, false, false, false], siraDizi = null;
const uygun = (k) => mod === null ? kat.tur[k] < 3 : mod === "ust" ? ustte.has(k) : mod === "cop" && kat.tur[k] > 0;
// Enkazın şekli bilinmez, nokta olarak çizilir. "Bütün çöp" açıkken ölü uydularla roketler de nokta olur ki kalabalık görülsün.
// Olaylarda ve tek bir enkaz seçiliyken yalnızca ilgili parçalar boyanır: 3 ve 4 birinci ve ikinci grup, 0 görünmez.
function renkle() {
    let d = null;
    if (mod === "cop") noktaTur = [false, true, true, true, false];
    else {
        noktaTur = [false, false, false, true, true];
        d = new Uint8Array(kat.n);
        if (typeof mod === "object" && mod) mod.parca.forEach((l, i) => { for (const k of l) d[k] = 3 + i; });
        if (secili >= 0 && !sahne.anahtar[secili] && !d[secili]) d[secili] = 3;
        if (!d.some(Boolean)) { noktaTur = [false, false, false, false, false]; d = null; }
    }
    if (d || siraDizi) sahne.turler(kat.tur, d || kat.tur);
    siraDizi = d;
    noktaRenk = new Float32Array(20);
    [...RENK, RENK[0]].forEach((r, i) => { if (noktaTur[i]) noktaRenk.set(r, i * 4); });
}

function halkala(t) {
    const il = mod === "ust" && sahne.m ? ustIl() : null;
    if (il) {
        const e = il[1] * RAD, b = il[2] * RAD + yildizZamani(t), n = sahne.izdusum(Math.cos(e) * Math.cos(b) * 1.001, Math.cos(e) * Math.sin(b) * 1.001, Math.sin(e) * 1.001);
        $("#igne").hidden = !n;
        if (n) $("#igne").style.transform = `translate(${n[0]}px,${n[1]}px)`;
    }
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
    const N = 256, p = new Float32Array((N + 1) * 4), tur = 1440 / (seciliYor.n * 1440 / (2 * Math.PI)) * 60e3;
    for (let i = 0; i <= N; i++) {
        if (!seciliYor.konum(t + (i / N - 0.5) * tur, konum)) return sahne.yorunge(null);
        for (let j = 0; j < 3; j++) p[i * 4 + j] = konum[j] / YARICAP;
        p[i * 4 + 3] = i / N - 0.5;
    }
    sahne.yorunge(p, t, tur);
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

// Çizim uydunun kendi modeli değilse söylenir.
function modelNotu(k) {
    const a = sahne.anahtar[k], m = model[k];
    if (!a) return "";
    if (!m) return /^[ob]/.test(a) ? "Bilinen düzenine göre" : "Ölçülerine göre";
    return ["", "Aynı türden", "Temsilî"][m.yakinlik];
}

function sec(k, uc) {
    inis();
    secili = k;
    const kart = $("#kart");
    kart.hidden = k < 0;
    document.body.classList.toggle("secili", k >= 0);
    if (k < 0) {
        seciliYor = null;
        renkle();
        sahne.yorunge(null);
        history.replaceState(null, "", location.pathname + location.search);
        return;
    }
    const no = kat.no[k], tur = kat.tur[k];
    history.replaceState(null, "", "#" + no);
    renkle();
    seciliYor = yor(k);
    $("#halka").classList.remove("yeni");
    void $("#halka").getBoundingClientRect();
    $("#halka").classList.add("yeni");
    cetvelKur(tur);
    yorungeCiz(simdi());

    const n = document.createElement("i");
    n.className = "nokta";
    $("#kTur").replaceChildren(n, TUR_ADI[tur]);
    $("#kTur").dataset.t = tur;
    $("#kAd").textContent = adlar[k];
    const is = gorev({ no, tur, program: kat.program[k], amac: kat.amac[k], askeri: !!kat.askeri[k] });

    const [arac, ajans, saha, gun] = kat.ucus[kat.ucusNo[k]] || [];
    const ulke = ULKE[kat.ulke[k]] || "";
    const sahip = tur < 2 ? kurumAdi(kat.sahip[k], kat.kurumAd[kat.sahip[k]]) : "";
    const atan = ajans ? kurumAdi(ajans, kat.kurumAd[ajans]) : "";
    $("#kBilgi").replaceChildren(...satirlar([
        ["Görev", is],
        ["Kaynak", kaynak(tur, kat.ana[k])],
        [tur < 2 ? "Sahibi" : "Ülke", ortakSahip(no) || (sahip && ulke && !sahip.startsWith(ulke) ? `${sahip}, ${ulke}` : sahip || ulke)],
        ["Kim attı", atan && arac ? `${atan}, ${arac} roketiyle` : atan],
        ["Ne zaman", tarih(gun)],
        ["Nereden", SAHA[saha] && buyuk(SAHA[saha])],
        ["Sustuğu yıl", tur === 1 && kat.son[k] ? kat.son[k].slice(0, 4) + (kat.son[k].endsWith("?") ? " dolayları" : "") : ""],
        ["Boyut", boyut(k)],
        ["Ağırlık", agirlik(k)],
        ["Model", modelNotu(k)],
        ["Katalog no", String(no)]
    ]));
    $("#kVitrin").hidden = !sahne.anahtar[k];
    $("#kKiyas").hidden = !sahne.anahtar[k] || !sahne.genislik[k];
    esyaCiz();
    if (sahne.anahtar[k]) vitrin ||= new Vitrin($("#kModel"));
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

// Alçak yörüngeler sıkışmasın diye cetvel yukarı doğru daralır.
const cetvelde = (h) => 100 * Math.min(1, Math.max(0, h) / 42000) ** 0.35;
[420, 20200, 35786].forEach((h, i) => { document.querySelectorAll("#cetvel span")[i].style.left = `${cetvelde(h)}%`; });
function cetvelKur(tur) {
    const a = Math.cbrt(398600.8 * 3600 / seciliYor.n ** 2), alt = a * (1 - seciliYor.e) - YARICAP, ust = a * (1 + seciliYor.e) - YARICAP, s = $("#cetvel i").style;
    s.left = `${cetvelde(alt)}%`;
    s.width = `${cetvelde(ust) - cetvelde(alt)}%`;
    s.background = `var(--t${tur})`;
    $("#cetvel").setAttribute("aria-label", `Yörüngesi ${sayi(Math.round(alt))} ile ${sayi(Math.round(ust))} km arasında`);
}
const sureYaz = (dk) => dk < 120 ? `${Math.round(dk)} dk` : `${sayi(dk / 60, 1)} saat`;
function canliYaz(t) {
    $("#saat").textContent = saatBicim.format(t);
    if (!seciliYor || !seciliYor.konum(t, konum)) return;
    if (hiz > 1 && !binek) yorungeCiz(t);
    const [, , h] = altNokta(konum, t);
    const v = Math.hypot(konum[3], konum[4], konum[5]) * 3600;
    const l = [["Yükseklik", `${sayi(Math.round(h))} km`], ["Hız", `${sayi(Math.round(v / 10) * 10)} km/sa`], ["Bir turu", sureYaz(2 * Math.PI / seciliYor.n)]];
    if (binek) $("#bYer").textContent = `${sayi(Math.round(h))} km, ${gunes(t).reduce((a, x, i) => a + x * konum[i], 0) > 0 ? "gündüz" : "gece"}`;
    const dl = $("#kCanli");
    if (!dl.children.length) dl.replaceChildren(...l.map(([a]) => { const d = document.createElement("div"); d.append(...satirlar([[a, " "]])); return d; }));
    l.forEach(([, y], i) => { dl.children[i].lastChild.textContent = y; });
    $("#cetvel b").style.left = `${cetvelde(h)}%`;
}

// ---- Gökyüzünde görünme saati ----
let iller = [];
const IL = "uydu-il";
function gecisYaz() {
    const il = iller.find((x) => x[0] === $("#il").value);
    if (!il || !seciliYor) return;
    const g = sonrakiGecis(seciliYor, il[1], il[2], Date.now());
    if (!g) { $("#kSonuc").textContent = "10 gün içinde yok"; return; }
    const gun = new Date(g.bas.t).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", weekday: "long" });
    const saat = new Date(g.bas.t).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
    const dk = Math.max(1, Math.round((g.son.t - g.bas.t) / 60e3));
    $("#kSonuc").textContent = `${gun} ${saat}, ${yonAdi(g.bas.yon)}, ${dk} dk, en yüksek ${Math.round(g.tepe.yuk)}°`;
}
for (const s of ["#il", "#ustIl"]) $(s).addEventListener("change", (e) => {
    const il = $("#il").value = $("#ustIl").value = e.target.value;
    try { localStorage.setItem(IL, il); } catch {}
    gecisYaz();
    if (mod === "ust") ustAc();
});

// ---- Pencereler: Çöp ve Üstümde ----
let copSay = [];
function pencere(ad) {
    for (const p of document.querySelectorAll(".pencere")) p.hidden = p.id !== ad;
    for (const d of document.querySelectorAll("[data-pencere]")) d.setAttribute("aria-expanded", d.dataset.pencere === ad);
    if (ad) { sec(-1); aramaKapat(); }
    if (ad === "cop") olayAc("cop");
    else if (ad === "ust") ustAc();
    else if (mod) goster(null);
}
function goster(m) {
    mod = m;
    $("#igne").hidden = true;
    if (secili >= 0 && mod && !uygun(secili)) sec(-1);
    renkle();
    sonYakin = 0;
}
$("#cubuk").addEventListener("click", (e) => {
    const d = e.target.closest("[data-pencere]");
    if (d) pencere(d.getAttribute("aria-expanded") === "true" ? null : d.dataset.pencere);
});
for (const d of document.querySelectorAll(".pencere .kapat")) d.addEventListener("click", () => {
    const ad = d.parentElement.id;
    pencere(null);
    $(`[data-pencere=${ad}]`).focus();
});

function satir(k, metin, kucuk) {
    const li = document.createElement("li"), d = document.createElement("button"), n = document.createElement("i"), s = document.createElement("span"), r = document.createElement("small");
    d.type = "button"; n.className = "nokta"; s.textContent = metin; r.textContent = kucuk;
    if (k !== null) { d.dataset.k = k; d.dataset.t = kat.tur[k]; d.append(n); }
    d.append(s, r);
    li.append(d);
    return li;
}
function olaylariKur(cop) {
    for (const o of OLAY) o.parca = o.uye.map((l) => {
        const p = [];
        for (let k = 0; k < kat.n; k++) if (kat.tur[k] === 3 && sahne.c[k * 6] && l.some((u) => kat.cospar[k]?.startsWith(u))) p.push(k);
        return p;
    });
    $("#olaylar").replaceChildren(satir(null, "Tümü", sayi(cop)), ...OLAY.map((o) => {
        const li = satir(null, o.ad, ""), n = o.parca.flat().length, i = document.createElement("i"), b = document.createElement("b");
        b.textContent = sayi(n);
        li.querySelector("small").append(b, ` parça, ${o.yil}`);
        i.style.setProperty("--pay", `${100 * n / Math.max(...OLAY.map((x) => x.parca.flat().length))}%`);
        li.firstChild.append(i);
        return li;
    }));
}
function olayAc(o) {
    goster(o);
    [...$("#olaylar").children].forEach((li, i) => li.firstChild.setAttribute("aria-pressed", o === (i ? OLAY[i - 1] : "cop")));
    const renkli = (t, y) => { const li = document.createElement("li"), n = document.createElement("i"); n.className = "nokta"; li.dataset.t = t; li.append(n, y); return li; };
    if (o === "cop") {
        $("#oBilgi").replaceChildren();
        $("#oRenk").replaceChildren(...copSay.map((n, i) => renkli(i + 1, `${TUR_ADI[i + 1]}, ${sayi(n)}`)));
        return;
    }
    $("#oBilgi").replaceChildren(...satirlar(Object.entries(o.bilgi)));
    $("#oRenk").replaceChildren(...(o.grup || []).map((ad, i) => renkli(i ? 0 : 3, `${ad}, ${sayi(o.parca[i].length)}`)));
    // Birkaç parça kaldıysa Dünya'nın arkasında kalmasınlar diye üstlerine gidilir.
    const [k] = o.parca.flat(), az = o.parca.flat().length < 10 && k !== undefined && yor(k).konum(simdi(), konum) && altNokta(konum, simdi());
    git(az ? az[0] : 28, az ? az[1] : sahne.kam.boy, dar.matches ? 4.6 : 3.6);
}
$("#olaylar").addEventListener("click", (e) => {
    const d = e.target.closest("li");
    if (d) olayAc(OLAY[[...$("#olaylar").children].indexOf(d) - 1] || "cop");
});

// ---- Şu an üstümde ne var ----
const UST_ACI = 20; // ufka bundan yakın olanlar sayılmaz
const ustIl = () => iller.find((x) => x[0] === $("#ustIl").value);
function ustAc() {
    const il = ustIl();
    if (!il) return;
    goster("ust");
    ustYaz(simdi(), true);
    git(il[1] - 6, il[2], dar.matches ? 2.6 : 2.2);
}
let gokte = [];
function ustYaz(t, yeni) {
    const il = ustIl(), c = sahne.c;
    if (!il || !c) return;
    const g = gozlemci(t, il[1], il[2]), dt = (t - sahne.t) / 1e3, l = [];
    let cop = 0, calisan = 0;
    const gok = [];
    ustte = new Set();
    for (let k = 0; k < kat.n; k++) {
        const i = k * 6;
        if (!c[i]) continue;
        const p = [0, 1, 2].map((j) => (c[i + j] + c[i + 3 + j] * dt) * YARICAP), y = g.yuk(...p);
        if (y < UST_ACI) continue;
        if (kat.tur[k]) cop++; else calisan++;
        gok.push([y, k, p]);
        if (kat.tur[k] === 3) continue;
        ustte.add(k);
        l.push([y, k, p]);
    }
    // Tam tıklarken satırlar yer değiştirmesin
    if ($("#ust").matches(":has(:is(#ustListe,#gok):hover)") && matchMedia("(hover: hover)").matches && !yeni) return;
    l.sort((a, b) => b[0] - a[0]);
    const kalin = (n) => { const b = document.createElement("b"); b.textContent = sayi(n); return b; };
    $("#ustOzet").replaceChildren(kalin(calisan), " çalışan uydu, ", kalin(cop), " çöp");
    // Gökyüzü çizimi: yukarısı kuzey, sağı doğu. Listedekiler büyük nokta.
    gokte = gok.map(([y, k, p]) => {
        const r = (90 - y) / (90 - UST_ACI) * 100, a = g.yon(...p) * RAD;
        return [k, r * Math.sin(a), -r * Math.cos(a)];
    });
    const ilk = new Set(l.slice(0, 12).map((x) => x[1]));
    document.querySelectorAll("#gok path[data-t]").forEach((d, t) => {
        d.setAttribute("d", gokte.filter(([k]) => kat.tur[k] === 3 - t && !ilk.has(k)).map(([, x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join(""));
    });
    // Zemin, o anda oradaki gerçek gökyüzü gibi: gece, alacakaranlık ya da gündüz. Güneş ufkun üstündeyse yeri de görünür.
    const gn = gunes(t).map((x) => x * 1.5e8), gy = g.yuk(...gn), z = $("#gok"), kar = (a, b, o) => a.map((x, i) => Math.round(x + (b[i] - x) * o));
    const gun = Math.max(0, Math.min(1, (gy + 6) / 16)), alaca = Math.max(0, 1 - Math.abs(gy + 4) / 12);
    z.style.setProperty("--tepe", `rgb(${kar([7, 11, 20], [22, 62, 112], gun)})`);
    z.style.setProperty("--ufuk", `rgb(${kar(kar([12, 20, 36], [48, 98, 152], gun), [104, 66, 66], alaca * 0.7)})`);
    const gr = (90 - gy) / (90 - UST_ACI) * 100, ga = g.yon(...gn) * RAD;
    $("#gokGunes").toggleAttribute("hidden", gr > 100);
    $("#gokGunes").setAttribute("transform", `translate(${gr * Math.sin(ga)} ${-gr * Math.cos(ga)})`);
    $("#gokNokta").replaceChildren(...gokte.filter(([k]) => ilk.has(k)).map(([k, x, y]) => {
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", 4);
        c.dataset.k = k; c.dataset.t = kat.tur[k];
        return c;
    }));
    const ul = $("#ustListe"), n = Math.min(12, l.length);
    while (ul.children.length > n) ul.lastChild.remove();
    for (let j = 0; j < n; j++) {
        const [y, k, p] = l[j], sag = `${Math.round(y)}° ${y > 85 ? "tepede" : yonAdi(g.yon(...p))}`;
        const d = ul.children[j]?.firstChild;
        if (!d) { ul.append(satir(k, adlar[k], sag)); continue; }
        if (d.dataset.k !== String(k)) { d.dataset.k = k; d.dataset.t = kat.tur[k]; d.children[1].textContent = adlar[k]; }
        d.children[2].textContent = sag;
    }
}
let basilan = null;
$("#gok").addEventListener("click", (e) => {
    const n = new DOMPoint(e.clientX, e.clientY).matrixTransform($("#gok").getScreenCTM().inverse());
    let en = null, enU = 9;
    for (const [k, x, y] of gokte) { const u = Math.hypot(x - n.x, y - n.y) - (kat.tur[k] < 3 ? 2 : 0); if (u < enU) { enU = u; en = k; } }
    if (en !== null) sec(en, true);
});
for (const s of ["#ustListe", "#gok"]) for (const o of ["pointerover", "pointerout"]) $(s).addEventListener(o, (e) => {
    const k = e.target.closest("[data-k]")?.dataset.k;
    if (k) for (const d of document.querySelectorAll(`#ust [data-k="${k}"]`)) d.classList.toggle("uzeri", o === "pointerover");
});
$("#ustListe").addEventListener("pointerdown", (e) => { basilan = e.target.closest("button")?.dataset.k; });
$("#ustListe").addEventListener("click", (e) => {
    const k = basilan ?? e.target.closest("button")?.dataset.k;
    basilan = null;
    if (k !== undefined) sec(Number(k), true);
});

// ---- Uydunun gözünden ----
const bKonum = new Float64Array(6);
function binekle(t) {
    if (!binek || !seciliYor?.konum(t, bKonum)) return;
    binek.p = [0, 1, 2].map((i) => bKonum[i] / YARICAP);
    binek.v = [3, 4, 5].map((i) => bKonum[i] / YARICAP);
    if (Math.abs(t - binek.yolT) < 500 * hiz) return;
    // Yerde, uydunun birazdan üstünden geçeceği yol. Bu sırada Dünya da döndüğü için her nokta o kadar geri alınır.
    // Alçaktakilerde her çizgi ve her boşluk yarım dakikadır; çizgiler yere göre sabit durur, uydu üstlerinden geçer.
    const tur = 2 * Math.PI / seciliYor.n * 60e3, sure = tur * 0.4, adim = tur < 128 * 60e3 ? 30e3 : tur / 200, bas = Math.floor(t / adim), N = Math.ceil(sure / adim);
    const g = yildizZamani(t), y = new Float32Array((N + 1) * 4), k = new Float64Array(6);
    for (let i = 0; i <= N; i++) {
        const z = (bas + N - i) * adim;
        if (!seciliYor.konum(z, k)) return;
        const r = Math.hypot(k[0], k[1], k[2]) / 1.001, d = g - yildizZamani(z), c = Math.cos(d), s = Math.sin(d);
        y.set([(k[0] * c - k[1] * s) / r, (k[0] * s + k[1] * c) / r, k[2] / r, Math.min(0, (t - z) / sure * 0.8)], i * 4);
    }
    binek.yol = y;
    binek.kesik = 1 + (bas + N) % 2;
    binek.yolT = t;
}
// Dünya'nın tamamı görünürken kuzey yukarıda dursun
function kuzey({ p, v }) {
    const l = Math.hypot(...p), z = p.map((x) => x / l), d = v[0] * z[0] + v[1] * z[1] + v[2] * z[2], on = v.map((x, i) => x - z[i] * d);
    return Math.atan2(on[0] * z[1] - on[1] * z[0], on[2]);
}
function bin() {
    if (!seciliYor?.konum(simdi(), bKonum)) return;
    // Alçaktan bakınca ufuk ekranın üst kısmında durur, uzaktan bakınca Dünya'nın tamamı kadraja girer.
    const r = Math.hypot(bKonum[0], bKonum[1], bKonum[2]) / YARICAP, yari = Math.asin(1 / r), dip = Math.PI / 2 - yari;
    const tam = yari < 0.4, aci = Math.max(0.35, Math.min(1, yari * 3));
    binek = { yolT: -Infinity, yon: 0, egim: tam ? -Math.PI / 2 : -dip - aci / 4, aci, enAlt: -Math.PI / 2, enUst: -dip + aci * 0.3 };
    binekle(simdi());
    if (tam) binek.yon = kuzey(binek);
    sahne.binek = binek;
    uzerinde = -1;
    document.body.classList.add("binek");
    $("#binis").hidden = false;
    $("#bAd").textContent = adlar[secili];
    canliYaz(simdi());
    gecisle();
    $("#bCik").focus({ preventScroll: true });
}
function inis() {
    if (!binek) return;
    binek = sahne.binek = null;
    document.body.classList.remove("binek");
    $("#binis").hidden = true;
    gecisle();
}
const gecisle = () => { if (!hareketAz.matches) tuval.animate([{ opacity: 0 }, { opacity: 1 }], 450); };
$("#kGoz").addEventListener("click", bin);
$("#bCik").addEventListener("click", () => { inis(); $("#kGoz").focus({ preventScroll: true }); });

// ---- Boyut karşılaştırması ----
// [en az kaç metrelik uydular için, adı, en, boy (metre), viewBox, çizim]
const ESYA = [
    [20, "Otobüs, 12 m", 12, 3.1, "0 0 120 31", "M4 0h111q5 0 5 5v21h-9a7 7 0 0 0-14 0H34a7 7 0 0 0-14 0H0V5q0-5 4-5zM5 5v9h16V5zm20 0v9h16V5zm20 0v9h16V5zm20 0v9h16V5zm20 0v9h13V5zm17 0v19h6V5zm10 0v11h8V8q0-3-3-3zM27 21a5 5 0 1 0 .1 0zM104 21a5 5 0 1 0 .1 0z"],
    [0.7, "İnsan, 1,75 m", 0.52, 1.75, "0 0 52 175", "M26 0a12 12 0 1 0 .1 0zM17 27h18q11 0 12 11l4 45q0 5-4 5t-5-5l-4-33-1 34-2 85q0 6-5 6t-5-6l-3-73-3 73q0 6-5 6t-5-6l-2-85-1-34-4 33q-1 5-5 5t-4-5l4-45q1-11 12-11z"],
    [0, "İçecek kutusu, 12 cm", 0.066, 0.12, "0 0 66 120", "M10 0h46l3 5H7zM6 8h54l6 9v88l-6 9H6l-6-9V17zM11 117h44l-3 3H14z"]
];
let kiyas = false;
const esya = () => kiyas && secili >= 0 && sahne.genislik[secili] ? ESYA.find((e) => sahne.genislik[secili] >= e[0]) : null;
// Modelin birimi, en geniş açıklığın yarısıdır.
const esyaOlcu = () => esya()?.slice(2, 4).map((m) => m * 2 / sahne.genislik[secili]);
function esyaCiz() {
    const e = esya(), s = $("#kEsya");
    $("#kKiyas").setAttribute("aria-pressed", kiyas);
    s.toggleAttribute("hidden", true);
    if (e) {
        s.setAttribute("viewBox", e[4]);
        s.innerHTML = `<path fill-rule="evenodd" d="${e[5]}"/>`;
    }
    $("#kSekil").textContent = e ? e[1] : "";
}
function esyaKoy(y) {
    const s = $("#kEsya");
    s.toggleAttribute("hidden", !y);
    if (y) $("#kSekil").style.bottom = `${y.alt + y.boy + 4}px`;
    if (y) Object.assign(s.style, { left: `${y.sol}px`, bottom: `${y.alt}px`, width: `${y.en}px`, height: `${y.boy}px` });
}
$("#kKiyas").addEventListener("click", () => { kiyas = !kiyas; esyaCiz(); });

// ---- Arama ----
function aramaKapat() {
    $("#ara").value = "";
    $("#ara").hidden = $("#sonuc").hidden = true;
    $("#buyutec").setAttribute("aria-expanded", false);
}
const sade = (s) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("ı", "i").replace(/[^a-z0-9]+/g, " ").trim();
// Arama ilk açıldığında bir kez kurulur.
function aramaKur() {
    aranan ||= adlar.map((a, i) => sade(`${a} ${kat.ad[i]} ${kat.no[i] === 25544 ? "iss" : ""}`));
}
function ara() {
    const s = sade($("#ara").value), ul = $("#sonuc");
    ul.hidden = !s;
    if (!s) return ul.replaceChildren();
    aramaKur();
    const p = [];
    for (let k = 0; k < kat.n; k++) {
        const i = aranan[k].indexOf(s);
        if (i >= 0) p.push([BILINEN.includes(kat.no[k]) && (!i || aranan[k][i - 1] === " ") ? -1 : (i ? aranan[k][i - 1] === " " ? 1 : 2 : 0) + kat.tur[k] * 3, aranan[k].length, k]);
        else if (String(kat.no[k]) === s) p.push([-2, 0, k]);
    }
    const l = p.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).slice(0, 40).map((x) => x[2]);
    ul.replaceChildren(...l.map((k) => satir(k, adlar[k], "")));
    if (!l.length) {
        const li = document.createElement("li");
        li.className = "bos";
        li.textContent = "Bulunamadı";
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
    const k = Number(d.dataset.k);
    aramaKapat();
    if (mod && !uygun(k)) pencere(null);
    sec(k, true);
    $("#kAd").focus({ preventScroll: true });
});
$("#kart .kapat").addEventListener("click", () => { sec(-1); tuval.focus({ preventScroll: true }); });
addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (binek) inis();
    else if (!$("#ara").hidden) { aramaKapat(); $("#buyutec").focus(); }
    else if (secili >= 0) sec(-1);
    else pencere(null);
});
$("#buyutec").addEventListener("click", () => {
    if (!$("#ara").hidden) return aramaKapat();
    if (dar.matches) sec(-1);
    pencere(null);
    $("#ara").hidden = false;
    $("#buyutec").setAttribute("aria-expanded", true);
    $("#ara").focus();
    setTimeout(aramaKur, 60);
});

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
        if (e.pointerType === "mouse" && kat && sahne.c && !binek) {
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
        if (binek) {
            const a = binek.aci / innerHeight;
            binek.yon -= (y[0] - o[0]) * a;
            binek.egim = Math.max(binek.enAlt, Math.min(binek.enUst, binek.egim + (y[1] - o[1]) * a));
            parmak.set(e.pointerId, y);
            return;
        }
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
        if (binek) return;
        if (k >= 0 || secili >= 0) sec(k);
        else if (e.pointerType !== "mouse") aramaKapat();
        if (dar.matches) document.activeElement?.blur();
    }
};
tuval.addEventListener("pointerup", birak);
tuval.addEventListener("pointercancel", birak);
tuval.addEventListener("pointerleave", () => { uzerinde = -1; });
tuval.addEventListener("wheel", (e) => { e.preventDefault(); ucusta = false; yaklas(Math.exp(e.deltaY * (e.deltaMode ? 0.04 : 0.0012))); }, { passive: false });
tuval.addEventListener("keydown", (e) => {
    const o = { ArrowLeft: [0, -8], ArrowRight: [0, 8], ArrowUp: [8, 0], ArrowDown: [-8, 0] }[e.key];
    if (o && binek) { binek.egim = Math.max(binek.enAlt, Math.min(binek.enUst, binek.egim + o[0] / 100)); binek.yon += o[1] / 100; e.preventDefault(); return; }
    if (o) { hedef.en += o[0]; hedef.boy += o[1]; sinirla(); e.preventDefault(); }
    if (e.key === "+" || e.key === "=") yaklas(0.8);
    if (e.key === "-") yaklas(1.25);
});
$("#arti").addEventListener("click", () => yaklas(0.7));
$("#eksi").addEventListener("click", () => yaklas(1.43));
$(".zaman").addEventListener("click", (e) => { const d = e.target.closest("[data-h]"); if (d) hizla(Number(d.dataset.h)); });
addEventListener("hashchange", () => { const k = sira?.get(Number(location.hash.slice(1))); if (k !== undefined && k !== secili) sec(k, true); });

// ---- Başlangıç ----
async function indir() {
    for (const adres of ["/uydu/api", "veri/katalog.gz"]) {
        try {
            // Sunucu 10 saniyede yanıt vermezse sitedeki kopya kullanılır.
            const d = new AbortController(), z = setTimeout(() => d.abort(), adres[0] === "/" ? 10e3 : 60e3);
            const y = await fetch(adres, { signal: d.signal });
            clearTimeout(z);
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
    for (const a of [...METIN, "cospar"]) s[a] = var_.map((i) => k[a][i]);
    s.toplam = k.n;
    return s;
}

function hataYaz() {
    $("#durum").hidden = false;
    $("#durum").textContent = sahne ? "Uydu verisi alınamadı. Sayfayı yenile." : "Tarayıcın 3B çizimi desteklemiyor.";
}

// Telefon arka planda belleği boşaltınca ekran kartındaki her şey silinir; geri gelince sahne yeniden kurulur.
tuval.addEventListener("webglcontextlost", (e) => e.preventDefault());
tuval.addEventListener("webglcontextrestored", () => {
    const { kam, anahtar, genislik, oncelik, netlik, c, t } = sahne;
    sahne = new Sahne(tuval);
    Object.assign(sahne, { kam, genislik, oncelik, netlik, binek });
    if (!kat) return;
    sahne.turler(kat.tur);
    sahne.anahtar = anahtar;
    if (c) sahne.konumlar(c, t);
    siraDizi = null;
    if (hazir) renkle();
    if (seciliYor) yorungeCiz(simdi());
});

function hazirla() {
    hazir = true;
    const say = [0, 0, 0, 0];
    for (let k = 0; k < kat.n; k++) if (sahne.c[k * 6]) say[kat.tur[k]]++;
    const top = say.reduce((a, b) => a + b);
    copSay = [say[1], say[2], say[3]];
    $("#ozet").textContent = "Uzay çöpü";
    olaylariKur(top - say[0]);
    $("#kaynak").textContent = `Son veri: ${saatBicim.format(kat.zaman)}`;
    $("#cubuk").hidden = false;
    $("#durum").hidden = true;
    const k = sira.get(Number(location.hash.slice(1)));
    if (k !== undefined) sec(k, true);
    else ucusta = true;
}

try {
    sahne = new Sahne(tuval);
    Object.assign(sahne.kam, { en: 14, boy: -8, uzak: 7 }); // açılışta uzaktan yaklaşılır
    requestAnimationFrame(kare);
    fetch("veri/iller.json").then((y) => y.json()).then((l) => {
        iller = l;
        let il = "İstanbul";
        try { il = localStorage.getItem(IL) || il; } catch {}
        for (const s of ["#il", "#ustIl"]) $(s).replaceChildren(...l.map(([a]) => new Option(a, a, false, a === il)));
        if (secili >= 0 && PARLAK.has(kat.no[secili])) gecisYaz();
    });
    const [ham, tablo] = await Promise.all([indir(), fetch("veri/modeller.json").then((y) => y.json())]);
    const k = sikistir(ham), esle = eslestirici(tablo);
    adlar = k.ad.map((a, i) => adi(k.no[i], a, k.tur[i]));
    sira = new Map(Array.from(k.no, (n, i) => [n, i]));
    kat = k;
    isci.postMessage({ og: k.og });
    sahne.turler(k.tur);
    model = adlar.map((_, i) => esle({ no: k.no[i], ad: k.ad[i] || "", bus: k.bus[i] || "", tur: k.tur[i], sekil: k.sekil[i] || "", cospar: k.cospar[i] }));
    sahne.anahtar = model.map((m, i) => m ? `m:${m.dosya}` : anahtar(k.no[i], k.sekil[i], k.olcu[i], k.bus[i], k.tur[i]));
    sahne.genislik = k.olcu.map((o, i) => k.no[i] === 25544 ? 109 : Math.max(...olculer(o).slice(0, 3)));
    // Yer darken kim öne geçer: önce bilinen uydular, sonra kendi modeli olanlar ve büyükler. Karışım her açılışta aynıdır.
    const puan = adlar.map((_, i) => (BILINEN.includes(k.no[i]) ? 9 : 0) + (model[i]?.yakinlik === 0 ? 0.35 : 0) + [0.1, 0.2, -0.45][k.tur[i] % 3]
        + Math.log10(1 + sahne.genislik[i]) * 0.35 + (Math.imul(k.no[i], 2654435761) >>> 0) / 2 ** 32 * 0.8);
    sahne.oncelik = adlar.map((_, i) => i).filter((i) => sahne.anahtar[i] && k.tur[i] < 3).sort((a, b) => puan[b] - puan[a]);
    iste();
} catch (e) {
    console.error(e);
    hataYaz();
}
