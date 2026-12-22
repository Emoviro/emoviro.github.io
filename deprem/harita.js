// Türkiye ve çevresi: karo sunucusu kullanmayan, tuvale çizilen harita.
const RAD = Math.PI / 180;
const px = (lon) => lon;
const py = (lat) => -Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / RAD;
const GORUS = { x0: px(25.4), x1: px(45.1), y0: py(42.4), y1: py(35.5) };
const UC = { x0: px(24), x1: px(46.5), y0: py(43.8), y1: py(33.7) };
// Yer darken önce yazılacak iller.
const ONCE = ["İstanbul", "Ankara", "İzmir", "Antalya", "Adana", "Diyarbakır", "Van", "Erzurum", "Trabzon",
    "Samsun", "Konya", "Gaziantep", "Malatya", "Sivas", "Kayseri", "Bursa", "Balıkesir", "Denizli", "Muğla",
    "Hatay", "Şanlıurfa", "Eskişehir", "Kastamonu", "Çanakkale", "Kütahya", "Manisa", "Elâzığ", "Kahramanmaraş"];

export const yaricap = (mag) => Math.max(2.6, 1.9 * 1.62 ** mag);

function yol(parcalar) {
    const p = new Path2D();
    for (const h of parcalar) {
        for (let i = 0; i < h.length; i += 2) p[i ? "lineTo" : "moveTo"](px(h[i]), py(h[i + 1]));
        p.closePath();
    }
    return p;
}

export class Harita {
    constructor(tuval, veri, secildi) {
        this.tuval = tuval;
        this.c = tuval.getContext("2d");
        this.secildi = secildi;
        this.ulke = yol(veri.ulke.flatMap((u) => u.h));
        this.il = yol(veri.il.flatMap((u) => u.h));
        this.gol = yol(veri.gol);
        const sira = (a) => { const i = ONCE.indexOf(a.ad); return i < 0 ? 99 : i; };
        this.iller = veri.il.filter((u) => u.n).sort((a, b) => sira(a) - sira(b));
        for (const u of this.iller) {
            u.yol = yol(u.h);
            const xs = u.h.flatMap((h) => h.filter((_, i) => i % 2 === 0));
            const ys = u.h.flatMap((h) => h.filter((_, i) => i % 2));
            u.kutu = [px(Math.min(...xs)), py(Math.max(...ys)), px(Math.max(...xs)), py(Math.min(...ys))];
        }
        this.ulkeler = veri.ulke.filter((u) => u.ad && u.n);
        this.noktalar = [];
        this.halkalar = new Map();
        this.secili = null;
        this.renk = {};
        this.renkOku();
        new ResizeObserver(() => this.boyutla()).observe(tuval);
        this.boyutla();
        this.isaretci();
    }

    renkOku() {
        const s = getComputedStyle(this.tuval);
        for (const a of ["deniz", "kara", "komsu", "sinir", "kiyi", "yazi", "yazi2", "yeni", "orta", "eski", "sonuk", "halka", "ink", "fay", "kart"])
            this.renk[a] = s.getPropertyValue("--" + a).trim();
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
        for (const x of this.faylar) x.yol = cizgi([x.c]);
        const sec = (b) => cizgi(this.faylar.filter((x) => Boolean(x.buyuk) === b).map((x) => x.c));
        this.fay = [[sec(false), 1.2, 0.75, false], [sec(true), 2.4, 0.85, true]];
    }

    // İmlece en yakın fay; adı olan fayın bütün parçaları birlikte vurgulanır.
    fayBul(ex, ey, pay) {
        if (!this.fayAcik || !this.faylar) return null;
        let en = null;
        let enD = pay;
        for (const f of this.faylar) {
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

    fayGoster(acik) {
        this.vurgulu = null;
        this.fayAcik = acik;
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

    // Noktanın içinde kaldığı il; Türkiye dışında boş döner.
    ilBul(lon, lat) {
        const c = this.c;
        c.setTransform(1, 0, 0, 1, 0, 0);
        for (const u of this.iller) {
            if (c.isPointInPath(u.yol, px(lon), py(lat))) return u.ad;
        }
        return "";
    }

    // Verilen depremlerin hepsi görünecek kadar yaklaşır. pay: kartın kapladığı kenarlar.
    sigdir(depremler, pay) {
        const xs = depremler.map((d) => px(d.lon));
        const ys = depremler.map((d) => py(d.lat));
        const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        const g = this.w - pay.sol - pay.sag;
        const v = this.h - pay.ust - pay.alt;
        const k = Math.min(Math.max(Math.min(g / (x1 - x0 || 0.01), v / (y1 - y0 || 0.01)), this.enAz), this.enAz * 10);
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
            else this.varinca?.();
        };
        adim();
    }

    // Seçilen nokta görünmüyorsa haritayı ona kaydırır.
    goster(d) {
        const [a, b] = this.ekran(d.lon, d.lat);
        if (a > 40 && b > 40 && a < this.w - 40 && b < this.h - 40) return;
        this.x = px(d.lon);
        this.y = py(d.lat);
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

    // noktalar: { d, yas } ; yas 0 yeni, 1 orta, 2 eski
    ayarla(noktalar, secili) {
        this.noktalar = [...noktalar].sort((a, b) => b.d.mag - a.d.mag);
        this.secili = secili;
        this.ciz();
    }

    halka(id) {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        this.halkalar.set(id, performance.now());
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
        c.setTransform(s, 0, 0, s, (this.w / 2 - this.x * k) * dpr, (this.h / 2 - this.y * k) * dpr);
        c.lineJoin = "round";
        c.fillStyle = renk.komsu;
        c.fill(this.ulke);
        c.lineWidth = 1 / k;
        c.strokeStyle = renk.sinir;
        c.stroke(this.ulke);
        c.lineWidth = 2.6 / k;
        c.strokeStyle = renk.kiyi;
        c.stroke(this.il);
        c.fillStyle = renk.kara;
        c.fill(this.il);
        c.lineWidth = 0.8 / k;
        c.strokeStyle = renk.sinir;
        c.stroke(this.il);
        c.fillStyle = renk.deniz;
        c.fill(this.gol);
        if (this.fayAcik && this.fay) {
            c.strokeStyle = renk.fay;
            // Küçük faylar uzaktan silik, yaklaştıkça belirgin.
            const y = Math.min(1, 0.45 + Math.log2(k / this.enAz) * 0.3) * (this.w < 560 ? 0.75 : 1);
            for (const [p, en, a, buyuk] of this.fay) {
                c.globalAlpha = buyuk ? a : a * y;
                c.lineWidth = (en * (this.w < 560 ? 0.75 : 1)) / k;
                c.stroke(p);
            }
            c.globalAlpha = 1;
            if (this.vurgulu) {
                c.lineWidth = 4.5 / k;
                for (const f of this.faylar) if (f === this.vurgulu || (f.ad && f.ad === this.vurgulu.ad)) c.stroke(f.yol);
            }
        }
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.depremler();
        this.rozetYerlestir();
        this.yazilar();
        this.rozetCiz();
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
        const dolu = this.rozetler.map((q) => q.kutu);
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
                if (dolu.some((o) => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1])) continue;
                dolu.push(q);
                this.yazilan++;
                c.lineWidth = 3;
                c.strokeStyle = renk.kara;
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
        const boy = (dar ? 9.5 : 11) + Math.min(3, Math.log2(yakin) * 1.2);
        this.iller.forEach((u, i) => yaz(u.ad, this.yaziYeri(u), i < 12 ? boy + 1 : boy, i < 12 ? 600 : 500, renk.yazi, "0px"));
        this.ulkeler.forEach((u) => yaz(u.ad, this.ekran(u.n[0], u.n[1]), 12, 500, renk.yazi2, "1px"));
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.letterSpacing = "0px";
    }

    // Kapalı artçı gruplarının sayıları. Önce büyük depreme yer verilir, il adları bunlardan kaçar.
    rozetYerlestir() {
        const { c } = this;
        this.rozetler = [];
        c.font = `600 12px ${this.font}`;
        for (const n of this.noktalar.filter((x) => x.artci).sort((a, b) => b.d.mag - a.d.mag)) {
            const [a, b] = this.ekran(n.d.lon, n.d.lat);
            if (a < 0 || b < 0 || a > this.w || b > this.h) continue;
            const r = yaricap(n.d.mag) * this.kat * 0.72;
            const ad = `+${n.artci}`;
            const g = c.measureText(ad).width + 12;
            for (const [x, y] of [[a + r, b - r - 9], [a + r, b + r - 9], [a - r - g, b - r - 9], [a - r - g, b + r - 9], [a - g / 2, b - 9]]) {
                const q = [x, y, x + g, y + 18];
                if (q[0] < 2 || q[2] > this.w - 2 || q[1] < 2 || q[3] > this.h - 2) continue;
                if (this.rozetler.some(({ kutu: o }) => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1])) continue;
                this.rozetler.push({ d: n.d, ad, kutu: q });
                break;
            }
        }
    }

    rozetCiz() {
        const { c, renk } = this;
        c.font = `600 12px ${this.font}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        for (const { ad, kutu: [x, y, x2, y2] } of this.rozetler) {
            c.beginPath();
            c.roundRect(x, y, x2 - x, y2 - y, 9);
            c.fillStyle = renk.ink;
            c.fill();
            c.fillStyle = renk.kart;
            c.fillText(ad, (x + x2) / 2, y + 9.5);
        }
    }

    depremler() {
        const { c, renk } = this;
        const tonlar = [renk.yeni, renk.orta, renk.eski, renk.sonuk];
        const buyut = Math.min(1.5, (this.k / this.enAz) ** 0.2) * (this.w < 560 ? 0.8 : 1);
        this.kat = buyut;
        let secili = null;
        const simdi = performance.now();
        // Eskiler altta, yeniler üstte.
        for (const yas of [3, 2, 1, 0]) {
            for (const n of this.noktalar) {
                if (n.yas !== yas) continue;
                const [a, b] = this.ekran(n.d.lon, n.d.lat);
                const r = yaricap(n.d.mag) * buyut;
                if (a < -r || b < -r || a > this.w + r || b > this.h + r) continue;
                c.beginPath();
                c.arc(a, b, r, 0, 7);
                c.globalAlpha = 0.9;
                c.fillStyle = tonlar[yas];
                c.fill();
                c.globalAlpha = 1;
                c.lineWidth = 1;
                c.strokeStyle = renk.halka;
                c.stroke();
                c.globalAlpha = 1;
                if (n.d.id === this.secili) secili = [a, b, r];
                const t0 = this.halkalar.get(n.d.id);
                if (t0 !== undefined) {
                    const f = (simdi - t0) / 2200;
                    if (f >= 1) this.halkalar.delete(n.d.id);
                    else {
                        c.beginPath();
                        c.arc(a, b, r + 34 * (1 - (1 - f) ** 3), 0, 7);
                        c.globalAlpha = 1 - f;
                        c.lineWidth = 2;
                        c.strokeStyle = renk.yeni;
                        c.stroke();
                        c.globalAlpha = 1;
                    }
                }
            }
        }
        if (secili) {
            c.beginPath();
            c.arc(secili[0], secili[1], secili[2] + 4, 0, 7);
            c.lineWidth = 2.5;
            c.strokeStyle = renk.ink;
            c.stroke();
        }
        if (this.halkalar.size) {
            for (const [id, t] of this.halkalar) if (simdi - t > 2200) this.halkalar.delete(id);
            this.ciz();
        }
    }

    bul(ex, ey, pay) {
        const z = this.rozetler?.find(({ kutu: o }) => ex >= o[0] && ex <= o[2] && ey >= o[1] && ey <= o[3]);
        if (z) return z.d;
        let en = null;
        let enD = Infinity;
        for (const n of this.noktalar) {
            const [a, b] = this.ekran(n.d.lon, n.d.lat);
            const m = Math.hypot(a - ex, b - ey);
            if (m <= yaricap(n.d.mag) * this.kat + pay && m < enD) { en = n.d; enD = m; }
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
            this.uzerinde?.(null);
            t.setPointerCapture(e.pointerId);
            parmak.set(e.pointerId, yer(e));
            if (parmak.size === 1) gezdi = 0;
            aralik = 0;
        });
        t.addEventListener("pointermove", (e) => {
            const [a, b] = yer(e);
            const o = parmak.get(e.pointerId);
            if (!o) {
                const d = this.bul(a, b, 4);
                const f = d ? null : this.fayBul(a, b, 7);
                t.style.cursor = d ? "pointer" : f ? "help" : "grab";
                if (e.pointerType === "mouse") {
                    this.fayVurgula(f);
                    this.uzerinde?.(f ? { fay: f } : d, a, b);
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
            this.uzerinde?.(null);
        });
        const birak = (e) => {
            if (!parmak.delete(e.pointerId)) return;
            aralik = 0;
            if (e.type === "pointerup" && gezdi < 5 && !parmak.size) {
                const [a, b] = yer(e);
                const dokunma = e.pointerType === "touch";
                const d = this.bul(a, b, dokunma ? 14 : 5);
                // Dokunmatik ekranda fay bilgisi basınca çıkar.
                const f = d ? null : this.fayBul(a, b, dokunma ? 14 : 7);
                if (dokunma) {
                    this.fayVurgula(f);
                    this.uzerinde?.(f && { fay: f }, a, b);
                }
                if (!f) this.secildi(d);
            }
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
