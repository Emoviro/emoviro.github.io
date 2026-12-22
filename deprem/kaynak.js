// Kayıtlar kendi sunucumuzdan (sunucu.js) gelir. EMSC'nin yeni kayıtları ayrıca WebSocket ile anında alınır.
import { emscKaydi } from "./veri.js";

// GitHub Pages kopyasında sunucu yoktur; oradan da asıl adres kullanılır.
const API = location.hostname.endsWith("github.io") ? "https://emircanbaz.dev/deprem/api" : "/deprem/api";
const AKIS = "wss://www.seismicportal.eu/standing_order/websocket";

export async function kayitlariAl(saat) {
    const y = await fetch(`${API}?saat=${saat}`, { signal: AbortSignal.timeout(40e3) });
    if (!y.ok) throw new Error(`${y.status}`);
    return y.json();
}

export async function araAl() {
    const y = await fetch(`${API}?ara`, { signal: AbortSignal.timeout(40e3) });
    if (!y.ok) throw new Error(`${y.status}`);
    return y.json();
}

// Kopunca artan aralıklarla yeniden bağlanır.
export function emscAkis(kayit) {
    let bekle = 5e3;
    (function baglan() {
        const ws = new WebSocket(AKIS);
        ws.onopen = () => { bekle = 5e3; };
        ws.onmessage = (m) => {
            try {
                const v = JSON.parse(m.data);
                const o = emscKaydi(v.data);
                if (o) kayit(o, v.action);
            } catch (e) { /* okunamayan ileti atlanır */ }
        };
        ws.onclose = () => {
            setTimeout(baglan, bekle);
            bekle = Math.min(bekle * 2, 300e3);
        };
    })();
}
