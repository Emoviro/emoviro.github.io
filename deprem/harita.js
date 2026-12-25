// Türkiye ve çevresi: karo sunucusu kullanmayan, tuvale çizilen harita.
import { ROMA } from "./sarsinti.js";
import { uyduCiz } from "./uydu.js";
import { kabartmaCiz } from "./kabartma.js";

const RAD = Math.PI / 180;
const px = (lon) => lon;
export const py = (lat) => -Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / RAD;
const GORUS = { x0: px(25.4), x1: px(45.1), y0: py(42.4), y1: py(35.5) };
const UC = { x0: px(24), x1: px(46.5), y0: py(43.8), y1: py(33.7) };
// Yer darken önce yazılacak iller.
const ONCE = ["İstanbul", "Ankara", "İzmir", "Antalya", "Adana", "Diyarbakır", "Van", "Erzurum", "Trabzon",
    "Samsun", "Konya", "Gaziantep", "Malatya", "Sivas", "Kayseri", "Bursa", "Balıkesir", "Denizli", "Muğla",
    "Hatay", "Şanlıurfa", "Eskişehir", "Kastamonu", "Çanakkale", "Kütahya", "Manisa", "Elâzığ", "Kahramanmaraş"];

const SAAT = 3600e3;
// 0: son 1 saat, 1: 1-6 saat, 2: 6-24 saat, 3: daha eski
export const yasi = (t, an) => (an - t < SAAT ? 0 : an - t < 6 * SAAT ? 1 : an - t < 24 * SAAT ? 2 : 3);
// Geçmişe bakarken renk büyüklüğü gösterir. 0: 4'ten küçük, 1: 4-5, 2: 5-6, 3: 6 ve üzeri
export const sinifi = (mag) => (mag < 4 ? 0 : mag < 5 ? 1 : mag < 6 ? 2 : 3);
export const konum = (d) => { d.x = px(d.lon); d.y = py(d.lat); return d; };

// 5'ten sonra daha yavaş büyür, yoksa 7'lik bir deprem bütün ili kapatır.
export const yaricap = (mag) => (mag > 5 ? 15.4 + (mag - 5) * 7 : Math.max(2.6, 1.9 * 1.52 ** mag));

export const enlemi = (y) => (2 * Math.atan(Math.exp(-y * RAD)) - Math.PI / 2) / RAD;

function yol(parcalar) {
    const p = new Path2D();
    for (const h of parcalar) {
        for (let i = 0; i < h.length; i += 2) p[i ? "lineTo" : "moveTo"](px(h[i]), py(h[i + 1]));
        p.closePath();
    }
    return p;
}

// Kara sınırları: iki çokgenin paylaştığı kenarlar. Kıyılar tek çokgendedir, buraya girmez; kıyıyı uydu görüntüsü gösterir.
function karaSinirlari({ ulke, il }) {
    const say = new Map();
    for (const [l, tur] of [[ulke, 1], [il, 10]]) {
        for (const h of l) {
            for (let i = 0; i < h.length; i += 2) {
                const j = (i + 2) % h.length;
                const [a, b] = [[h[i], h[i + 1]], [h[j], h[j + 1]]].map((n) => n.map((v) => v.toFixed(3)).join());
                if (a === b) continue;
                const ad = a < b ? `${a} ${b}` : `${b} ${a}`;
                const v = say.get(ad);
                if (v) v.n += tur;
                else say.set(ad, { n: tur, k: [h[i], h[i + 1], h[j], h[j + 1]] });
            }
        }
    }
    const [ic, dis] = [new Path2D(), new Path2D()];
    for (const { n, k } of say.values()) {
        if (n === 1 || n === 10) continue;
        const p = n === 20 ? ic : dis;
        p.moveTo(k[0], k[1]);
        p.lineTo(k[2], k[3]);
    }
    return [ic, dis];
}

export class Harita {
    // olay: { secildi(deprem), ilSecildi(no), uzerinde(deprem | {fay} | {il} | null, x, y), varinca() }
    constructor(tuval, veri, olay) {
        this.tuval = tuval;
        this.c = tuval.getContext("2d");
        this.olay = olay;
        veri.il.forEach((u, no) => { u.no = no; });
        const sira = (a) => { const i = ONCE.indexOf(a.ad); return i < 0 ? 99 : i; };
        this.iller = veri.il.filter((u) => u.n).sort((a, b) => sira(a) - sira(b));
        for (const u of this.iller) [u.nx, u.ny] = [px(u.n[0]), py(u.n[1])];
        this.goller = veri.gol;
        this.sinirKur(veri.il.map((u) => u.h), veri.ulke.flatMap((u) => u.h));
        this.ulkeler = veri.ulke.filter((u) => u.ad && u.n);
        this.noktalar = [];
        this.an = 0;
        this.seciliIl = -1;
        this.ilUstte = -1;
        this.halkalar = new Map();
        this.secili = null;
        this.renk = {};
        this.renkOku();
        new ResizeObserver(() => this.boyutla()).observe(tuval);
        this.boyutla();
        this.isaretci();
    }

    // iller: her ilin halkaları, ulkeler: komşu ülkelerin halkaları. Açılışta kaba, sonra ince sınırlarla (sinir.json) kurulur.
    sinirKur(iller, ulkeler) {
        this.ulke = yol(ulkeler);
        this.il = yol(iller.flat());
        this.gol = yol(this.goller);
        for (const u of this.iller) {
            const h = iller[u.no];
            u.yol = yol(h);
            const k = [Infinity, Infinity, -Infinity, -Infinity];
            for (const l of h) for (let i = 0; i < l.length; i += 2) {
                k[0] = Math.min(k[0], l[i]);
                k[1] = Math.min(k[1], l[i + 1]);
                k[2] = Math.max(k[2], l[i]);
                k[3] = Math.max(k[3], l[i + 1]);
            }
            u.kutu = [px(k[0]), py(k[3]), px(k[2]), py(k[1])];
        }
        // Aynı şekiller düzlem koordinatlarıyla; üç boyutlu görünüm bunları eğerek çizer.
        const duz = (h) => h.map((v, i) => (i % 2 ? py(v) : px(v)));
        this.duzlem = { ulke: ulkeler.map(duz), il: iller.flat().map(duz), gol: this.goller.map(duz) };
        [this.ilSinir, this.ulkeSinir] = karaSinirlari({ ulke: this.duzlem.ulke, il: this.duzlem.il });
    }

    renkOku() {
        // Harita uydu görüntüsü olduğu için kendi renkleri vardır; duz: sayfanın renkleri, görüntüsüz çizim için
        const s = getComputedStyle(this.tuval);
        const kok = getComputedStyle(document.documentElement);
        this.duz = {};
        for (const a of ["deniz", "kara", "komsu", "sinir", "kiyi", "yazi", "yazi2", "yeni", "orta", "eski", "sonuk", "halka", "ink", "fay", "kart", "b0", "b1", "b2", "b3", "il", "vurgu", "vurguCizgi", "yer1", "yer2", "sis", "golge", "perde", "dis", "kenar"]) {
            this.renk[a] = s.getPropertyValue("--" + a).trim();
            this.duz[a] = kok.getPropertyValue("--" + a).trim();
        }
        this.font = s.fontFamily;
        this.ciz();
    }

    fayYukle(f) {
        const cizgi = (l) => {
            const p = new Path2D();
            for (const h of l) for (let i = 0; i < h.length; i += 2) p[i ? "lineTo" : "moveTo"](px(h[i]), py(h[i + 1]));
            return p;
        };
        this.faylar = f.faylar;
        for (const x of this.faylar) {
            x.yol = cizgi([x.c]);
            x.p = x.c.map((v, i) => (i % 2 ? py(v) : px(v)));
        }
        this.fayFiltre(this.fayAyar || {});
    }

    // goster: "" kapalı, "buyuk", "tumu". tur: "" hepsi, "yanal", "normal", "ters" (dalma-batma ters sayılır)
    fayFiltre(ayar) {
        this.fayAyar = ayar;
        this.vurgulu = null;
        if (!this.faylar) return;
        const tur = { yanal: /^S[ao][ğl] yanal/, normal: /^Normal/, ters: /^(Ters|Dalma)/ }[ayar.tur];
        this.gorunenFay = !ayar.goster ? [] : this.faylar.filter((x) => (x.buyuk || ayar.goster !== "buyuk") && (!tur || tur.test(x.tur)));
        this.fay = [0, 1].map((b) => {
            const p = new Path2D();
            for (const x of this.gorunenFay) if (Number(x.buyuk) === b) p.addPath(x.yol);
            return [p, b ? 2.4 : 1.2, b === 1];
        });
        this.ciz();
    }

    // İmlece en yakın fay; adı olan fayın bütün parçaları birlikte vurgulanır.
    fayBul(ex, ey, pay) {
        if (!this.gorunenFay) return null;
        let en = null;
        let enD = pay;
        for (const f of this.gorunenFay) {
            let [ax, ay] = this.ekran(f.c[0], f.c[1]);
            for (let i = 2; i < f.c.length; i += 2) {
                const [bx, by] = this.ekran(f.c[i], f.c[i + 1]);
                const u = (bx - ax) ** 2 + (by - ay) ** 2;
                const o = u ? Math.max(0, Math.min(1, ((ex - ax) * (bx - ax) + (ey - ay) * (by - ay)) / u)) : 0;
                const d = Math.hypot(ex - ax - o * (bx - ax), ey - ay - o * (by - ay));
                if (d < enD) { enD = d; en = f; }
                [ax, ay] = [bx, by];
            }
        }
        return en;
    }

    fayVurgula(f) {
        if (this.vurgulu === f) return;
        this.vurgulu = f;
        this.ciz();
    }

    boyutla() {
        const r = this.tuval.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const ilk = !this.w;
        this.w = r.width;
        this.h = r.height;
        this.dpr = Math.min(window.devicePixelRatio || 1, 3);
        this.tuval.width = Math.round(this.w * this.dpr);
        this.tuval.height = Math.round(this.h * this.dpr);
        const eski = this.enAz;
        // Harita düğmelerinin altına yazı gelmez.
        this.engel = [...this.tuval.parentElement.querySelectorAll(".yakin")].map((e) => e.getBoundingClientRect())
            .filter((e) => e.width).map((e) => [e.left - r.left - 4, e.top - r.top - 4, e.right - r.left + 4, e.bottom - r.top + 4]);
        this.enAz = Math.min(this.w / (GORUS.x1 - GORUS.x0), this.h / (GORUS.y1 - GORUS.y0));
        if (ilk || this.k <= eski * 1.001) this.sifirla();
        else this.sinirla();
        this.ciz();
    }

    sifirla() {
        this.k = this.enAz;
        this.x = (GORUS.x0 + GORUS.x1) / 2;
        this.y = (GORUS.y0 + GORUS.y1) / 2;
    }

    sinirla() {
        this.k = Math.min(Math.max(this.k, this.enAz), this.enAz * 40);
        const tut = (v, a, b, yari) => (b - a <= 2 * yari ? (a + b) / 2 : Math.min(Math.max(v, a + yari), b - yari));
        this.x = tut(this.x, UC.x0, UC.x1, this.w / 2 / this.k);
        this.y = tut(this.y, UC.y0, UC.y1, this.h / 2 / this.k);
    }

    ekran(lon, lat) {
        return [(px(lon) - this.x) * this.k + this.w / 2, (py(lat) - this.y) * this.k + this.h / 2];
    }

    // Ekrandaki noktanın enlemi ve boylamı
    yerde(ex, ey) {
        return { lon: this.x + (ex - this.w / 2) / this.k, lat: enlemi(this.y + (ey - this.h / 2) / this.k) };
    }

    // "nokta": basılan yer seçilir. null: olağan kullanım
    modSec(mod) {
        this.mod = mod;
        this.tuval.style.cursor = mod ? "crosshair" : "grab";
        this.ciz();
    }

    // Seçilen yerin çevresi: { lat, lon, km } ya da null
    cevreAyarla(c) {
        this.cevre = c;
        this.ciz();
    }

    cevreyeGit(pay) {
        const { lon, lat, km } = this.cevre;
        const r = this.dereceye(km, lat);
        this.kutuyaGit([px(lon) - r, py(lat) - r, px(lon) + r, py(lat) + r], pay, 16);
    }

    // [batı, güney, doğu, kuzey]
    kutuyuGoster([b, g, d, k], pay) {
        this.kutuyaGit([px(b), py(k), px(d), py(g)], pay, 16);
    }

    dereceye(km, lat) {
        return km / 111.195 / Math.cos(lat * RAD);
    }

    yakinlas(kat, ex = this.w / 2, ey = this.h / 2) {
        const dx = ex - this.w / 2;
        const dy = ey - this.h / 2;
        const wx = this.x + dx / this.k;
        const wy = this.y + dy / this.k;
        this.k = Math.min(Math.max(this.k * kat, this.enAz), this.enAz * 40);
        this.x = wx - dx / this.k;
        this.y = wy - dy / this.k;
        this.sinirla();
        this.ciz();
    }

    // Ekrandaki noktanın içinde kaldığı ilin sırası, yoksa -1.
    ilBul(ex, ey) {
        const x = this.x + (ex - this.w / 2) / this.k;
        const y = this.y + (ey - this.h / 2) / this.k;
        this.c.setTransform(1, 0, 0, 1, 0, 0);
        return this.iller.find((u) => x >= u.kutu[0] && x <= u.kutu[2] && y >= u.kutu[1] && y <= u.kutu[3] && this.c.isPointInPath(u.yol, x, y))?.no ?? -1;
    }

    // Seçilen il dışında kalanlar soluklaşır. -1: Türkiye'nin tamamı.
    ilSec(no) {
        this.seciliIl = no;
        this.ilUstte = -1;
        this.ciz();
    }

    ilVurgula(no) {
        if (this.ilUstte === no) return;
        this.ilUstte = no;
        this.ciz();
    }

    // Verilen depremlerin hepsi görünecek kadar yaklaşır. pay: kartın kapladığı kenarlar.
    sigdir(depremler, pay) {
        const k = [Infinity, Infinity, -Infinity, -Infinity];
        for (const d of depremler) {
            k[0] = Math.min(k[0], d.x);
            k[1] = Math.min(k[1], d.y);
            k[2] = Math.max(k[2], d.x);
            k[3] = Math.max(k[3], d.y);
        }
        this.kutuyaGit(k, pay, 10);
    }

    ileGit(no, pay) {
        this.kutuyaGit(this.iller.find((u) => u.no === no).kutu, pay, 16);
    }

    kutuyaGit([x0, y0, x1, y1], pay, enCok) {
        const g = this.w - pay.sol - pay.sag;
        const v = this.h - pay.ust - pay.alt;
        const k = Math.min(Math.max(Math.min(g / (x1 - x0 || 0.01), v / (y1 - y0 || 0.01)), this.enAz), this.enAz * enCok);
        this.git((x0 + x1) / 2 + (pay.sag - pay.sol) / 2 / k, (y0 + y1) / 2 + (pay.alt - pay.ust) / 2 / k, k);
    }

    tumu() {
        this.git((GORUS.x0 + GORUS.x1) / 2, (GORUS.y0 + GORUS.y1) / 2, this.enAz);
    }

    // Yumuşak geçiş; kullanıcı haritaya dokununca kesilir.
    git(x, y, k) {
        const bas = [this.x, this.y, this.k];
        const t0 = performance.now();
        const sure = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 700;
        const is = (this.gecis = {});
        const adim = () => {
            if (this.gecis !== is) return;
            const f = Math.min(1, (performance.now() - t0) / sure);
            const e = f * f * (3 - 2 * f);
            this.k = bas[2] * (k / bas[2]) ** e;
            // Konum ölçekle birlikte ilerler, böylece hedef ekranda düz bir yol izler.
            const o = k === bas[2] ? e : (1 / bas[2] - 1 / this.k) / (1 / bas[2] - 1 / k);
            this.x = bas[0] + (x - bas[0]) * o;
            this.y = bas[1] + (y - bas[1]) * o;
            this.sinirla();
            this.ciz();
            if (f < 1) requestAnimationFrame(adim);
            else this.olay.varinca?.();
        };
        adim();
    }

    // Seçilen nokta görünmüyorsa haritayı ona kaydırır.
    goster(d) {
        const [a, b] = this.ekran(d.lon, d.lat);
        if (a > 40 && b > 40 && a < this.w - 40 && b < this.h - 40) return;
        this.x = d.x;
        this.y = d.y;
        this.sinirla();
        this.ciz();
    }

    // Bilgi kartı seçilen noktanın üstüne geliyorsa kartı yukarı alır.
    kartiYerlestir(kart, d) {
        kart.classList.remove("yukari");
        const [a, b] = this.ekran(d.lon, d.lat);
        const k = kart.getBoundingClientRect();
        const t = this.tuval.getBoundingClientRect();
        const x = a + t.left;
        kart.classList.toggle("yukari", x > k.left - 12 && x < k.right + 12 && b + t.top > k.top - 12);
    }

    // noktalar: büyükten küçüğe sıralı depremler (x, y: konum()). an: bu andan sonrakiler çizilmez.
    // renkli: renk ne kadar yeni olduğunu mu (true) büyüklüğü mü göstersin.
    // ana: artçıları açık olan deprem
    ayarla(noktalar, { secili = null, an, renkli, ana = null }) {
        this.ana = ana;
        this.noktalar = noktalar;
        this.secili = secili;
        this.an = an;
        this.renkli = renkli;
        this.ciz();
    }

    // Kullanıcının yeri: { lat, lon } ya da null
    benAyarla(yer) {
        this.ben = yer;
        this.ciz();
    }

    // { deprem, iller: { il: şiddet }, resim } ya da null. Açıkken yalnızca o deprem çizilir.
    sarsintiAyarla(s) {
        this.sarsinti = s;
        this.ciz();
    }

    halka(d) {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        this.halkalar.set(d, performance.now());
        this.ciz();
    }

    ciz() {
        if (this.bekliyor) return;
        this.bekliyor = requestAnimationFrame(() => { this.bekliyor = 0; this.cizim(); });
    }

    cizim() {
        if (!this.w) return;
        const { c, k, dpr, renk } = this;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.fillStyle = renk.deniz;
        c.fillRect(0, 0, this.w, this.h);
        const s = k * dpr;
        c.setTransform(1, 0, 0, 1, 0, 0);
        const goruntu = uyduCiz(c, this.x - this.w / 2 / k, this.y - this.h / 2 / k, this.tuval.width, this.tuval.height, s, () => this.ciz());
        if (goruntu) {
            if (this.kabartma) kabartmaCiz(c, this.x - this.w / 2 / k, this.y - this.h / 2 / k, this.tuval.width, this.tuval.height, s, () => this.ciz());
            c.fillStyle = renk.perde;
            c.fillRect(0, 0, this.tuval.width, this.tuval.height);
        }
        c.setTransform(s, 0, 0, s, (this.w / 2 - this.x * k) * dpr, (this.h / 2 - this.y * k) * dpr);
        c.lineJoin = c.lineCap = "round";
        // Görüntü inene kadar düz harita
        if (!goruntu) {
            for (const [yol, r] of [[this.ulke, renk.komsu], [this.il, renk.kara], [this.gol, renk.deniz]]) { c.fillStyle = r; c.fill(yol); }
        }
        // Komşu ülkeler bir ton koyudur, Türkiye öne çıkar.
        else {
            c.fillStyle = renk.dis;
            c.fill(this.ulke);
        }
        const secim = this.iller.find((u) => u.no === this.seciliIl);
        if (secim) {
            const dis = new Path2D();
            dis.rect(this.x - this.w / k, this.y - this.h / k, (2 * this.w) / k, (2 * this.h) / k);
            dis.addPath(secim.yol);
            c.fillStyle = "rgb(6 14 18/.5)";
            c.fill(dis, "evenodd");
        }
        if (this.sarsinti) {
            const { tuval, x, y, en, boy } = this.sarsinti.resim;
            c.drawImage(tuval, x, y, en, boy);
        }
        // Artçılar açıkken il boyanmaz, yoksa noktalar seçilmez olur; yalnızca sınırı belirir.
        const ustte = !this.mod && this.ilUstte !== this.seciliIl && this.iller.find((u) => u.no === this.ilUstte);
        if (ustte && !this.ana) {
            c.fillStyle = "rgb(255 255 255/.2)";
            c.fill(ustte.yol);
        }
        for (const [yol, en, r] of [[this.ilSinir, 1, renk.il], [this.ulkeSinir, 1.4, renk.sinir]]) {
            c.lineWidth = en / k;
            c.strokeStyle = r;
            c.stroke(yol);
        }
        if (this.fay) {
            c.strokeStyle = renk.fay;
            // Küçük faylar uzaktan silik, yaklaştıkça belirgin.
            const y = Math.min(0.9, 0.5 + Math.log2(k / this.enAz) * 0.2) * (this.w < 560 ? 0.75 : 1);
            for (const [p, en, buyuk] of this.fay) {
                const g = (en * (this.w < 560 ? 0.75 : 1)) / k;
                // İnce açık kenar, siyah çizgiyi koyu ormanın üstünde de gösterir.
                c.globalAlpha = buyuk ? 0.55 : y * 0.3;
                c.lineWidth = g + 1.8 / k;
                c.strokeStyle = "#fff";
                c.stroke(p);
                c.globalAlpha = buyuk ? 1 : y;
                c.lineWidth = g;
                c.strokeStyle = renk.fay;
                c.stroke(p);
            }
            c.globalAlpha = 1;
            if (this.vurgulu) {
                c.lineWidth = 4.5 / k;
                for (const f of this.gorunenFay) if (f === this.vurgulu || (f.ad && f.ad === this.vurgulu.ad)) c.stroke(f.yol);
            }
        }
        if (secim || ustte) {
            c.lineWidth = 2.2 / k;
            c.strokeStyle = renk.vurguCizgi;
            for (const u of [ustte, secim]) if (u) c.stroke(u.yol);
        }
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.cevreCiz();
        this.depremler();
        this.yazilar();
    }

    cevreCiz() {
        if (!this.cevre) return;
        const { c, renk } = this;
        const { lon, lat, km } = this.cevre;
        const [a, b] = this.ekran(lon, lat);
        c.beginPath();
        c.arc(a, b, this.dereceye(km, lat) * this.k, 0, 7);
        c.lineWidth = 2.2;
        c.strokeStyle = renk.vurguCizgi;
        c.stroke();
        c.beginPath();
        c.moveTo(a - 7, b);
        c.lineTo(a + 7, b);
        c.moveTo(a, b - 7);
        c.lineTo(a, b + 7);
        c.stroke();
    }

    // İlin yazı noktası ekran dışındaysa, ilin görünen kısmında bir nokta bulur.
    yaziYeri(u) {
        const [a, b] = this.ekran(u.n[0], u.n[1]);
        if (a > 0 && b > 0 && a < this.w && b < this.h) return [a, b];
        const x0 = this.x - this.w / 2 / this.k;
        const y0 = this.y - this.h / 2 / this.k;
        const [k0, k1, k2, k3] = u.kutu;
        if (this.k < this.enAz * 2 || k2 < x0 || k3 < y0 || k0 > x0 + this.w / this.k || k1 > y0 + this.h / this.k) return null;
        let en = null;
        let enD = Infinity;
        this.c.setTransform(1, 0, 0, 1, 0, 0);
        for (let i = 1; i < 10; i++) {
            for (let j = 1; j < 8; j++) {
                const ex = (this.w * i) / 10;
                const ey = (this.h * j) / 8;
                const d = Math.hypot(ex - a, ey - b);
                if (d < enD && this.c.isPointInPath(u.yol, x0 + ex / this.k, y0 + ey / this.k)) { en = [ex, ey]; enD = d; }
            }
        }
        return en;
    }

    yazilar() {
        const { c, renk, dpr } = this;
        const dolu = [...this.engel];
        let ara = 0;
        this.yazilan = 0;
        // Yazı sığmazsa komşu konumlar denenir; hiçbirine sığmayan yakınlaşınca görünür.
        const yaz = (ad, yer, boy, kalin, r, harf) => {
            if (!yer) return;
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            c.font = `${kalin} ${boy}px ${this.font}`;
            c.letterSpacing = harf;
            const g = c.measureText(ad).width / 2 + 2;
            const v = boy * 0.56;
            for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-0.5, 0], [0.5, 0], [-0.5, -1], [0.5, 1], [0.5, -1], [-0.5, 1], [-1, 0], [1, 0], [-1, -1], [1, 1]]) {
                const a = yer[0] + dx * g;
                const b = yer[1] + dy * boy;
                const q = [a - g, b - v, a + g, b + v];
                if (q[0] < 2 || q[2] > this.w - 2 || q[1] < 2 || q[3] > this.h - 2) continue;
                if (dolu.some((o) => q[0] - ara < o[2] && q[2] + ara > o[0] && q[1] - ara < o[3] && q[3] + ara > o[1])) continue;
                dolu.push(q);
                this.yazilan++;
                c.lineWidth = 3;
                c.strokeStyle = renk.golge;
                c.globalAlpha = 0.85;
                c.strokeText(ad, a, b);
                c.globalAlpha = 1;
                c.fillStyle = r;
                c.fillText(ad, a, b);
                return;
            }
        };
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineJoin = "round";
        const yakin = this.k / this.enAz;
        const dar = this.w < 560;
        // Telefonda uzaktan bakarken adlar seyrek durur, yaklaştıkça hepsi yazılır.
        ara = dar ? Math.max(0, 9 - (yakin - 1) * 9) : 0;
        const boy = (dar ? 9.5 : 11) + Math.min(3, Math.log2(yakin) * 1.2);
        if (this.ben) {
            const [a, b] = this.ekran(this.ben.lon, this.ben.lat);
            dolu.push([a - 9, b - 9, a + 9, b + 9]);
            yaz("Buradasın", [a, b - 18], 13, 600, renk.vurguCizgi, "0px");
        }
        this.iller.forEach((u, i) => yaz(this.sarsinti?.iller[u.no] ? `${u.ad} ${ROMA[this.sarsinti.iller[u.no]]}` : u.ad, this.yaziYeri(u), i < 12 ? boy + 1 : boy, i < 12 ? 600 : 500, renk.yazi, "0px"));
        this.ulkeler.forEach((u) => yaz(u.ad, this.ekran(u.n[0], u.n[1]), 12, 500, renk.yazi2, "1px"));
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.letterSpacing = "0px";
    }

    yeri(d) {
        return [(d.x - this.x) * this.k + this.w / 2, (d.y - this.y) * this.k + this.h / 2];
    }

    // Binlerce geçmiş deprem birlikteyken küçükler daha küçük, büyükler daha büyük çizilir.
    boyu(mag) {
        return yaricap(mag) * this.kat * (this.ayrik ? Math.max(0.62, Math.min(1.5, 0.62 + (mag - 5) * 0.4)) : 1);
    }

    depremler() {
        const { c, renk, an } = this;
        const n = this.noktalar.length;
        const buyut = Math.min(1.5, (this.k / this.enAz) ** 0.2) * (this.w >= 560 ? 1 : this.renkli || n <= 1500 ? 0.8 : 0.6) * (n > 20000 || this.noktalar[2000]?.mag >= 4 ? 0.35 : n > 4000 ? 0.55 : n > 500 ? 0.75 : 1);
        this.kat = buyut;
        this.ayrik = !this.renkli && n > 1500;
        let secili = null;
        const simdi = performance.now();
        // Yaş renginde eskiler, büyüklük renginde küçükler altta kalır. Ana deprem hepsinin altındadır.
        const tonlar = this.renkli ? [renk.sonuk, renk.eski, renk.orta, renk.yeni] : [renk.b0, renk.b1, renk.b2, renk.b3];
        // Binlerce depremde 3'ten küçükler zemin gibi duran küçük, çerçevesiz noktalardır.
        const kalabalik = n > 1500;
        const izgaraEn = (this.w >> 1) + 2;
        const izgara = kalabalik ? new Uint8Array(izgaraEn * ((this.h >> 1) + 2)) : null;
        const kova = [[], [], [], []];
        const sik = !this.renkli && n > 4000;
        const kucuk = Math.max(1.6, 2.6 * buyut);
        c.fillStyle = tonlar[0];
        c.globalAlpha = 0.65;
        for (const d of this.noktalar) {
            if (d.t > an || (this.sarsinti && d !== this.sarsinti.deprem)) continue;
            const [a, b] = this.yeri(d);
            const r = this.sarsinti ? 6 : this.boyu(d.mag);
            if (a < -r || b < -r || a > this.w + r || b > this.h + r) continue;
            const kat = this.renkli ? 3 - yasi(d.t, an) : sinifi(d.mag);
            // Kalabalıkta aynı renkten, aynı 2 piksellik göze düşenlerin ilki, yani en büyüğü çizilir.
            if (kalabalik && a >= 0 && b >= 0 && a < this.w && b < this.h && d !== this.secili && d !== this.ana) {
                const goz = (b >> 1) * izgaraEn + (a >> 1);
                if (izgara[goz] & (1 << kat)) continue;
                izgara[goz] |= 1 << kat;
            }
            if (kalabalik && kat === 0 && d.mag < 3 && d !== this.secili) {
                c.fillRect(a - kucuk / 2, b - kucuk / 2, kucuk, kucuk);
            } else if (d === this.ana) kova[0].unshift([d, a, b, r]);
            else kova[kat].push([d, a, b, r]);
        }
        c.globalAlpha = 1;
        for (let kat = 0; kat < 4; kat++) {
            for (const [d, a, b, tam] of kova[kat]) {
                const anaMi = d === this.ana;
                // Yeni beliren deprem büyük başlar, yerine oturur.
                const cikis = this.halkalar.size && this.halkalar.has(d) ? Math.max(0, 1 - (simdi - this.halkalar.get(d)) / 450) : 0;
                const r = tam * (1 + 0.9 * cikis * cikis);
                const ton = tonlar[anaMi ? (this.renkli ? 3 - yasi(d.t, an) : 3) : kat];
                // Büyük daire saydam, kenarı kendi renginde: üst üste binenler ve altındaki harita seçilir.
                if (n < 4000 || r > 4) {
                    c.beginPath();
                    c.arc(a, b, r + 1.1, 0, 7);
                    // Küçük noktalarda silik, yoksa sık kümeler kararır.
                    c.globalAlpha = r < 5 ? 0.35 : 0.65;
                    c.lineWidth = 1.2;
                    c.strokeStyle = renk.golge;
                    c.stroke();
                }
                c.beginPath();
                c.arc(a, b, r, 0, 7);
                c.globalAlpha = anaMi ? 0.22 : sik && kat < 2 ? 0.5 : Math.max(0.4, Math.min(0.92, 1.15 - r * (sik ? 0.13 : 0.055)));
                c.fillStyle = ton;
                c.fill();
                c.globalAlpha = sik && kat < 2 ? 0.45 : 1;
                c.lineWidth = 1.2;
                // Açık temanın koyu mor daireleri birbirine karışmasın diye açık kenarlıdır; koyu temada kenar yoktur.
                c.strokeStyle = (!this.renkli && kat > 1 && renk.kenar) || ton;
                c.stroke();
                c.globalAlpha = 1;
                // Büyük dairelerin ortasındaki nokta merkez üssüdür.
                if (r > 9) {
                    c.beginPath();
                    c.arc(a, b, 1.8, 0, 7);
                    c.fillStyle = renk.golge;
                    c.fill();
                }
                if (d === this.secili) secili = [a, b, r];
            }
        }
        for (const [d, t0] of this.halkalar) {
            // 5,5 ve üstü, büyüklüğü kadar uzağa giden üç dalga; küçükler tek halka
            const buyuk = d.mag >= 5.5;
            const sure = buyuk ? 3400 : 2200;
            if (simdi - t0 >= sure) { this.halkalar.delete(d); continue; }
            const [a, b] = this.yeri(d);
            const r = this.boyu(d.mag);
            const uzak = buyuk ? (70 + (d.mag - 5.5) * 80) * (this.w < 560 ? 0.6 : 1) : 34;
            c.strokeStyle = this.renkli ? renk.yeni : renk.ink;
            for (let i = 0; i < (buyuk ? 3 : 1); i++) {
                const f = (simdi - t0 - i * 420) / (buyuk ? 2500 : sure);
                if (f <= 0 || f >= 1) continue;
                c.beginPath();
                c.arc(a, b, r + uzak * (1 - (1 - f) ** 2.2), 0, 7);
                // Dalganın yumuşak gövdesi ve ince ön yüzü
                if (buyuk) {
                    c.globalAlpha = 0.2 * (1 - f) ** 1.5;
                    c.lineWidth = 16;
                    c.stroke();
                }
                c.globalAlpha = (1 - f) * (1 - i * 0.25);
                c.lineWidth = 2.5 - 1.5 * f;
                c.stroke();
            }
            c.globalAlpha = 1;
        }
        if (secili) {
            c.beginPath();
            c.arc(secili[0], secili[1], secili[2] + 4, 0, 7);
            c.lineWidth = 2.5;
            c.strokeStyle = renk.ink;
            c.stroke();
        }
        if (this.ben) {
            const [a, b] = this.ekran(this.ben.lon, this.ben.lat);
            c.beginPath();
            c.arc(a, b, 7, 0, 7);
            c.fillStyle = renk.vurguCizgi;
            c.fill();
            c.lineWidth = 3;
            c.strokeStyle = renk.kart;
            c.stroke();
        }
        if (this.halkalar.size) this.ciz();
    }

    bul(ex, ey, pay) {
        let en = null;
        let enD = Infinity;
        for (const d of this.sarsinti ? [this.sarsinti.deprem] : this.noktalar) {
            if (d.t > this.an) continue;
            const [a, b] = this.yeri(d);
            const m = Math.hypot(a - ex, b - ey);
            if (m <= this.boyu(d.mag) + pay && m < enD) { en = d; enD = m; }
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
            this.gecis = null;
            this.fayVurgula(null);
            this.olay.uzerinde(null);
            t.setPointerCapture(e.pointerId);
            parmak.set(e.pointerId, yer(e));
            if (parmak.size === 1) gezdi = 0;
            aralik = 0;
        });
        t.addEventListener("pointermove", (e) => {
            const [a, b] = yer(e);
            const o = parmak.get(e.pointerId);
            if (!o) {
                if (this.mod) return;
                const d = this.bul(a, b, 4);
                const f = d ? null : this.fayBul(a, b, 5);
                const il = d ? -1 : this.ilBul(a, b);
                t.style.cursor = d || (il >= 0 && il !== this.seciliIl) ? "pointer" : "grab";
                if (e.pointerType === "mouse") {
                    this.fayVurgula(f);
                    this.ilVurgula(il);
                    this.olay.uzerinde(d || (f ? { fay: f } : il >= 0 && il !== this.seciliIl ? { il } : null), a, b);
                }
                return;
            }
            const eski = [...parmak.values()].map((v) => [...v]);
            parmak.set(e.pointerId, [a, b]);
            const yeni = [...parmak.values()];
            const ort = (v, i) => v.reduce((x, y) => x + y[i], 0) / v.length;
            gezdi += Math.hypot(a - o[0], b - o[1]);
            if (gezdi < 5) return;
            this.x -= (ort(yeni, 0) - ort(eski, 0)) / this.k;
            this.y -= (ort(yeni, 1) - ort(eski, 1)) / this.k;
            if (yeni.length === 2) {
                const u = Math.hypot(yeni[0][0] - yeni[1][0], yeni[0][1] - yeni[1][1]);
                if (aralik && u) this.yakinlas(u / aralik, ort(yeni, 0), ort(yeni, 1));
                aralik = u;
            }
            this.sinirla();
            this.ciz();
        });
        t.addEventListener("pointerleave", (e) => {
            if (e.pointerType !== "mouse") return;
            this.fayVurgula(null);
            this.ilVurgula(-1);
            this.olay.uzerinde(null);
        });
        const birak = (e) => {
            if (!parmak.delete(e.pointerId)) return undefined;
            aralik = 0;
            if (this.mod) {
                if (e.type !== "pointerup" || parmak.size) return undefined;
                return gezdi < 5 ? this.olay.noktaSecildi(this.yerde(...yer(e))) : undefined;
            }
            if (e.type === "pointerup" && gezdi < 5 && !parmak.size) {
                const [a, b] = yer(e);
                const dokunma = e.pointerType === "touch";
                const il = this.ilBul(a, b);
                const baskaIl = this.seciliIl >= 0 && il >= 0 && il !== this.seciliIl;
                // Başka ile basınca o il açılsın diye oradaki depremin tam üstüne basmak gerekir.
                // Türkiye görünümünde de parmak payı küçüktür, yoksa ile basmak zorlaşır.
                const d = this.bul(a, b, baskaIl ? 1 : dokunma && this.seciliIl >= 0 ? 14 : 5);
                if (d) return this.olay.secildi(d);
                // Dokunmatik ekranda fay bilgisi, seçili ildeki faya basınca çıkar; başka ile basınca o il açılır.
                const f = dokunma && this.seciliIl >= 0 && !baskaIl ? this.fayBul(a, b, 12) : null;
                if (f) {
                    this.fayVurgula(f);
                    this.olay.uzerinde({ fay: f }, a, b);
                    return undefined;
                }
                this.olay.ilSecildi(il);
            }
            return undefined;
        };
        t.addEventListener("pointerup", birak);
        t.addEventListener("pointercancel", birak);
        t.addEventListener("wheel", (e) => {
            e.preventDefault();
            this.gecis = null;
            const [a, b] = yer(e);
            this.yakinlas(Math.exp(-Math.max(-100, Math.min(100, e.deltaY)) * 0.003), a, b);
        }, { passive: false });
    }
}
