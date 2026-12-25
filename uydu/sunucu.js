// Cloudflare Worker: /uydu/api
// Yörünge öğelerini CelesTrak'tan alır, veri/katalog.gz'deki uydu bilgileriyle birleştirip saklar.
// CelesTrak aynı veriyi tekrar tekrar isteyeni engeller. Bu yüzden ziyaretçi sayısından bağımsız olarak
// her liste ancak süresi dolunca, aralarında bekleyerek ve tek bir Durable Object üzerinden istenir.
// https://celestrak.org/usage-policy.php
// Yerelde denemek için: wrangler dev --var CELESTRAK_URL:http://localhost:8200
import { DurableObject } from "cloudflare:workers";
import { SURUM, TUR, addan, coz, csv, kodla, nesneler, ogeler } from "./katalog.js";

const SAAT = 3600e3, GUN = 24 * SAAT;
const ARA = 5e3;          // iki istek arası
const CEZA = 6 * SAAT;    // hata alınırsa bütün istekler bu kadar durur
const ESKI = 30 * GUN;    // bundan eski öğeyle konum hesaplanmaz
const PARCA = 1e6;        // satır boyu sınırlı olduğu için dosyalar bölünür

// CelesTrak'ta çalışmayan cisimleri veren tek bir liste yok; adlarına göre aranır.
const CALISMAYAN = ["DEB", "R/B", "COSMOS", "OPS", "GLOBALSTAR", "METEOR", "NAVSTAR", "ORBCOMM", "IRIDIUM", "DSCS", "DMSP", "NOAA",
    "ASTRA", "MOLNIYA", "GORIZONT", "EKRAN", "GONETS", "TRANSIT", "ESSA", "EXPRESS", "OV1", "EXPLORER", "TIROS", "METEOSAT", "RADUGA",
    "NADEZHDA", "NIMBUS", "GOES", "SATCOM", "INTELSAT", "VANGUARD", "FENGYUN", "ENVISAT", "SPOT", "ERS", "TURKSAT", "DSP",
    "AMC", "COSMIC", "HIMAWARI", "TELECOM", "IRS", "JCSAT", "ECHOSTAR", "ANIK", "NATO", "SAKURA", "YURI", "TDRS", "SUPERBIRD", "BSAT",
    "SIRIUS", "BEIDOU", "XM-", "INSAT", "LEMUR", "CHINASAT", "ETS"];

const LISTE = [
    { ad: "active", sorgu: "GROUP=active", sure: 6 * SAAT },
    ...CALISMAYAN.map((a) => ({ ad: a, sorgu: `NAME=${encodeURIComponent(a)}`, sure: 7 * GUN }))
];

export class UyduDeposu extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.sql = ctx.storage.sql;
        this.sql.exec(`CREATE TABLE IF NOT EXISTS durum (ad TEXT PRIMARY KEY, alindi INTEGER, sayi INTEGER, hata TEXT);
            CREATE TABLE IF NOT EXISTS dosya (ad TEXT, sira INTEGER, veri BLOB, PRIMARY KEY (ad, sira)) WITHOUT ROWID;`);
    }

    yaz(ad, b) {
        const d = new Uint8Array(b);
        this.sql.exec("DELETE FROM dosya WHERE ad = ?", ad);
        for (let i = 0; i * PARCA < d.length; i++) this.sql.exec("INSERT INTO dosya VALUES (?, ?, ?)", ad, i, d.slice(i * PARCA, (i + 1) * PARCA));
    }

    oku(ad) {
        const l = this.sql.exec("SELECT veri FROM dosya WHERE ad = ? ORDER BY sira", ad).toArray().map((s) => new Uint8Array(s.veri));
        const b = new Uint8Array(l.reduce((a, x) => a + x.length, 0));
        let k = 0;
        for (const x of l) { b.set(x, k); k += x.length; }
        return b;
    }

    durum() {
        return this.sql.exec("SELECT ad, alindi, sayi, hata FROM durum").toArray();
    }

    // Süresi dolan ilk liste
    sirada() {
        const d = new Map(this.durum().map((x) => [x.ad, x]));
        if (Date.now() < (d.get("ceza")?.alindi || 0)) return null;
        return LISTE.find((l) => Date.now() - (d.get(l.ad)?.alindi || 0) > l.sure) || null;
    }

    async katalog() {
        const surum = this.durum().find((x) => x.ad === "surum")?.sayi;
        if (surum !== SURUM && this.oku("liste:active").length) await this.birlestir();
        if (this.sirada() && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now());
        const b = this.oku("katalog");
        return b.length ? b : null;
    }

    async alarm() {
        const l = this.sirada();
        if (!l) return;
        try {
            const y = await fetch(`${this.env.CELESTRAK_URL || "https://celestrak.org/NORAD/elements/gp.php"}?${l.sorgu}&FORMAT=csv`,
                { signal: AbortSignal.timeout(60e3), headers: { "User-Agent": "uydu-haritasi" } });
            const m = await y.text();
            if (!y.ok) throw new Error(`${y.status} ${m.slice(0, 200)}`);
            if (l.ad === "active" && !m.startsWith("OBJECT_NAME")) throw new Error(m.slice(0, 200));
            const s = m.startsWith("OBJECT_NAME") ? [...csv(m)].map((o) => [Number(o.NORAD_CAT_ID), o.OBJECT_NAME, o.OBJECT_ID, ogeler(o)]).filter((o) => o[3]) : [];
            this.yaz(`liste:${l.ad}`, new TextEncoder().encode(JSON.stringify(s)));
            this.sql.exec("INSERT OR REPLACE INTO durum VALUES (?, ?, ?, NULL)", l.ad, Date.now(), s.length);
        } catch (e) {
            // CelesTrak'ın isteği: hata alınca durulsun.
            console.error(l.ad, String(e));
            this.sql.exec("INSERT OR REPLACE INTO durum VALUES ('ceza', ?, 0, ?)", Date.now() + CEZA, `${l.ad}: ${e}`);
        }
        const kalan = this.sirada();
        if (l.ad === "active" || !kalan) await this.birlestir();
        if (kalan) await this.ctx.storage.setAlarm(Date.now() + ARA);
    }

    async birlestir() {
        const k = await coz(await (await this.env.ASSETS.fetch("https://site/uydu/veri/katalog.gz")).arrayBuffer());
        const cisim = new Map(nesneler(k).map((o) => [o.no, o])), atla = new Set(k.atla);
        let zaman = 0;
        for (const { ad } of LISTE) {
            const b = this.oku(`liste:${ad}`);
            if (!b.length) continue;
            for (const [no, isim, cospar, og] of JSON.parse(new TextDecoder().decode(b))) {
                if (atla.has(no)) continue;
                let o = cisim.get(no);
                if (!o) {
                    // Katalog dosyasından sonra fırlatılanlar
                    const tur = / R\/B/.test(isim) ? TUR.roket : / DEB/.test(isim) ? TUR.enkaz : ad === "active" || no >= 100000 ? TUR.calisan : TUR.islevsiz;
                    o = { no, tur, cospar, og: null, ad: isim, ucusNo: cospar.slice(0, 8), ...(tur < 2 && addan(isim)) };
                    cisim.set(no, o);
                }
                if (!o.og || og[0] > o.og[0]) o.og = og;
                zaman = Math.max(zaman, og[0]);
            }
        }
        for (const o of cisim.values()) if (o.og && Date.now() - o.og[0] > ESKI) o.og = null;
        this.yaz("katalog", await kodla([...cisim.values()], { zaman: zaman || k.zaman, kurumAd: k.kurumAd, ucus: k.ucus, atla: k.atla }));
        this.sql.exec("INSERT OR REPLACE INTO durum VALUES ('surum', ?, ?, NULL)", Date.now(), SURUM);
    }
}

export default {
    async fetch(istek, env) {
        const u = new URL(istek.url);
        if (u.pathname !== "/uydu/api") return env.ASSETS.fetch(istek);
        if (istek.method !== "GET") return new Response(null, { status: 405 });
        const depo = env.UYDU.get(env.UYDU.idFromName("tek"), { locationHint: "weur" });
        if (u.searchParams.has("durum")) return Response.json(await depo.durum());
        const b = await depo.katalog();
        // İlk veri gelene kadar depodaki dosya verilir.
        if (!b) return env.ASSETS.fetch(new URL("/uydu/veri/katalog.gz", u));
        return new Response(b, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "public, max-age=900" } });
    }
};
