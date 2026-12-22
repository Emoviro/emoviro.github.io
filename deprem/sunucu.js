// Cloudflare Worker: /deprem/api
// Kandilli, AFAD ve EMSC'ye ziyaretçi başına değil, dakikada en çok bir kez istek atılır.
// Kayıtlar tek bir Durable Object'te birikir ve silinmez. Daha eskisi arsiv/ klasöründeki dosyalardadır.
import { DurableObject } from "cloudflare:workers";
import dizin from "./arsiv/dizin.json";
import sarsintiDizin from "./sarsinti/dizin.json";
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

const DAKIKA = 60e3;
const YAZ_ARA = 10 * DAKIKA;

// Güncel veri bellekte durur, tabloya en çok on dakikada bir ve yalnızca değişen günler yazılır.
// Ücretsiz planda günde 100 bin satır yazılabilir; sınır dolup yazma hata verse de harita bellekten çalışır.
// Bellek silinirse en son yazılandan sonrası kaynakların listesinden yeniden alınır.
export class DepremDeposu extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.sql = ctx.storage.sql;
        this.suren = new Map();
        // kaynak -> { gunler: gün -> JSON dizisi, kirli: yazılmamış günler, alindi, denendi, yazildi }
        this.bellek = new Map(Object.keys(KAYNAK).map((k) => [k, { gunler: new Map(), kirli: new Set(), alindi: 0, denendi: 0, yazildi: 0 }]));
        try {
            // Her satır bir kaynağın bir günlük kayıtlarıdır.
            this.sql.exec(`CREATE TABLE IF NOT EXISTS gunluk (gun INTEGER, kaynak TEXT, veri TEXT, PRIMARY KEY (gun, kaynak)) WITHOUT ROWID;
                CREATE TABLE IF NOT EXISTS durum (kaynak TEXT PRIMARY KEY, alindi INTEGER, denendi INTEGER);`);
            for (const s of this.sql.exec("SELECT gun, kaynak, veri FROM gunluk WHERE gun >= ?", gunNo(Date.now() - HAFTA) - 2)) this.bellek.get(s.kaynak)?.gunler.set(s.gun, s.veri);
            for (const s of this.sql.exec("SELECT kaynak, alindi FROM durum")) if (this.bellek.has(s.kaynak)) Object.assign(this.bellek.get(s.kaynak), { alindi: s.alindi, yazildi: s.alindi });
        } catch (e) {
            console.error(String(e));
        }
    }

    tazele(kaynak) {
        if (!this.suren.has(kaynak)) {
            this.suren.set(kaynak, this.tazeleyen(kaynak).finally(() => this.suren.delete(kaynak)));
        }
        return this.suren.get(kaynak);
    }

    async tazeleyen(kaynak) {
        const b = this.bellek.get(kaynak);
        b.denendi = Date.now();
        try {
            const l = (await KAYNAK[kaynak].getir(this.env, b.alindi)).filter(Boolean);
            // Boş liste bir arıza ya da biçim değişikliğidir; eldeki kayıtlar silinmez.
            if (!l.length) throw new Error(`${kaynak}: kayıt okunamadı`);
            this.birlestir(kaynak, l);
            b.alindi = Date.now();
        } catch (e) {
            console.error(String(e));
            return;
        }
        // Değişiklik yoksa alım zamanı saatte bir yazılır.
        if (Date.now() - b.yazildi >= (b.kirli.size ? YAZ_ARA : SAAT)) this.yaz(kaynak);
    }

    // Düzeltilen ve geri çekilen kayıtlar için gelen listenin kapsadığı aralık baştan kurulur.
    birlestir(kaynak, l) {
        const { gunler, kirli } = this.bellek.get(kaynak);
        const bas = l.reduce((a, o) => Math.min(a, o.t), Infinity);
        const yeni = Map.groupBy(l, (o) => gunNo(o.t));
        // Uzun bir aradan sonra bellekte olmayan eski günler de gelebilir.
        for (const gun of yeni.keys()) {
            if (gunler.has(gun)) continue;
            try {
                const s = this.sql.exec("SELECT veri FROM gunluk WHERE gun = ? AND kaynak = ?", gun, kaynak).toArray()[0];
                if (s) gunler.set(gun, s.veri);
            } catch (e) {
                console.error(String(e));
            }
        }
        for (const gun of new Set([...yeni.keys(), ...[...gunler.keys()].filter((g) => g >= gunNo(bas))])) {
            const eski = gunler.get(gun);
            const kalan = gun === gunNo(bas) && eski ? JSON.parse(eski).filter((o) => o.t < bas) : [];
            const veri = JSON.stringify([...kalan, ...(yeni.get(gun) || [])].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)));
            if (veri === eski) continue;
            gunler.set(gun, veri);
            kirli.add(gun);
        }
    }

    yaz(kaynak) {
        const b = this.bellek.get(kaynak);
        b.yazildi = Date.now();
        try {
            this.ctx.storage.transactionSync(() => {
                for (const gun of b.kirli) this.sql.exec("INSERT OR REPLACE INTO gunluk VALUES (?, ?, ?)", gun, kaynak, b.gunler.get(gun));
                this.sql.exec("INSERT OR REPLACE INTO durum VALUES (?, ?, ?)", kaynak, b.alindi, b.denendi);
            });
            b.kirli.clear();
            for (const gun of b.gunler.keys()) if (gun < gunNo(Date.now() - HAFTA) - 2) b.gunler.delete(gun);
        } catch (e) {
            // Günlük sınır dolmuş olabilir; değişiklikler bellekte kalır, sonraki turda yeniden denenir.
            console.error(String(e));
        }
    }

    async hepsiniTazele() {
        await Promise.all(Object.keys(KAYNAK).map((k) => this.tazele(k)));
        for (const [k, b] of this.bellek) if (b.kirli.size) this.yaz(k);
    }

    async oku(saat) {
        const simdi = Date.now();
        const bekle = [];
        for (const [k, b] of this.bellek) {
            if (simdi - b.denendi < KAYNAK[k].ara && !this.suren.has(k)) continue;
            const is = this.tazele(k);
            // Eldeki veri tazeyse ziyaretçi bekletilmez.
            if (simdi - b.alindi < 3 * DAKIKA) this.ctx.waitUntil(is);
            else bekle.push(is);
        }
        await Promise.all(bekle);
        const ilk = gunNo(simdi - saat * SAAT);
        const satir = [...this.bellek.values()].flatMap((b) => [...b.gunler].filter(([gun]) => gun >= ilk).map(([, veri]) => veri.slice(1, -1)));
        const alindi = JSON.stringify(Object.fromEntries([...this.bellek].map(([k, b]) => [k, b.alindi])));
        return `{"alindi":${alindi},"kayitlar":[${satir.filter(Boolean).join()}]}`;
    }

    // Arşiv ile son hafta arasında kalan günler, arşiv gibi yalnızca EMSC: [kimlik, t, enlem, boylam, büyüklük, derinlik]
    ara() {
        const l = this.sql.exec("SELECT veri FROM gunluk WHERE kaynak = 'emsc' AND gun >= ? AND gun < ?", gunNo(dizin.son), gunNo(Date.now() - HAFTA))
            .toArray().flatMap((s) => JSON.parse(s.veri)).map((o) => [o.id, o.t, o.lat, o.lon, o.mag, o.der]);
        return JSON.stringify(l);
    }
}

const depo = (env) => env.DEPO.get(env.DEPO.idFromName("tek"), { locationHint: "weur" });

// Depo hiç yanıt vermezse (günlük sınır dolunca olabilir) kayıtlar biriktirilmeden doğrudan kaynaklardan alınır.
let yedek = { t: 0, is: null };
function yedekOku(env) {
    if (Date.now() - yedek.t > DAKIKA) {
        yedek = {
            t: Date.now(),
            is: Promise.all(Object.entries(KAYNAK).map(async ([k, v]) => {
                try {
                    return [k, Date.now(), (await v.getir(env, Date.now())).filter(Boolean)];
                } catch (e) {
                    console.error(String(e));
                    return [k, 0, []];
                }
            })).then((l) => JSON.stringify({ alindi: Object.fromEntries(l.map(([k, t]) => [k, t])), kayitlar: l.flatMap(([, , o]) => o) }))
        };
    }
    return yedek.is;
}

// Sarsıntı haritaları (USGS ShakeMap). Boş kimlik: yayımlanan dizinden sonraki depremlerin listesi. Yanıt olduğu gibi aktarılır.
const USGS = "https://earthquake.usgs.gov/fdsnws/event/1/query";
async function sarsinti(kimlik) {
    const cf = { cacheEverything: true, cacheTtlByStatus: { "200-299": 600, "400-599": 0 } };
    const usgs = (q) => fetch(`${USGS}?${new URLSearchParams({ format: "geojson", ...q })}`, { cf, signal: AbortSignal.timeout(15e3) });
    if (!kimlik) {
        return usgs({
            producttype: "shakemap", minmagnitude: "5.5", limit: "50", starttime: utc(sarsintiDizin.at(-1).t + DAKIKA),
            minlatitude: SINIR.guney, maxlatitude: SINIR.kuzey, minlongitude: SINIR.bati, maxlongitude: SINIR.dogu
        });
    }
    const y = await usgs({ eventid: kimlik });
    if (!y.ok) return y;
    const l = (await y.json()).properties.products.shakemap || [];
    const url = l.reduce((a, b) => (b.preferredWeight > (a?.preferredWeight ?? -1) ? b : a), null)?.contents["download/coverage_mmi_low_res.covjson"]?.url;
    return url ? fetch(url, { cf, signal: AbortSignal.timeout(15e3) }) : new Response(null, { status: 404 });
}

export default {
    async fetch(istek, env) {
        const u = new URL(istek.url);
        if (u.pathname !== "/deprem/api") return env.ASSETS.fetch(istek);
        if (istek.method !== "GET") return new Response(null, { status: 405 });
        if (u.searchParams.has("sarsinti")) {
            const kimlik = u.searchParams.get("sarsinti");
            if (kimlik && !/^[a-z]{2,12}[a-z0-9]{4,16}$/.test(kimlik)) return new Response(null, { status: 400 });
            try {
                const y = await sarsinti(kimlik);
                if (!y.ok) return new Response(null, { status: y.status === 404 ? 404 : 502 });
                return new Response(y.body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=600" } });
            } catch (e) {
                console.error(String(e));
                return new Response(null, { status: 502 });
            }
        }
        const ara = u.searchParams.has("ara");
        let govde;
        try {
            govde = ara ? await depo(env).ara() : await depo(env).oku(u.searchParams.get("saat") === "168" ? 168 : 24);
        } catch (e) {
            console.error(String(e));
            if (ara) return new Response(null, { status: 503 });
            govde = await yedekOku(env);
        }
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
