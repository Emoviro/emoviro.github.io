import { Akis, HIZ_UST, CP } from "./akis.js";
import { SEKILLER, FIRCA, boya, kapali } from "./sekil.js";

const $ = (s) => document.querySelector(s);
const tunel = $("#tunel"), hava = $("#hava"), cisim = $("#cisim");
const HIZ_ORAN = 1450;          // km/sa / bu = kafes hızı
const GIZLI = 1.2;              // sağda ve solda görünmeyen kısım (m)
const TAVAN = 8;                // tünelin en az yüksekliği (m); fazlası ekranın dışında kalır
const sayi = (n) => Math.round(n).toLocaleString("tr-TR").replace("-", "−");

let akis, ad = "araba", isler = [], cizilen = null, kip = 0, silgi = false, dur = false;
let hiz = 120, aci = 0;
let en, boy, dpr, pxm, hm;      // ekran (px), piksel/metre, hücre/metre
let butce = innerWidth < 900 ? 110000 : 200000;
let yer;                        // yol yüzeyinin altında görünen kalınlık (m); düğmeler buraya sığar
let alt;                        // görünen alanın altında kalan kısım (m)
let ox, oy;                     // şeklin merkezi (m, görünen alanın sol altından)
const olcumler = {};            // her şeklin değiştirilmemiş hâli: kuvvet / hız²
let sakin = 0, yumusak = null, ort = null;

const sekil = () => SEKILLER[ad];

// --- Yerleşim ---
function yerlestir() {
  en = tunel.clientWidth; boy = tunel.clientHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [hava, cisim]) { c.width = Math.round(en * dpr); c.height = Math.round(boy * dpr); }
  pxm = Math.min(en / 7.8, boy / 5.6);
  const W = en / pxm + 2 * GIZLI, H = Math.max(TAVAN, boy / pxm + 0.2);
  yer = Math.max(0.62, 72 / pxm);
  hm = Math.sqrt(butce / (W * H));
  // Havanın koyuluğu hücre boyuna göre ayarlanır ki her ekranda aynı akış çıksın.
  akis.kur(Math.round(W * hm), Math.round(H * hm), Math.round((H * pxm) / 10), 0.002 * (hm / 48), GIZLI * hm);
  sekliKoy();
}

function sekliKoy() {
  ox = Math.max(2.75, (en / pxm) * 0.3);
  if (en / pxm < 8) ox = (en / pxm) * 0.42;
  oy = sekil().yer ? yer : boy / pxm / 2;
  alt = sekil().yer ? 0 : (akis.boy / hm - boy / pxm) / 2;
  cisimCiz();
  engelYap();
  yenidenOlc();
}

const metreAyari = (ctx, k, x, y, ters) => {
  ctx.setTransform(k, 0, 0, ters ? -k : k, x, y);
  ctx.rotate((-aci * Math.PI) / 180);
};
const tumIsler = () => (cizilen ? [...isler, cizilen] : isler);

function cisimCiz() {
  const c = cisim.getContext("2d"), k = pxm * dpr;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cisim.width, cisim.height);
  metreAyari(c, k, ox * k, cisim.height - oy * k, true);
  boya(c, sekil(), tumIsler(), true);
  if (!sekil().yer) return;
  // Parlak zemindeki yansıma.
  const zemin = Math.round(cisim.height - yer * k);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, zemin, cisim.width, cisim.height);
  c.globalAlpha = 0.13;
  c.setTransform(1, 0, 0, -1, 0, 2 * zemin);
  c.drawImage(cisim, 0, 0, cisim.width, zemin, 0, 0, cisim.width, zemin);
  c.globalAlpha = 1;
}

const kesit = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
function engelYap() {
  const W = akis.en, H = akis.boy, c = kesit.canvas;
  c.width = W; c.height = H;
  metreAyari(kesit, hm, (ox + GIZLI) * hm, (oy + alt) * hm, false);
  boya(kesit, sekil(), tumIsler());
  const v = kesit.getImageData(0, 0, W, H).data, dolu = new Uint8Array(W * H);
  for (let i = 0; i < dolu.length; i++) dolu[i] = v[i * 4 + 3] > 127;
  akis.engelKoy(dolu, sekil().yer ? Math.round(yer * hm) : 0);
}

// --- Ölçüm ---
function yenidenOlc() {
  // Hava yeni şekle alışana kadar ortalama alınmaz; ilk çalıştırmada bu daha uzun sürer.
  sakin = Math.max(akis.en * 1.5, akis.kay + akis.en * 0.8);
  ort = null;
}
const bozulmadi = () => !isler.length && !cizilen && aci === (sekil().aci || 0);
const birimKuvvet = (k) => k * 0.6 * (hiz / 3.6) ** 2;   // ½ρv² · (m, 1 m genişlik)

function olc(k) {
  if (k.U < 0.005) return;
  const b = 0.5 * k.U * k.U * hm, x = k.x / b, y = k.y / b;
  if (!Number.isFinite(x)) return;
  const a = 0.06;
  yumusak = yumusak && akis.kay > akis.en * 0.1 ? { x: yumusak.x + (x - yumusak.x) * a, y: yumusak.y + (y - yumusak.y) * a } : { x, y };
  if (akis.kay > sakin) {
    ort ||= { x: 0, y: 0, n: 0, bas: akis.kay, son: akis.kay };
    // Tünel boyunun iki katından eski ölçümler yavaşça unutulur.
    const u = Math.exp(-(akis.kay - ort.son) / (2 * akis.en));
    ort.son = akis.kay;
    ort.x = ort.x * u + x; ort.y = ort.y * u + y; ort.n = ort.n * u + 1;
  }
}
const hazir = () => ort && akis.kay - ort.bas > akis.en * 0.5;

let sonYazi = 0, sonDurum = "";
function yaz(t) {
  if (t - sonYazi < 150) return;
  sonYazi = t;
  const bosMu = !akis.say, tamam = hazir();
  const v = bosMu ? { x: 0, y: 0 } : tamam ? { x: ort.x / ort.n, y: ort.y / ort.n } : yumusak || { x: 0, y: 0 };
  // Rüzgâr daha yeni esmeye başlamışken okunan kuvvet anlamsızdır.
  const erken = !bosMu && akis.kay < akis.en * 0.5;
  $("#surtunme").textContent = erken ? "–" : `${sayi(birimKuvvet(v.x))} N`;
  $("#kaldirma").textContent = erken ? "–" : `${sayi(birimKuvvet(v.y))} N`;
  if (tamam && !bosMu && bozulmadi()) olcumler[ad] = v.x;
  let d = "";
  if (bosMu) d = "";
  else if (!tamam) d = dur ? "" : "Ölçülüyor…";
  else if (!bozulmadi() && olcumler[ad] > 0) {
    const f = Math.round((v.x / olcumler[ad] - 1) * 100);
    d = f >= 100 ? `İlk hâlinin yaklaşık ${(1 + f / 100).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} katı`
      : Math.abs(f) < 5 ? "İlk hâliyle aynı" : `İlk hâlinden yaklaşık %${Math.abs(f)} ${f > 0 ? "fazla" : "az"}`;
  }
  if (d !== sonDurum) $("#durum").textContent = sonDurum = d;
  for (const b of $("#sekiller").children) {
    const o = olcumler[b.dataset.ad];
    b.lastElementChild.textContent = o === undefined ? "" : `${sayi(birimKuvvet(o))} N`;
  }
  oklar(bosMu || erken ? null : yumusak);
}

function oklar(v) {
  const x = (ox + 0) * pxm, y = boy - (oy + (sekil().yer ? 0.72 : 0)) * pxm;
  const uz = (k) => Math.sign(k) * Math.min(Math.abs(k) * 0.62, 2.1) * pxm * (hiz / 120) ** 2;
  const ok = (g, dx, dy, tx, ty) => {
    const l = Math.hypot(dx, dy);
    g.style.display = l < 16 ? "none" : "";
    if (l < 16) return;
    const [a, b] = [dx / l, dy / l], u = 11, X = x + dx, Y = y + dy;
    g.firstElementChild.setAttribute("d", `M${x} ${y}L${X} ${Y}M${X - (a + b) * u} ${Y - (b - a) * u}L${X} ${Y}L${X - (a - b) * u} ${Y - (b + a) * u}`);
    g.lastElementChild.setAttribute("x", X + tx); g.lastElementChild.setAttribute("y", Y + ty);
  };
  if (!v) { $("#okS").style.display = $("#okK").style.display = "none"; return; }
  const sx = uz(v.x), ky = Math.max(-Math.min(boy - y - 30, 1.4 * pxm), Math.min(y - 90, 1.4 * pxm, uz(v.y)));
  ok($("#okS"), sx, 0, sx < 0 ? -80 : 10, 5);
  ok($("#okK"), 0, -ky, 0, ky < 0 ? 20 : -10);
}

// --- Çizim ---
function nokta(e) {
  const r = cisim.getBoundingClientRect();
  const x = (e.clientX - r.left) / pxm - ox, y = (r.bottom - e.clientY) / pxm - oy, a = (aci * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
}
let kirli = false;
cisim.addEventListener("pointerdown", (e) => {
  if (cizilen || e.button) return;
  cisim.setPointerCapture(e.pointerId);
  cizilen = { sil: silgi, nokta: [nokta(e)], kim: e.pointerId };
  kirli = true;
  ipucu("");
});
cisim.addEventListener("pointermove", (e) => {
  if (cizilen?.kim !== e.pointerId) return;
  for (const o of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const n = nokta(o), s = cizilen.nokta.at(-1);
    if (Math.hypot(n[0] - s[0], n[1] - s[1]) > FIRCA / 5) cizilen.nokta.push(n);
  }
  kirli = true;
});
function birak(e) {
  if (cizilen?.kim !== e.pointerId) return;
  cizilen.dolu = !cizilen.sil && kapali(cizilen.nokta);
  isler.push(cizilen);
  cizilen = null;
  degisti();
}
cisim.addEventListener("pointerup", birak);
cisim.addEventListener("pointercancel", birak);

function degisti() {
  $("#geri").disabled = !isler.length;
  cisimCiz(); engelYap(); yenidenOlc();
}
function geriAl() { if (isler.length && !cizilen) { isler.pop(); degisti(); } }
$("#geri").addEventListener("click", geriAl);
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); geriAl(); }
});

function ipucu(m) { $("#ipucu").textContent = m; }

// --- Düğmeler ---
function sec(kap, i) { [...kap.children].forEach((b, j) => b.setAttribute("aria-pressed", i === j)); }
const dizi = (id, f) => [...$(id).children].forEach((b, i) => b.addEventListener("click", () => { sec($(id), i); f(i); }));
dizi("#kip", (i) => { kip = i; olcekYaz(); });

// Renk ölçeği: hız km/sa, basınç paskal.
const GOKKUSAGI = "#4454c4,#4490fe,#1fc8de,#29efa2,#7dff56,#c1f334,#f1ca3a,#fe922a,#e4460a";
function olcekYaz() {
  const pa = 0.6 * (hiz / 3.6) ** 2;
  const [renk, yazi] = [
    [GOKKUSAGI, [`${sayi(hiz * HIZ_UST)} km/sa`, sayi((hiz * HIZ_UST) / 2), "0"]],
    [GOKKUSAGI, [`${sayi(hiz * HIZ_UST)} km/sa`, sayi((hiz * HIZ_UST) / 2), "0"]],
    ["#6bd6ff,#1a5cdb,#06070a,#db2e1a,#ffb84d", [`+${sayi(CP[1] * pa)} Pa`, "0", sayi(CP[0] * pa)]],
    ["#338fff,#06070a,#ff4d33", ["Sola dönen", "", "Sağa dönen"]],
  ][kip];
  $("#olcek i").style.background = `linear-gradient(0deg, ${renk})`;
  $("#olcek div").replaceChildren(...yazi.map((y) => Object.assign(document.createElement("span"), { textContent: y })));
}
dizi("#kalem", (i) => (silgi = !!i));

function sekilSec(yeni) {
  ad = yeni; isler = []; cizilen = null;
  $("#geri").disabled = true;
  aci = sekil().aci || 0;
  $("#aci").value = aci; $("#aci").disabled = !!sekil().yer;
  [...$("#sekiller").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.ad === ad));
  if (ad === "bos") { silgi = false; sec($("#kalem"), 0); }
  ipucu(ad === "bos" ? "Bir şekil çiz" : "");
  ayarYaz(); yumusak = null;
  sekliKoy();
}
for (const [k, s] of Object.entries(SEKILLER)) {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.ad = k;
  const [x, y, w, h] = s.kutu;
  const ic = s.yol
    ? `<path d="${s.yol}"/>${(s.teker || []).map(([a, c, r]) => `<circle cx="${a}" cy="${c}" r="${r}"/>`).join("")}`
    : `<path d="M-.8-.3C-.5.7.1.6.2.1S.6-.5.8.4" fill="none" stroke="currentColor" stroke-width=".13" stroke-linecap="round"/>`;
  b.innerHTML = `<svg viewBox="${x} ${-y - h} ${w} ${h}" aria-hidden="true"><g transform="scale(1 -1)">${ic}</g></svg><span>${s.ad}</span><small></small>`;
  b.addEventListener("click", () => sekilSec(k));
  $("#sekiller").append(b);
}
function ayarYaz() {
  $("#hizO").textContent = `${hiz} km/sa`;
  olcekYaz();
  $("#aciO").textContent = `${aci}°`.replace("-", "−");
}
$("#hiz").addEventListener("input", (e) => { hiz = +e.target.value; ayarYaz(); yenidenOlc(); });
$("#aci").addEventListener("input", (e) => { aci = +e.target.value; ayarYaz(); degisti(); });
function durdur(d) {
  dur = d;
  $("#dur").textContent = d ? "Başlat" : "Durdur";
}
$("#dur").addEventListener("click", () => durdur(!dur));

// --- Döngü: adım sayısı ekran kartının hızına göre ayarlanır ---
let once = 0, adimHizi = 1000, artik = 0, sure = 0, kare = 0;
function don(t) {
  requestAnimationFrame(don);
  const dt = Math.min(t - once, 100);
  once = t;
  if (kirli) { kirli = false; cisimCiz(); engelYap(); yenidenOlc(); }
  if (!dur) {
    artik += Math.min(dt, 34) * adimHizi / 1000;
    const n = Math.min(Math.floor(artik), 40);
    artik -= n;
    if (n) akis.ilerle(n, hiz / HIZ_ORAN);
    const k = akis.kuvvet();
    if (k) olc(k);
    sure += dt;
    if (++kare === 45) { ayarla(sure / kare); sure = kare = 0; }
  }
  akis.ciz(hava.width, hava.height, [GIZLI * hm, alt * hm, (en / pxm) * hm, (boy / pxm) * hm], kip, 1.3 * dpr, hm);
  yaz(t);
}
function ayarla(ms) {
  if (document.hidden) return;
  if (ms > 24) {
    if (adimHizi > 400) adimHizi *= 0.75;
    else if (butce > 40000) { butce *= 0.6; yerlestir(); }
  } else if (ms < 18.5) adimHizi = Math.min(adimHizi * 1.1, 1300);
}

try {
  akis = new Akis(hava);
  sekilSecIlk();
} catch (h) {
  console.error(h);
  $("#hata").textContent = "Tünel bu tarayıcıda çalışmıyor. Güncel bir Chrome, Firefox ya da Safari ile dene.";
  $("#hata").hidden = false;
  $("#masa").inert = true;
}
function sekilSecIlk() {
  en = tunel.clientWidth;
  yerlestir();
  sekilSec("araba");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) durdur(true);
  let bekle;
  new ResizeObserver(() => {
    clearTimeout(bekle);
    bekle = setTimeout(() => { if (Math.abs(tunel.clientWidth - en) > 1 || Math.abs(tunel.clientHeight - boy) > 1) yerlestir(); }, 200);
  }).observe(tunel);
  hava.addEventListener("webglcontextlost", (e) => { e.preventDefault(); });
  hava.addEventListener("webglcontextrestored", () => location.reload());
  requestAnimationFrame(don);
}
