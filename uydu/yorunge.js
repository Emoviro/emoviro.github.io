// SGP4/SDP4: yörünge öğelerinden konum ve hız hesabı.
// Kaynak: Hoots ve Roehrich, Spacetrack Report #3 (1980); Vallado, Crawford, Hujsak ve Kelso,
// "Revisiting Spacetrack Report #3" (AIAA 2006-6753). Sabitler WGS-72'dir, çünkü öğeler onunla üretilir.
// Çıktı TEME ekseninde km ve km/s. Doğruluğu yorunge.test.js'te makalenin kendi örnekleriyle sınanır.

const { sin, cos, sqrt, abs, atan2, pow, PI } = Math;
const TAU = 2 * PI;
export const RAD = PI / 180;
export const YARICAP = 6378.135;
const MU = 398600.8;
const XKE = 60 / sqrt(YARICAP ** 3 / MU);
const J2 = 0.001082616, J3 = -0.00000253881, J4 = -0.00000165597;
const J3OJ2 = J3 / J2;
const HIZ = YARICAP * XKE / 60;

// Güneş ve Ay terimleri
const ZNS = 1.19459e-5, ZES = 0.01675, ZNL = 1.5835218e-4, ZEL = 0.0549;
const DONUS = 4.37526908801129966e-3; // Dünya'nın dönüşü, radyan/dakika

const mod = (x) => { const y = x % TAU; return y < 0 ? y + TAU : y; };

// Greenwich yıldız zamanı (radyan). t: Unix milisaniyesi.
export function yildizZamani(t) {
    const u = (t / 86400e3 - 10957.5) / 36525;
    return mod((-6.2e-6 * u * u * u + 0.093104 * u * u + (876600 * 3600 + 8640184.812866) * u + 67310.54841) * RAD / 240);
}

// o: { t: öğelerin zamanı (Unix ms), n: günde tur, e, i, dugum, enberi, ort: derece, bstar }
export class Yorunge {
    constructor(o) {
        const e = o.e, i = o.i * RAD, dugum = o.dugum * RAD, enberi = o.enberi * RAD, ort = o.ort * RAD;
        const nk = o.n * TAU / 1440;
        this.t = o.t;
        this.e = e; this.i = i; this.dugum = dugum; this.enberi = enberi; this.ort = ort; this.b = o.bstar;

        // Kozai ortalama hareketinden Brouwer ortalama hareketine
        const c = cos(i), s = sin(i), c2 = c * c, c4 = c2 * c2;
        const om = 1 - e * e, rom = sqrt(om);
        const ak = pow(XKE / nk, 2 / 3);
        const d1 = 0.75 * J2 * (3 * c2 - 1) / (rom * om);
        let del = d1 / (ak * ak);
        const adel = ak * (1 - del * del - del * (1 / 3 + 134 * del * del / 81));
        del = d1 / (adel * adel);
        const n = this.n = nk / (1 + del);
        const a = pow(XKE / n, 2 / 3);
        const p = a * om, p2 = 1 / (p * p), rp = a * (1 - e);
        const con42 = 1 - 5 * c2;
        this.con41 = 3 * c2 - 1;
        this.x1 = 1 - c2;
        this.x7 = 7 * c2 - 1;
        this.gst = yildizZamani(o.t);

        // Hava direnci
        const yer = (rp - 1) * YARICAP;
        let s4 = 78 / YARICAP + 1, q = pow(42 / YARICAP, 4);
        if (yer < 156) {
            const h = yer < 98 ? 20 : yer - 78;
            q = pow((120 - h) / YARICAP, 4);
            s4 = h / YARICAP + 1;
        }
        const tsi = 1 / (a - s4), eta = this.eta = a * e * tsi, eta2 = eta * eta, eeta = e * eta;
        const psi = abs(1 - eta2), coef = q * pow(tsi, 4), coef1 = coef / pow(psi, 3.5);
        const cc1 = this.cc1 = this.b * coef1 * n * (a * (1 + 1.5 * eta2 + eeta * (4 + eta2))
            + 0.375 * J2 * tsi / psi * this.con41 * (8 + 3 * eta2 * (8 + eta2)));
        const cc3 = e > 1e-4 ? -2 * coef * tsi * J3OJ2 * n * s / e : 0;
        this.cc4 = 2 * n * coef1 * a * om * (eta * (2 + 0.5 * eta2) + e * (0.5 + 2 * eta2)
            - J2 * tsi / (a * psi) * (-3 * this.con41 * (1 - 2 * eeta + eta2 * (1.5 - 0.5 * eeta))
            + 0.75 * this.x1 * (2 * eta2 - eeta * (1 + eta2)) * cos(2 * enberi)));
        this.cc5 = 2 * coef1 * a * om * (1 + 2.75 * (eta2 + eeta) + eeta * eta2);

        // Dünya'nın basıklığından doğan kaymalar
        const t1 = 1.5 * J2 * p2 * n, t2 = 0.5 * t1 * J2 * p2, t3 = -0.46875 * J4 * p2 * p2 * n;
        this.mdot = n + 0.5 * t1 * rom * this.con41 + 0.0625 * t2 * rom * (13 - 78 * c2 + 137 * c4);
        this.wdot = -0.5 * t1 * con42 + 0.0625 * t2 * (7 - 114 * c2 + 395 * c4) + t3 * (3 - 36 * c2 + 49 * c4);
        const h1 = -t1 * c;
        this.odot = h1 + (0.5 * t2 * (4 - 19 * c2) + 2 * t3 * (3 - 7 * c2)) * c;
        this.wcof = this.b * cc3 * cos(enberi);
        this.mcof = e > 1e-4 ? -2 / 3 * coef * this.b / eeta : 0;
        this.ocof = 3.5 * om * h1 * cc1;
        this.t2 = 1.5 * cc1;
        this.uzunDonem(s, c);
        this.delmo = pow(1 + eta * cos(ort), 3);
        this.sinmo = sin(ort);

        this.derin = TAU / n >= 225;
        this.basit = this.derin || rp < 220 / YARICAP + 1;
        if (this.derin) this.derinKur(s, c, a);
        if (!this.basit) {
            const k = cc1 * cc1;
            this.d2 = 4 * a * tsi * k;
            const g = this.d2 * tsi * cc1 / 3;
            this.d3 = (17 * a + s4) * g;
            this.d4 = 0.5 * g * a * tsi * (221 * a + 31 * s4) * cc1;
            this.t3 = this.d2 + 2 * k;
            this.t4 = 0.25 * (3 * this.d3 + cc1 * (12 * this.d2 + 10 * k));
            this.t5 = 0.2 * (3 * this.d4 + 12 * cc1 * this.d3 + 6 * this.d2 * this.d2 + 15 * k * (2 * this.d2 + k));
        }
    }

    uzunDonem(s, c) {
        this.xl = -0.25 * J3OJ2 * s * (3 + 5 * c) / (abs(c + 1) > 1.5e-12 ? 1 + c : 1.5e-12);
        this.ay = -0.5 * J3OJ2 * s;
    }

    // Periyodu 225 dakikayı aşan uydular: Güneş ile Ay'ın çekimi ve Dünya ile rezonans
    derinKur(sini, cosi, a) {
        const { e, n } = this, e2 = e * e, b2 = 1 - e2, rb = sqrt(b2);
        const so = sin(this.dugum), co = cos(this.dugum), sw = sin(this.enberi), cw = cos(this.enberi);
        const gun = this.t / 86400e3 + 25567.5; // 31 Aralık 1899 12.00'den bu yana
        const xno = (4.523602 - 9.2422029e-4 * gun) % TAU;
        const st = sin(xno), ct = cos(xno);
        const zcil = 0.91375164 - 0.03568096 * ct, zsil = sqrt(1 - zcil * zcil);
        const zshl = 0.089683511 * st / zsil, zchl = sqrt(1 - zshl * zshl);
        const gam = 5.8351514 + 0.001944368 * gun;
        const zx = gam - xno + atan2(0.39785416 * st / zsil, zchl * ct + 0.91744867 * zshl * st);

        const etki = (cc, zcg, zsg, zci, zsi, zch, zsh) => {
            const a1 = zcg * zch + zsg * zci * zsh, a3 = -zsg * zch + zcg * zci * zsh;
            const a7 = -zcg * zsh + zsg * zci * zch, a8 = zsg * zsi;
            const a9 = zsg * zsh + zcg * zci * zch, a10 = zcg * zsi;
            const a2 = cosi * a7 + sini * a8, a4 = cosi * a9 + sini * a10;
            const a5 = -sini * a7 + cosi * a8, a6 = -sini * a9 + cosi * a10;
            const x1 = a1 * cw + a2 * sw, x2 = a3 * cw + a4 * sw, x3 = -a1 * sw + a2 * cw, x4 = -a3 * sw + a4 * cw;
            const x5 = a5 * sw, x6 = a6 * sw, x7 = a5 * cw, x8 = a6 * cw;
            const z31 = 12 * x1 * x1 - 3 * x3 * x3, z32 = 24 * x1 * x2 - 6 * x3 * x4, z33 = 12 * x2 * x2 - 3 * x4 * x4;
            const s3 = cc / n, s2 = -0.5 * s3 / rb, s4 = s3 * rb;
            return {
                s1: -15 * e * s4, s2, s3, s4, s5: x1 * x3 + x2 * x4, s6: x2 * x3 + x1 * x4, s7: x2 * x4 - x1 * x3,
                z1: 2 * (3 * (a1 * a1 + a2 * a2) + z31 * e2) + b2 * z31,
                z2: 2 * (6 * (a1 * a3 + a2 * a4) + z32 * e2) + b2 * z32,
                z3: 2 * (3 * (a3 * a3 + a4 * a4) + z33 * e2) + b2 * z33,
                z11: -6 * a1 * a5 + e2 * (-24 * x1 * x7 - 6 * x3 * x5),
                z12: -6 * (a1 * a6 + a3 * a5) + e2 * (-24 * (x2 * x7 + x1 * x8) - 6 * (x3 * x6 + x4 * x5)),
                z13: -6 * a3 * a6 + e2 * (-24 * x2 * x8 - 6 * x4 * x6),
                z21: 6 * a2 * a5 + e2 * (24 * x1 * x5 - 6 * x3 * x7),
                z22: 6 * (a4 * a5 + a2 * a6) + e2 * (24 * (x2 * x5 + x1 * x6) - 6 * (x4 * x7 + x3 * x8)),
                z23: 6 * a4 * a6 + e2 * (24 * x2 * x6 - 6 * x4 * x8),
                z31, z32, z33
            };
        };
        const g = etki(2.9864797e-6, 0.1945905, -0.98088458, 0.91744867, 0.39785416, co, so);
        const ay = etki(4.7968065e-7, cos(zx), sin(zx), zcil, zsil, zchl * co + zshl * so, so * zchl - co * zshl);

        // Dönemli etkilerin katsayıları
        const donem = (k, z) => ({
            e2: 2 * k.s1 * k.s6, e3: 2 * k.s1 * k.s7,
            i2: 2 * k.s2 * k.z12, i3: 2 * k.s2 * (k.z13 - k.z11),
            l2: -2 * k.s3 * k.z2, l3: -2 * k.s3 * (k.z3 - k.z1), l4: -2 * k.s3 * (-21 - 9 * e2) * z,
            g2: 2 * k.s4 * k.z32, g3: 2 * k.s4 * (k.z33 - k.z31), g4: -18 * k.s4 * z,
            h2: -2 * k.s2 * k.z22, h3: -2 * k.s2 * (k.z23 - k.z21)
        });
        this.gunes = donem(g, ZES);
        this.ay2 = donem(ay, ZEL);
        this.zmol = mod(4.7199672 + 0.2299715 * gun - gam);
        this.zmos = mod(6.2565837 + 0.017201977 * gun);

        // Sürekli etkiler
        const duz = this.i < 5.2359877e-2 || this.i > PI - 5.2359877e-2;
        const shs = duz ? 0 : -ZNS * g.s2 * (g.z21 + g.z23) / sini;
        const shl = duz ? 0 : -ZNL * ay.s2 * (ay.z21 + ay.z23);
        this.dedt = g.s1 * ZNS * g.s5 + ay.s1 * ZNL * ay.s5;
        this.didt = g.s2 * ZNS * (g.z11 + g.z13) + ay.s2 * ZNL * (ay.z11 + ay.z13);
        this.dmdt = -ZNS * g.s3 * (g.z1 + g.z3 - 14 - 6 * e2) - ZNL * ay.s3 * (ay.z1 + ay.z3 - 14 - 6 * e2);
        this.dwdt = g.s4 * ZNS * (g.z31 + g.z33 - 6) - cosi * shs + ay.s4 * ZNL * (ay.z31 + ay.z33 - 6);
        this.dodt = shs;
        if (sini !== 0) {
            this.dwdt -= cosi / sini * shl;
            this.dodt += shl / sini;
        }

        // Rezonans: 1 = yer eşzamanlı, 2 = yarım günlük ve basık (Molniya gibi)
        this.rez = n > 0.0034906585 && n < 0.0052359877 ? 1 : n >= 8.26e-3 && n <= 9.24e-3 && e >= 0.5 ? 2 : 0;
        if (!this.rez) return;
        const av = 1 / a, th = this.gst;
        if (this.rez === 1) {
            const k = 3 * n * n * av * av, f = 1 + cosi;
            this.del1 = k * (0.9375 * sini * sini * (1 + 3 * cosi) - 0.75 * f) * (1 + 2 * e2) * 2.1460748e-6 * av;
            this.del2 = 2 * k * 0.75 * f * f * (1 + e2 * (-2.5 + 0.8125 * e2)) * 1.7891679e-6;
            this.del3 = 3 * k * 1.875 * f * f * f * (1 + e2 * (-6 + 6.60937 * e2)) * 2.2123015e-7 * av;
            this.lam = mod(this.ort + this.dugum + this.enberi - th);
            this.fark = this.mdot + this.wdot + this.odot - DONUS + this.dmdt + this.dwdt + this.dodt - n;
        } else {
            const e3 = e * e2, kub = (k0, k1, k2, k3) => k0 + k1 * e + k2 * e2 + k3 * e3;
            const alt = e <= 0.65, alt7 = e < 0.7;
            const g201 = -0.306 - (e - 0.64) * 0.44;
            const g211 = alt ? kub(3.616, -13.247, 16.29, 0) : kub(-72.099, 331.819, -508.738, 266.724);
            const g310 = alt ? kub(-19.302, 117.39, -228.419, 156.591) : kub(-346.844, 1582.851, -2415.925, 1246.113);
            const g322 = alt ? kub(-18.9068, 109.7927, -214.6334, 146.5816) : kub(-342.585, 1554.908, -2366.899, 1215.972);
            const g410 = alt ? kub(-41.122, 242.694, -471.094, 313.953) : kub(-1052.797, 4758.686, -7193.992, 3651.957);
            const g422 = alt ? kub(-146.407, 841.88, -1629.014, 1083.435) : kub(-3581.69, 16178.11, -24462.77, 12422.52);
            const g520 = alt ? kub(-532.114, 3017.977, -5740.032, 3708.276)
                : e > 0.715 ? kub(-5149.66, 29936.92, -54087.36, 31324.56) : kub(1464.74, -4664.75, 3763.64, 0);
            const g533 = alt7 ? kub(-919.2277, 4988.61, -9064.77, 5542.21) : kub(-37995.78, 161616.52, -229838.2, 109377.94);
            const g521 = alt7 ? kub(-822.71072, 4568.6173, -8491.4146, 5337.524) : kub(-51752.104, 218913.95, -309468.16, 146349.42);
            const g532 = alt7 ? kub(-853.666, 4690.25, -8624.77, 5341.4) : kub(-40023.88, 170470.89, -242699.48, 115605.82);
            const c2 = cosi * cosi, s2 = sini * sini;
            const f220 = 0.75 * (1 + 2 * cosi + c2), f221 = 1.5 * s2;
            const f321 = 1.875 * sini * (1 - 2 * cosi - 3 * c2), f322 = -1.875 * sini * (1 + 2 * cosi - 3 * c2);
            const f441 = 35 * s2 * f220, f442 = 39.375 * s2 * s2;
            const f522 = 9.84375 * sini * (s2 * (1 - 2 * cosi - 5 * c2) + 0.33333333 * (-2 + 4 * cosi + 6 * c2));
            const f523 = sini * (4.92187512 * s2 * (-2 - 4 * cosi + 10 * c2) + 6.56250012 * (1 + 2 * cosi - 3 * c2));
            const f542 = 29.53125 * sini * (2 - 8 * cosi + c2 * (-12 + 8 * cosi + 10 * c2));
            const f543 = 29.53125 * sini * (-2 - 8 * cosi + c2 * (12 + 8 * cosi - 10 * c2));
            const k2 = 3 * n * n * av * av, k3 = k2 * av, k4 = k3 * av, k5 = k4 * av;
            this.d = [
                k2 * 1.7891679e-6 * f220 * g201, k2 * 1.7891679e-6 * f221 * g211,
                k3 * 3.7393792e-7 * f321 * g310, k3 * 3.7393792e-7 * f322 * g322,
                2 * k4 * 7.3636953e-9 * f441 * g410, 2 * k4 * 7.3636953e-9 * f442 * g422,
                k5 * 1.1428639e-7 * f522 * g520, k5 * 1.1428639e-7 * f523 * g532,
                2 * k5 * 2.1765803e-9 * f542 * g521, 2 * k5 * 2.1765803e-9 * f543 * g533
            ];
            this.lam = mod(this.ort + 2 * this.dugum - 2 * th);
            this.fark = this.mdot + this.dmdt + 2 * (this.odot + this.dodt - DONUS) - n;
        }
        this.li = this.lam; this.ni = n; this.at = 0;
    }

    turev(li, at) {
        if (this.rez === 1) {
            const { del1, del2, del3 } = this;
            const a = li - 0.13130908, b = 2 * (li - 2.8843198), c = 3 * (li - 0.37448087);
            return [del1 * sin(a) + del2 * sin(b) + del3 * sin(c), del1 * cos(a) + 2 * del2 * cos(b) + 3 * del3 * cos(c)];
        }
        const d = this.d, w = this.enberi + this.wdot * at, w2 = 2 * w, l2 = 2 * li;
        const g22 = 5.7686396, g32 = 0.95240898, g44 = 1.8014998, g52 = 1.050833, g54 = 4.4108898;
        const a = [w2 + li - g22, li - g22, w + li - g32, -w + li - g32, w2 + l2 - g44, l2 - g44,
            w + li - g52, -w + li - g52, w + l2 - g54, -w + l2 - g54];
        let x = 0, y = 0;
        for (let k = 0; k < 10; k++) {
            x += d[k] * sin(a[k]);
            y += d[k] * cos(a[k]) * (k === 4 || k === 5 || k > 7 ? 2 : 1);
        }
        return [x, y];
    }

    // cikti[k..k+5] = konum ve hız. Yörünge artık geçerli değilse (düşmüş ya da öğeler eski) false.
    konum(zaman, cikti, k = 0) {
        const t = (zaman - this.t) / 60e3, t2 = t * t;
        const mdf = this.ort + this.mdot * t, wdf = this.enberi + this.wdot * t;
        let w = wdf, m = mdf, o = this.dugum + this.odot * t + this.ocof * t2;
        let ta = 1 - this.cc1 * t, te = this.b * this.cc4 * t, tl = this.t2 * t2;
        let n = this.n, e = this.e, i = this.i;
        if (!this.basit) {
            const f = this.wcof * t + this.mcof * (pow(1 + this.eta * cos(mdf), 3) - this.delmo);
            const t3 = t2 * t, t4 = t3 * t;
            m = mdf + f;
            w = wdf - f;
            ta -= this.d2 * t2 + this.d3 * t3 + this.d4 * t4;
            te += this.b * this.cc5 * (sin(m) - this.sinmo);
            tl += this.t3 * t3 + t4 * (this.t4 + t * this.t5);
        }
        if (this.derin) {
            e += this.dedt * t; i += this.didt * t; w += this.dwdt * t; o += this.dodt * t; m += this.dmdt * t;
            if (this.rez) {
                if (this.at === 0 || t * this.at <= 0 || abs(t) < abs(this.at)) { this.at = 0; this.ni = this.n; this.li = this.lam; }
                const adim = t > 0 ? 720 : -720;
                let [nd, nn] = this.turev(this.li, this.at), ld = this.ni + this.fark;
                while (abs(t - this.at) >= 720) {
                    this.li += ld * adim + nd * 259200;
                    this.ni += nd * adim + nn * ld * 259200;
                    this.at += adim;
                    [nd, nn] = this.turev(this.li, this.at);
                    ld = this.ni + this.fark;
                }
                const f = t - this.at;
                n = this.ni + nd * f + nn * ld * f * f * 0.5;
                const l = this.li + ld * f + nd * f * f * 0.5, th = mod(this.gst + t * DONUS);
                m = this.rez === 1 ? l - o - w + th : l - 2 * o + 2 * th;
            }
        }
        if (n <= 0) return false;
        const a = pow(XKE / n, 2 / 3) * ta * ta;
        n = XKE / pow(a, 1.5);
        e -= te;
        if (!(e < 1 && e >= -0.001)) return false;
        if (e < 1e-6) e = 1e-6;
        m += this.n * tl;

        let xl = this.xl, ay = this.ay, con41 = this.con41, x1 = this.x1, x7 = this.x7, si, ci;
        if (this.derin) {
            o %= TAU; w = mod(w); m = mod(m);
            const g = this.gunes, h = this.ay2;
            const zs = this.zmos + ZNS * t, zl = this.zmol + ZNL * t;
            const fs = zs + 2 * ZES * sin(zs), fl = zl + 2 * ZEL * sin(zl);
            const ss = sin(fs), sl = sin(fl);
            const s2 = 0.5 * ss * ss - 0.25, s3 = -0.5 * ss * cos(fs), l2 = 0.5 * sl * sl - 0.25, l3 = -0.5 * sl * cos(fl);
            const pi = g.i2 * s2 + g.i3 * s3 + h.i2 * l2 + h.i3 * l3;
            const pl = g.l2 * s2 + g.l3 * s3 + g.l4 * ss + h.l2 * l2 + h.l3 * l3 + h.l4 * sl;
            const pg = g.g2 * s2 + g.g3 * s3 + g.g4 * ss + h.g2 * l2 + h.g3 * l3 + h.g4 * sl;
            const ph = g.h2 * s2 + g.h3 * s3 + h.h2 * l2 + h.h3 * l3;
            e += g.e2 * s2 + g.e3 * s3 + h.e2 * l2 + h.e3 * l3;
            i += pi;
            si = sin(i); ci = cos(i);
            if (i >= 0.2) {
                w += pg - ci * ph / si;
                o += ph / si;
                m += pl;
            } else {
                // Eğim sıfıra yakınken düğüm belirsizleşir (Lyddane düzeltmesi)
                const so = sin(o), co = cos(o);
                const al = si * so + ph * co + pi * ci * so, be = si * co - ph * so + pi * ci * co;
                const ls = m + w + pl + pg + (ci - pi * si) * o, eski = o;
                o = atan2(al, be);
                if (abs(eski - o) > PI) o += o < eski ? TAU : -TAU;
                m += pl;
                w = ls - m - ci * o;
            }
            if (i < 0) { i = -i; o += PI; w -= PI; si = -si; }
            if (e < 0 || e > 1) return false;
            this.uzunDonem(si, ci);
            xl = this.xl; ay = this.ay;
            const c2 = ci * ci;
            con41 = 3 * c2 - 1; x1 = 1 - c2; x7 = 7 * c2 - 1;
        } else {
            si = sin(i); ci = cos(i);
        }

        // Kepler denklemi
        const ax = e * cos(w), q = 1 / (a * (1 - e * e)), ayn = e * sin(w) + q * ay;
        const u = mod(m + w + q * xl * ax);
        let E = u, sE, cE;
        for (let k = 0; k < 10; k++) {
            sE = sin(E); cE = cos(E);
            let f = (u - ayn * cE + ax * sE - E) / (1 - cE * ax - sE * ayn);
            if (abs(f) >= 0.95) f = f > 0 ? 0.95 : -0.95;
            E += f;
            if (abs(f) < 1e-12) break;
        }
        const ec = ax * cE + ayn * sE, es = ax * sE - ayn * cE, el = ax * ax + ayn * ayn, pl = a * (1 - el);
        if (pl < 0) return false;
        const rl = a * (1 - ec), rd = sqrt(a) * es / rl, rv = sqrt(pl) / rl, be = sqrt(1 - el), g = es / (1 + be);
        const su = a / rl * (sE - ayn - ax * g), cu = a / rl * (cE - ax + ayn * g);
        const s2 = 2 * su * cu, c2 = 1 - 2 * su * su, k1 = 0.5 * J2 / pl, k2 = k1 / pl;
        const r = rl * (1 - 1.5 * k2 * be * con41) + 0.5 * k1 * x1 * c2;
        if (!(r >= 1)) return false;
        const v = atan2(su, cu) - 0.25 * k2 * x7 * s2, O = o + 1.5 * k2 * ci * s2, I = i + 1.5 * k2 * ci * si * c2;
        const mv = (rd - n * k1 * x1 * s2 / XKE) * HIZ, rw = (rv + n * k1 * (x1 * c2 + 1.5 * con41) / XKE) * HIZ;
        const sv = sin(v), cv = cos(v), sO = sin(O), cO = cos(O), sI = sin(I), cI = cos(I);
        const ux = -sO * cI * sv + cO * cv, uy = cO * cI * sv + sO * cv, uz = sI * sv;
        const R = r * YARICAP;
        cikti[k] = R * ux; cikti[k + 1] = R * uy; cikti[k + 2] = R * uz;
        cikti[k + 3] = mv * ux + rw * (-sO * cI * cv - cO * sv);
        cikti[k + 4] = mv * uy + rw * (cO * cI * cv - sO * sv);
        cikti[k + 5] = mv * uz + rw * sI * cv;
        return true;
    }
}
