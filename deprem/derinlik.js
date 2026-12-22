// Üç boyutlu görünüm: harita eğilip yaklaşır, seçilen depremin çevresi bir blok hâlinde yerinden ayrılıp yükselir,
// depremler bloğun içinde kendi derinliklerinde durur. Araziyi, kayayı ve küreleri sahne.js (WebGL2) çizer; yazılar ve
// seçilen depremin çizgisi üstteki tuvaldedir. WebGL2 yoksa ya da arazi inmezse her şey tuvale düz renklerle çizilir.
// Düzlem, haritayla aynı Mercator düzlemidir (x, y: konum()); z aynı birimde yukarı doğrudur.
import { enlemi, konum, sinifi, yaricap, yasi } from "./harita.js";
import { siklastir, yukseklik, yukseklikte } from "./arazi.js";
import { birimi, blokJeolojisi, jeolojiAl, tabanlar } from "./jeoloji.js";
import { uyduTuvali } from "./uydu.js";
import { Sahne, renge } from "./sahne.js";
import { pencereKm } from "./veri.js";

const KM = 111.195;
const EGIM = 1.12;          // açılıştaki eğim (radyan); 0 tam tepeden
const ACI = -0.5;
const EN_COK = 4000;        // aynı anda çizilen deprem
// Kataloglarda derinliği ölçülemeyen depreme çoğu zaman bu değerlerden biri yazılır.
export const VARSAYILAN = new Set([0, 2, 5, 7, 10, 33]);
const BEKLE = 6000;         // arazi bu sürede inmezse düz çizim açılır (ms)
const KATMAN = ["Tortul", "Üst kabuk", "Orta kabuk", "Alt kabuk", "Manto"];
const GORUNTU = { blok: 1024, cevre: 2048, genis: 1536 }; // katmanların uydu görüntüsünün kenarı (piksel)
const ORNEK = 1100;         // bir arazi katmanının kenarındaki en çok örnek
const GENIS = 900;          // uzak çevrenin yarı eni (km)
const VERI = [22.6, 32.1, 47.7, 45]; // yükseklik karolarının kapladığı yer: batı, güney, doğu, kuzey
const DERINLER = [20, 30, 40, 60, 80, 120, 180, 260];
const az = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Sıralı olmayan sayıların o oranındaki değeri
export function yuzdelik(l, o) {
    const s = [...l].sort((a, b) => a - b);
    return s[Math.floor((s.length - 1) * o)] || 0;
}

// Çokgeni bir doğrunun iç tarafında bırakır. ic(x, y): içeride pozitif, sınıra uzaklıkla doğrusal.
export function kirp(h, ic) {
    const s = [];
    const n = h.length;
    if (!n) return s;
    let ax = h[n - 2];
    let ay = h[n - 1];
    let a = ic(ax, ay);
    for (let i = 0; i < n; i += 2) {
        const bx = h[i];
        const by = h[i + 1];
        const b = ic(bx, by);
        if ((a >= 0) !== (b >= 0)) {
            const o = a / (a - b);
            s.push(ax + (bx - ax) * o, ay + (by - ay) * o);
        }
        if (b >= 0) s.push(bx, by);
        [ax, ay, a] = [bx, by, b];
    }
    return s;
}
const kareyeKirp = (h, r) => [(x) => x + r, (x) => r - x, (x, y) => y + r, (x, y) => r - y].reduce(kirp, h);

export class Derinlik {
    // olay: { secildi(deprem), uzerinde(deprem | null, x, y), kapandi() }
    constructor(tuval, sahneTuvali, harita, olay) {
        this.tuval = tuval;
        this.c = tuval.getContext("2d");
        this.harita = harita;
        this.olay = olay;
        this.acik = false;
        // sahneTuvali alttaki WebGL tuvalidir
        this.alt = sahneTuvali;
        try {
            const sahne = new Sahne(sahneTuvali, innerWidth < 760);
            if (sahne.gl) this.sahne = sahne;
        } catch (e) { console.warn("WebGL sahnesi kurulamadı", e); }
        sahneTuvali.addEventListener("webglcontextlost", () => { this.sahne = null; this.arazi = null; this.ciz(); });
        new ResizeObserver(() => { if (this.acik) this.ciz(); }).observe(tuval);
        this.isaretci();
    }

    // odak: { x, y, lat, mag, der ... }. dizi: ana depremin görünen artçıları, yoksa boş. gecmis: soluk çizilen eski depremler.
    ac(odak, dizi, pay) {
        this.odak = odak;
        this.pay = pay;
        this.birim = 1 / (KM * Math.cos(odak.lat * Math.PI / 180)); // 1 km'nin düzlemdeki boyu
        const uzak = dizi.map((d) => Math.max(Math.abs(d.x - odak.x), Math.abs(d.y - odak.y)) / this.birim);
        this.en = dizi.length >= 20
            ? Math.min(260, Math.max(40, 2.2 * yuzdelik(uzak, 0.9)))
            : Math.min(120, Math.max(40, 1.3 * pencereKm(odak.mag)));
        const cevir = (h) => { const l = new Array(h.length); for (let i = 0; i < h.length; i += 2) [l[i], l[i + 1]] = [h[i] - odak.x, h[i + 1] - odak.y]; return l; };
        const duz = this.harita.duzlem;
        this.duz = Object.fromEntries(Object.entries(duz).map(([k, l]) => [k, l.map(cevir)]));
        const r = (this.en / 2) * this.birim;
        this.r = r;
        this.blok = Object.fromEntries(Object.entries(this.duz).map(([k, l]) => [k, l.map((h) => kareyeKirp(h, r)).filter((h) => h.length > 5)]));
        this.acilar = { aci: ACI, egim: EGIM };
        this.yakin = 1;
        this.surum = {};
        const is = (this.yukleme = {});
        const ilk = !this.acik;
        if (ilk) this.p = 0;
        this.acik = true;
        this.hazir = false;
        this.tuval.hidden = false;
        // Arazi inene kadar harita (ya da bir önceki blok) durur.
        const basla = (arazi) => {
            if (this.yukleme !== is || this.hazir || !this.acik) return;
            this.arazi = arazi;
            this.hazir = true;
            this.alt.hidden = !arazi;
            if (!ilk) this.p = 0.4; // Zaten açıksa yeni blok yerinden yükselir.
            this.gecis(1);
            this.olay.acildi?.();
        };
        if (!this.sahne) { basla(null); return; }
        setTimeout(() => basla(null), BEKLE);
        this.araziYukle(is).then(basla, (e) => { console.warn("Arazi yüklenemedi", e); basla(null); });
    }

    // Üç katman: blok, yakın çevre ve ülkenin geri kalanı
    async araziYukle(is) {
        const { odak, birim, en } = this;
        const yarim = en / 2;
        const icYari = Math.max(110, 1.6 * en);
        const [b, g] = [konum({ lon: VERI[0], lat: VERI[1] }), konum({ lon: VERI[2], lat: VERI[3] })];
        const sinir = [b.x, g.y, g.x, b.y].map((v, i) => (v - [odak.x, odak.y][i % 2]) / birim);
        const kis = (y) => [Math.max(-y, sinir[0]), Math.max(-y, sinir[1]), Math.min(y, sinir[2]), Math.min(y, sinir[3])];
        const alanlar = { blok: kis(yarim), cevre: kis(icYari), genis: kis(GENIS) };
        const jeoloji = jeolojiAl();
        const l = await Promise.all(Object.entries(alanlar).map(async ([ad, k]) => {
            const d = [odak.x + k[0] * birim, odak.y + k[1] * birim, odak.x + k[2] * birim, odak.y + k[3] * birim];
            const [a, g] = await Promise.all([yukseklik(...d, ORNEK), uyduTuvali(...d, GORUNTU[ad])]);
            return [ad, siklastir(a, Math.min(4, Math.floor(ORNEK / Math.max(a.w, a.h)))), k, g];
        }));
        const jeo = await jeoloji;
        if (this.yukleme !== is || !this.sahne) return null;
        this.sahne.jeolojiYukle(blokJeolojisi(jeo, odak.x, odak.y, this.r, enlemi));
        const blok = l[0][1].v;
        let [enAz, enCok] = [Infinity, 0];
        for (const v of blok) { enAz = Math.min(enAz, Math.max(0, v)); enCok = Math.max(enCok, v); }
        this.alanlar = alanlar;
        this.fayCizgi = this.harita.gorunenFay;
        for (const [ad, a, k, g] of l) this.sahne.alanYukle(ad, a, g, this.cizgiler(ad), odak, birim, k);
        const h0 = Math.max(0, yukseklikte(l[0][1], odak.x, odak.y));
        const kat = Math.min(2.6, Math.max(1.2, (0.06 * en) / Math.max(0.3, enCok - enAz)));
        return { icYari, kat, h0, jeo, yuzey: birimi(jeo, odak.x, odak.y)[2], cukurluk: (h0 - enAz) * kat, tepe: (enCok - h0) * kat, yer: (x, y) => (Math.max(0, yukseklikte(l[0][1], x, y)) - h0) * kat };
    }

    // Bir katmanın sınır ve fay çizgileri. Kıyı çizilmez: denizi yükseklik verisi zaten gösterir.
    cizgiler(ad) {
        const k = this.alanlar[ad];
        const t = document.createElement("canvas");
        const olcek = 2048 / Math.max(k[2] - k[0], k[3] - k[1]);
        t.width = Math.round((k[2] - k[0]) * olcek);
        t.height = Math.round((k[3] - k[1]) * olcek);
        const c = t.getContext("2d");
        c.fillStyle = "#000";
        c.fillRect(0, 0, t.width, t.height);
        c.globalCompositeOperation = "lighter";
        c.lineJoin = c.lineCap = "round";
        const m = olcek / this.birim;
        c.setTransform(m, 0, 0, m, -(k[0] * olcek + this.odak.x * m), -(k[1] * olcek + this.odak.y * m));
        // Çizgi kalınlıkları katmanın ekrandaki boyuna göre
        const px = { blok: 3.2, cevre: 2.6, genis: 1.6 }[ad] / m;
        const cizgi = (h) => { for (let i = 0; i < h.length; i += 2) c[i ? "lineTo" : "moveTo"](h[i], h[i + 1]); };
        c.strokeStyle = "#f00";
        for (const [yol, en] of [[this.harita.ilSinir, 1], [this.harita.ulkeSinir, 2]]) { c.lineWidth = px * en; c.stroke(yol); }
        c.beginPath();
        for (const f of this.harita.gorunenFay || []) cizgi(f.p);
        c.strokeStyle = "#00f";
        c.lineWidth = px * 1.7;
        c.stroke();
        return t;
    }

    // Odaktan yayılan dalga: hızlı P ve arkasından gelen S
    sars() {
        if (az() || !this.arazi) return;
        const is = (this.sarsinti = {});
        const t0 = performance.now();
        const adim = () => {
            if (this.sarsinti !== is || !this.acik) return;
            const f = (performance.now() - t0) / 2600;
            this.dalga = f < 1 ? Math.max(0.001, f) : 0;
            this.sahne.hizOlc(performance.now());
            this.cizim();
            if (f < 1) requestAnimationFrame(adim);
        };
        adim();
    }

    kapat(hemen = false) {
        if (!this.acik) return;
        const bitir = () => {
            this.acik = false;
            this.tuval.hidden = true;
            this.alt.hidden = true;
            this.olay.kapandi();
        };
        this.yukleme = null;
        this.sarsinti = null;
        this.dalga = 0;
        if (hemen || !this.hazir) { this.surum = {}; this.p = 0; bitir(); } else this.gecis(0, bitir);
    }

    gecis(hedef, sonra) {
        const is = (this.surum = {});
        const bas = this.p || 0;
        const t0 = performance.now();
        const sure = az() ? 1 : hedef ? 1700 : 800;
        const adim = () => {
            if (this.surum !== is) return;
            const f = Math.min(1, (performance.now() - t0) / sure);
            this.p = bas + (hedef - bas) * f;
            if (this.arazi) this.sahne.hizOlc(performance.now());
            this.cizim();
            if (f < 1) requestAnimationFrame(adim);
            else if (sonra) sonra();
            else if (hedef) this.sars();
        };
        adim();
    }

    // depremler ve gecmis büyükten küçüğe sıralıdır. Döner: { n, disarida, kat, derin, en }
    ayarla(depremler, gecmis, { an, renkli, secili }) {
        const { odak, r } = this;
        const icinde = (d) => d.t <= an && Math.abs(d.x - odak.x) <= r && Math.abs(d.y - odak.y) <= r && Number.isFinite(d.der);
        const l = depremler.filter(icinde);
        const var_ = new Set(l);
        const eski = gecmis.filter((d) => icinde(d) && !var_.has(d));
        // Tek bir çok derin deprem ölçeği bozmasın; seçilen deprem her zaman sığar.
        // Griler ölçeği belirlemez: elli kilometredeki eski bir deprem sığ olanları yüzeye sıkıştırmasın.
        const der = l.map((d) => d.der);
        const enDerin = Math.max(odak.der, secili?.der || 0, yuzdelik(der, der.length > 100 ? 0.99 : 1));
        this.derin = DERINLER.find((x) => x >= enDerin) || Math.ceil(enDerin / 50) * 50;
        // Geniş blokta derinlik ince bir çizgiye dönmesin diye büyütülür.
        this.kat = Math.max(1, (0.4 * this.en) / this.derin);
        this.l = l.filter((d) => d.der <= this.derin).slice(0, EN_COK);
        this.eski = eski.filter((d) => d.der <= this.derin).slice(0, EN_COK);
        const yeni = secili !== this.secili && this.p === 1;
        Object.assign(this, { an, renkli, secili });
        if (this.arazi && this.hazir && this.fayCizgi !== this.harita.gorunenFay) {
            this.fayCizgi = this.harita.gorunenFay;
            for (const ad of Object.keys(this.alanlar)) this.sahne.cizgiYukle(ad, this.cizgiler(ad));
        }
        this.ciz();
        if (yeni && this.hazir) this.sars();
        return { arazi: this.hazir ? this.arazi : null, n: l.length, disarida: l.filter((d) => d.der > this.derin).length + eski.filter((d) => d.der > this.derin).length, eski: this.eski.length, kat: this.kat, en: this.en };
    }

    yakinlas(k) {
        this.yakin = Math.min(5, Math.max(0.5, this.yakin * k));
        this.ciz();
    }

    dondur(aci, egim) {
        this.acilar.aci += aci;
        this.acilar.egim = Math.min(1.4, Math.max(0.35, this.acilar.egim + egim));
        this.ciz();
    }

    ortala() {
        this.acilar = { aci: ACI, egim: EGIM };
        this.yakin = 1;
        this.ciz();
    }

    ciz() {
        if (this.bekliyor || !this.acik) return;
        this.bekliyor = requestAnimationFrame(() => { this.bekliyor = 0; if (this.acik) this.cizim(); });
    }

    // Bu karenin kamerası. e: haritanın eğilmesi, k: bloğun yükselmesi (0-1); blok harita eğildikten sonra ayrılır.
    kamera() {
        const w = this.tuval.clientWidth;
        const h = this.tuval.clientHeight;
        const yumusak = (f) => { const x = Math.min(1, Math.max(0, f)); return x * x * (3 - 2 * x); };
        const e = yumusak(this.p / 0.65);
        const k = yumusak((this.p - 0.4) / 0.6);
        const egim = this.acilar.egim * e;
        const aci = this.acilar.aci * e;
        const D = this.derin * this.kat * this.birim;
        const { sol, sag, ust, alt } = this.pay;
        const g = w - sol - sag;
        const v = h - ust - alt;
        // Arazili sahnede yer yüzü kapak gibi ayrı kalkar, altındaki kesit açıkta kalır.
        const bosluk = this.arazi ? 0.26 * this.en * this.birim : 0;
        const [kaldir, yer] = this.arazi ? [1.1, 0.5] : [1.3, 0.65];
        const tamBoy = 2 * this.r * 1.3 * Math.cos(this.acilar.egim) + (D * kaldir + bosluk) * (this.arazi ? 1.12 : 0.96) * Math.sin(this.acilar.egim);
        const hedef = Math.min(g / (2 * this.r * 1.3), v / tamBoy) * this.yakin;
        const s = this.harita.k * (hedef / this.harita.k) ** e;
        const [a, b] = this.harita.ekran(this.odak.lon, this.odak.lat);
        return {
            w, h, e, k, s, D,
            L: D * kaldir * k,                                // blok yüzeyinin haritadan yüksekliği
            bosluk: bosluk * k,                               // yer yüzünün bloktan ayrıklığı
            z0: this.arazi ? (D * kaldir + bosluk) * yer * k : D * yer * k, // ekranda ortalanan yükseklik
            F: 2.2 * Math.max(w, h),
            cx: a + (sol + g / 2 - a) * e, cy: b + (ust + v / 2 - b) * e,
            sa: Math.sin(aci), ca: Math.cos(aci), se: Math.sin(egim), ce: Math.cos(egim)
        };
    }

    cizim() {
        const K = this.kamera();
        if (!K.w || !this.l || !this.hazir) return;
        const { c } = this;
        const { sa, ca, se, ce, F, s, cx, cy, z0 } = K;
        const renk = this.harita.duz;
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const [pw, ph] = [Math.round(K.w * dpr), Math.round(K.h * dpr)];
        if (this.tuval.width !== pw || this.tuval.height !== ph) Object.assign(this.tuval, { width: pw, height: ph });
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.lineJoin = "round";
        // Ekrandaki yer ve o noktadaki perspektif büyütmesi
        const at = (x, y, z) => {
            const dy = x * sa + y * ca;
            const q = F / (F - (dy * se + (z - z0) * ce) * s);
            return [cx + (x * ca - y * sa) * s * q, cy + (dy * ce - (z - z0) * se) * s * q, q];
        };
        const cizgi = (h, z, kapali) => {
            for (let i = 0; i < h.length; i += 2) {
                const [a, b] = at(h[i], h[i + 1], z);
                c[i ? "lineTo" : "moveTo"](a, b);
            }
            if (kapali) c.closePath();
        };
        // Kameranın arkasına düşen kısımlar çizilmez.
        const sinir = se > 0.01 ? ((0.8 * F) / s + z0 * ce) / se : Infinity;
        const on = (x, y) => sinir - (x * sa + y * ca);
        const yuzey = (l, z, blokta) => {
            c.beginPath();
            for (const h of l) cizgi(blokta || sinir === Infinity ? h : kirp(h, on), z, true);
        };
        const boya = (dolgu, cerceve, en) => {
            if (dolgu) { c.fillStyle = dolgu; c.fill(); }
            if (cerceve) { c.strokeStyle = cerceve; c.lineWidth = en; c.stroke(); }
        };
        const katman = (d, z, blokta) => {
            yuzey(d.ulke, z, blokta); boya(renk.komsu, renk.sinir, 1);
            yuzey(d.il, z, blokta); boya(renk.kara, renk.il, 1);
            yuzey(d.gol, z, blokta); boya(renk.deniz);
        };

        if (this.arazi) { this.arazili(K, at); return; }

        // Harita
        c.globalAlpha = 1;
        c.fillStyle = renk.deniz;
        c.fillRect(0, 0, K.w, K.h);
        katman(this.duz, 0, false);
        this.fayCiz(at, on, 0);
        // Bloğun ve derinlik yazılarının arkasına ad yazılmaz.
        const kose = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [K.L, K.L - K.D].map((z) => at(i * this.r, j * this.r, z))));
        const uc = (i, f) => f(...kose.map((n) => n[i]));
        const kutu = K.k > 0.001 ? [uc(0, Math.min) - 60, uc(1, Math.min), uc(0, Math.max), uc(1, Math.max)] : null;
        this.adlar(at, K, (u, a, b, g) => !kutu || a + g < kutu[0] || a - g > kutu[2] || b < kutu[1] || b > kutu[3], 0);
        if (K.k < 0.001) {
            for (const d of this.l) this.kure(d, at, 0, K, renk);
            return;
        }

        const { r } = this;
        const kare = [-r, -r, r, -r, r, r, -r, r];
        const ust = K.L;
        const alt = K.L - K.D;
        // Bloğun yerinde kalan boşluk ve onu bloğa bağlayan çizgiler
        c.beginPath();
        cizgi(kare, 0, true);
        c.globalAlpha = 0.7 * K.k;
        boya("#04090b");
        c.globalAlpha = 1;
        if (alt > 0) {
            c.beginPath();
            for (let i = 0; i < 8; i += 2) { const [a, b] = at(kare[i], kare[i + 1], 0); const [m, n] = at(kare[i], kare[i + 1], alt); c.moveTo(a, b); c.lineTo(m, n); }
            c.setLineDash([4, 5]);
            boya(null, renk.vurguCizgi, 1.2);
            c.setLineDash([]);
        }
        // Yan duvarlar: arkadakiler depremlerden önce, öndekiler sonra çizilir.
        const duvar = [0, 1, 2, 3].map((i) => {
            const [x0, y0, x1, y1] = [kare[2 * i], kare[2 * i + 1], kare[(2 * i + 2) % 8], kare[(2 * i + 3) % 8]];
            return { x0, y0, x1, y1, onde: ((x0 + x1) * sa + (y0 + y1) * ca) * se > 0 };
        });
        const duvarCiz = (d, saydam) => {
            c.beginPath();
            for (const [i, [x, y, z]] of [[d.x0, d.y0, ust], [d.x1, d.y1, ust], [d.x1, d.y1, alt], [d.x0, d.y0, alt]].entries()) {
                const [a, b] = at(x, y, z);
                c[i ? "lineTo" : "moveTo"](a, b);
            }
            c.closePath();
            // Yer derinleştikçe koyulaşır.
            const [, y0] = at((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, ust);
            const [, y1] = at((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, alt);
            const g = c.createLinearGradient(0, y0, 0, y1);
            g.addColorStop(0, renk.yer1);
            g.addColorStop(1, renk.yer2);
            c.globalAlpha = saydam;
            boya(g);
            c.globalAlpha = 1;
            boya(null, renk.kiyi, 1);
        };
        c.beginPath();
        cizgi(kare, alt, true);
        boya(renk.yer2);
        const arka = duvar.filter((d) => !d.onde);
        for (const d of arka) duvarCiz(d, 1);
        // Derinlik çizgileri arka duvarlarda, yazıları dış kenarda
        const adim = this.derin / (this.derin % 3 ? 4 : 3);
        c.font = `13px ${this.harita.font}`;
        c.textBaseline = "middle";
        const yazilar = [];
        for (let km = adim; km <= this.derin + 0.01; km += adim) {
            const z = ust - km * this.kat * this.birim;
            c.beginPath();
            for (const d of arka) {
                const [a, b] = at(d.x0, d.y0, z);
                const [m, n] = at(d.x1, d.y1, z);
                c.moveTo(a, b);
                c.lineTo(m, n);
            }
            boya(null, renk.sinir, 1);
            const uc = duvar.flatMap((d) => [at(d.x0, d.y0, z)]).reduce((x, y) => (y[0] < x[0] ? y : x));
            yazilar.push([`${Math.round(km)} km`, uc[0] - 7, uc[1]]);
        }

        // Eski depremler gri, seçili dönemdekiler renkli; uzaktakiler önce
        const sirala = (l, eski) => l.map((d) => { const [a, b, q] = at(d.x - this.odak.x, d.y - this.odak.y, ust - d.der * this.kat * this.birim); return { d, a, b, q, eski }; });
        const hepsi = [...sirala(this.eski, true), ...sirala(this.l, false)].sort((x, y) => x.q - y.q);
        this.noktalar = [];
        for (const n of hepsi) this.kureCiz(n, renk);
        for (const d of duvar.filter((x) => x.onde)) duvarCiz(d, 0.12);

        // Yüzey yarı saydamdır, altındaki depremler görünür.
        c.globalAlpha = 1 - 0.5 * K.k;
        yuzey([kare], ust, true); boya(renk.deniz);
        katman(this.blok, ust, true);
        c.globalAlpha = 1;
        c.save();
        yuzey([kare], ust, true);
        c.clip();
        this.fayCiz(at, null, ust);
        c.restore();
        yuzey([kare], ust, true); boya(null, renk.vurguCizgi, 2.2);
        this.adlar(at, K, (u) => Math.abs(u.x) < r * 0.95 && Math.abs(u.y) < r * 0.95, ust);
        c.textAlign = "right";
        for (const [m, a, b] of yazilar) this.yaz(m, a, b, renk);

        // Seçilen deprem: odağı, merkez üssü ve aradaki uzaklık her şeyin üstünde
        const o = this.secili;
        if (!o || !Number.isFinite(o.der) || Math.abs(o.x - this.odak.x) > r || Math.abs(o.y - this.odak.y) > r) return;
        const [ux, uy] = at(o.x - this.odak.x, o.y - this.odak.y, ust);
        const [ax, ay, q] = at(o.x - this.odak.x, o.y - this.odak.y, ust - o.der * this.kat * this.birim);
        c.globalAlpha = K.k;
        c.beginPath();
        c.moveTo(ux, uy);
        c.lineTo(ax, ay);
        boya(null, renk.ink, 2);
        c.beginPath();
        c.ellipse(ux, uy, 9 * q, 9 * q * Math.max(0.25, ce), 0, 0, 7);
        boya(null, renk.ink, 2);
        c.beginPath();
        c.ellipse(ux, uy, 2.5, 2.5 * Math.max(0.4, ce), 0, 0, 7);
        boya(renk.ink);
        this.kureCiz({ d: o, a: ax, b: ay, q, eski: false }, renk, true);
        c.textAlign = "left";
        c.font = `700 16px ${this.harita.font}`;
        this.yaz(`${o.der.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} km`, ax + yaricap(o.mag) * 0.8 * q + 9, ay, renk, renk.ink);
        c.globalAlpha = 1;
    }

    // Sahneyi ve üstündeki yazıları çizer. Sahnenin birimi km'dir.
    arazili(K, at) {
        const { c, birim, arazi, odak, r } = this;
        const renk = this.harita.renk;
        const ust = K.L + K.bosluk;
        const yarim = this.en / 2;
        const duvar = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        const arka = [0, 1, 2, 3].filter((i) => duvar[i][0] * K.sa + duvar[i][1] * K.ca <= 0);
        const adim = this.derin / (this.derin % 3 ? 4 : 3);
        const buyuk = 0.72 * (this.l.length > 1500 ? 0.65 : 1);
        this.noktalar = [];
        const kureler = [];
        const ekle = (d, eski) => {
            const [x, y, z] = [d.x - odak.x, d.y - odak.y, K.k < 0.001 ? 0 : K.L - d.der * this.kat * birim];
            const sec = d === this.secili;
            const cap = Math.max(1.8, yaricap(d.mag) * (eski ? 0.4 : buyuk)) + (sec ? 2 : 0);
            const [a, b, q] = at(x, y, z);
            this.noktalar.push({ d, a, b, r: cap * q });
            kureler.push(x / birim, y / birim, z / birim, cap, ...renge(this.ton(d, eski)), sec ? 1 : 0);
        };
        for (const d of this.eski) if (d !== this.secili) ekle(d, true);
        for (const d of this.l) if (d !== this.secili) ekle(d, false);
        const o = this.secili;
        const icinde = o && Number.isFinite(o.der) && Math.abs(o.x - odak.x) <= r && Math.abs(o.y - odak.y) <= r;
        if (icinde) ekle(o, false);
        const S = K.s * birim;
        this.alt.style.opacity = Math.min(1, this.p / 0.15);
        this.alt.style.background = renk.sis;
        this.sahne.ciz({ ...K, s: S, z0: K.z0 / birim }, {
            yari: yarim, icYari: arazi.icYari, D: K.D / birim, zBlok: K.L / birim, zUst: ust / birim,
            kalin: arazi.cukurluk + 0.035 * this.en, enAlcak: arazi.cukurluk, cukur: 0.1 * this.en,
            derKat: this.kat, kat: arazi.kat, h0: arazi.h0, cizgi: adim * this.kat,
            sis: renge(renk.sis), ufuk: (2.1 * Math.max(K.w, K.h)) / S, gece: document.documentElement.dataset.theme === "dark" ? 1 : 0,
            konum: [odak.lon, odak.lat, birim],
            odak: icinde ? [(o.x - odak.x) / birim, (o.y - odak.y) / birim, -o.der * this.kat] : [0, 0, 0],
            dalga: icinde ? (this.dalga || 0) * yarim * 2.6 : 0,
            kureler: new Float32Array(kureler), secili: icinde, arka
        });

        // Yazılar arazinin üstünde her iki temada da açık renktir.
        c.clearRect(0, 0, K.w, K.h);
        const ink = "#fff";
        c.globalAlpha = Math.min(1, this.p / 0.15);
        const kose = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [ust, K.L - K.D].map((z) => at(i * r, j * r, z))));
        const uc = (i, f) => f(...kose.map((n) => n[i]));
        const kutu = K.k > 0.001 ? [uc(0, Math.min) - 60, uc(1, Math.min) - 10, uc(0, Math.max), uc(1, Math.max)] : null;
        this.adlar(at, K, (u, a, b, g) => !kutu || a + g < kutu[0] || a - g > kutu[2] || b < kutu[1] || b > kutu[3], 0, ink);
        if (K.k < 0.001) return;
        c.globalAlpha = K.k;
        this.adlar(at, K, (u) => Math.abs(u.x) < r * 0.95 && Math.abs(u.y) < r * 0.95, ust, ink);
        c.textAlign = "right";
        c.textBaseline = "middle";
        c.font = `600 13px ${this.harita.font}`;
        for (let km = adim; km <= this.derin + 0.01; km += adim) {
            const u = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => at(x, y, K.L - km * this.kat * birim)).reduce((x, y) => (y[0] < x[0] ? y : x));
            this.yaz(`${Math.round(km)} km`, u[0] - 7, u[1], renk, ink);
        }
        // Kabuk katmanlarının adları bloğun sağ köşesinde, o köşedeki derinliklerinde
        const sag = [[-r, -r], [r, -r], [r, r], [-r, r]].reduce((m, n) => (at(...n, K.L)[0] > at(...m, K.L)[0] ? n : m));
        const sinir = [0, ...tabanlar(arazi.jeo, odak.x + sag[0], enlemi(odak.y + sag[1])), Infinity];
        c.textAlign = "left";
        let son = -Infinity;
        KATMAN.forEach((ad, i) => {
            const [a, b] = [sinir[i], Math.min(this.derin, sinir[i + 1])];
            if (b - a < 0.04 * this.derin) return;
            const u = at(...sag, K.L - ((a + b) / 2) * this.kat * birim);
            const g = c.measureText(ad).width;
            if (u[1] - son < 16) return;
            son = u[1];
            // Sağda yer yoksa yazı bloğun içine döner
            const ic = u[0] + g + 10 > K.w - (this.pay.sagKutu || 0);
            c.textAlign = ic ? "right" : "left";
            this.yaz(ad, u[0] + (ic ? -8 : 8), u[1], renk, ink);
        });
        if (!icinde) { c.globalAlpha = 1; return; }
        // Odaktan yer yüzüne çıkan çizgi ve merkez üssü
        const [x, y] = [o.x - odak.x, o.y - odak.y];
        const [ux, uy, uq] = at(x, y, ust + arazi.yer(o.x, o.y) * birim);
        const [ax, ay, q] = at(x, y, K.L - o.der * this.kat * birim);
        const cap = (yaricap(o.mag) * buyuk + 2) * q;
        for (const [en, boya] of [[4.5, "rgb(0 0 0/.45)"], [2, ink]]) {
            c.lineWidth = en;
            c.strokeStyle = boya;
            c.beginPath();
            c.moveTo(ux, uy);
            if (ay - cap > uy) c.lineTo(ax, ay - cap);
            c.stroke();
            c.beginPath();
            c.ellipse(ux, uy, 9 * uq, 9 * uq * Math.max(0.25, K.ce), 0, 0, 7);
            c.stroke();
        }
        c.textAlign = "left";
        c.font = `700 17px ${this.harita.font}`;
        this.yaz(`${o.der.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} km`, ax + cap + 9, ay, renk, ink);
        c.globalAlpha = 1;
    }

    ton(d, eski) {
        const renk = this.harita.duz;
        return eski ? renk.sonuk : this.renkli ? [renk.yeni, renk.orta, renk.eski, renk.sonuk][yasi(d.t, this.an)] : renk[`b${sinifi(d.mag)}`];
    }

    yaz(m, a, b, renk, dolgu = renk.yazi) {
        const { c } = this;
        c.lineWidth = 3.5;
        c.lineJoin = "round";
        c.strokeStyle = dolgu === "#fff" ? "rgb(10 18 20/.78)" : renk.kara;
        c.strokeText(m, a, b);
        c.fillStyle = dolgu;
        c.fillText(m, a, b);
    }

    // Açılışta, blok ayrılmadan önce depremler haritadaki gibi yüzeydedir.
    kure(d, at, z, K, renk) {
        const [a, b, q] = at(d.x - this.odak.x, d.y - this.odak.y, z);
        this.kureCiz({ d, a, b, q, eski: false }, renk);
    }

    kureCiz({ d, a, b, q, eski }, renk, secili = false) {
        const { c } = this;
        const r = Math.max(1.6, yaricap(d.mag) * (eski ? 0.4 : this.l.length > 1500 ? 0.5 : 0.8) * q) + (secili ? 1 : 0);
        this.noktalar?.push({ d, a, b, r });
        const ton = this.ton(d, eski);
        c.beginPath();
        c.arc(a, b, r, 0, 7);
        c.globalAlpha = eski ? 0.5 : 1;
        c.fillStyle = ton;
        c.fill();
        // Küre etkisi: ışık sol üstten
        if (r > 3.5) {
            const g = c.createRadialGradient(a - r * 0.35, b - r * 0.4, r * 0.05, a, b, r);
            g.addColorStop(0, "rgb(255 255 255/.55)");
            g.addColorStop(0.45, "rgb(255 255 255/0)");
            g.addColorStop(1, "rgb(0 0 0/.42)");
            c.fillStyle = g;
            c.fill();
        }
        if (secili) {
            c.beginPath();
            c.arc(a, b, r + 4, 0, 7);
            c.lineWidth = 2.5;
            c.strokeStyle = renk.ink;
            c.stroke();
        }
        c.globalAlpha = 1;
    }

    fayCiz(at, on, z) {
        const { c } = this;
        const { gorunenFay, duz: renk } = this.harita;
        if (!gorunenFay?.length) return;
        const { x, y } = this.odak;
        c.beginPath();
        for (const f of gorunenFay) {
            let kalem = false;
            for (let i = 0; i < f.p.length; i += 2) {
                const [u, v] = [f.p[i] - x, f.p[i + 1] - y];
                if (on && on(u, v) < 0) { kalem = false; continue; }
                const [a, b] = at(u, v, z);
                c[kalem ? "lineTo" : "moveTo"](a, b);
                kalem = true;
            }
        }
        c.lineWidth = 2;
        c.strokeStyle = renk.fay;
        c.stroke();
    }

    // İl adları; yalnızca ekranda duran ve birbirine binmeyenler
    adlar(at, K, uygun, z, dolgu) {
        const { c } = this;
        const renk = this.harita.duz;
        const dolu = [];
        c.font = `600 13px ${this.harita.font}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        for (const u of this.harita.iller) {
            const y = { x: u.nx - this.odak.x, y: u.ny - this.odak.y };
            const [a, b, q] = at(y.x, y.y, z);
            const g = c.measureText(u.ad).width / 2 + 4;
            if (!uygun(y, a, b, g)) continue;
            if (q <= 0 || q > 4 || a < g || b < 12 || a > K.w - g || b > K.h - 12) continue;
            if (dolu.some((o) => Math.abs(o[0] - a) < o[2] + g && Math.abs(o[1] - b) < 16)) continue;
            dolu.push([a, b, g]);
            this.yaz(u.ad, a, b, renk, dolgu);
        }
    }

    bul(a, b, pay) {
        let en = null;
        let enD = Infinity;
        for (const n of this.noktalar || []) {
            const m = Math.hypot(n.a - a, n.b - b);
            if (m <= n.r + pay && m <= enD) { en = n.d; enD = m; }
        }
        return en;
    }

    isaretci() {
        const t = this.tuval;
        const parmak = new Map();
        let gezdi = 0;
        let aralik = 0;
        const yer = (e) => { const r = t.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        t.addEventListener("pointerdown", (e) => {
            t.setPointerCapture(e.pointerId);
            parmak.set(e.pointerId, yer(e));
            if (parmak.size === 1) gezdi = 0;
            aralik = 0;
            this.olay.uzerinde(null);
        });
        t.addEventListener("pointermove", (e) => {
            const [a, b] = yer(e);
            const o = parmak.get(e.pointerId);
            if (!o) {
                const d = this.bul(a, b, 3);
                t.style.cursor = d ? "pointer" : "grab";
                this.olay.uzerinde(d, a, b);
                return;
            }
            parmak.set(e.pointerId, [a, b]);
            gezdi += Math.hypot(a - o[0], b - o[1]);
            if (gezdi < 5) return;
            if (parmak.size === 1) { this.dondur((a - o[0]) * -0.007, (b - o[1]) * -0.006); return; }
            const [m, n] = [...parmak.values()];
            const u = Math.hypot(m[0] - n[0], m[1] - n[1]);
            if (aralik && u) this.yakinlas(u / aralik);
            aralik = u;
        });
        t.addEventListener("pointerleave", () => this.olay.uzerinde(null));
        t.addEventListener("pointerup", (e) => {
            parmak.delete(e.pointerId);
            aralik = 0;
            if (gezdi >= 5 || parmak.size) return;
            const d = this.bul(...yer(e), e.pointerType === "touch" ? 12 : 4);
            if (d) this.olay.secildi(d);
        });
        t.addEventListener("pointercancel", (e) => parmak.delete(e.pointerId));
        t.addEventListener("wheel", (e) => {
            e.preventDefault();
            this.yakinlas(Math.exp(-Math.max(-100, Math.min(100, e.deltaY)) * 0.003));
        }, { passive: false });
        t.addEventListener("keydown", (e) => {
            const y = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
            if (!y) return;
            e.preventDefault();
            this.dondur(...y);
        });
    }
}
