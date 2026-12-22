// Cloudflare Worker: /deprem/api
// Kandilli, AFAD ve EMSC'ye ziyaretçi başına değil, dakikada en çok bir kez istek atılır.
// Kayıtlar tek bir Durable Object'te birikir ve silinmez. Daha eskisi arsiv/ klasöründeki dosyalardadır.
import { DurableObject } from "cloudflare:workers";
import dizin from "./arsiv/dizin.json";
import { SINIR, afadKaydi, emscKaydi, kandilliListesi } from "./veri.js";

const SAAT = 3600e3;
const GUN = 24 * SAAT;
const HAFTA = 7 * GUN;
const utc = (t) => new Date(t).toISOString().slice(0, 19);
const KUTU = { minlat: SINIR.guney, maxlat: SINIR.kuzey, minlon: SINIR.bati, maxlon: SINIR.dogu };

async function al(url) {
    const y = await fetch(url, { signal: AbortSignal.timeout(15e3), headers: { "User-Agent": "deprem-haritasi" } });
    if (!y.ok) throw new Error(`${new URL(url).host}: ${y.status}`);
    return y;
}

const KAYNAK = {
    // Son 500 deprem, düz metin tablo. Site yalnızca http ile yanıt veriyor.
    kandilli: {
        ara: 60e3,
        async getir(env) {
            const y = await al(env.KANDILLI_URL || "http://www.koeri.boun.edu.tr/scripts/lst0.asp");
            return kandilliListesi(new TextDecoder("windows-1254").decode(await y.arrayBuffer()));
        }
    },
    // Son 1000 deprem, saatler UTC.
    afad: {
        ara: 60e3,
        async getir(env) {
            const q = new URLSearchParams({ ...KUTU, limit: "1000", orderby: "timedesc" });
            const y = await al(`${env.AFAD_URL || "https://servisnet.afad.gov.tr/apigateway/deprem/apiv2/event/filter"}?${q}`);
            return (await y.json()).map(afadKaydi);
        }
    },
    // Son alımdan bu yana eksik kalan günler de istenir; ilk alım arşivin bittiği yerden başlar.
    emsc: {
        ara: 2 * 60e3,
        async getir(env, alindi) {
            const bas = Math.max(dizin.son, Math.min(Date.now() - HAFTA, alindi - 2 * GUN));
            const q = new URLSearchParams({ ...KUTU, format: "json", limit: "20000", orderby: "time", starttime: utc(bas) });
            const y = await al(`${env.EMSC_URL || "https://www.seismicportal.eu/fdsnws/event/1/query"}?${q}`);
            return y.status === 204 ? [] : (await y.json()).features.map(emscKaydi);
        }
    }
};

const gunNo = (t) => Math.floor(t / GUN);

// Her satır bir kaynağın bir günlük kayıtlarıdır (JSON dizisi). Yalnızca değişen günler yazılır:
// ücretsiz planda günde 100 bin satır yazılabilir, kayıt başına satır bunu bir saatte doldururdu.
export class DepremDeposu extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.sql = ctx.storage.sql;
        this.sql.exec(`CREATE TABLE IF NOT EXISTS gunluk (gun INTEGER, kaynak TEXT, veri TEXT, PRIMARY KEY (gun, kaynak)) WITHOUT ROWID;
            CREATE TABLE IF NOT EXISTS durum (kaynak TEXT PRIMARY KEY, alindi INTEGER, denendi INTEGER);`);
        this.suren = new Map();
    }

    durum(kaynak) {
        return this.sql.exec("SELECT alindi, denendi FROM durum WHERE kaynak = ?", kaynak).toArray()[0] || { alindi: 0, denendi: 0 };
    }

    tazele(kaynak) {
        if (!this.suren.has(kaynak)) {
            this.suren.set(kaynak, this.tazeleyen(kaynak).finally(() => this.suren.delete(kaynak)));
        }
        return this.suren.get(kaynak);
    }

    async tazeleyen(kaynak) {
        const { alindi } = this.durum(kaynak);
        this.sql.exec("INSERT OR REPLACE INTO durum VALUES (?, ?, ?)", kaynak, alindi, Date.now());
        let l;
        try {
            l = (await KAYNAK[kaynak].getir(this.env, alindi)).filter(Boolean);
            // Boş liste bir arıza ya da biçim değişikliğidir; eldeki kayıtlar silinmez.
            if (!l.length) throw new Error(`${kaynak}: kayıt okunamadı`);
        } catch (e) {
            console.error(String(e));
            return;
        }
        this.ctx.storage.transactionSync(() => {
            this.yaz(kaynak, l);
            this.sql.exec("INSERT OR REPLACE INTO durum VALUES (?, ?, ?)", kaynak, Date.now(), Date.now());
        });
    }

    // Düzeltilen ve geri çekilen kayıtlar için gelen listenin kapsadığı aralık baştan yazılır.
    yaz(kaynak, l) {
        const bas = l.reduce((a, o) => Math.min(a, o.t), Infinity);
        const gunler = Map.groupBy(l, (o) => gunNo(o.t));
        const eski = new Map(this.sql.exec("SELECT gun, veri FROM gunluk WHERE kaynak = ? AND gun >= ?", kaynak, gunNo(bas))
            .toArray().map((s) => [s.gun, s.veri]));
        for (const gun of new Set([...gunler.keys(), ...eski.keys()])) {
            const kalan = gun === gunNo(bas) && eski.has(gun) ? JSON.parse(eski.get(gun)).filter((o) => o.t < bas) : [];
            const veri = JSON.stringify([...kalan, ...(gunler.get(gun) || [])].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)));
            if (veri !== eski.get(gun)) this.sql.exec("INSERT OR REPLACE INTO gunluk VALUES (?, ?, ?)", gun, kaynak, veri);
        }
    }

    async hepsiniTazele() {
        await Promise.all(Object.keys(KAYNAK).map((k) => this.tazele(k)));
    }

    async oku(saat) {
        const simdi = Date.now();
        const bekle = [];
        for (const k of Object.keys(KAYNAK)) {
            const d = this.durum(k);
            if (simdi - d.denendi < KAYNAK[k].ara && !this.suren.has(k)) continue;
            const is = this.tazele(k);
            // Eldeki veri tazeyse ziyaretçi bekletilmez.
            if (simdi - d.alindi < 3 * 60e3) this.ctx.waitUntil(is);
            else bekle.push(is);
        }
        await Promise.all(bekle);
        const satir = this.sql.exec("SELECT veri FROM gunluk WHERE gun >= ?", gunNo(simdi - saat * SAAT)).toArray();
        const alindi = JSON.stringify(Object.fromEntries(Object.keys(KAYNAK).map((k) => [k, this.durum(k).alindi])));
        return `{"alindi":${alindi},"kayitlar":[${satir.map((s) => s.veri.slice(1, -1)).filter(Boolean).join()}]}`;
    }

    // Arşiv ile son hafta arasında kalan günler, arşiv gibi yalnızca EMSC: [kimlik, t, enlem, boylam, büyüklük, derinlik]
    ara() {
        const l = this.sql.exec("SELECT veri FROM gunluk WHERE kaynak = 'emsc' AND gun >= ? AND gun < ?", gunNo(dizin.son), gunNo(Date.now() - HAFTA))
            .toArray().flatMap((s) => JSON.parse(s.veri)).map((o) => [o.id, o.t, o.lat, o.lon, o.mag, o.der]);
        return JSON.stringify(l);
    }
}

const depo = (env) => env.DEPO.get(env.DEPO.idFromName("tek"), { locationHint: "weur" });

export default {
    async fetch(istek, env) {
        const u = new URL(istek.url);
        if (u.pathname !== "/deprem/api") return env.ASSETS.fetch(istek);
        if (istek.method !== "GET") return new Response(null, { status: 405 });
        const ara = u.searchParams.has("ara");
        const govde = ara ? await depo(env).ara() : await depo(env).oku(u.searchParams.get("saat") === "168" ? 168 : 24);
        return new Response(govde, {
            headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": `public, max-age=${ara ? 3600 : 20}`,
                "Access-Control-Allow-Origin": "*"
            }
        });
    },
    // Kimse girmese de günde dört kez alınır, böylece kayıtlarda boşluk kalmaz.
    async scheduled(olay, env) {
        await depo(env).hepsiniTazele();
    }
};
