// Uydu modelleri. GCAT her cisim için kısa bir biçim tarifi ("Box + 2 Pan", "Cyl + Ant") ile gövde boyunu,
// çapını ve açık hâldeki genişliğini metre olarak verir; model bunlardan kurulur.
// Çok tanınan ya da tarifi yetersiz kalan uydular elle modellendi. Renkler temsilîdir.
// Eksenler: x uçuş yönü, y yörüngeye dik, z Dünya'nın tersi. Birim metre.

const { sin, cos, max, min, hypot, PI } = Math;
const TAU = 2 * PI;
const ALTIN = [0.8, 0.6, 0.28], GUMUS = [0.72, 0.73, 0.75], BEYAZ = [0.88, 0.88, 0.86], GRI = [0.5, 0.52, 0.54], KOYU = [0.2, 0.21, 0.23];
const HUCRE = [0.2, 0.31, 0.62], HUCRE2 = [0.27, 0.4, 0.74], TURUNCU = [0.72, 0.42, 0.18];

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
        const N = 20, H = 4;
        const e = (i, j) => {
            const a = (i / N) * TAU, o = j / H, c = [o * r * cos(a), o * r * sin(a), isaret * o * o * r * 0.45];
            return (eksen === 2 ? c : eksen === 0 ? [c[2], c[0], c[1]] : [c[1], c[2], c[0]]).map((v, t) => v + p[t]);
        };
        for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) {
            this.dortgen(e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1), renk);
        }
        const u = [...p];
        u[eksen] += isaret * r * 0.9;
        this.cubuk(p, u, r * 0.05);
    }
}

// ---- Elle modellenenler ----
const kanat = (o, y, sx, boy, en) => { o.panel([sx * (boy / 2 + 2), y, 0], 0, boy, en, 1); o.cubuk([0, y, 0], [sx * (boy + 2), y, 0], 0.5); };

const OZEL = {
    // Uluslararası Uzay İstasyonu: 109 m kafes, sekiz güneş kanadı, orta hatta modüller
    25544(o) {
        o.kutu([0, 0, 2], [4, 94, 4], GRI);
        for (const y of [-51, -37, 37, 51]) for (const s of [-1, 1]) kanat(o, y, s, 33, 11);
        for (const y of [-15, 15]) o.kutu([-12, y, 2], [22, 9, 0.3], BEYAZ);
        o.kutu([-10, 0, 8], [0.3, 8, 14], BEYAZ);
        o.silindir([-40, 0, -4], 13, 2.1, 2.1, BEYAZ, 20, 0);
        o.silindir([-27, 0, -4], 13, 2.1, 2.1, GUMUS, 20, 0);
        o.silindir([-12, 0, -4], 6, 2.3, 2.3, GUMUS, 20, 0);
        o.silindir([-5, 0, -4], 9, 2.2, 2.2, BEYAZ, 20, 0);
        o.silindir([5, 0, -4], 7, 2.2, 2.2, GUMUS, 20, 0);
        o.silindir([8.5, -11, -4], 9, 2.2, 2.2, GUMUS, 20, 1);
        o.silindir([8.5, 2, -4], 11, 2.2, 2.2, GUMUS, 20, 1);
        o.silindir([-30, 0, -17], 12, 2, 2, BEYAZ);
        for (const s of [-1, 1]) o.panel([-36, s * 8, -4], 1, 11, 3);
    },
    // Tiangong: T biçiminde üç modül ve bağlı araçlar
    48274(o) {
        o.silindir([-15, 0, 0], 10, 2.1, 2.1, BEYAZ, 20, 0);
        o.silindir([-5, 0, 0], 5, 1.4, 1.4, BEYAZ, 20, 0);
        o.kure([1.4, 0, 0], 1.6, GUMUS);
        for (const s of [-1, 1]) {
            o.silindir([1.4, s > 0 ? 2 : -19, 0], 17, 2.1, 2.1, BEYAZ, 20, 1);
            o.kutu([1.4, s * 21, 0], [1, 4, 1], GRI);
            o.panel([1.4 + 14.5, s * 22, 0], 0, 25, 4.5, 1);
            o.panel([1.4 - 14.5, s * 22, 0], 0, 25, 4.5, 1);
            o.panel([-3, s * 7.5, 0], 1, 10, 3);
        }
        o.silindir([-25, 0, 0], 9, 1.6, 1.6, GUMUS, 20, 0);
        for (const s of [-1, 1]) o.panel([-22, s * 5, 0], 1, 6, 2);
        o.silindir([3, 0, 0], 8, 1.4, 1.4, GUMUS, 20, 0);
    },
    // Hubble: boru, açık kapak, iki yanda panel
    20580(o) {
        o.silindir([-6.5, 0, 0], 4.2, 2.15, 2.15, GUMUS, 24, 0);
        o.silindir([-2.3, 0, 0], 8.9, 1.55, 1.55, GUMUS, 24, 0);
        o.silindir([6.55, 0, 0], 0.06, 1.35, 1.35, KOYU, 24, 0);
        o.kutu([7.9, 0, 1.6], [2.8, 2.8, 0.1], GUMUS);
        for (const s of [-1, 1]) {
            o.panel([0.5, s * 3.9, 0], 0, 7.1, 2.6, 1);
            o.cubuk([0.5, 0, 0], [0.5, s * 2.7, 0], 0.2);
            o.cubuk([-1, 0, 0], [-1, 0, s * 4], 0.12);
            o.canak([-1, 0, s * 4], 0.65, [2, s]);
        }
    },
    // Vanguard 1: 16 santimlik küre ve altı anten
    5(o) {
        o.kure([0, 0, 0], 0.082, GUMUS);
        for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
            const y = [0, 0, 0], a = [0, 0, 0];
            y[i] = s * 0.38; a[i] = s * 0.08;
            o.cubuk(a, y, 0.008, GUMUS);
            const h = [0, 0, 0]; h[i] = s * 0.085; o.kutu(h, [0.045, 0.045, 0.045], HUCRE2);
        }
    },
    // Envisat: tek uzun panel, gövde boyunca radar anteni
    27386(o) {
        o.kutu([0, 0, 0], [10, 2.8, 2.8], ALTIN);
        o.kutu([0.5, 0, -2.3], [10, 1.3, 0.25], BEYAZ);
        o.cubuk([-4.6, 0, 0], [-4.6, 4, 0], 0.25);
        o.panel([-4.6, 11, 0], 1, 14, 5);
        o.canak([3.5, 0, 1.4], 0.8, [2, 1]);
    }
};

const starlink1 = (o) => { o.kutu([0, 0, 0], [2.8, 1.4, 0.2], GUMUS); o.panel([0, 5, 0.6], 1, 8.1, 2.8); o.cubuk([0, 0.5, 0.1], [0, 1.2, 0.6], 0.15); };
const starlink2 = (o) => { o.kutu([0, 0, 0], [4.1, 2.7, 0.3], GUMUS); for (const s of [-1, 1]) { o.panel([0, s * 8.1, 0.3], 1, 12.8, 4.1); o.cubuk([0, s * 1.3, 0], [0, s * 1.8, 0.3], 0.2); } };
// İlk Iridium'lar: üç parlak anten kapağı
const iridium = (o) => {
    o.silindir([0, 0, -1.8], 3.6, 0.65, 0.65, ALTIN, 3);
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + PI / 3, c = cos(a), s = sin(a), p = (r, t, z) => [c * r - s * t, s * r + c * t, z];
        const q = [p(0.45, -0.43, -1.6), p(0.45, 0.43, -1.6), p(1.5, 0.43, -3), p(1.5, -0.43, -3)];
        o.dortgen(...q, GUMUS);
    }
    for (const s of [-1, 1]) { o.cubuk([0, s * 0.4, 1.5], [0, s * 1.2, 1.5], 0.08); o.panel([0, s * 2.9, 1.5], 1, 3.4, 1.2); }
};
const BUS = [[/^Starlink V2/, starlink2], [/^Starlink/, starlink1], [/^LM700$/, iridium]];

// ---- Biçim tarifinden ----
const EK = /(\d+)?\s*(?:cruci\s*)?(pan|dish|ant|boom|plate|sail|nozzle|skirt|dome|cone|sphere|cyl|wing|truss|cable)/;

function tariften(o, tarif, L, D, S, roket) {
    const [gov, ...ekler] = tarif.toLowerCase().replace(/[?]/g, "").split("+").map((x) => x.trim());
    const kucuk = max(L, D) < 0.6, panelVar = /pan|wing/.test(tarif.toLowerCase());
    const kose = /hex/.test(gov) ? 6 : /oct/.test(gov) ? 8 : /hept/.test(gov) ? 7 : 24;
    const renk = roket ? BEYAZ : kucuk || !panelVar ? HUCRE2 : /cyl/.test(gov) ? GUMUS : ALTIN;
    const R = D / 2, Z = L / 2;
    if (/half hex|trap|trunc p/.test(gov)) o.kutu([0, 0, 0], [D, D, L], renk, 0.6);
    else if (/box|cube/.test(gov)) {
        o.kutu([0, 0, 0], [D, D, L], renk);
        if (!kucuk) o.kutu([0, 0, -Z - L * 0.02], [D * 0.7, D * 0.7, L * 0.04], KOYU);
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
    else o.silindir([0, 0, -Z], L, R, R, renk, kose);

    let dis = 0;
    for (const e of ekler) {
        const m = EK.exec(e);
        if (!m) continue;
        const tek = m[2], n = Number(m[1]) || (/panels|ants|antennae/.test(e) ? 2 : 1);
        if (tek === "pan" || tek === "wing") {
            // Genişlik gövdeyle aynıysa panel gövdeye yapışıktır; küçük bir çıkıntı bırakılır.
            const boy = n === 1 ? max(S - D, D) : max((S - D) / 2, D * 0.8), en = min(max(D, min(L, D * 2)) * 0.9, max(boy * 0.6, D * 0.5));
            if (n <= 2) for (const s of n === 1 ? [1] : [-1, 1]) {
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
        if (!/noz|cone|skirt/.test(tarif.toLowerCase())) o.silindir([0, 0, -Z - D * 0.4], D * 0.4, R * 0.45, R * 0.2, KOYU, 20);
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
    const b = BUS.findIndex(([r]) => r.test(bus || ""));
    if (b >= 0) return "b" + b;
    const [L, D, S] = olculer(olcu);
    if (!sekil || /^(-|irr)/i.test(sekil) || !L || !D) return "";
    return [sekil, L, D, S, tur === 2 ? 1 : 0].join("|");
}

// Köşe başına 9 sayı (yer, normal, renk). Model en uzak köşesi 1 olacak biçimde küçültülür.
export function modelKur(a) {
    const o = new Orgu();
    if (a[0] === "o" && OZEL[a.slice(1)]) OZEL[a.slice(1)](o);
    else if (/^b\d+$/.test(a)) BUS[a.slice(1)][1](o);
    else { const [t, L, D, S, r] = a.split("|"); tariften(o, t, Number(L), Number(D), Number(S) || 0, r === "1"); }
    const v = new Float32Array(o.v), m = [0, 1, 2].map((j) => {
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
