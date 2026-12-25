import { cizimKur } from "./cizim.js";
import { hizAyari, ekranOrani } from "../ortak/gl.js";
import { cisimleriKur, EVRELER } from "./cisimler.js";
import {
  AB, PC, KPC, IY, GEZEGENLER, gezegen, ay, eksenler, yorungeCizgisi, tutulumdan, topla, carp, nokta, boy, birim, capraz, sinirla, yumusak, ucus, uzunluk, diskArdi,
} from "./konum.js";

const $ = (id) => document.getElementById(id);
const tuval = $("tuval"), RAD = Math.PI / 180;
const sade = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EN_UZAK = 27.2;

// Kamera odağın çevresinde döner. L: odağa uzaklık, log10 metre
const kam = { L: 7.42, az: 0, el: 12 }, hedef = { ...kam };
let odak, cisimler = [], ucan = null, oynuyor = false, son = 0, cizim, kara = null;
const hiz = hizAyari(matchMedia("(pointer: coarse)").matches ? 0 : 1);
const simdi = () => Date.now();

/* ---------- Kamera ---------- */

const TUTULUM = [tutulumdan([1, 0, 0]), tutulumdan([0, 1, 0]), tutulumdan([0, 0, 1])];
const MERKEZ = [8.178 * KPC, 0, 0];

// Yakında gezegenlerin düzlemi, uzakta galaksinin düzlemi yatay durur
function eksenTakimi(L) {
  const w = yumusak(L, 15.6, 18.6);
  const z = birim(topla(carp(TUTULUM[2], 1 - w), [0, 0, 1], w));
  const x = birim(topla(TUTULUM[0], z, -nokta(TUTULUM[0], z)));
  return [x, capraz(z, x), z];
}

function kamera(t) {
  let o = ucan ? ucan.yer : odak.yer(t);
  const L = kam.L, d = 10 ** L;
  // Uzaklaşırken Samanyolu ortaya gelsin
  if (boy(o) < 30 * KPC) o = topla(o, topla(MERKEZ, o, -1), yumusak(L, 19.9, 21) * (1 - yumusak(L, 23, 24)));
  const [x, y, z] = eksenTakimi(Math.log10(boy(o) + d)), ca = Math.cos(kam.az * RAD), sa = Math.sin(kam.az * RAD), ce = Math.cos(kam.el * RAD), se = Math.sin(kam.el * RAD);
  const yon = topla(topla(carp(x, ce * ca), y, ce * sa), z, se);
  const ileri = carp(yon, -1), sag = topla(carp(y, ca), x, -sa), yukari = capraz(sag, ileri);
  return { yer: topla(o, yon, d), sag, yukari, ileri, aci: 0.4 * Math.max(1, 0.95 / (innerWidth / innerHeight)), d };
}

// Dünya'nın aydınlık yüzü öne gelsin
function gunduzeBak(c, t) {
  const g = birim(carp(c.yer(t), -1)), [x, y] = eksenTakimi(12);
  return Math.atan2(nokta(g, y), nokta(g, x)) / RAD + 48;
}
const yakinAz = (a, b) => b + ((((a - b) % 360) + 540) % 360) - 180;

/* ---------- Hareket ---------- */

function git(c, L = c.L) {
  durdur();
  if (kara) karaKapat();
  const t = simdi(), p0 = kamOdagi(t), p1 = c.yer(t), v = topla(p1, p0, -1), u1 = boy(v);
  const { S, git: yol } = ucus(10 ** kam.L, 10 ** L, u1);
  // Fotoğrafı olan cisme Güneş'ten bakıldığı yönden varılır
  const [ex, ey, ez] = eksenTakimi(Math.log10(boy(p1) + 10 ** L)), bize = c.foto && birim(carp(p1, -1));
  const az = GEZEGENLER.includes(c.id) || c.id === "ay" ? yakinAz(gunduzeBak(c, t), kam.az) : bize ? yakinAz(Math.atan2(nokta(bize, ey), nokta(bize, ex)) / RAD, kam.az) : kam.az + 25;
  const el = bize ? Math.asin(nokta(bize, ez)) / RAD : c.id === "gunes" && L > 12 ? 28 : c.id === "samanyolu" || L > 20.5 ? 32 : 14;
  ucan = { p0, v, S, yol, gec: 0, sure: sade ? 0.01 : sinirla(S * 0.42, 1.2, 8), yer: p0, c, az0: kam.az, el0: kam.el, az, el };
  odakYap(c);
  if (c.kara) karaHazirla(c);
}
const kamOdagi = (t) => (ucan ? ucan.yer : odak.yer(t));

function ucur(dt) {
  const u = ucan;
  u.gec += dt / u.sure;
  const w = yumusak(u.gec), [k, g] = u.yol(w * u.S);
  // Yolun sonunda hedefe göre konum kullanılır; büyük sayılarda duyarlık kaybolmasın
  u.yer = k < 0.5 ? topla(u.p0, u.v, k) : topla(u.c.yer(simdi()), u.v, k - 1);
  kam.L = hedef.L = Math.log10(g);
  kam.az = hedef.az = u.az0 + (u.az - u.az0) * w;
  kam.el = hedef.el = u.el0 + (u.el - u.el0) * w;
  if (u.gec >= 1) {
    ucan = null;
    if (u.c.kara) karaAc(u.c);
    if (u.sonra) oynat();
  }
}

function odakYap(c) {
  if (odak === c) return kartYaz();
  odak = c;
  kartKapali = false;
  kartYaz();
}

function ilerle(dt) {
  if (ucan) return ucur(dt);
  if (oynuyor) {
    // Yolun başında ve sonunda yavaş, arada sabit hız
    const v = 0.62 * Math.min(1, 0.25 + (hedef.L - oynuyor.L0) * 0.8) * yumusak(27.16 - hedef.L, -0.05, 0.5);
    hedef.L += Math.max(v, 0.04) * dt;
    hedef.az += dt * 3;
    hedef.el += ((hedef.L > 19.5 ? 34 : 20) - hedef.el) * Math.min(1, dt * 0.35);
    if (hedef.L >= 27.12) durdur();
  }
  const k = 1 - Math.exp(-dt * 7);
  hedef.L = sinirla(hedef.L, odak.enYakin, EN_UZAK);
  kam.L += (hedef.L - kam.L) * k;
  kam.az += (hedef.az - kam.az) * k;
  kam.el += (hedef.el - kam.el) * k;
}
function durdur() {
  if (!oynuyor) return;
  oynuyor = false;
  $("oynat").textContent = "Uzaklaş";
}

/* ---------- Kara deliğin içi: ayrı sayfa, aynı ekran ---------- */

function karaHazirla(c) {
  if (kara) return;
  const f = document.createElement("iframe");
  f.title = c.ad;
  f.src = `../${c.sayfa ?? "kara-delik"}/?ad=${encodeURIComponent(c.kara)}`;
  kara = { c, f, acik: false };
  $("kara").replaceChildren(f);
  $("kara").hidden = false;
  $("kara").style.pointerEvents = "none";
}
function karaAc(c) {
  karaHazirla(c);
  kara.acik = true;
  $("kara").style.pointerEvents = "";
  $("kara").classList.add("acik");
  kara.f.focus();
}
function karaKapat() {
  if (!kara) return;
  const f = kara.f;
  kara = null;
  $("kara").classList.remove("acik");
  $("kara").style.pointerEvents = "none";
  setTimeout(() => { if (!kara) { f.remove(); $("kara").hidden = true; } }, 750);
}
addEventListener("message", (e) => {
  if (e.origin !== location.origin || e.data !== "evrene-don" || !kara) return;
  const c = kara.c;
  karaKapat();
  kam.L = c.L + 0.6;
  const m87 = c.id === "m87kara";
  hedef.L = m87 ? 21.9 : 20.9;
  odakYap(cisimler.find((q) => q.id === (m87 ? "M87" : "samanyolu")));
  son = 0;
  tuval.focus();
});

/* ---------- Güneş Sistemi sahnesi ---------- */

const GOVDE = {
  gunes: { doku: "gunes", tip: 2, renk: [1, 0.86, 0.66] }, merkur: { doku: "merkur", egim: 0.24, renk: [0.75, 0.68, 0.6] }, venus: { doku: "venus", hava: [0.03, [0.6, 0.35, 0.12]], renk: [0.86, 0.74, 0.5] },
  dunya: { doku: "dunya", tip: 1, egim: 0.05, renk: [0.45, 0.65, 1] }, ay: { doku: "ay", egim: 0.35, renk: [0.7, 0.7, 0.7] }, mars: { doku: "mars", egim: 0.3, hava: [0.022, [0.75, 0.42, 0.24]], renk: [1, 0.5, 0.3] },
  jupiter: { doku: "jupiter", hava: [0.012, [0.5, 0.4, 0.3]], renk: [0.95, 0.8, 0.62] }, saturn: { doku: "saturn", tip: 3, hava: [0.012, [0.5, 0.42, 0.3]], renk: [0.95, 0.84, 0.6] }, uranus: { doku: "uranus", tip: 6, hava: [0.03, [0.3, 0.55, 0.65]], renk: [0.6, 0.85, 0.92] },
  neptun: { doku: "neptun", hava: [0.035, [0.15, 0.3, 0.8]], renk: [0.4, 0.58, 1] },
};
let cizgiler = null, cizgiZamani = 0;
function gunesSistemi(k, t) {
  const D = boy(k.yer);
  // Yanına gidilen yıldız; uzaktayken katalogdaki nokta yeter
  const yakin = cisimler.filter((c) => c.renk).map((c) => ({ c, yer: c.yer(t) })).filter(({ yer }) => boy(topla(yer, k.yer, -1)) < boy(yer) * 1e-4)
    .map(({ c, yer }) => ({ tip: 5, r: c.boy, yer, eksen: eksenler("gunes", t), renk: c.renk, kabarti: c.kabarti, nokta: () => 6 }));
  if (D > 40 * PC) return { cisimler: yakin, cizgiler: [] };
  const lg = Math.log10(D), sist = 1 - yumusak(lg, 14, 15);
  const liste = Object.entries(GOVDE).filter(([id]) => id === "gunes" || sist > 0).map(([id, b]) => {
    const c = cisimler.find((q) => q.id === id);
    return {
      tip: 0, ...b, r: c.boy, yer: c.yer(t), eksen: eksenler(id, t),
      // Güneş uzaktan kadirine göre, gezegenler görünür kalacak kadar parlak
      nokta: id === "gunes" ? (uz) => Math.min(6, 10 ** (0.42 * (5.2 - (4.83 + 5 * Math.log10(uz / (10 * PC)))))) : () => (id === "ay" ? 0.4 * (1 - yumusak(lg, 10.4, 11.2)) : 0.7) * sist,
      parlak: id === "gunes" ? 1 + 4 * yumusak(uzaklikLog(k, c, t), 10, 11.2) : 1,
    };
  });
  if (!cizgiler || t - cizgiZamani > 3600e3) {
    cizgiler = GEZEGENLER.map((id) => ({ id, n: yorungeCizgisi(id, t) }));
    cizgiler.push({ id: "ay", n: Array.from({ length: 129 }, (_, i) => ay(t + (i / 128) * 27.3217 * 86400e3)) });
    cizgiZamani = t;
  }
  const cz = cizgiler.map(({ id, n }) => {
    const c = cisimler.find((q) => q.id === id), uz = boy(topla(c.yer(t), k.yer, -1));
    const a = id === "ay" ? 0.22 * yumusak(uz, 6e7, 2e8) * (1 - yumusak(uz, 4e9, 1.2e10)) : 0.62 * sist * yumusak(Math.log10(k.d), 9.6, 10.6);
    // Çizgi, gezegenin üstünden başlar; geriye doğru soluklaşır
    return { noktalar: n, merkez: id === "ay" ? cisimler.find((q) => q.id === "dunya").yer(t) : [0, 0, 0], a, renk: GOVDE[id].renk.map((x) => x ** 1.7) };
  }).filter((c) => c.a > 0.004);
  return { cisimler: [...liste, ...yakin], cizgiler: cz };
}
const uzaklikLog = (k, c, t) => Math.log10(boy(topla(c.yer(t), k.yer, -1)));

/* ---------- Etiketler ---------- */

const etiket = new Map();
function etiketYaz(k, t) {
  const W = innerWidth, H = innerHeight, ax = k.aci * W / H, dolu = [], L = Math.log10(k.d);
  const cet = $("cetvel").getBoundingClientRect(), yatay = cet.width > W * 0.6, alt = yatay ? cet.top - 6 : H - 8, kart = $("kart").hidden ? null : $("kart").getBoundingClientRect();
  if (!yatay) dolu.push([0, 0, cet.right, H]);
  if (kart) dolu.push([kart.left, kart.top, kart.right, kart.bottom]);
  for (const c of [...cisimler].sort((p, q) => (q === odak) - (p === odak) || q.onem - p.onem)) {
    let e = etiket.get(c), gor = L > c.gor[0] && L < c.gor[1] && !(ucan && ucan.gec < 0.9);
    let x, y;
    if (gor) {
      const v = topla(c.yer(t), k.yer, -1), z = nokta(v, k.ileri);
      gor = z > 0 && boy(v) < 14 * k.d && !(c.foto && c.foto.tip === undefined && L > 20.2 && diskArdi(k.yer, c.yer(t)) > 0.5);
      if (gor) {
        const r = Math.min((c.boy / z / k.aci) * H / 2, H);
        x = ((nokta(v, k.sag) / z / ax + 1) * W) / 2;
        y = ((1 - nokta(v, k.yukari) / z / k.aci) * H) / 2 + r + 7;
        // Ekranı dolduran cismin adı zaten kartta
        gor = x > 8 && x < W - 8 && y > 60 && y < alt - 18 && r < H * 0.2 && !(c === odak && kart);
      }
    }
    if (gor) {
      const g = c.ad.length * 7 + 14, k4 = [x - g / 2, y, x + g / 2, y + 21];
      gor = !dolu.some((q) => k4[0] < q[2] && k4[2] > q[0] && k4[1] < q[3] && k4[3] > q[1]);
      if (gor) dolu.push(k4);
    }
    if (!e && !gor) continue;
    if (!e) {
      e = document.createElement("button");
      e.type = "button";
      e.textContent = c.ad;
      e.className = "sakli";
      e.addEventListener("click", () => git(c));
      etiket.set(c, e);
      $("etiketler").append(e);
    }
    e.classList.toggle("sakli", !gor);
    e.classList.toggle("odak", c === odak);
    if (gor) e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
  }
}

/* ---------- Yazılar ---------- */

let kartKapali = true;
function kartYaz() {
  const goster = !kartKapali && odak;
  $("kart").hidden = !goster;
  if (!goster) return;
  $("kAd").textContent = odak.ad;
  $("kYazi").textContent = odak.yazi;
  const t = simdi(), d = odak.id === "arka" ? 45.2e9 * IY : boy(topla(odak.yer(t), cisimler.find((c) => c.id === "dunya").yer(t), -1));
  const satir = [["Tür", odak.tur]];
  if (odak.boy) satir.push(["Çap", uzunluk(odak.boy * 2)]);
  if (!["dunya", "samanyolu", "oort"].includes(odak.id)) satir.push(["Uzaklık", uzunluk(d)]);
  if (d < 1e14 && !["dunya", "oort"].includes(odak.id)) {
    const sn = d / 299792458;
    satir.push(["Işığının geliş süresi", sn < 90 ? `${sn.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} saniye` : sn < 5400 ? `${Math.round(sn / 60)} dakika` : `${(sn / 3600).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} saat`]);
  }
  $("kBilgi").replaceChildren(...satir.flatMap(([a, b]) => [Object.assign(document.createElement("dt"), { textContent: a }), Object.assign(document.createElement("dd"), { textContent: b })]));
}
let sonDurum = "", sonEvre = -1;
function durumYaz(k) {
  const t = `Ekranın eni ${uzunluk(2 * k.d * k.aci * (innerWidth / innerHeight))}`;
  if (t !== sonDurum) $("durum").textContent = sonDurum = t;
  if (document.activeElement !== $("zum") || ucan || oynuyor) $("zum").value = kam.L;
  $("zum").setAttribute("aria-valuetext", t);
  let i = EVRELER.findLastIndex((e, j) => j === 0 || kam.L > (e.L + EVRELER[j - 1].L) / 2);
  if (i !== sonEvre) {
    sonEvre = i;
    [...$("evreler").children].forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    const b = $("evreler").children[i], kap = $("evreler");
    if (kap.scrollWidth > kap.clientWidth + 2) kap.scrollTo({ left: b.offsetLeft - kap.clientWidth / 2 + b.offsetWidth / 2, behavior: sade ? "auto" : "smooth" });
  }
}

/* ---------- Dosyalar: gerektikçe iner ---------- */

const veri = {};
const oku = async (ad) => {
  const r = await fetch(`veri/${ad}`);
  if (!r.ok) throw new Error(ad);
  return ad.endsWith("json") ? r.json() : new Uint8Array(await r.arrayBuffer());
};
async function resim(ad, yol) {
  const i = new Image();
  i.src = yol;
  await i.decode();
  cizim.dokuYukle(ad, i);
}
const istek = new Set();
function bir(ad, is) {
  if (istek.has(ad)) return;
  istek.add(ad);
  // Bağlantı koparsa bir süre sonra yeniden denenir
  is().catch(() => setTimeout(() => istek.delete(ad), 5000));
}
const dar = matchMedia("(max-width: 48rem)").matches;
function gerekeniYukle(L) {
  bir("samanyolu", () => resim("samanyolu", "../kara-delik/gok/samanyolu.webp"));
  bir("yildiz2", async () => { veri.yildiz2 = await oku("yildiz2.bin"); cizim.noktaYukle("yildiz", veri.yildiz2); listeKur(); });
  if (L > 17 || oynuyor) bir("kume", async () => cizim.noktaYukle("kume", await oku("kume.bin")));
  if (L > 17 || oynuyor) {
    bir("galaksi", () => resim("galaksi", "doku/galaksi.webp"));
    bir("galaksiToz", () => resim("galaksiToz", "doku/galaksi-toz.webp"));
  }
  if (L > 21 || oynuyor) bir("arkaPlan", () => resim("arkaPlan", "veri/arka-plan.webp"));
  if (L > 21 || oynuyor) for (let i = 1; i <= (dar ? 2 : 4); i++) bir(`desi${i}`, async () => cizim.noktaYukle("ag", await oku(`desi${i}.bin`)));
}

/* ---------- Döngü ---------- */

let onceki = null;
function dongu(z) {
  requestAnimationFrame(dongu);
  if (kara?.acik) { son = 0; return; }
  const ms = son ? z - son : 16;
  son = z;
  hiz.olc(ms, z);
  const dt = Math.min(ms / 1000, 0.1), t = simdi();
  tuslarla(dt);
  ilerle(dt);
  gerekeniYukle(kam.L);
  const kat = ekranOrani(), w = Math.max(2, Math.round(innerWidth * kat)), h = Math.max(2, Math.round(innerHeight * kat));
  if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; }
  cizim.boyutla(hiz.olcek / kat);
  const k = kamera(t);
  // Kamera ne kadar kaydı? Çok kaydıysa eski kareler iz bırakmasın.
  const px = onceki ? (boy(topla(k.ileri, onceki.ileri, -1)) + Math.abs(k.d / onceki.d - 1) + boy(topla(k.yer, onceki.yer, -1)) / k.d) * h / (2 * k.aci) : 99;
  onceki = k;
  // Gezegenlerin haritaları: önce yüzey, iyice yaklaşınca kabartı
  for (const id in GOVDE) {
    const c = cisimler.find((q) => q.id === id), uz = boy(topla(c.yer(t), k.yer, -1)) / c.boy, git = c === odak && kam.L < 14;
    if (!git && uz > 400) continue;
    const ek = id === "dunya" ? ["gece", "bulut"] : id === "saturn" ? ["saturn-halka"] : [];
    for (const ad of [id, ...ek]) bir(ad, () => resim(ad, `doku/${ad}.webp`));
    if (GOVDE[id].egim && (uz < 25 || (git && ucan))) bir(`${id}-k`, () => resim(`${id}-k`, `doku/${id}-k.webp`));
  }
  // Fotoğraf, cisme yaklaşırken ya da oraya giderken iner
  for (const c of cisimler) if (c.foto && (c === odak || (c.foto.tip === undefined && kam.L > 22 && kam.L < 24.6) || boy(topla(c.yer(t), k.yer, -1)) < c.foto.r * 60)) bir(c.foto.doku, () => resim(c.foto.doku, `doku/${c.foto.doku}.webp`));
  // Ülker'in yanında arka yıldızlar kısılır, kümenin parlakları öne çıkar
  const ulker = cisimler.find((c) => c.id === "M45"), ulkerUz = Math.log10(boy(topla(ulker.yer(t), k.yer, -1)));
  cizim.ciz(k, { ...gunesSistemi(k, t), kisik: 2.4 * (1 - yumusak(ulkerUz, 17.6, 18.5)), kure: cisimler.find((c) => c.id === "NGC5139")?.yer(t), fotolar: cisimler.filter((c) => c.foto).map((c) => ({ yer: c.yer(t), ...c.foto })), hareket: sinirla(px * 0.8, 0, 1), kat, poz: 1.05, adim: hiz.dusuk ? 40 : 64 });
  etiketYaz(k, t);
  durumYaz(k);
}

/* ---------- Fare, parmak, klavye ---------- */

const tutan = new Map(), basili = new Set();
let aralik = 0;
function cevir(dx, dy) {
  if (ucan) return;
  hedef.az -= dx * 0.3;
  hedef.el = sinirla(hedef.el + dy * 0.25, -88, 88);
}
function yaklas(k) {
  durdur();
  if (ucan) return;
  hedef.L = sinirla(hedef.L + k, odak.enYakin, EN_UZAK);
  if (odak.kara && k < 0 && hedef.L <= odak.enYakin + 0.001) karaAc(odak);
}
const parmakArasi = () => { const [p, q] = [...tutan.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
tuval.addEventListener("pointerdown", (e) => {
  tuval.setPointerCapture(e.pointerId);
  tutan.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (tutan.size === 2) aralik = parmakArasi();
  tuval.classList.add("tut");
});
tuval.addEventListener("pointermove", (e) => {
  const p = tutan.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (tutan.size === 1) cevir(dx, dy);
  else if (tutan.size === 2) { const y = parmakArasi(); if (y > 0 && aralik > 0) yaklas(Math.log10(aralik / y) * 1.6); aralik = y; }
});
for (const ad of ["pointerup", "pointercancel"]) tuval.addEventListener(ad, (e) => { tutan.delete(e.pointerId); if (!tutan.size) tuval.classList.remove("tut"); });
tuval.addEventListener("wheel", (e) => { e.preventDefault(); yaklas(sinirla(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * 0.0016); }, { passive: false });
const TUS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
tuval.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (TUS[e.key] || "+=-".includes(e.key)) { basili.add(e.key); e.preventDefault(); }
});
addEventListener("keyup", (e) => basili.delete(e.key));
addEventListener("blur", () => basili.clear());
addEventListener("keydown", (e) => {
  if (e.key === "Escape") { panelAc(null); document.body.classList.remove("gizli"); }
  if (e.key.toLowerCase() === "h" && !e.ctrlKey && !e.metaKey && !e.altKey) document.body.classList.toggle("gizli");
});
function tuslarla(dt) {
  for (const t of basili) {
    if (TUS[t]) cevir(TUS[t][0] * dt * 200, TUS[t][1] * dt * 200);
    else yaklas((t === "-" ? 1 : -1) * dt * 0.8);
  }
}

/* ---------- Düğmeler ---------- */

const PANEL = [["durakAc", "duraklar"], ["bilgiAc", "bilgi"]];
function panelAc(ad) {
  for (const [d, p] of PANEL) {
    const ac = p === ad && $(p).hidden;
    $(p).hidden = !ac;
    $(d).setAttribute("aria-expanded", ac);
  }
}
PANEL.forEach(([d, p]) => $(d).addEventListener("click", () => panelAc(p)));
$("kart").querySelector(".kapat").addEventListener("click", () => { kartKapali = true; kartYaz(); });

const zum = $("zum"), oran = (L) => (L - zum.min) / (zum.max - zum.min);
EVRELER.forEach((e) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = e.ad;
  b.style.setProperty("--y", oran(e.L));
  b.addEventListener("click", () => {
    git(cisimler.find((c) => c.id === e.odak), e.L);
    kartKapali = e.odak === "gunes";
    kartYaz();
  });
  $("evreler").append(b);
});
zum.addEventListener("input", () => { durdur(); if (!ucan) hedef.L = sinirla(+zum.value, odak.enYakin, EN_UZAK); });
function oynat() {
  oynuyor = { L0: hedef.L };
  kartKapali = true;
  kartYaz();
  $("oynat").textContent = "Dur";
}
$("oynat").addEventListener("click", () => {
  if (oynuyor) return durdur();
  // Yoldayken basılırsa varınca başlar
  if (ucan) { ucan.sonra = !ucan.c.kara; return; }
  if (hedef.L < 26.5) return oynat();
  // Yol bittiyse önce Dünya'ya dönülür
  git(cisimler.find((c) => c.id === "dunya"), 7.42);
  ucan.sonra = true;
});

function listeKur() {
  const eski = odak?.id;
  cisimler = cisimleriKur(veri);
  odak = cisimler.find((c) => c.id === (eski ?? "dunya"));
  etiket.forEach((e) => e.remove());
  etiket.clear();
  const gr = Map.groupBy ? Map.groupBy(cisimler, (c) => c.grup) : cisimler.reduce((m, c) => m.set(c.grup, [...(m.get(c.grup) ?? []), c]), new Map());
  $("duraklar").replaceChildren(...[...gr].flatMap(([ad, l]) => {
    const h = Object.assign(document.createElement("h2"), { textContent: ad }), d = document.createElement("div");
    d.append(...l.map((c) => {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: c.ad, className: c.kara ? "kd" : "" });
      b.addEventListener("click", () => { panelAc(null); git(c); });
      return b;
    }));
    return [h, d];
  }));
}

/* ---------- Başlangıç ---------- */

try {
  const [ad, yildiz1, galaksi, c] = await Promise.all([oku("adlar.json"), oku("yildiz1.bin"), oku("galaksi.bin"), cizimKur(tuval)]);
  cizim = c;
  Object.assign(veri, { ad, yildiz1, galaksi });
  cizim.noktaYukle("yildiz", yildiz1);
  cizim.noktaYukle("galaksi", galaksi);
  listeKur();
  const s = (v) => v.toLocaleString("tr-TR");
  $("sayilar").textContent = `${s(ad.yildizSayisi)} yıldız, ${s(ad.galaksiSayisi)} yakın galaksi ve DESI'nin ölçtüğü ${s(ad.desiToplam)} galaksi ile kuasardan rastgele seçilmiş ${s(dar ? ad.desiSayisi / 2 : ad.desiSayisi)} tanesi. Gezegenler ve Ay şu anki yerlerinde.`;
  kam.az = hedef.az = gunduzeBak(odak, simdi());
  tuval.addEventListener("webglcontextlost", () => { $("durum").textContent = "Ekran kartı çizimi durdurdu. Sayfayı yenile."; });
  requestAnimationFrame(dongu);
} catch (e) {
  console.error(e);
  $("durum").textContent = e.message === "webgl" ? "Bu tarayıcı ya da ekran kartı WebGL2 ile çizemiyor." : "Yüklenemedi. Sayfayı yenile.";
}
