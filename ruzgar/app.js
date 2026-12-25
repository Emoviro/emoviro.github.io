import { Akis, HIZ_UST, CP } from "./akis.js";
import { SEKILLER, FIRCA, JANT, JANT_RENK, JANT_CELIK, CELIK_RENK, boya, kapali } from "./sekil.js";
import { c as cev, en as ing, yerel, sayfayiCevir } from "./dil.js";

sayfayiCevir();

const $ = (s) => document.querySelector(s);
const tunel = $("#tunel"), hava = $("#hava"), cisim = $("#cisim");
const HIZ_ORAN = 1450;          // km/sa / bu = kafes hızı
const GIZLI = 1.2;              // sağda ve solda görünmeyen kısım (m)
const TAVAN = 8;                // tünelin en az yüksekliği (m); fazlası ekranın dışında kalır
const sayi = (n) => Math.round(n).toLocaleString(yerel).replace("-", "−");

let akis, ad = "araba", isler = [], cizilen = null, kip = 0, silgi = false, dur = false;
let hiz = 120, aci = 0;
let en, boy, dpr, pxm, hm;      // ekran (px), piksel/metre, hücre/metre
let dprUst = 2;                 // yavaş ekran kartında 1'e iner
let butce = innerWidth < 900 ? 110000 : 200000;
let yer;                        // yol yüzeyinin altında görünen kalınlık (m); düğmeler buraya sığar
let alt;                        // görünen alanın altında kalan kısım (m)
let ox, oy;                     // şeklin merkezi (m, görünen alanın sol altından)
const olcumler = {};            // her şeklin değiştirilmemiş hâli: kuvvet / hız²
let sakin = 0, yumusak = null, ort = null;

const sekil = () => SEKILLER[ad];
// Ekrana sığan genişlik (m): telefonda araç küçük kalmasın diye daha yakından bakılır.
const olcekle = () => Math.min(en / (sekil().genis || (en < 640 ? 6.3 : 7.8)), boy / 5.6);

// --- Yerleşim ---
function yerlestir() {
  en = tunel.clientWidth; boy = tunel.clientHeight;
  dpr = Math.min(devicePixelRatio || 1, dprUst);
  for (const c of [hava, cisim]) { c.width = Math.round(en * dpr); c.height = Math.round(boy * dpr); }
  pxm = olcekle();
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
  if (sekil().merkez) ox = sekil().merkez;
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
  const onde = sekil().onde;
  if (onde) { c.translate(onde.x, 0); boya(c, onde.sekil, [], true); }
  // Dönen jantlar ayrı çizilir; silinmiş tekerleğe jant konmaz.
  $("#jant").innerHTML = [...(sekil().teker || []), ...(onde ? onde.sekil.teker.map(([x, ...t]) => [x + onde.x, ...t]) : [])].map(([x, y, r, celik]) => {
    const X = (ox + x) * pxm, Y = boy - (oy + y) * pxm;
    if (!c.getImageData(Math.round(X * dpr), Math.round(Y * dpr), 1, 1).data[3]) return "";
    return `<g transform="translate(${X} ${Y}) scale(${r * pxm})" data-r="${r}"><path d="${celik ? JANT_CELIK : JANT}" style="fill:${celik ? CELIK_RENK : JANT_RENK}"/></g>`;
  }).join("");
  if (!sekil().yer) return;
  // Parlak zemindeki yansıma.
  const zemin = Math.round(cisim.height - yer * k);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, zemin, cisim.width, cisim.height);
  c.setTransform(1, 0, 0, -1, 0, 2 * zemin);
  c.drawImage(cisim, 0, 0, cisim.width, zemin, 0, 0, cisim.width, zemin);
  // Yansıma derine indikçe söner; altındaki yol görünür kalır.
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "destination-in";
  const son = c.createLinearGradient(0, zemin, 0, zemin + 0.75 * k);
  son.addColorStop(0, "rgb(0 0 0 / .34)"); son.addColorStop(0.5, "rgb(0 0 0 / .09)"); son.addColorStop(1, "rgb(0 0 0 / 0)");
  c.fillStyle = son;
  c.save(); c.beginPath(); c.rect(0, zemin, cisim.width, cisim.height - zemin); c.clip();
  c.fillRect(0, zemin, cisim.width, cisim.height - zemin);
  c.restore();
  // Aracın yola düşen gölgesi.
  c.globalCompositeOperation = "destination-over";
  for (const [s, x0] of [[sekil(), 0], ...(onde ? [[onde.sekil, onde.x]] : [])]) {
    if (!s.teker) continue;
    const [sx, , sw] = s.renkKutu || s.kutu;
    c.setTransform(k * sw * 0.56, 0, 0, k * 0.13, (ox + x0 + sx + sw / 2) * k, zemin);
    const g = c.createRadialGradient(0, 0, 0.3, 0, 0, 1);
    g.addColorStop(0, "rgb(0 0 0 / .8)"); g.addColorStop(1, "rgb(0 0 0 / 0)");
    c.fillStyle = g;
    c.fillRect(-1, 0, 2, 1);
  }
  c.globalCompositeOperation = "source-over";
}

const kesit = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
function engelYap() {
  const W = akis.en, H = akis.boy, c = kesit.canvas;
  c.width = W; c.height = H;
  metreAyari(kesit, hm, (ox + GIZLI) * hm, (oy + alt) * hm, false);
  boya(kesit, sekil(), tumIsler());
  const dolu = new Uint8Array(W * H);
  const isle = (n) => {
    const v = kesit.getImageData(0, 0, W, H).data;
    for (let i = 0; i < dolu.length; i++) if (v[i * 4 + 3] > 127) dolu[i] = n;
  };
  isle(1);
  const onde = sekil().onde;
  if (onde) {
    c.width = W;
    metreAyari(kesit, hm, (ox + GIZLI) * hm, (oy + alt) * hm, false);
    kesit.translate(onde.x, 0);
    boya(kesit, onde.sekil, []);
    isle(3);
  }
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
  gecmis.push([akis.kay, x, y]);
  while (gecmis[0][0] < akis.kay - akis.en * 1.5) gecmis.shift();
  if (kip === 2) yuzeyOku(k, b);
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

// --- Yüzey okları: havanın şekle nerede bastırdığı, nereden emdiği ---
let yama = new Map(), yamaKabuk = null;
function yuzeyOku(k, b) {
  if (yamaKabuk !== k.kabuk) { yama = new Map(); yamaKabuk = k.kabuk; }
  const kare = 0.2 * hm, top = new Map();
  k.kabuk.forEach(([x, y, nx, ny], i) => {
    // Aynı karede şeklin iki yüzü varsa karışmasınlar diye yön de anahtara girer.
    const yon = Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? 0 : 1) : ny > 0 ? 2 : 3;
    const ad = `${Math.floor(x / kare)},${Math.floor(y / kare)},${yon}`;
    const t = top.get(ad) || top.set(ad, [0, 0, 0, 0, 0, 0]).get(ad);
    t[0] += x; t[1] += y; t[2] += nx; t[3] += ny; t[4]++;
    t[5] -= k.v[i * 4] * nx + k.v[i * 4 + 1] * ny;
  });
  for (const [ad, [x, y, nx, ny, n, f]] of top) {
    if (n < 3) continue;
    const l = Math.hypot(nx, ny) || 1, cp = (f / n) * (hm / b), e = yama.get(ad);
    yama.set(ad, [x / n, y / n, nx / l, ny / l, e ? e[4] + (cp - e[4]) * 0.12 : cp]);
  }
}
function yuzeyCiz(goster) {
  let iten = "", emen = "";
  if (goster) for (const [x, y, nx, ny, cp] of yama.values()) {
    const X = (x / hm - GIZLI) * pxm, Y = boy - (y / hm - alt) * pxm, l = Math.min(Math.abs(cp) * 0.24, 0.75) * pxm;
    if (l < 5) continue;
    const dis = [X + nx * (l + 3), Y - ny * (l + 3)], ic = [X + nx * 3, Y - ny * 3];
    const [bas, uc, s] = cp > 0 ? [dis, ic, 1] : [ic, dis, -1], u = Math.min(5, l * 0.5);
    const p = [nx * s * u, -ny * s * u];
    const d = `M${bas.map((q) => q.toFixed(1))}L${uc.map((q) => q.toFixed(1))}M${(uc[0] + p[0] - p[1] * 0.7).toFixed(1)},${(uc[1] + p[1] + p[0] * 0.7).toFixed(1)}L${uc.map((q) => q.toFixed(1))}L${(uc[0] + p[0] + p[1] * 0.7).toFixed(1)},${(uc[1] + p[1] - p[0] * 0.7).toFixed(1)}`;
    if (cp > 0) iten += d; else emen += d;
  }
  $("#iten").setAttribute("d", iten); $("#emen").setAttribute("d", emen);
}

// --- Kuvvetin son saniyelerdeki seyri ---
let gecmis = [], grafikUst = 1;
function grafikCiz() {
  const t = $("#grafik"), g = t.getContext("2d"), w = t.clientWidth, h = t.clientHeight;
  if (!w) return;
  if (t.width !== Math.round(w * dpr) || t.height !== Math.round(h * dpr)) { t.width = Math.round(w * dpr); t.height = Math.round(h * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const son = gecmis.filter((n) => n[0] > akis.en * 0.5);
  let ust = 0.5;
  for (const n of son) ust = Math.max(ust, Math.abs(n[1]), Math.abs(n[2]));
  grafikUst += (ust * 1.1 - grafikUst) * 0.15;
  g.fillStyle = "#3a4450";
  g.fillRect(0, h / 2, w, 1);
  g.lineWidth = 1.6; g.lineJoin = "round";
  for (const [i, renk] of [[2, "#ffe14a"], [1, "#ff4fb8"]]) {
    g.strokeStyle = renk;
    g.beginPath();
    son.forEach((n, j) => {
      const x = w - 4 - ((akis.kay - n[0]) / (akis.en * 1.5)) * (w - 8), y = h / 2 - (n[i] / grafikUst) * (h / 2 - 3);
      j ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.stroke();
    if (!son.length) continue;
    g.lineTo(w - 4, h / 2);
    g.lineTo(w - 4 - ((akis.kay - son[0][0]) / (akis.en * 1.5)) * (w - 8), h / 2);
    g.globalAlpha = 0.16; g.fillStyle = renk; g.fill(); g.globalAlpha = 1;
  }
}

let sonYazi = 0, sonDurum = "";
function yaz(t) {
  if (t - sonYazi < 100) return;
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
  else if (!tamam) d = dur ? "" : cev("Ölçülüyor…");
  else if (sekil().onde && bozulmadi()) {
    if (olcumler.araba) d = `${cev("Tek başına")}: ${sayi(birimKuvvet(olcumler.araba))} N`;
  } else if (!bozulmadi() && olcumler[ad] > 0) {
    const f = Math.round((v.x / olcumler[ad] - 1) * 100);
    const kat = (1 + f / 100).toLocaleString(yerel, { maximumFractionDigits: 1 }), y = Math.abs(f);
    if (y < 5) d = cev("İlk hâliyle aynı");
    else if (f >= 100) d = ing ? `About ${kat} times the original` : `İlk hâlinin yaklaşık ${kat} katı`;
    else d = ing ? `About ${y}% ${f > 0 ? "more" : "less"} than before` : `İlk hâlinden yaklaşık %${y} ${f > 0 ? "fazla" : "az"}`;
  }
  if (d !== sonDurum) $("#durum").textContent = sonDurum = d;
  const enCok = Math.max(...Object.values(olcumler), 0.01);
  for (const b of $("#sekiller").children) {
    const o = olcumler[b.dataset.ad];
    b.children[2].textContent = o === undefined ? "" : `${sayi(birimKuvvet(o))} N`;
    b.lastElementChild.style.setProperty("--pay", `${(100 * Math.max(0, o || 0)) / enCok}%`);
  }
  oklar(bosMu || erken ? null : yumusak);
  yuzeyCiz(kip === 2 && !bosMu && !erken);
  grafikCiz();
}

function oklar(v) {
  const x = (ox + 0) * pxm, y = boy - (oy + (sekil().yer ? 0.72 : 0)) * pxm;
  const uz = (k) => Math.sign(k) * Math.min(Math.abs(k) * 0.62, 2.1) * pxm * (hiz / 120) ** 2;
  const ok = (g, dx, dy) => {
    const l = Math.hypot(dx, dy);
    g.style.display = l < 16 ? "none" : "";
    if (l < 16) return;
    // Kuyruktan uca kalınlaşan ok; ince ucu saydam başlar.
    const bas = Math.min(26, l * 0.55), b = Math.min(5, l * 0.1), g1 = l - bas;
    g.firstElementChild.setAttribute("d", `M0 ${-b * 0.35}L${g1 + bas * 0.16} ${-b}L${g1} ${-bas * 0.52}L${l} 0L${g1} ${bas * 0.52}L${g1 + bas * 0.16} ${b}L0 ${b * 0.35}Z`);
    g.setAttribute("transform", `translate(${x} ${y}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`);
    const r = $(`#${g.id}Renk`);
    r.setAttribute("x2", l);
  };
  if (!v) { $("#okS").style.display = $("#okK").style.display = "none"; return; }
  const sx = uz(v.x), ky = Math.max(-(sekil().yer ? 0.66 : Math.min((boy - y) / pxm - 1, 1.4)) * pxm, Math.min(y - 70, 1.4 * pxm, uz(v.y)));
  ok($("#okS"), sx, 0);
  ok($("#okK"), 0, -ky);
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
    [GOKKUSAGI, [`${sayi(hiz * HIZ_UST)} ${cev("km/sa")}`, sayi((hiz * HIZ_UST) / 2), "0"]],
    [GOKKUSAGI, [`${sayi(hiz * HIZ_UST)} ${cev("km/sa")}`, sayi((hiz * HIZ_UST) / 2), "0"]],
    ["#6bd6ff,#1a5cdb,#06070a,#db2e1a,#ffb84d", [`+${sayi(CP[1] * pa)} Pa`, "0", sayi((sekil().emis || CP[0]) * pa)]],
    ["#338fff,#06070a,#ff4d33", [cev("Sola dönen"), "", cev("Sağa dönen")]],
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
  const kap = $("#sekiller"), secili = kap.querySelector("[aria-pressed=true]");
  kap.scrollLeft = secili.offsetLeft - kap.offsetLeft - (kap.clientWidth - secili.offsetWidth) / 2;
  if (ad === "bos") { silgi = false; sec($("#kalem"), 0); }
  ipucu(ad === "bos" ? cev("Bir şekil çiz") : "");
  ayarYaz(); yumusak = null; gecmis = [];
  if (Math.abs(pxm - olcekle()) > 0.01) yerlestir();
  sekliKoy();
}
function kucukResim(c, s) {
  const [x, y, w, h] = s.kutu, { width: W, height: H } = c.canvas, o = Math.min(W / w, H / h) * 0.96;
  c.setTransform(o, 0, 0, -o, W / 2 - (x + w / 2) * o, H / 2 + (y + h / 2) * o);
  if (!s.yol) {
    c.lineWidth = 0.13; c.lineCap = "round"; c.strokeStyle = "#e9edf2";
    c.stroke(new Path2D("M-.8-.3C-.5.7.1.6.2.1S.6-.5.8.4"));
    return;
  }
  const tek = (s) => {
    boya(c, s, [], true);
    for (const [tx, ty, r, celik] of s.teker || []) {
      c.save(); c.translate(tx, ty); c.scale(r, r);
      c.fillStyle = celik ? CELIK_RENK : JANT_RENK;
      c.fill(new Path2D(celik ? JANT_CELIK : JANT));
      c.restore();
    }
  };
  tek(s);
  if (s.onde) { c.translate(s.onde.x, 0); tek(s.onde.sekil); }
}
for (const [k, s] of Object.entries(SEKILLER)) {
  const b = document.createElement("button");
  if (s.onde) b.className = "genis";
  b.type = "button"; b.dataset.ad = k;
  b.innerHTML = `<canvas width="222" height="108" aria-hidden="true"></canvas><span>${cev(s.ad)}</span><small></small><i></i>`;
  kucukResim(b.firstChild.getContext("2d"), s);
  b.addEventListener("click", () => sekilSec(k));
  $("#sekiller").append(b);
}
function ayarYaz() {
  $("#hizO").textContent = `${hiz} ${cev("km/sa")}`;
  olcekYaz();
  $("#aciO").textContent = `${aci}°`.replace("-", "−");
}
$("#hiz").addEventListener("input", (e) => { hiz = +e.target.value; ayarYaz(); yenidenOlc(); });
$("#aci").addEventListener("input", (e) => { aci = +e.target.value; ayarYaz(); degisti(); });
function durdur(d) {
  dur = d;
  $("#dur").textContent = cev(d ? "Başlat" : "Durdur");
}
$("#dur").addEventListener("click", () => durdur(!dur));

// --- Paylaşma: şekil, çizimler ve ayarlar adresin # kısmında taşınır ---
// Çizimler santimetre cinsinden; ilk nokta tam, sonrakiler bir öncekine göre fark.
function adres() {
  const cizim = isler.map((is) => {
    let [px, py] = [0, 0];
    const n = is.nokta.filter((p, i, d) => !(i % 2) || i === d.length - 1).map(([x, y]) => {
      const [X, Y] = [Math.round(x * 100), Math.round(y * 100)], f = `${(X - px).toString(36)}.${(Y - py).toString(36)}`;
      [px, py] = [X, Y];
      return f;
    });
    return (is.sil ? "s" : is.dolu ? "d" : "c") + n.join("_");
  });
  const p = new URLSearchParams({ sekil: ad, hiz, aci, gorunum: kip });
  if (cizim.length) p.set("cizim", cizim.join("!"));
  return `${location.origin}${location.pathname}#${p}`;
}
function adresOku() {
  const p = new URLSearchParams(location.hash.slice(1)), k = p.get("sekil");
  if (!Object.hasOwn(SEKILLER, k)) return false;
  const oku = (id, v, d) => { const e = $(id); e.value = Number.isFinite(+v) && v !== null ? v : d; return +e.value; };
  hiz = oku("#hiz", p.get("hiz"), 120);
  sekilSec(k);
  if (!sekil().yer) aci = oku("#aci", p.get("aci"), aci);
  for (const c of (p.get("cizim") || "").split("!").slice(0, 200)) {
    let [x, y] = [0, 0];
    const nokta = c.slice(1).split("_").slice(0, 3000).map((n) => {
      const [dx, dy] = n.split(".").map((q) => parseInt(q, 36));
      x += dx; y += dy;
      return [x / 100, y / 100];
    });
    if ("sdc".includes(c[0]) && nokta.every((n) => n.every((q) => Math.abs(q) < 50))) isler.push({ sil: c[0] === "s", dolu: c[0] === "d", nokta });
  }
  if (isler.length) ipucu("");
  $("#kip").children[+p.get("gorunum")]?.click();
  ayarYaz(); degisti();
  return true;
}
let paylasSaat;
$("#paylas").addEventListener("click", async () => {
  const url = adres(), b = $("#paylas");
  let yazi = "Kopyalandı";
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: cev("Rüzgâr tüneli"), url }); return; }
    await navigator.clipboard.writeText(url);
  } catch (h) {
    if (h.name === "AbortError") return;
    history.replaceState(null, "", url);
    yazi = "Adres çubuğunda";
  }
  b.textContent = cev(yazi);
  clearTimeout(paylasSaat);
  paylasSaat = setTimeout(() => (b.textContent = cev("Paylaş")), 1800);
});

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
  akis.ciz(hava.width, hava.height, [GIZLI * hm, alt * hm, (en / pxm) * hm, (boy / pxm) * hm], kip, 1.3 * dpr, hm, [(ox + GIZLI) * hm, (oy + alt + (sekil().yer ? 1.1 : 0)) * hm], sekil().emis || CP[0]);
  for (const j of $("#jant").children) j.firstElementChild.setAttribute("transform", `rotate(${(((-akis.kay / hm / j.dataset.r) * 180) / Math.PI) % 360})`);
  yaz(t);
}
function ayarla(ms) {
  if (document.hidden) return;
  if (ms > 24) {
    if (adimHizi > 400) adimHizi *= 0.75;
    else if (butce > 40000) { butce *= 0.6; yerlestir(); }
    else if (dprUst > 1) { dprUst = 1; yerlestir(); }
  } else if (ms < 18.5) adimHizi = Math.min(adimHizi * 1.1, 1300);
}

try {
  akis = new Akis(hava);
  sekilSecIlk();
} catch (h) {
  console.error(h);
  $("#hata").textContent = cev("Tünel bu tarayıcıda çalışmıyor. Güncel bir Chrome, Firefox ya da Safari ile dene.");
  $("#hata").hidden = false;
  $("#masa").inert = true;
}
function sekilSecIlk() {
  en = tunel.clientWidth;
  yerlestir();
  if (!adresOku()) sekilSec("araba");
  addEventListener("hashchange", adresOku);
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
