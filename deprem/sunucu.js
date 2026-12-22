// Cloudflare Worker: /deprem/api
// Kandilli, AFAD ve EMSC'ye ziyaretçi başına değil, dakikada en çok bir kez istek atılır.
// Kayıtlar tek bir Durable Object'te 8 gün, 4 ve üzeri depremler 30 gün saklanır.
import { DurableObject } from "cloudflare:workers";
import { ANA_EN_AZ, SINIR, afadKaydi, emscKaydi, kandilliListesi } from "./veri.js";

const SAAT = 3600e3;
const SAKLA = 8 * 24 * SAAT;
// Eski bir ana depremin artçıları yalnız kalmasın diye 4 ve üzeri depremler 30 gün tutulur.
const SAKLA_BUYUK = 30 * 24 * SAAT;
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
    emsc: {
        ara: 2 * 60e3,
        async getir(env) {
            const sor = async (sure, ek) => {
                const q = new URLSearchParams({ ...KUTU, ...ek, format: "json", limit: "5000", orderby: "time", starttime: utc(Date.now() - sure) });
                const y = await al(`${env.EMSC_URL || "https://www.seismicportal.eu/fdsnws/event/1/query"}?${q}`);
                return y.status === 204 ? [] : (await y.json()).features;
            };
            const [hepsi, buyuk] = await Promise.all([sor(7 * 24 * SAAT, {}), sor(SAKLA_BUYUK, { minmag: ANA_EN_AZ })]);
            return [...buyuk, ...hepsi].map(emscKaydi);
        }
    }
};

export class DepremDeposu extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.sql = ctx.storage.sql;
        this.sql.exec(`CREATE TABLE IF NOT EXISTS deprem (id TEXT PRIMARY KEY, kaynak TEXT, t INTEGER, mag REAL, veri TEXT);
            CREATE INDEX IF NOT EXISTS deprem_t ON deprem (t);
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
            l = (await KAYNAK[kaynak].getir(this.env)).filter(Boolean);
            // Boş liste bir arıza ya da biçim değişikliğidir; eldeki kayıtlar silinmez.
            if (!l.length) throw new Error(`${kaynak}: kayıt okunamadı`);
        } catch (e) {
            console.error(String(e));
            return;
        }
        const bas = l.reduce((a, o) => Math.min(a, o.t), Infinity);
        this.ctx.storage.transactionSync(() => {
            // Düzeltilen ve geri çekilen kayıtlar için gelen aralık baştan yazılır.
            this.sql.exec("DELETE FROM deprem WHERE (kaynak = ? AND t >= ?) OR (t < ? AND mag < ?) OR t < ?",
                kaynak, bas, Date.now() - SAKLA, ANA_EN_AZ, Date.now() - SAKLA_BUYUK);
            for (const o of l) this.sql.exec("INSERT OR REPLACE INTO deprem VALUES (?, ?, ?, ?, ?)", o.id, kaynak, o.t, o.mag, JSON.stringify(o));
            this.sql.exec("INSERT OR REPLACE INTO durum VALUES (?, ?, ?)", kaynak, Date.now(), Date.now());
        });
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
        const satir = this.sql.exec("SELECT veri FROM deprem WHERE t >= ? OR (mag >= ? AND ? = 168)", simdi - saat * SAAT, ANA_EN_AZ, saat).toArray();
        const alindi = JSON.stringify(Object.fromEntries(Object.keys(KAYNAK).map((k) => [k, this.durum(k).alindi])));
        return `{"alindi":${alindi},"kayitlar":[${satir.map((s) => s.veri).join()}]}`;
    }
}

export default {
    async fetch(istek, env) {
        const u = new URL(istek.url);
        if (u.pathname !== "/deprem/api") return env.ASSETS.fetch(istek);
        if (istek.method !== "GET") return new Response(null, { status: 405 });
        const saat = u.searchParams.get("saat") === "168" ? 168 : 24;
        const govde = await env.DEPO.get(env.DEPO.idFromName("tek"), { locationHint: "weur" }).oku(saat);
        return new Response(govde, {
            headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "public, max-age=20",
                "Access-Control-Allow-Origin": "*"
            }
        });
    }
};
