// Hazır modeli (model/ klasörü) olmayan uydular burada çizilir. GCAT her cisim için kısa bir biçim tarifi ("Box + 2 Pan", "Cyl + Ant") ile gövde boyunu,
// çapını ve açık hâldeki genişliğini metre olarak verir; model bunlardan kurulur.
// Kalabalık eski aileler bilinen düzenlerine göre ayrıca kuruldu. Renkler temsilîdir.
// Eksenler: x uçuş yönü, y yörüngeye dik, z Dünya'nın tersi. Birim metre.

const { sin, cos, max, min, hypot, PI } = Math;
const TAU = 2 * PI;
const ALTIN = [0.8, 0.6, 0.28], GUMUS = [0.72, 0.73, 0.75], BEYAZ = [0.88, 0.88, 0.86], GRI = [0.5, 0.52, 0.54], KOYU = [0.2, 0.21, 0.23];
const HUCRE = [0.12, 0.2, 0.43], HUCRE2 = [0.15, 0.25, 0.51], TURUNCU = [0.72, 0.42, 0.18];

class Orgu {
    constructor() { this.v = []; }

    ucgen(a, b, c, r, n) {
        if (!n) {
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...m) || 1;
            n = [m, m, m].map((x) => x.map((y) => y / l));
        }
        [a, b, c].forEach((p, i) => this.v.push(...p, ...n[i], ...r));
    }

    dortgen(a, b, c, d, r) { this.ucgen(a, b, c, r); this.ucgen(a, c, d, r); }

    // Merkezi m, kenarları b olan kutu. ust: üst yüzün alta oranı (yamuk gövdeler için)
    kutu([x, y, z], [bx, by, bz], r, ust = 1) {
        const X = bx / 2, Y = by / 2, Z = bz / 2, k = (i, j, l) => [x + i * X * (l > 0 ? ust : 1), y + j * Y * (l > 0 ? ust : 1), z + l * Z];
        this.dortgen(k(-1, -1, 1), k(1, -1, 1), k(1, 1, 1), k(-1, 1, 1), r);
        this.dortgen(k(-1, 1, -1), k(1, 1, -1), k(1, -1, -1), k(-1, -1, -1), r);
        this.dortgen(k(1, -1, -1), k(1, 1, -1), k(1, 1, 1), k(1, -1, 1), r);
        this.dortgen(k(-1, 1, -1), k(-1, -1, -1), k(-1, -1, 1), k(-1, 1, 1), r);
        this.dortgen(k(1, 1, -1), k(-1, 1, -1), k(-1, 1, 1), k(1, 1, 1), r);
        this.dortgen(k(-1, -1, -1), k(1, -1, -1), k(1, -1, 1), k(-1, -1, 1), r);
    }

    // p noktasından eksen (0 x, 1 y, 2 z) boyunca, yarıçapı r1'den r2'ye değişen gövde. N kenarlı.
    silindir(p, boy, r1, r2, renk, N = 20, eksen = 2) {
        const e = (a, r, h) => {
            const c = [r * cos(a), r * sin(a), h], d = eksen === 2 ? c : eksen === 0 ? [c[2], c[0], c[1]] : [c[1], c[2], c[0]];
            return d.map((v, i) => v + p[i]);
        };
        const yon = (a) => e(a, 1, 0).map((v, i) => v - p[i]);
        const sert = N <= 8;
        for (let i = 0; i < N; i++) {
            const a = (i / N) * TAU, b = ((i + 1) / N) * TAU;
            const q = [e(a, r1, 0), e(b, r1, 0), e(b, r2, boy), e(a, r2, boy)];
            if (sert) this.dortgen(...q, renk);
            else {
                const na = yon(a), nb = yon(b);
                this.ucgen(q[0], q[1], q[2], renk, [na, nb, nb]);
                this.ucgen(q[0], q[2], q[3], renk, [na, nb, na]);
            }
            if (r1) this.ucgen(e(0, 0, 0), q[1], q[0], renk);
            if (r2) this.ucgen(e(0, 0, boy), q[3], q[2], renk);
        }
    }

    kure(m, r, renk, bas = [1, 1, 1], N = 18) {
        const e = (i, j) => { const a = (i / N) * TAU, b = (j / (N / 2) - 0.5) * PI; return [cos(b) * cos(a), cos(b) * sin(a), sin(b)]; };
        const y = (n) => n.map((v, i) => m[i] + v * r * bas[i]);
        for (let j = 0; j < N / 2; j++) for (let i = 0; i < N; i++) {
            const a = e(i, j), b = e(i + 1, j), c = e(i + 1, j + 1), d = e(i, j + 1);
            this.ucgen(y(a), y(b), y(c), renk, [a, b, c]);
            this.ucgen(y(a), y(c), y(d), renk, [a, c, d]);
        }
    }

    // Yirmi yüzlü: her yanı güneş hücresi kaplı küçük uydular
    cokYuzlu(r) {
        const f = (1 + Math.sqrt(5)) / 2, k = r / hypot(1, f);
        const v = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]].map((p) => p.map((x) => x * k));
        [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6],
            [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].forEach((t, i) => this.ucgen(...t.map((j) => v[j]), i % 2 ? HUCRE : HUCRE2));
    }

    // m merkezli güneş paneli: eksen boyunca boy, dik yönde en. Bölmeler ayrı çizilir.
    panel(m, eksen, boy, en, dik = eksen === 0 ? 1 : 0) {
        const n = max(1, min(8, Math.round(boy / (en * 0.8)))), k = max(0.01, min(boy, en) * 0.03), d = boy / n;
        for (let i = 0; i < n; i++) {
            const p = [...m], b = [k, k, k];
            p[eksen] += (i + 0.5) * d - boy / 2;
            b[eksen] = d * 0.95; b[dik] = en;
            this.kutu(p, b, i % 2 ? HUCRE : HUCRE2);
        }
    }

    cubuk(a, b, k, renk = GRI) {
        const d = b.map((v, i) => v - a[i]), l = hypot(...d) || 1, u = d.map((v) => v / l);
        const s = Math.abs(u[2]) < 0.9 ? [u[1], -u[0], 0] : [0, u[2], -u[1]], sl = hypot(...s), p = s.map((v) => v / sl * k / 2);
        const q = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
        const e = (o, i, j) => o.map((v, t) => v + p[t] * i + q[t] * j);
        for (const [i, j, i2, j2] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) this.dortgen(e(a, i, j), e(a, i2, j2), e(b, i2, j2), e(b, i, j), renk);
    }

    // Çanak anten. yon: açıklığın baktığı eksen ve işaret, örneğin [2, -1] Dünya'ya bakar.
    canak(p, r, [eksen, isaret], renk = BEYAZ) {
        const N = 36, H = 6;
        const cevir = (c) => (eksen === 2 ? c : eksen === 0 ? [c[2], c[0], c[1]] : [c[1], c[2], c[0]]);
        const e = (i, j) => { const a = (i / N) * TAU, o = j / H; return cevir([o * r * cos(a), o * r * sin(a), isaret * o * o * r * 0.45]).map((v, t) => v + p[t]); };
        const n = (i, j) => { const a = (i / N) * TAU, q = 0.9 * j / H, l = hypot(q, 1); return cevir([-q * cos(a) / l, -q * sin(a) / l, isaret / l]); };
        for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) {
            const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], k = q.map((x) => e(...x)), m = q.map((x) => n(...x));
            this.ucgen(k[0], k[1], k[2], renk, [m[0], m[1], m[2]]);
            this.ucgen(k[0], k[2], k[3], renk, [m[0], m[2], m[3]]);
        }
        const u = [...p];
        u[eksen] += isaret * r * 0.9;
        this.cubuk(p, u, r * 0.05);
    }
}

// ---- Hazır modeli bulunmayan aileler ----
// Bilinen düzenlerine göre kuruldu; ölçüler katalogdan gelir.
const GUMUS2 = [0.62, 0.64, 0.68], SIYAH = [0.09, 0.09, 0.11];
// Güneş hücresi kaplı silindir: dikey şeritler arasında ince açık çizgiler
const hucreli = (o, z, boy, r, N = 24, sira = 3) => {
    o.silindir([0, 0, z], boy, r * 0.985, r * 0.985, GUMUS, N);
    for (let i = 0; i < N; i++) for (let j = 0; j < sira; j++) {
        const a = (i + 0.07) / N * TAU, b = (i + 0.93) / N * TAU, z1 = z + boy * (j + 0.05) / sira, z2 = z + boy * (j + 0.95) / sira;
        o.dortgen([r * cos(a), r * sin(a), z1], [r * cos(b), r * sin(b), z1], [r * cos(b), r * sin(b), z2], [r * cos(a), r * sin(a), z2], (i + j) % 2 ? HUCRE : HUCRE2);
    }
};
// İki yanda kanat: V biçimli bağlantı, aralıklı paneller, arka yüzde açık renkli taşıyıcı
const kanatlar = (o, bas, boy, en, z = 0, x = 0) => {
    const n = max(1, min(6, Math.round(boy / (en * 0.9)))), d = boy / n, k = max(0.012, en * 0.018);
    for (const s of [-1, 1]) {
        const y = (t) => s * (bas + t);
        for (const t of [-1, 1]) o.cubuk([x, s * bas * 0.55, z], [x + t * en * 0.36, y(0), z], en * 0.035);
        for (let i = 0; i < n; i++) {
            const m = [x, y((i + 0.5) * d), z];
            o.kutu(m, [en, d * 0.965, k], GUMUS2);
            o.kutu([m[0], m[1], z + k * 0.6], [en * 0.97, d * 0.94, k * 0.5], i % 2 ? HUCRE : HUCRE2);
            if (i) for (const t of [-0.3, 0.3]) o.kutu([x + t * en, y(i * d), z], [en * 0.05, d * 0.07, k * 2], GRI);
        }
    }
};

// Üç eksenli sabit yörünge uydusu: folyo gövde, kuzey ve güney yüzünde beyaz ısı atıcılar, iki yanda açılan çanaklar,
// Dünya yüzünde besleme boynuzları, arkada yörünge motoru
const sabit = (canakSayi, kaplama) => (o, L, D, S) => {
    const h = min(L || 3, D * 1.6), k = max((S - D) / 2, D), w = D * 0.9;
    o.kutu([0, 0, 0], [w, w, h], kaplama);
    for (const s of [-1, 1]) {
        for (const t of [-0.25, 0.25]) o.kutu([0, s * w * 0.51, t * h * 0.94], [w * 1.04, w * 0.025, h * 0.45], BEYAZ);
        o.kutu([s * w * 0.505, 0, h * 0.1], [w * 0.02, w * 0.5, h * 0.4], GUMUS2);
        for (const [y, z] of [[-0.38, 0.42], [0.38, 0.42], [-0.38, -0.36], [0.38, -0.36]]) o.silindir([s * w * 0.51, y * w, z * h], w * 0.05, w * 0.025, w * 0.012, KOYU, 10);
    }
    // Dünya yüzü
    const z = -h / 2;
    o.kutu([0, 0, z - w * 0.03], [w * 0.92, w * 0.92, w * 0.06], KOYU);
    o.kutu([0, 0, z - w * 0.14], [w * 0.34, w * 0.42, w * 0.2], kaplama);
    for (const [x, y, r, b] of [[-0.3, -0.28, 0.08, 0.26], [0.3, -0.28, 0.08, 0.26], [0.3, 0.3, 0.06, 0.2], [-0.3, 0.3, 0.06, 0.2], [0, 0.34, 0.045, 0.34]]) o.silindir([x * w, y * w, z - w * (b + 0.04)], w * b, w * r, w * r * 0.4, GUMUS2, 16);
    for (let i = 0; i < 6; i++) o.silindir([(i % 2 - 0.5) * w * 0.15, (Math.floor(i / 2) - 1) * w * 0.13, z - w * 0.34], w * 0.1, w * 0.05, w * 0.025, GUMUS, 12);
    for (let i = 0; i < canakSayi; i++) {
        const s = i % 2 ? -1 : 1, r = w * 0.56, x = s * (w * 0.5 + r * 1.12), p = [x, 0, z + h * 0.16];
        o.canak(p, r, [2, -1]);
        for (const t of [-1, 1]) o.cubuk([s * w * 0.5, t * w * 0.22, z + h * 0.1], [x - s * r * 0.35, t * w * 0.1, p[2] + r * 0.03], w * 0.035, KOYU);
    }
    // Yörünge motoru
    o.silindir([0, 0, h / 2], w * 0.05, w * 0.34, w * 0.34, GUMUS2, 28);
    o.silindir([0, 0, h / 2 + w * 0.05], w * 0.26, w * 0.05, w * 0.17, KOYU, 24);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.silindir([x * w * 0.4, y * w * 0.4, h / 2], w * 0.07, w * 0.02, w * 0.04, GRI, 12);
    kanatlar(o, w * 0.5 + k * 0.16, k * 0.84, min(w * 0.95, k * 0.5));
};
// Dönerek dengelenen haberleşme uydusu: hücre kaplı tambur, tepede sabit duran çanak
const tambur = (o, L, D) => {
    const r = D / 2, g = L * 0.68, c = min(r * 0.92, L * 0.2);
    hucreli(o, -L / 2, g * 0.52, r); hucreli(o, -L / 2 + g * 0.55, g * 0.45, r);
    o.silindir([0, 0, -L / 2 + g * 0.52], g * 0.03, r * 0.99, r * 0.99, GUMUS2, 24);
    o.silindir([0, 0, -L / 2 + g], L * 0.03, r * 0.95, r * 0.8, SIYAH, 24);
    o.canak([-r * 0.1, 0, L / 2 - c], c, [0, 1]);
    o.cubuk([-r * 0.5, 0, -L / 2 + g], [-r * 0.1, 0, L / 2 - c], r * 0.12);
    o.kutu([r * 0.75, 0, L / 2 - c * 1.2], [r * 0.2, r * 0.5, r * 0.25], KOYU);
    o.cubuk([r * 0.6, 0, -L / 2 + g], [r * 0.75, 0, L / 2 - c * 1.2], r * 0.08);
};
// KAUR-3 gövdesi: basınçlı silindir, çevresinde ısı atıcı, iki geniş kanat
const kaur3 = (yuk) => (o, L, D, S) => {
    const r = D * 0.32, k = max((S - D) / 2, D);
    o.silindir([0, 0, -L * 0.15], L * 0.62, r, r, GUMUS2);
    o.silindir([0, 0, L * 0.02], L * 0.26, D / 2, D / 2, BEYAZ, 24);
    o.silindir([0, 0, L * 0.47], L * 0.08, r * 0.7, r * 0.4, KOYU);
    kanatlar(o, D * 0.55 + k * 0.08, k * 0.9, D * 0.95, L * 0.15);
    yuk(o, L, D, r);
};

const AILE = [
    // İlk Iridium'lar: üç parlak anten kapağı
    [/^LM700$/, (o) => {
        o.silindir([0, 0, -1.8], 3.6, 0.65, 0.65, ALTIN, 3);
        for (let i = 0; i < 3; i++) {
            const a = (i / 3) * TAU + PI / 3, c = cos(a), s = sin(a), p = (r, t, z) => [c * r - s * t, s * r + c * t, z];
            o.dortgen(p(0.45, -0.43, -1.6), p(0.45, 0.43, -1.6), p(1.5, 0.43, -3), p(1.5, -0.43, -3), GUMUS);
        }
        for (const s of [-1, 1]) { o.cubuk([0, s * 0.4, 1.5], [0, s * 1.2, 1.5], 0.08); o.panel([0, s * 2.9, 1.5], 1, 3.4, 1.2); }
    }],
    // Strela-1: her yüzü güneş hücresi kaplı, küreye yakın çok yüzlü
    [/^Strela-1/, (o) => {
        const R = 0.4, H = [-0.92, -0.38, 0.38, 0.92], N = 8, e = (i, j) => { const a = i / N * TAU, r = R * Math.sqrt(1 - H[j] * H[j]); return [r * cos(a), r * sin(a), H[j] * R]; };
        for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) {
            const q = [e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1)], m = [0, 1, 2].map((t) => (q[0][t] + q[1][t] + q[2][t] + q[3][t]) / 4);
            o.dortgen(...q, GUMUS);
            o.dortgen(...q.map((p) => p.map((v, t) => (m[t] + (v - m[t]) * 0.86) * 1.012)), i % 2 ? HUCRE : HUCRE2);
        }
        o.silindir([0, 0, -0.372], 0.01, 0.15, 0.15, GUMUS2, 16); o.silindir([0, 0, 0.362], 0.01, 0.15, 0.15, GUMUS2, 16);
        for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; o.cubuk([0.1 * cos(a), 0.1 * sin(a), -0.37], [0.36 * cos(a), 0.36 * sin(a), -0.62], 0.012); }
    }],
    [/^(HS-3\d\d|INTELSAT 3$|DSCS II$)/, tambur],
    [/^(HS|BSS)-601/, sabit(2, SIYAH)],
    [/^(AS[3457]000|FS INTELSAT|A2100|Series 4000|DS-2000|Eurostar|Spacebus|DFH-3|DFH-5|ECS|Ekspress|I4K|I6K|HS-702|Geizer|Turksat 6)/, sabit(2, ALTIN)],
    // Raduga: Dünya yüzünde çanaklar ve boynuzlar
    [/^Raduga/, kaur3((o, L, D, r) => { for (const s of [-1, 1]) o.canak([s * D * 0.42, 0, -L * 0.3], D * 0.3, [2, -1]); o.silindir([0, 0, -L * 0.4], L * 0.25, D * 0.1, r * 0.8, GUMUS2); })],
    [/^Gorizont/, kaur3((o, L, D, r) => { o.canak([0, 0, -L * 0.32], D * 0.34, [2, -1]); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.canak([x * D * 0.36, y * D * 0.36, -L * 0.22], D * 0.17, [2, -1]); o.silindir([0, 0, -L * 0.3], L * 0.15, r * 0.4, r * 0.8, GUMUS2); })],
    // Ekran: televizyon yayını için 200 sarmal antenli büyük levha
    [/^Ekran/, kaur3((o, L, D, r) => {
        const w = D * 1.7, z = -L * 0.36;
        o.kutu([0, 0, z], [w, w, L * 0.02], GUMUS);
        for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) o.cubuk([(i - 4.5) * w / 10, (j - 4.5) * w / 10, z], [(i - 4.5) * w / 10, (j - 4.5) * w / 10, z - L * 0.1], w * 0.02, GUMUS2);
        o.silindir([0, 0, z], L * 0.22, r * 0.5, r * 0.8, GUMUS2);
    })],
    // Transit: sekizgen gövde, artı biçiminde dört uzun kanat, Dünya'ya dik duran direk
    [/^Transit/, (o) => {
        o.silindir([0, 0, -0.15], 0.3, 0.25, 0.25, BEYAZ, 8);
        o.silindir([0, 0, -0.3], 0.15, 0.06, 0.12, GUMUS2, 12);
        for (const s of [-1, 1]) { o.panel([s * 1.1, 0, 0], 0, 1.6, 0.25); o.panel([0, s * 1.1, 0], 1, 1.6, 0.25); }
        o.cubuk([0, 0, 0.15], [0, 0, 3.4], 0.02); o.silindir([0, 0, 3.4], 0.1, 0.05, 0.05, GRI, 12);
    }],
    // IDCSP: 24 yüzü hücre kaplı küçük çok yüzlü
    [/^IDCSP/, (o) => { hucreli(o, -0.14, 0.28, 0.43, 8, 1); o.silindir([0, 0, 0.14], 0.24, 0.42, 0.2, HUCRE2, 8); o.silindir([0, 0, -0.38], 0.24, 0.2, 0.42, HUCRE2, 8); o.silindir([0, 0, 0.12], 0.03, 0.44, 0.44, GUMUS, 8); o.silindir([0, 0, -0.15], 0.03, 0.44, 0.44, GUMUS, 8); }],
    // Meteor: dik silindir, altta kameralar, iki yanda büyük kanat
    [/^Meteor(-[23])?$/, (o, L, D) => {
        o.silindir([0, 0, -L * 0.2], L * 0.62, D * 0.36, D * 0.36, GUMUS2);
        o.silindir([0, 0, -L * 0.44], L * 0.25, D / 2, D / 2, BEYAZ);
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.silindir([x * D * 0.22, y * D * 0.22, -L * 0.52], L * 0.08, D * 0.11, D * 0.11, KOYU, 14);
        o.silindir([0, 0, L * 0.42], L * 0.08, D * 0.36, D * 0.12, KOYU);
        kanatlar(o, D * 0.6, L * 0.95, D * 1.05, L * 0.2);
    }],
    // İlk GPS'ler: Dünya yüzünde 12 sarmal anten, iki yanda ikişer panel
    [/^GPS( II)?A?$/, (o, L, D, S) => {
        const b = min(L, D) * 0.85, k = max((S - b) / 2, b);
        o.kutu([0, 0, 0], [b, b, b], GUMUS2); o.kutu([0, 0, -b * 0.52], [b * 0.95, b * 0.95, b * 0.04], BEYAZ);
        for (let i = 0; i < 12; i++) { const a = i / (i < 8 ? 8 : 4) * TAU, r = i < 8 ? b * 0.38 : b * 0.16; o.silindir([r * cos(a), r * sin(a), -b * 0.98], b * 0.45, b * 0.045, b * 0.06, GUMUS, 10); }
        o.silindir([0, 0, b * 0.5], b * 0.25, b * 0.25, b * 0.14, KOYU);
        kanatlar(o, b * 0.5 + k * 0.15, k * 0.85, b * 0.95);
    }],
    // Radar uydularından yukarı atılan nükleer reaktör: uzun gövde, ucunda koni biçimli ısı atıcı
    [/^Buk reactor/, (o, L, D) => {
        const r = D / 2;
        o.silindir([0, 0, -L / 2], L * 0.5, r, r, GUMUS2, 24);
        o.silindir([0, 0, 0], L * 0.36, r, r * 0.55, KOYU, 24);
        for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; o.cubuk([r * 1.01 * cos(a), r * 1.01 * sin(a), 0], [r * 0.56 * cos(a), r * 0.56 * sin(a), L * 0.36], r * 0.05, GRI); }
        o.silindir([0, 0, L * 0.36], L * 0.14, r * 0.3, r * 0.3, GUMUS, 20);
    }],
    // Molniya: konik gövde, çiçek gibi açılan altı panel, iki çanak
    [/^Molniya/, (o, L, D) => {
        const r = D / 2;
        o.silindir([0, 0, -L * 0.25], L * 0.5, r, r, GUMUS2); o.silindir([0, 0, L * 0.25], L * 0.22, r, r * 0.35, BEYAZ); o.silindir([0, 0, -L * 0.42], L * 0.17, r * 0.4, r * 0.8, KOYU);
        for (let i = 0; i < 6; i++) {
            const a = i / 6 * TAU, c = cos(a), s = sin(a), w = r * 0.42, q = (u, t) => [c * u - s * t, s * u + c * t, -L * 0.12];
            for (let j = 0; j < 4; j++) { const u = r * 1.15 + j * r * 0.8; o.dortgen(q(u, -w), q(u + r * 0.74, -w), q(u + r * 0.74, w), q(u, w), j % 2 ? HUCRE : HUCRE2); }
            o.cubuk(q(r, 0), q(r * 1.2, 0), r * 0.06);
        }
        for (const s of [-1, 1]) { o.cubuk([0, s * r * 0.8, L * 0.05], [0, s * r * 1.7, L * 0.3], r * 0.06); o.canak([0, s * r * 1.7, L * 0.3], r * 0.5, [2, 1]); }
    }],
    // Göktürk-1: üstte servis gövdesi ve üçer panelli iki kanat, altta uzun kamera bölümü
    [/^PROTEUS$/, (o, L, D) => {
        const k = 1.6;
        o.kutu([0, 0, L * 0.3], [D, D, L * 0.32], ALTIN);
        o.silindir([0, 0, -L * 0.3], L * 0.44, D * 0.42, D * 0.46, GUMUS2, 6);
        o.silindir([0, 0, -L * 0.42], L * 0.13, D * 0.34, D * 0.36, SIYAH);
        o.silindir([0, 0, -L * 0.5], L * 0.09, D * 0.38, D * 0.38, GUMUS, 24);
        for (const s of [-1, 1]) { o.cubuk([0, s * D * 0.45, L * 0.42], [0, s * D * 0.75, L * 0.42], 0.08); o.panel([0, s * (D * 0.75 + k * 1.1), L * 0.42], 1, k * 2.2, D * 0.85); }
    }],
    // İMECE: altıgen gövde, Dünya'ya bakan kamera, sabit duran iki güneş kanadı
    [/^IMECE$/, (o, L, D, S) => {
        const r = D * 0.75, k = S / 2 - r;
        o.silindir([0, 0, -L * 0.2], L * 0.62, r, r, ALTIN, 6);
        for (const z of [-0.2, 0.1, 0.4]) o.silindir([0, 0, L * z], L * 0.025, r * 1.03, r * 1.03, GUMUS2, 6);
        o.silindir([0, 0, -L * 0.46], L * 0.27, r * 0.6, r * 0.6, SIYAH);
        o.silindir([0, 0, -L * 0.47], L * 0.02, r * 0.63, r * 0.63, GUMUS);
        o.canak([r * 0.75, 0, -L * 0.24], r * 0.2, [2, -1]);
        for (const s of [-1, 1]) { o.cubuk([0, s * r * 0.8, L * 0.38], [0, s * (r + k * 0.1), L * 0.38], 0.06); o.panel([0, s * (r + k * 0.55), L * 0.38], 1, k * 0.9, r * 1.8); }
    }],
    // RASAT: yanları güneş hücresi kaplı küp, altta kamera
    [/^MS-100$/, (o) => {
        o.kutu([0, 0, 0], [0.7, 0.7, 0.55], GUMUS2);
        for (const s of [-1, 1]) { o.panel([s * 0.356, 0, 0], 1, 0.66, 0.5, 2); o.panel([0, s * 0.356, 0], 0, 0.66, 0.5, 2); }
        o.silindir([0.1, 0.1, -0.34], 0.07, 0.1, 0.1, SIYAH);
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.cubuk([x * 0.28, y * 0.28, -0.27], [x * 0.36, y * 0.36, -0.5], 0.012);
    }]
];
const OZEL = {
    // Vanguard 1: 16 santimlik küre ve altı anten
    5(o) {
        o.kure([0, 0, 0], 0.082, GUMUS);
        for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
            const y = [0, 0, 0], a = [0, 0, 0];
            y[i] = s * 0.38; a[i] = s * 0.08;
            o.cubuk(a, y, 0.008, GUMUS);
            const h = [0, 0, 0]; h[i] = s * 0.085; o.kutu(h, [0.045, 0.045, 0.045], HUCRE2);
        }
    }
};

// Her yüzü çerçeve içinde güneş hücresi kaplı kutu
const hucreKutu = (o, [a, b, c]) => {
    o.kutu([0, 0, 0], [a, b, c], GUMUS);
    const kare = min(a, b, c), t = kare * 0.012;
    for (const [e, u, v] of [[0, 1, 2], [1, 0, 2], [2, 0, 1]]) {
        const B = [a, b, c], n = max(2, min(6, Math.round(B[u] / kare * 2))), m = max(2, min(6, Math.round(B[v] / kare * 2)));
        for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
            const p = [0, 0, 0], q = [0, 0, 0];
            p[e] = s * B[e] / 2; q[e] = t * 2;
            p[u] = ((i + 0.5) / n - 0.5) * B[u] * 0.9; q[u] = B[u] * 0.9 / n * 0.9;
            p[v] = ((j + 0.5) / m - 0.5) * B[v] * 0.9; q[v] = B[v] * 0.9 / m * 0.9;
            o.kutu(p, q, (i + j) % 2 ? HUCRE : HUCRE2);
        }
    }
};
// Folyo kaplı gövde: iki yanda beyaz ısı atıcı, Dünya yüzünde algılayıcı ve anten, kenarlarda çerçeve
const folyoKutu = (o, D, L) => {
    o.kutu([0, 0, 0], [D, D, L], ALTIN);
    for (const s of [-1, 1]) {
        o.kutu([s * D * 0.5, 0, L * 0.06], [D * 0.03, D * 0.72, L * 0.66], BEYAZ);
        for (const y of [-1, 1]) o.kutu([s * D * 0.5, y * D * 0.5, 0], [D * 0.05, D * 0.05, L * 1.01], GRI);
    }
    o.kutu([0, 0, -L / 2], [D * 0.86, D * 0.86, D * 0.04], KOYU);
    o.silindir([D * 0.16, -D * 0.12, -L / 2 - D * 0.24], D * 0.24, D * 0.17, D * 0.15, GUMUS);
    o.silindir([D * 0.16, -D * 0.12, -L / 2 - D * 0.245], D * 0.01, D * 0.13, D * 0.13, SIYAH);
    o.silindir([-D * 0.24, D * 0.22, -L / 2 - D * 0.1], D * 0.1, D * 0.1, D * 0.05, BEYAZ);
    o.cubuk([-D * 0.3, -D * 0.3, L / 2], [-D * 0.3, -D * 0.3, L / 2 + D * 0.28], D * 0.025);
};
// Roket motoru: çan biçimli lüle, ağzı aşağıda
const motor = (o, [x, y, z], boy, r) => {
    o.silindir([x, y, z - boy * 0.18], boy * 0.18, r * 0.3, r * 0.42, GRI, 18);
    const P = [[0.18, 0.3], [0.32, 0.5], [0.52, 0.72], [0.76, 0.89], [1, 1]];
    for (let i = 1; i < P.length; i++) o.silindir([x, y, z - boy * P[i][0]], boy * (P[i][0] - P[i - 1][0]), r * P[i][1], r * P[i - 1][1], i % 2 ? KOYU : GRI2, 24);
    o.silindir([x, y, z - boy * 1.005], boy * 0.02, r * 0.93, r * 0.93, SIYAH, 24);
};
const GRI2 = [0.3, 0.31, 0.33];
// Üst kademe: kubbeli tanklar, ek yerlerinde halkalar, yanda kablo kanalı, önde uydunun oturduğu halka
const kademe = (o, L, R, motorlar) => {
    const Z = L / 2, n = max(1, min(5, Math.round(L / (R * 1.6))));
    o.silindir([0, 0, -Z], L, R, R, BEYAZ, 32);
    o.kure([0, 0, -Z], R * 0.97, GUMUS, [1, 1, 0.42], 24);
    o.kure([0, 0, Z], R * 0.97, GUMUS, [1, 1, 0.32], 24);
    for (let i = 0; i <= n; i++) o.silindir([0, 0, -Z + (L - R * 0.05) * i / n], R * 0.05, R * 1.012, R * 1.012, i && i < n ? GRI : KOYU, 32);
    o.silindir([0, 0, -Z + L * 0.06], min(L * 0.12, R * 0.5), R * 1.006, R * 1.006, KOYU, 32);
    o.kutu([R * 1.02, 0, 0], [R * 0.09, R * 0.16, L * 0.84], GRI);
    o.silindir([0, 0, Z + R * 0.1], R * 0.34, R * 0.62, R * 0.42, GRI, 24);
    const m = max(1, min(4, motorlar)), r = R * (m > 1 ? 0.3 : 0.44);
    for (let i = 0; i < m; i++) {
        const a = i / m * TAU, u = m > 1 ? R * 0.48 : 0;
        motor(o, [u * cos(a), u * sin(a), -Z - R * 0.3], R * (m > 1 ? 0.7 : 0.95), r);
    }
};

// ---- Biçim tarifinden ----
const EK = /(\d+)?\s*(?:cruci\s*)?(pan|dish|ant|boom|plate|sail|nozzle|skirt|dome|cone|sphere|cyl|wing|truss|cable)/;

function tariften(o, tarif, L, D, S, roket) {
    const [gov, ...ekler] = tarif.toLowerCase().replace(/[?]/g, "").split("+").map((x) => x.trim());
    const kucuk = max(L, D) < 0.6, panelVar = /pan|wing/.test(tarif.toLowerCase());
    const kose = /hex/.test(gov) ? 6 : /oct/.test(gov) ? 8 : /hept/.test(gov) ? 7 : 24;
    const renk = roket ? BEYAZ : kucuk || !panelVar ? HUCRE2 : /cyl/.test(gov) ? GUMUS : ALTIN;
    const R = D / 2, Z = L / 2;
    if (roket && /cyl/.test(gov) && !/step/.test(gov)) {
        const m = /(\d+)?\s*noz/i.exec(tarif);
        return kademe(o, L, R, Number(m?.[1]) || 1);
    }
    if (/half hex|trap|trunc p/.test(gov)) o.kutu([0, 0, 0], [D, D, L], renk, 0.6);
    else if (/box|cube/.test(gov)) {
        if (roket) o.kutu([0, 0, 0], [D, D, L], renk);
        else if (kucuk || !panelVar) hucreKutu(o, [D, D, L]);
        else folyoKutu(o, D, L);
    } else if (/poly/.test(gov)) o.cokYuzlu(max(L, D) / 2);
    else if (/sph|^ell/.test(gov)) o.kure([0, 0, 0], R, roket ? BEYAZ : GUMUS, [1, 1, L / D]);
    else if (/torus|ann/.test(gov)) halka(o, R, max(L, D * 0.08) / 2);
    else if (/dcone|double cone/.test(gov)) { o.silindir([0, 0, -Z], Z, R * 0.4, R, renk, kose); o.silindir([0, 0, 0], Z, R, R * 0.4, renk, kose); }
    else if (/cone|frust|taper|pyramid|tetra/.test(gov)) o.silindir([0, 0, -Z], L, R, R * (/frust|taper|trunc/.test(gov) ? 0.6 : 0.12), renk, /pyr|tetra/.test(gov) ? 4 : kose);
    else if (/step/.test(gov)) { o.silindir([0, 0, -Z], L * 0.55, R, R, renk, kose); o.silindir([0, 0, L * 0.05], L * 0.45, R * 0.7, R * 0.7, renk, kose); }
    else if (/dome|hemis/.test(gov) && !/cyl/.test(gov)) o.canak([0, 0, 0], R, [2, 1], GUMUS);
    else if (/truss/.test(gov)) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        o.cubuk([x * R, y * R, -Z], [x * R, y * R, Z], D * 0.06);
        for (const z of [-Z, 0, Z]) o.cubuk([x * R, y * R, z], [-y * R, x * R, z], D * 0.06);
    }
    else if (/plate|^pan/.test(gov)) o.panel([0, 0, 0], 1, L, D);
    else if (renk === HUCRE2) hucreli(o, -Z, L, R, kose, max(1, min(4, Math.round(L / D * 2))));
    else o.silindir([0, 0, -Z], L, R, R, renk, kose);

    if (roket && /cone|frust/.test(gov) && !/noz|skirt/i.test(tarif)) {
        const r = /double|dcone/.test(gov) ? R * 0.42 : R;
        o.silindir([0, 0, -Z - D * 0.02], D * 0.04, r * 1.02, r * 1.02, KOYU, 32);
        motor(o, [0, 0, -Z], R * 0.6, R * 0.3);
        o.silindir([0, 0, Z], D * 0.05, R * 0.3, R * 0.3, GRI, 24);
    }

    let dis = 0;
    for (const e of ekler) {
        const m = EK.exec(e);
        if (!m) continue;
        const tek = m[2], n = Number(m[1]) || (/panels|ants|antennae/.test(e) ? 2 : 1);
        if (tek === "pan" || tek === "wing") {
            // Genişlik gövdeyle aynıysa panel gövdeye yapışıktır; küçük bir çıkıntı bırakılır.
            const boy = n === 1 ? max(S - D, D) : max((S - D) / 2, D * 0.8), en = min(max(D, min(L, D * 2)) * 0.9, max(boy * 0.6, D * 0.5));
            if (n === 2 && !kucuk) kanatlar(o, R, boy, en);
            else if (n <= 2) for (const s of n === 1 ? [1] : [-1, 1]) {
                o.cubuk([0, s * R, 0], [0, s * (R + boy * 0.08), 0], max(D * 0.05, 0.01));
                o.panel([0, s * (R + boy * 0.54), 0], 1, boy * 0.92, en);
            } else {
                const k = min(n, 8);
                for (let i = 0; i < k; i++) {
                    const a = (i / k) * TAU, b = [cos(a), sin(a)], w = min(en, R * 1.1) / 2, z = Z * 0.6;
                    const q = (r, t) => [b[0] * r - b[1] * t, b[1] * r + b[0] * t, z], d = [q(R, -w), q(R + boy, -w), q(R + boy, w), q(R, w)];
                    o.dortgen(...d, HUCRE2);
                }
            }
            dis = 1;
        } else if (tek === "dish") {
            if (n === 1) o.canak([0, 0, -Z - D * 0.12], D * 0.5, [2, -1]);
            else for (let i = 0; i < min(n, 4); i++) o.canak([(i % 2 ? -1 : 1) * R * 1.35, i > 1 ? R * 0.8 : 0, -Z * 0.7], D * 0.42, [2, -1]);
        } else if (tek === "ant" || tek === "boom" || tek === "cable") {
            const uzun = S > L * 1.3 && !dis ? S - L : max(L, D) * 0.6, k = max(D * 0.025, 0.008);
            if (n === 1 && !dis) { o.cubuk([0, 0, Z], [0, 0, Z + uzun], k); o.kutu([0, 0, Z + uzun], [k * 5, k * 5, k * 5], GRI); }
            const w = n === 1 ? 4 : min(n, 8);
            for (let i = 0; i < w; i++) {
                const a = ((i + 0.5) / w) * TAU, u = n > 1 && !dis ? max(S / 2 - R, D * 0.6) : D * 0.8;
                o.cubuk([cos(a) * R * 0.6, sin(a) * R * 0.6, -Z], [cos(a) * (R * 0.6 + u * 0.6), sin(a) * (R * 0.6 + u * 0.6), -Z - u * 0.6], k);
            }
        } else if (tek === "plate" || tek === "sail") o.kutu([0, 0, -Z - D * 0.1], [D * 1.6, D * 1.6, D * 0.05], TURUNCU);
        else if (tek === "cone" || tek === "nozzle" || tek === "skirt") o.silindir([0, 0, -Z - D * 0.45], D * 0.45, R * 0.6, R * 0.25, KOYU, 20);
        else if (tek === "dome" || tek === "sphere") o.kure([0, 0, Z], R * 0.8, renk);
        else if (tek === "cyl") o.silindir([0, 0, Z], L * 0.35, R * 0.6, R * 0.6, GRI);
        else if (tek === "truss") o.cubuk([0, 0, Z], [0, 0, Z + L * 0.6], D * 0.15);
    }
    if (roket && /cyl/.test(gov)) {
        if (!/noz|cone|skirt/.test(tarif.toLowerCase())) motor(o, [0, 0, -Z], R * 0.95, R * 0.44);
        o.silindir([0, 0, -Z * 0.55], L * 0.06, R * 1.01, R * 1.01, KOYU);
        o.silindir([0, 0, Z * 0.86], L * 0.05, R * 1.01, R * 1.01, GRI);
    }
}

function halka(o, R, k) {
    const N = 24, M = 8, e = (i, j) => { const a = i / N * TAU, b = j / M * TAU; return [cos(a) * (R - k + k * cos(b)), sin(a) * (R - k + k * cos(b)), k * sin(b)]; };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) o.dortgen(e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1), GRI);
}

// olcu: "gövde boyu|çap|açık genişlik|kütle", yaklaşık olanların başında ~ bulunur.
export const olculer = (s) => (s || "").split("|").map((x) => Number(x.replace("~", "")) || 0);

// Aynı modeli paylaşan cisimler aynı anahtarı alır. Biçimi bilinmeyen cismin anahtarı boştur.
export function anahtar(no, sekil, olcu, bus, tur) {
    if (OZEL[no]) return "o" + no;
    const [L, D, S] = olculer(olcu), b = tur < 2 ? AILE.findIndex(([r]) => r.test(bus || "")) : -1;
    if (b >= 0 && L && D) return ["b" + b, L, D, S].join("|");
    if (!sekil || /^(-|irr)/i.test(sekil) || !L || !D) return "";
    return [sekil, L, D, S, tur === 2 ? 1 : 0].join("|");
}

// Köşe başına 9 sayı (yer, normal, renk). Model en uzak köşesi 1 olacak biçimde küçültülür.
export function modelKur(a) {
    const o = new Orgu();
    if (a[0] === "o" && OZEL[a.slice(1)]) OZEL[a.slice(1)](o);
    else if (/^b\d+\|/.test(a)) { const [b, L, D, S] = a.slice(1).split("|").map(Number); AILE[b][1](o, L, D, S); }
    else { const [t, L, D, S, r] = a.split("|"); tariften(o, t, Number(L), Number(D), Number(S) || 0, r === "1"); }
    return kucult(new Float32Array(o.v));
}

function kucult(v) {
    const m = [0, 1, 2].map((j) => {
        let k = Infinity, b = -Infinity;
        for (let i = j; i < v.length; i += 9) { k = min(k, v[i]); b = max(b, v[i]); }
        return (k + b) / 2;
    });
    let r = 0;
    for (let i = 0; i < v.length; i += 9) { for (let j = 0; j < 3; j++) v[i + j] -= m[j]; r = max(r, hypot(v[i], v[i + 1], v[i + 2])); }
    for (let i = 0; i < v.length; i += 9) for (let j = 0; j < 3; j++) v[i + j] /= r;
    // Eksen çevresindeki ve eksen boyunca uzanım; karttaki model buna göre sığdırılır.
    let yan = 0, dik = 0;
    for (let i = 0; i < v.length; i += 9) { yan = max(yan, hypot(v[i], v[i + 1])); dik = max(dik, Math.abs(v[i + 2])); }
    return { v, r, yan, dik };
}

// Model dosyası (little-endian): köşe sayısı (en üst baytta yer adımı), liste boyu, yer (eksen eksen 16 bitlik farklar,
// önce alt sonra üst baytlar), normal (sekizyüzlü açılım, 2 bayt),
// renk ve kapanma (uint8), sonra üçgen listesi. Listedeki her sayı, o ana dek görülen en büyük köşe numarasına uzaklıktır.
export function dosyaCoz(tampon) {
    const [bas, m] = new Uint32Array(tampon, 0, 2), n = bas & 0xffffff, adim = bas >>> 24, f = new Uint8Array(tampon, 8, n * 6), b = new Int8Array(tampon, 8 + n * 6, n * 6);
    const yer = new Int16Array(n * 4), normal = new Int8Array(n * 4), renk = new Uint8Array(n * 4);
    for (let j = 0; j < 3; j++) for (let i = 0, v = 0, o = j * 2 * n; i < n; i++, o++) {
        v = (v + f[o] + f[o + n] * 256) << 16 >> 16;
        yer[i * 4 + j] = v * adim;
        renk[i * 4 + j] = b[(j + 2) * n + i];
    }
    let yan = 0, dik = 0;
    for (let i = 0; i < n; i++) {
        renk[i * 4 + 3] = b[5 * n + i];
        let x = b[i] / 124, y = b[n + i] / 124;
        const z = 1 - Math.abs(x) - Math.abs(y);
        if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
        const l = 127 / hypot(x, y, z);
        normal[i * 4] = x * l; normal[i * 4 + 1] = y * l; normal[i * 4 + 2] = z * l;
        yan = max(yan, hypot(yer[i * 4], yer[i * 4 + 1]) / 32767); dik = max(dik, Math.abs(yer[i * 4 + 2]) / 32767);
    }
    const Dizi = n < 65535 ? Uint16Array : Uint32Array, uzak = new Dizi(tampon.slice(8 + n * 12)), liste = new Dizi(m);
    for (let i = 0, h = 0; i < m; i++) { liste[i] = h - uzak[i]; if (!uzak[i]) h++; }
    return { yer, normal, renk, liste, r: 1, yan, dik };
}
