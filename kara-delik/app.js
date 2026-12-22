import { cizimKur } from "./cizim.js";
import { hizAyari, ekranOrani } from "../ortak/gl.js";
import { metrik, ufuk, icKenar, duran, dusen, karistir, eksenler } from "./fizik.js";

const $ = (id) => document.getElementById(id);
const tuval = $("tuval"), RAD = Math.PI / 180;
const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
const yumusak = (x) => { x = sinirla(x, 0, 1); return x * x * (3 - 2 * x); };
const sade = matchMedia("(prefers-reduced-motion: reduce)").matches;

const DISK_DIS = 16, EN_YAKIN = 3.5, EN_UZAK = 90, SAAT = 4; // SAAT: saniyede geçen GM/c³
const ayar = { a: 0.6, isi: 4200, doppler: true, disk: true, hareket: !sade };
const BAKIS = {
  karsi: { R: 40, e: 4 },
  egik: { R: 36, e: 27 },
  tepe: { R: 44, e: 80 },
  yakin: { R: 13, e: 9 },
};
// Gökyüzünün duruşu: karşıdan bakınca Samanyolu'nun merkezi deliğin arkasına yakın
const GOK = [-0.9556, -0.2948, -0.0007, 0.2382, -0.7707, -0.591, 0.1736, -0.5649, 0.8067];

// R: uzaklık, e: diskten yükseklik açısı, f: çevredeki açı (derece)
const kam = { R: 58, e: 9, f: 0 }, hedef = { ...BAKIS.karsi, f: 0 };
// Evren haritasının içinde açılınca ?ad=... gelir; dönüş haritaya bildirilir
const AD = new URLSearchParams(location.search).get("ad");
const evreneDon = () => parent.postMessage("evrene-don", location.origin);
let dusus = null, zaman = 500, son = 0, kaydediyor = false, cizim;

/* ---------- Kamera ---------- */

function kamera(dt) {
  const { a } = ayar;
  let konum, ileri, sag, yukari, w = 0;
  if (!dusus) {
    const k = 1 - Math.exp(-dt * 3.2);
    kam.R *= (hedef.R / kam.R) ** k;
    kam.e += (hedef.e - kam.e) * k;
    kam.f += (hedef.f - kam.f) * k;
    const e = kam.e * RAD, f = kam.f * RAD;
    konum = [kam.R * Math.cos(e) * Math.cos(f), kam.R * Math.cos(e) * Math.sin(f), kam.R * Math.sin(e)];
  } else {
    dus(dt);
    konum = dusus.x;
    w = yumusak(dusus.sure / 2.5);
  }
  const m = metrik(konum, a), n = Math.hypot(...konum);
  ileri = konum.map((q) => -q / n);
  sag = [-konum[1], konum[0], 0];
  yukari = [-konum[0] * konum[2], -konum[1] * konum[2], konum[0] ** 2 + konum[1] ** 2];
  const u = w >= 1 ? dusen(konum, a, m) : w > 0 ? karistir(m, duran(m), dusen(konum, a, m), w) : duran(m);
  const t = eksenler(m, u, [ileri, sag, yukari]);
  let [u0, il, sg, yu] = t;
  if (dusus) {
    // Düşerken sürükleyince etrafa bakılır
    const don = (p, q, r) => [p.map((v, i) => v * Math.cos(r) + q[i] * Math.sin(r)), q.map((v, i) => v * Math.cos(r) - p[i] * Math.sin(r))];
    [il, sg] = don(il, sg, dusus.yan * RAD);
    [il, yu] = don(il, yu, dusus.dik * RAD);
  }
  return { konum, m, taban: [u0, sg, yu, il] };
}

function dus(dt) {
  const { a } = ayar, d = dusus, uf = ufuk(a), ic = 1 - Math.sqrt(1 - a * a);
  const dip = Math.max(0.45, ic * 1.15);
  d.sure += dt;
  const r = metrik(d.x, a).r;
  d.r = r;
  if (r > dip) {
    // Uzakta hızlı, deliğe yaklaştıkça gerçek hızına yakın ilerler
    const h = dt * (0.2 * r ** 1.5 + 0.12) * yumusak(d.sure / 2.5) / 4;
    for (let i = 0; i < 4; i++) {
      const u = dusen(d.x, a), o = dusen(d.x.map((q, j) => q + (u[j + 1] * h) / 2), a);
      d.x = d.x.map((q, j) => q + o[j + 1] * h);
      if (metrik(d.x, a).r <= dip) break;
    }
  } else d.bitti = true;
  d.karart = d.bitti ? 0 : yumusak((r - dip) / 0.6);
  haber(d.bitti ? "Merkeze ulaştın." : r < uf ? "Olay ufkunu geçtin. Artık geri dönüş yok." : "");
}

function dususBaslat() {
  // Diskin içinden geçmemek için biraz yukarıdan bırakılır
  const e = (Math.abs(kam.e) < 12 ? 12 * (Math.sign(kam.e) || 1) : kam.e) * RAD, f = kam.f * RAD;
  const R = Math.max(kam.R, 12);
  dusus = { x: [R * Math.cos(e) * Math.cos(f), R * Math.cos(e) * Math.sin(f), R * Math.sin(e)], r: R, sure: 0, yan: 0, dik: 0, karart: 1 };
  $("dus").textContent = "Dışarı çık";
  isaretle();
}

function disariCik() {
  dusus = null;
  haber("");
  $("dus").textContent = "İçine düş";
  Object.assign(kam, { R: 58, e: 9 });
  bak("karsi");
}

function bak(ad) {
  if (dusus) return disariCik();
  Object.assign(hedef, BAKIS[ad]);
  isaretle(ad);
}
const isaretle = (ad) => document.querySelectorAll("nav [data-b]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.b === ad));

/* ---------- Yazılar ---------- */

const sayi = (v, k = 1) => v.toLocaleString("tr-TR", { minimumFractionDigits: k, maximumFractionDigits: k });
let sonHaber = "", sonDurum = "";
function haber(t) { if (t !== sonHaber) $("haber").textContent = sonHaber = t; }
function durumYaz(m) {
  const kat = m.r / ufuk(ayar.a);
  let t = `Olay ufkunun ${sayi(kat, kat < 10 ? 2 : 1)} katı uzakta`;
  if (dusus) t = m.r > ufuk(ayar.a) ? t : "Olay ufkunun içinde";
  else {
    const sn = Math.round(3600 * (1 / Math.sqrt(1 - m.f) - 1));
    t += `\nBurada 1 saat, çok uzakta 1 saat ${sn >= 60 ? `${Math.floor(sn / 60)} dakika` : `${sn} saniye`}`;
  }
  if (t !== sonDurum) $("durum").textContent = sonDurum = t;
}

/* ---------- Çizim ve kendini ayarlayan çözünürlük ---------- */

const hiz = hizAyari(matchMedia("(pointer: coarse)").matches ? 0 : 1);

// olcek: ışık izlemenin çözünürlüğü, cikis: tuvalin çözünürlüğü
function boyutla(olcek, cikis = ekranOrani()) {
  const [w, h, W, H] = [innerWidth * olcek, innerHeight * olcek, innerWidth * cikis, innerHeight * cikis].map((q) => Math.max(2, Math.round(q)));
  if (tuval.width !== W || tuval.height !== H) { tuval.width = W; tuval.height = H; }
  cizim.boyutla(Math.min(w, W), Math.min(h, H));
}

let onceki = null;
function cizKare(dt, oran) {
  let hareket = 0;
  const k = kamera(dt), { a } = ayar, en = innerWidth / innerHeight;
  const aci = 0.29 * Math.max(1, 0.98 / en) * (dusus ? 1 + 0.9 * yumusak(dusus.sure / 4) : 1);
  // Kamera ekranda kaç piksel kaydı? Çok kaydıysa eski kareler iz bırakmasın.
  if (oran === undefined) {
    const il = k.taban[3], px = onceki ? Math.hypot(...il.map((q, i) => q - onceki[i])) * tuval.height / (2 * aci) : 9;
    onceki = il;
    oran = dusus ? 0.35 : sinirla(0.12 + px * 0.3, 0.12, 0.7);
    hareket = dusus ? 0.6 : sinirla(px * 0.5, 0, 1);
  }
  cizim.ciz({
    taban: k.taban, konum: k.konum, aci, gok: GOK, oran, hareket,
    icte: k.m.r < ufuk(a) * 1.2, adim: hiz.dusuk && !kaydediyor ? 240 : 340,
    poz: 1.05 * (dusus ? 1 - 0.68 * yumusak((16 - k.m.r) / 12) : 1), // yakında disk göz kamaştırır, kamera kısılır
    karart: dusus ? dusus.karart : 1,
    sayilar: {
      uA: a, uUfuk: ufuk(a), uIc: icKenar(a), uDis: DISK_DIS, uZaman: zaman, uIsi: ayar.isi,
      uDisk: +ayar.disk, uDoppler: +ayar.doppler, uParlak: 1,
    },
  });
  return k;
}

function dongu(t) {
  requestAnimationFrame(dongu);
  if (kaydediyor) return;
  const ms = son ? t - son : 16;
  son = t;
  hiz.olc(ms, t);
  const dt = Math.min(ms / 1000, 0.1);
  if (ayar.hareket) {
    zaman += dt * SAAT;
    if (!dusus && !tutan.size) hedef.f += dt * 0.25;
  }
  tuslarla(dt);
  boyutla(hiz.olcek);
  durumYaz(cizKare(dt).m);
}

async function kaydet() {
  const b = $("kaydet");
  b.disabled = kaydediyor = true;
  try {
    const kat = Math.min(2560 / Math.max(innerWidth, innerHeight), 3);
    boyutla(kat, kat);
    cizim.sifirla();
    for (let i = 0; i < 24; i++) {
      b.textContent = `Hazırlanıyor ${Math.round((i / 24) * 100)}%`;
      await new Promise(requestAnimationFrame);
      cizKare(0, 1 / (i + 1));
    }
    const resim = await new Promise((r) => tuval.toBlob(r, "image/png"));
    const l = Object.assign(document.createElement("a"), { href: URL.createObjectURL(resim), download: "kara-delik.png" });
    l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 10000);
  } finally {
    b.textContent = "Görüntüyü kaydet";
    b.disabled = kaydediyor = false;
    son = 0;
  }
}

/* ---------- Fare, parmak, klavye ---------- */

const tutan = new Map(), basili = new Set();
let aralik = 0;
function cevir(dx, dy) {
  if (dusus) {
    dusus.yan = (dusus.yan - dx * 0.2) % 360;
    dusus.dik = sinirla(dusus.dik + dy * 0.2, -89, 89);
    return;
  }
  hedef.f -= dx * 0.25;
  hedef.e = sinirla(hedef.e + dy * 0.22, -88, 88);
  isaretle();
}
function yaklas(k) {
  if (dusus) return;
  if (AD && k > 1 && hedef.R >= EN_UZAK) return evreneDon();
  hedef.R = sinirla(hedef.R * k, EN_YAKIN, EN_UZAK);
  isaretle();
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
  else if (tutan.size === 2) { const y = parmakArasi(); if (y > 0 && aralik > 0) yaklas(aralik / y); aralik = y; }
});
for (const ad of ["pointerup", "pointercancel"]) {
  tuval.addEventListener(ad, (e) => { tutan.delete(e.pointerId); if (!tutan.size) tuval.classList.remove("tut"); });
}
tuval.addEventListener("wheel", (e) => {
  e.preventDefault();
  yaklas(Math.exp(sinirla(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * 0.0016));
}, { passive: false });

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
    if (TUS[t]) cevir(TUS[t][0] * dt * 220, TUS[t][1] * dt * 220);
    else yaklas(Math.exp((t === "-" ? 1 : -1) * dt * 0.9));
  }
}

/* ---------- Düğmeler ---------- */

const PANEL = [["ayarAc", "ayarlar"], ["bilgiAc", "bilgi"]];
function panelAc(ad) {
  for (const [d, p] of PANEL) {
    const ac = p === ad && $(p).hidden;
    $(p).hidden = !ac;
    $(d).setAttribute("aria-expanded", ac);
  }
}
PANEL.forEach(([d, p]) => $(d).addEventListener("click", () => panelAc(p)));
document.querySelectorAll("nav [data-b]").forEach((b) => b.addEventListener("click", () => bak(b.dataset.b)));
$("dus").addEventListener("click", () => (dusus ? disariCik() : dususBaslat()));
$("kaydet").addEventListener("click", kaydet);
$("hareket").checked = ayar.hareket;
function ayarOku() {
  ayar.a = +$("donus").value;
  ayar.isi = +$("isi").value;
  for (const k of ["doppler", "disk", "hareket"]) ayar[k] = $(k).checked;
  $("donusY").textContent = ayar.a ? `en fazlanın yüzde ${Math.round(ayar.a * 100)}` : "dönmüyor";
  $("isiY").textContent = `${ayar.isi.toLocaleString("tr-TR")} K`;
}
$("ayarlar").addEventListener("input", ayarOku);
ayarOku();

/* ---------- Başlangıç ---------- */

if (AD) {
  document.querySelector("h1").textContent = document.title = AD;
  $("don").hidden = false;
  $("don").addEventListener("click", evreneDon);
}

try {
  cizim = await cizimKur(tuval);
  tuval.addEventListener("webglcontextlost", () => haber("Ekran kartı çizimi durdurdu. Sayfayı yenile."));
  const resim = new Image();
  resim.src = "gok/samanyolu.webp";
  resim.decode().then(() => cizim.gokYukle(resim)).catch(() => {});
  fetch("gok/yildizlar.bin").then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => b && cizim.gokYukle(null, new Uint8Array(b))).catch(() => {});
  isaretle("karsi");
  requestAnimationFrame(dongu);
} catch (e) {
  console.error(e);
  $("durum").textContent = "";
  haber("Bu tarayıcı ya da ekran kartı WebGL2 ile çizemiyor.");
}
