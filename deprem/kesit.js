// Yer altı kesiti: haritada çizilen A-B hattının iki yanındaki depremler, hat boyunca uzaklık ve derinlikle.
import { sinifi, yaricap, yasi } from "./harita.js";
import { izdusum, uzaklikKm } from "./veri.js";

// Kataloglarda derinliği ölçülemeyen depreme çoğu zaman bu değerlerden biri yazılır.
const VARSAYILAN = new Set([0, 2, 5, 7, 10, 33]);
const DERINLER = [20, 30, 40, 60, 80, 120, 180, 260];
const UST = 24;
const ALT = 6;
const SOL = 54;
const SAG = 14;

// Hattın iki yanında alınan pay (km): boyunun onda biri, 5 ile 40 arasında
export const yanPay = (h) => Math.min(40, Math.max(5, uzaklikKm(h.a, h.b) / 10));

export class Kesit {
    // olay: { secildi(deprem), uzerinde(deprem | null) }
    constructor(tuval, olay) {
        this.tuval = tuval;
        this.c = tuval.getContext("2d");
        this.noktalar = [];
        new ResizeObserver(() => this.ciz()).observe(tuval);
        const bul = (e) => {
            const r = tuval.getBoundingClientRect();
            const [x, y] = [e.clientX - r.left, e.clientY - r.top];
            let en = null;
            let enD = Infinity;
            for (const n of this.noktalar) {
                const m = Math.hypot(n.x - x, n.y - y);
                if (m < n.r + (e.pointerType === "touch" ? 12 : 4) && m < enD) { en = n.d; enD = m; }
            }
            return en;
        };
        tuval.addEventListener("pointermove", (e) => {
            const d = bul(e);
            tuval.style.cursor = d ? "pointer" : "";
            olay.uzerinde(d);
        });
        tuval.addEventListener("pointerleave", () => olay.uzerinde(null));
        tuval.addEventListener("click", (e) => { const d = bul(e); if (d) olay.secildi(d); });
    }

    // depremler: büyükten küçüğe. iller: [{ ad, bas, son }] hat boyunca km. Döner: { n, disarida, soluk, kat }
    ayarla(hat, depremler, { an, renkli, secili, iller }) {
        const pay = yanPay(hat);
        this.uzunluk = uzaklikKm(hat.a, hat.b);
        this.l = [];
        this.derinsiz = 0;
        for (const d of depremler) {
            if (d.t > an) continue;
            const { boy, yan } = izdusum(hat, d);
            if (Math.abs(yan) > pay || boy < 0 || boy > this.uzunluk) continue;
            if (!Number.isFinite(d.der)) { this.derinsiz++; continue; }
            this.l.push({ d, boy });
        }
        // Tek bir çok derin deprem ölçeği bozmasın: derinlerin yüzde biri dışarıda kalabilir, sayısı bildirilir.
        const sirali = this.l.map((n) => n.d.der).sort((a, b) => a - b);
        const enDerin = sirali[Math.floor((sirali.length - 1) * (sirali.length > 100 ? 0.99 : 1))] || 0;
        this.derin = DERINLER.find((x) => x >= enDerin) || Math.ceil(enDerin / 50) * 50;
        const n = this.l.length;
        this.l = this.l.filter((x) => x.d.der <= this.derin);
        Object.assign(this, { an, renkli, secili, iller });
        this.ciz();
        return { n, disarida: n - this.l.length, soluk: this.l.filter((n) => VARSAYILAN.has(n.d.der)).length, kat: this.kat };
    }

    ciz() {
        const r = this.tuval.getBoundingClientRect();
        if (!r.width || !this.l) return;
        const { c } = this;
        const dpr = Math.min(devicePixelRatio || 1, 3);
        const [w, h] = [r.width, r.height];
        this.tuval.width = Math.round(w * dpr);
        this.tuval.height = Math.round(h * dpr);
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        const st = getComputedStyle(this.tuval);
        const v = (a) => st.getPropertyValue(a).trim();
        const x = (km) => SOL + (km / this.uzunluk) * (w - SOL - SAG);
        const y = (km) => UST + (km / this.derin) * (h - UST - ALT);
        this.kat = ((h - UST - ALT) / this.derin) / ((w - SOL - SAG) / this.uzunluk);
        c.fillStyle = v("--kara");
        c.fillRect(SOL, UST, w - SOL - SAG, h - UST - ALT);
        c.font = "13px Archivo, system-ui, sans-serif";
        c.textBaseline = "middle";
        c.textAlign = "right";
        const adim = this.derin / (this.derin % 3 ? 4 : 3);
        for (let k = 0; k <= this.derin; k += adim) {
            c.fillStyle = v("--line");
            c.fillRect(SOL, Math.round(y(k)), w - SOL - SAG, 1);
            c.fillStyle = v("--soft");
            if (k) c.fillText(`${Math.round(k)} km`, SOL - 6, Math.min(y(k), h - 8));
        }
        c.fillStyle = v("--ink");
        c.fillRect(SOL, UST - 1, w - SOL - SAG, 2);
        c.textAlign = "center";
        c.font = "600 14px Archivo, system-ui, sans-serif";
        c.fillText("A", SOL, 11);
        c.fillText("B", w - SAG, 11);
        // Hattın geçtiği iller, yüzeyin üstünde
        c.font = "13px Archivo, system-ui, sans-serif";
        for (const { ad, bas, son } of this.iller) {
            if (bas > 0) { c.fillStyle = v("--soft"); c.fillRect(Math.round(x(bas)), UST - 7, 1, 7); }
            const orta = Math.min(Math.max((x(bas) + x(son)) / 2, SOL + 12), w - SAG - 12);
            c.fillStyle = v("--soft");
            if (c.measureText(ad).width + 22 < x(son) - x(bas)) c.fillText(ad, orta, 11);
        }
        const tonlar = this.renkli ? ["--yeni", "--orta", "--eski", "--sonuk"].map(v) : ["--b0", "--b1", "--b2", "--b3"].map(v);
        const n = this.l.length;
        const kat = n > 4000 ? 0.45 : n > 500 ? 0.6 : 0.75;
        this.noktalar = this.l.map(({ d, boy }) => ({ d, x: x(boy), y: y(d.der), r: Math.max(1.4, yaricap(d.mag) * kat) }));
        c.save();
        c.beginPath();
        c.rect(SOL - 8, UST - 8, w - SOL - SAG + 16, h - UST + 8);
        c.clip();
        // Küçükler altta kalsın diye belirsizler ve küçükler önce çizilir.
        const sirali = [...this.noktalar].sort((a, b) => a.d.mag - b.d.mag);
        for (const p of sirali) {
            const soluk = VARSAYILAN.has(p.d.der);
            c.beginPath();
            c.arc(p.x, p.y, p.r, 0, 7);
            c.globalAlpha = soluk ? 0.28 : 0.9;
            c.fillStyle = tonlar[this.renkli ? yasi(p.d.t, this.an) : sinifi(p.d.mag)];
            c.fill();
            if (p.r > 2.5) {
                c.lineWidth = 1;
                c.strokeStyle = v("--halka");
                c.stroke();
            }
        }
        c.globalAlpha = 1;
        const s = this.noktalar.find((p) => p.d === this.secili);
        if (s) {
            c.beginPath();
            c.arc(s.x, s.y, s.r + 4, 0, 7);
            c.lineWidth = 2.5;
            c.strokeStyle = v("--ink");
            c.stroke();
        }
        c.restore();
    }
}
