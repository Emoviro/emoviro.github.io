// Güneş'in yeri ve bir uydunun yerden ne zaman görüneceği.
import { RAD, YARICAP, yildizZamani } from "./yorunge.js";

const { sin, cos, asin, atan2, sqrt } = Math;
const BASIK = 1 / 298.257;

// Güneş'in yönü (birim vektör, gök ekvatoru ekseni). Yaklaşık 0,01 derece doğru.
export function gunes(t) {
    const g = t / 86400e3 - 10957.5;
    const m = (357.529 + 0.98560028 * g) * RAD;
    const l = (280.459 + 0.98564736 * g + 1.915 * sin(m) + 0.02 * sin(2 * m)) * RAD;
    const e = (23.439 - 3.6e-7 * g) * RAD;
    return [cos(l), cos(e) * sin(l), sin(e) * sin(l)];
}

// Dünya'nın gölgesinde mi?
export function golgede(p, g) {
    const d = p[0] * g[0] + p[1] * g[1] + p[2] * g[2];
    return d < 0 && p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - d * d < YARICAP * YARICAP;
}

// Altındaki nokta: [enlem, boylam, yükseklik km]
export function altNokta(p, t) {
    const boy = ((atan2(p[1], p[0]) - yildizZamani(t)) / RAD + 900) % 360 - 180;
    const xy = Math.hypot(p[0], p[1]), e2 = BASIK * (2 - BASIK);
    let en = atan2(p[2], xy), c = 1;
    for (let k = 0; k < 5; k++) {
        c = 1 / sqrt(1 - e2 * sin(en) ** 2);
        en = atan2(p[2] + YARICAP * c * e2 * sin(en), xy);
    }
    const h = Math.abs(cos(en)) > 0.01 ? xy / cos(en) - YARICAP * c : Math.abs(p[2]) - YARICAP * (1 - BASIK);
    return [en / RAD, boy, h];
}

// Yerdeki gözlemci: verilen konumun ufuktan yüksekliğini ve yönünü (derece) hesaplar.
export function gozlemci(t, en, boy) {
    const s = yildizZamani(t) + boy * RAD, f = en * RAD;
    const c = 1 / sqrt(1 - BASIK * (2 - BASIK) * sin(f) ** 2);
    const y = [YARICAP * c * cos(f) * cos(s), YARICAP * c * cos(f) * sin(s), YARICAP * c * (1 - BASIK) ** 2 * sin(f)];
    const yukari = [cos(f) * cos(s), cos(f) * sin(s), sin(f)];
    const ic = (a, b, c) => a * yukari[0] + b * yukari[1] + c * yukari[2];
    return {
        yuk(p0, p1, p2) {
            const a = p0 - y[0], b = p1 - y[1], c = p2 - y[2];
            return asin(ic(a, b, c) / sqrt(a * a + b * b + c * c)) / RAD;
        },
        yon(p0, p1, p2) {
            const a = p0 - y[0], b = p1 - y[1], c = p2 - y[2];
            return (atan2(-sin(s) * a + cos(s) * b, -sin(f) * cos(s) * a - sin(f) * sin(s) * b + cos(f) * c) / RAD + 360) % 360;
        },
        gunes: (g) => asin(ic(...g)) / RAD
    };
}
function bakis(p, t, en, boy, g) {
    const o = gozlemci(t, en, boy);
    return { yuk: o.yuk(p[0], p[1], p[2]), yon: o.yon(p[0], p[1], p[2]), gunes: o.gunes(g) };
}

// Çıplak gözle görülebilecek ilk geçiş: gökyüzü karanlık, uydu güneş alıyor ve ufkun 10 derece üstünde.
// Tepe noktası 20 derecenin altında kalan geçişler binaların arkasında kalacağı için sayılmaz.
export function sonrakiGecis(yor, en, boy, bas, gun = 10) {
    const p = new Float64Array(6);
    const bak = (t) => {
        if (!yor.konum(t, p)) return null;
        const g = gunes(t), b = bakis(p, t, en, boy, g);
        b.t = t;
        b.gorunur = b.yuk >= 10 && b.gunes < -6 && !golgede(p, g);
        return b;
    };
    let gecis = null;
    for (let t = bas; t < bas + gun * 86400e3;) {
        const b = bak(t);
        if (!b) return null;
        if (b.gorunur) {
            if (!gecis) {
                let ilk = b;
                for (let s = 1; s < 30 && t - s * 1e3 >= bas; s++) {
                    const o = bak(t - s * 1e3);
                    if (!o.gorunur) break;
                    ilk = o;
                }
                gecis = { bas: ilk, tepe: ilk, son: ilk };
            }
            if (b.yuk > gecis.tepe.yuk) gecis.tepe = b;
            gecis.son = b;
            t += 5e3;
        } else {
            if (gecis) {
                if (gecis.tepe.yuk >= 20) return gecis;
                gecis = null;
            }
            // Gündüzse ya da uydu ufkun çok altındaysa daha büyük adım atılır.
            t += b.gunes > 5 ? 300e3 : b.yuk < -30 ? 60e3 : 20e3;
        }
    }
    return null;
}

const YONLER = ["kuzey", "kuzeydoğu", "doğu", "güneydoğu", "güney", "güneybatı", "batı", "kuzeybatı"];
export const yonAdi = (d) => YONLER[Math.round(d / 45) % 8];
