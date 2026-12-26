import { cizimKur } from "./cizim.js";
import { FREKANS, R } from "./fizik.js";
import { hizAyari, ekranOrani } from "../ortak/gl.js";
import { gezinme } from "../ortak/gezinme.js";

const $ = (id) => document.getElementById(id);
const tuval = $("tuval"), RAD = Math.PI / 180;
const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
const sade = matchMedia("(prefers-reduced-motion: reduce)").matches;

const EN_YAKIN = 17, EN_UZAK = 700;
const EGIM = 52 * RAD;   // manyetik eksenin dönme ekseninden sapması
const BAKIS = { yandan: { R: 120, e: 12 }, tepe: { R: 130, e: 74 }, yakin: { R: 38, e: 24 } };
const GOK = [-0.9556, -0.2948, -0.0007, 0.2382, -0.7707, -0.591, 0.1736, -0.5649, 0.8067];

const kam = { R: 520, e: 20, f: -30 }, hedef = { ...BAKIS.yandan, f: 0 };
const ayar = { yavas: 500, alan: true, demet: true };
// Evren haritasının içinde açılınca ?ad=... gelir; dönüş haritaya bildirilir
const AD = new URLSearchParams(location.search).get("ad");
const evreneDon = () => parent.postMessage("evrene-don", location.origin);
let don = 0.7, zaman = 100, son = 0, cizim, onceki = null;
const hiz = hizAyari(matchMedia("(pointer: coarse)").matches ? 0 : 1);

const isaretle = (ad) => document.querySelectorAll("nav [data-b]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.b === ad));
const { tuslar } = gezinme(tuval, {
  cevir(dx, dy) {
    hedef.f -= dx * 0.25;
    hedef.e = sinirla(hedef.e + dy * 0.22, -88, 88);
    isaretle();
  },
  yaklas(k) {
    if (AD && k > 1 && hedef.R >= EN_UZAK) return evreneDon();
    hedef.R = sinirla(hedef.R * k, EN_YAKIN, EN_UZAK);
    isaretle();
  },
});

function kamera(dt) {
  const k = 1 - Math.exp(-dt * 2.6);
  kam.R *= (hedef.R / kam.R) ** k;
  kam.e += (hedef.e - kam.e) * k;
  kam.f += (hedef.f - kam.f) * k;
  const ce = Math.cos(kam.e * RAD), se = Math.sin(kam.e * RAD), cf = Math.cos(kam.f * RAD), sf = Math.sin(kam.f * RAD);
  const yon = [ce * cf, ce * sf, se];
  return { konum: yon.map((q) => q * kam.R), kam: [-sf, cf, 0, -se * cf, -se * sf, ce, ...yon.map((q) => -q)] };
}

// Sütunlar: manyetik eksene dik iki yön ve manyetik eksen
function manyetik() {
  const c = Math.cos(don), s = Math.sin(don), ce = Math.cos(EGIM), se = Math.sin(EGIM);
  return [ce * c, ce * s, -se, -s, c, 0, se * c, se * s, ce];
}

let sonDurum = "";
function durumYaz() {
  const t = `Yüzeyden ${Math.round(kam.R - R).toLocaleString("tr-TR")} km\nDönüş ${ayar.yavas} kat yavaş`;
  if (t !== sonDurum) $("durum").textContent = sonDurum = t;
}

function dongu(t) {
  requestAnimationFrame(dongu);
  const ms = son ? t - son : 16;
  son = t;
  hiz.olc(ms, t);
  const dt = Math.min(ms / 1000, 0.1);
  tuslar(dt);
  const tur = sade ? 0 : FREKANS / ayar.yavas;
  don = (don + dt * tur * 2 * Math.PI) % (2 * Math.PI);
  zaman += dt;
  const kat = ekranOrani(), [W, H] = [innerWidth, innerHeight].map((q) => Math.max(2, Math.round(q * kat)));
  if (tuval.width !== W || tuval.height !== H) { tuval.width = W; tuval.height = H; }
  const o = Math.min(hiz.olcek / kat, 1);
  cizim.boyutla(Math.max(2, Math.round(W * o)), Math.max(2, Math.round(H * o)));
  const k = kamera(dt), aci = 0.3 * Math.max(1, 0.8 / (innerWidth / innerHeight));
  // Kamera ekranda kaç piksel kaydı? Çok kaydıysa eski kareler iz bırakmasın.
  const px = onceki ? (Math.hypot(...k.konum.map((q, i) => q - onceki[i])) / kam.R) * H / (2 * aci) : 9;
  onceki = k.konum;
  cizim.ciz({
    ...k, manyetik: manyetik(), gok: GOK, aci, zaman, alan: +ayar.alan, demet: +ayar.demet, adim: hiz.dusuk ? 110 : 160,
    oran: sinirla(0.16 + tur * 0.5 + px * 0.3, 0.16, 0.75), hareket: sinirla(px * 0.5, 0, 1),
  });
  durumYaz();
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
document.querySelectorAll("nav [data-b]").forEach((b) => b.addEventListener("click", () => { Object.assign(hedef, BAKIS[b.dataset.b]); isaretle(b.dataset.b); }));
addEventListener("keydown", (e) => {
  if (e.key === "Escape") { panelAc(null); document.body.classList.remove("gizli"); }
  if (e.key.toLowerCase() === "h" && !e.ctrlKey && !e.metaKey && !e.altKey) document.body.classList.toggle("gizli");
});
function ayarOku() {
  // Saniyede yarım turdan hızlısı yok: çakan ışık rahatsız edebilir
  ayar.yavas = Math.round(2000 / 10 ** (+$("hiz").value) / 10) * 10;
  for (const k of ["alan", "demet"]) ayar[k] = $(k).checked;
  $("hizY").textContent = `${ayar.yavas} kat yavaş`;
}
$("ayarlar").addEventListener("input", ayarOku);
ayarOku();

if (AD) {
  document.querySelector("h1").textContent = document.title = AD;
  $("don").hidden = false;
  $("don").addEventListener("click", evreneDon);
}

const hata = (t) => { $("haber").textContent = t; };
try {
  cizim = await cizimKur(tuval);
  tuval.addEventListener("webglcontextlost", () => hata("Ekran kartı çizimi durdurdu. Sayfayı yenile."));
  const resim = new Image();
  resim.src = "../kara-delik/gok/samanyolu.webp";
  resim.decode().then(() => cizim.samanyoluYukle(resim)).catch(() => {});
  fetch("../kara-delik/gok/yildizlar.bin").then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => b && cizim.yildizYukle(new Uint8Array(b))).catch(() => {});
  isaretle("yandan");
  requestAnimationFrame(dongu);
} catch (e) {
  console.error(e);
  $("durum").textContent = "";
  hata("Bu tarayıcı ya da ekran kartı WebGL2 ile çizemiyor.");
}
