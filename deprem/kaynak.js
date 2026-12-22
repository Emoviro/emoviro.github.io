// Veriyi tarayıcıdan, doğrudan kaynaklardan alır.
//  - Kandilli ve AFAD: api.orhanaydogdu.com.tr (dakikada en çok 40 istek, aşan IP 3 gün engellenir)
//  - EMSC: seismicportal.eu, geçmiş için FDSN sorgusu, yeni kayıtlar için WebSocket
import { SINIR, turkiyeKaydi, emscKaydi } from "./veri.js";

const API = "https://api.orhanaydogdu.com.tr/deprem";
const EMSC = "https://www.seismicportal.eu/fdsnws/event/1/query";
const AKIS = "wss://www.seismicportal.eu/standing_order/websocket";
const DAKIKADA = 20;

// İstek sayacı sekmeler ve yenilemeler arasında ortak tutulur.
let yedekSayac = [];
function izinAl() {
    let son = yedekSayac;
    try { son = JSON.parse(localStorage.getItem("deprem-istek")) || []; } catch (e) { /* depo kapalı */ }
    const simdi = Date.now();
    son = son.filter((t) => simdi - t < 60e3 && t <= simdi);
    if (son.length >= DAKIKADA) return false;
    son.push(simdi);
    yedekSayac = son;
    try { localStorage.setItem("deprem-istek", JSON.stringify(son)); } catch (e) { /* depo kapalı */ }
    return true;
}

async function json(url, secenek) {
    const y = await fetch(url, { ...secenek, signal: AbortSignal.timeout(20e3) });
    if (y.status === 204) return null;
    if (!y.ok) throw new Error(`${y.status}`);
    return y.json();
}

async function turkiye(yol, secenek) {
    if (!izinAl()) throw new Error("istek sınırı");
    const v = await json(API + yol, secenek);
    if (!Array.isArray(v?.result)) throw new Error("beklenmeyen yanıt");
    return v.result;
}

// Son 24 saat. "tam" değilse yalnızca en yeni 100 kayıt.
export async function sonGun(kaynak, tam) {
    const hepsi = [];
    for (let sayfa = 0; sayfa < (tam ? 4 : 1); sayfa++) {
        const r = await turkiye(`/${kaynak}/live?limit=100&skip=${sayfa * 100}`);
        hepsi.push(...r);
        if (r.length < 100) break;
    }
    return hepsi.map(turkiyeKaydi).filter(Boolean);
}

const p2 = (n) => String(n).padStart(2, "0");
function turkiyeSaati(t) {
    const d = new Date(t + 3 * 3600e3);
    return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ` +
        `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
}

// Tek bir depremin Kandilli ve AFAD kayıtları.
export async function cevresi(d) {
    const r = await turkiye("/data/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            match: { date_starts: turkiyeSaati(d.t - 30e3), date_ends: turkiyeSaati(d.t + 30e3) },
            geoNear: { lon: d.lon, lat: d.lat, radiusMeter: 60000 },
            limit: 20
        })
    });
    return r.map(turkiyeKaydi).filter(Boolean);
}

export async function emscGecmis(gun) {
    const q = new URLSearchParams({
        format: "json", limit: "5000", orderby: "time",
        starttime: new Date(Date.now() - gun * 864e5).toISOString().slice(0, 19),
        minlat: SINIR.guney, maxlat: SINIR.kuzey, minlon: SINIR.bati, maxlon: SINIR.dogu
    });
    // Servis ara sıra ilk isteğe hata döner; kısa bir aradan sonra bir kez daha denenir.
    const v = await json(`${EMSC}?${q}`).catch(async () => {
        await new Promise((r) => setTimeout(r, 3e3));
        return json(`${EMSC}?${q}`);
    });
    return (v?.features || []).map(emscKaydi).filter(Boolean);
}

// Kopunca artan aralıklarla yeniden bağlanır.
export function emscAkis(kayit, durum) {
    let bekle = 5e3;
    (function baglan() {
        const ws = new WebSocket(AKIS);
        ws.onopen = () => { bekle = 5e3; durum(true); };
        ws.onmessage = (m) => {
            try {
                const v = JSON.parse(m.data);
                const o = emscKaydi(v.data);
                if (o) kayit(o, v.action);
            } catch (e) { /* okunamayan ileti atlanır */ }
        };
        ws.onclose = () => {
            durum(false);
            setTimeout(baglan, bekle);
            bekle = Math.min(bekle * 2, 300e3);
        };
    })();
}
