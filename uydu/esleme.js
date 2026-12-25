// Hangi cisim model/ klasöründeki hangi modeli giyer.
// yakinlik: 0 uydunun kendi modeli, 1 aynı türün modeli, 2 görüntüsü yayımlanmadığı için temsilî.
// Numaralar veri/modeller.json'dan gelir; orada olmayanlar gövde adıyla eşlenir.
const GOVDE = [
    [/^Starlink V2/, "starlink-v2mini", 0],
    [/^Starlink/, "starlink-v1", 0],
    [/^Starshield/, "starlink-v2mini", 1],
    [/^ARROW/, "oneweb", 0],
    [/^Kuiper/, "kuiper", 0],
    [/^Qianfan/, "qianfan", 0],
    [/^Xingwang C/, "guowang-cast", 1],
    [/^Xingwang S/, "guowang-secm", 1],
    [/^Xingwang Y/, "guowang-galaxy", 1],
    [/^Strela-3/, "strela-3", 0],
    [/^Uragan/, "glonass-m", 1],
    [/^(KAUR-1|Strela-2M)/, "parus", 1],
    [/^LS-400/, "globalstar-1", 0],
    [/^Oko/, "oko-us-k", 0],
    [/^ICEYE/, "iceye", 0],
    [/^GalileoSat|^Galileo$/, "galileo-foc", 0],
    [/^Tselina-D/, "tselina-d", 0],
    [/^Tselina-2/, "tselina2", 0],
    [/^GPS IIF/, "gps-iif", 0],
    [/^(Microstar)/, "orbcomm-og1", 0],
    [/^SN-100A/, "orbcomm-og2", 0],
    [/^DSCS III/, "dscs-3", 0],
    [/^SkySat/, "skysat", 0],
    [/^Newsat/, "satellogic-newsat", 0],
    [/^ESPASat/, "espasat", 1],
    [/^(FS-1300|SSL-1300|LS-1300)/, "bus-ssl1300", 1],
    [/^A2100AX/, "bus-a2100ax", 1],
    [/^Eurostar 3000/, "bus-eurostar-e3000", 1],
    [/^BSS-702/, "bus-boeing-702", 1],
    [/^DFH-4/, "bus-dfh-4", 1],
    [/^(OSC )?Star.?2/, "bus-geostar-2", 1],
    [/^I2K/, "bus-i-2k", 1],
    [/^I3K/, "bus-i-3k", 1],
    [/^I1K/, "irnss", 0],
    [/^Spacebus (3000B|4000B)/, "bus-spacebus-4000b", 1],
    [/^Spacebus 4000C/, "spacebus-4000c-straight", 1],
    [/^Acadia/, "capella-acadia", 0],
    [/^StriX/, "strix", 0],
    [/^Pelican/, "planet-pelican", 0],
    [/^StarLightB/, "tianqi", 1],
    [/^GPS100/, "geesat", 0],
    [/^ION-SC/, "ion-scv", 0],
    [/^BD-3M/, "beidou-3-meo", 0],
    [/^Cubesat 1U/, "cubesat-1u", 1],
    [/^Cubesat 2U/, "cubesat-2u", 1],
    [/^Cubesat 3U/, "cubesat-3u", 1],
    [/^Cubesat (6U|8U)/, "cubesat-6u", 1],
    [/^Cubesat (12U|16U)/, "cubesat-12u", 1],
    [/^Metop$/, "metop", 0],
    [/^ESA ERS/, "ers-1", 0],
    [/^S3$/, "kosmos3m-stage2", 0],
    [/^Blok DM/, "blok-dm", 0],
    [/^Briz/, "breezem-core", 0],
    [/^S5M/, "tsyklon3-stage3", 0],
    [/^CZ-4 Stage 3/, "cz4-stage3", 0],
    [/^Fregat/, "fregat", 0],
    [/^F9St2/, "falcon9-stage2", 0],
    [/^Blok-E/, "vostok-blok-e", 0],
    [/^Centaur SEC/, "atlas5-centaur", 0],
    [/^Centaur/, "centaur-d", 0],
    [/^PS-4/, "pslv-ps4", 0],
    [/^H-2A Stage 2/, "h2a-stage2", 0],
    [/^11S772/, "zenit2-stage2", 0],
    [/^Delta\/0020/, "delta2-stage", 0]
];

const NASA = {
    "n-iss": [25544],
    "n-landsat123": [7615, 10702],
    "n-landsat45": [13367, 14780],
    "n-landsat7": [25682],
    "n-topex": [22076],
    "n-eo1": [26619],
    "n-fuse": [25791],
    "n-quikscat": [25789],
    "n-sacc": [26620],
    "n-aquarius": [37673],
    "n-toms": [23940],
    "n-acrimsat": [26033],
    "n-jason1": [26997],
    "n-calipso": [29108],
    "n-cloudsat": [29107],
    "n-polar": [23802],
    "n-aqua": [27424],
    "n-aura": [28376],
    "n-terra": [25994],
    "n-snpp": [37849, 43013],
    "n-oco2": [40059],
    "n-fermi": [33053],
    "n-tdrs1": [13969, 19548, 19883, 21639, 22314, 23613],
    "n-tdrs8": [26388, 27389, 27566, 39070, 39504, 42915],
    "n-sentinel6": [46984, 66514],
    "n-icesat2": [43613],
    "n-jason2": [33105, 41240],
    "n-goes8": [23051, 23581, 24786, 26352, 26871],
    "n-swift": [28485],
    "n-landsat8": [39084, 49260],
    tiangong: [48274], hubble: [20580]
};
const YAPAN = { c: "guowang-cast", s: "guowang-secm", g: "guowang-galaxy" };

export function eslestirici({ liste, temsili, guowang }) {
    const no = new Map(), tem = new Set(temsili);
    for (const [f, y, l] of liste) {
        let n = 0;
        for (const x of l.split(" ")) no.set(n += parseInt(x, 36), [f, y]);
    }
    for (const [f, l] of Object.entries(NASA)) for (const n of l) no.set(n, [f, 0]);

    const bul = (o) => {
        const { ad, bus, tur } = o;
        if (tur === 3) return null;
        if (no.has(o.no)) return no.get(o.no);
        if (tur === 2) {
            if (/^CZ-2 Stage/.test(bus)) return [/2D/.test(ad) ? "cz2d-stage2" : "cz2c-stage2", 0];
            if (/^Agena/.test(bus)) return ["n-agena", 1];
            if (/^FREGAT/.test(ad)) return ["fregat", 0];
        }
        if (/^GPS IIR/.test(ad)) return ["gps-iir", 0];
        if (/^GPS III/.test(ad)) return ["gps-iii", 0];
        if (/^Iridium Next/i.test(ad)) return ["iridium-next", 0];
        if (/^(NOAA (?!2[01])\d|Tiros-N)/.test(ad) && /ATN|Tiros N/.test(bus)) return ["n-poes", 0];
        if (/^Kosmos-(1989|2024)$/.test(ad)) return ["etalon", 0];
        if (/^Sentinel-3/i.test(ad)) return ["sentinel-3", 0];
        if (/^Nimbus/.test(bus)) return ["n-landsat123", 1];
        if (/^Beidou DW/.test(ad) && /DFH-3/.test(bus)) return ["beidou-3-igso", 1];
        if (/^(QZS|Michibiki)/.test(ad)) return ["michibiki", 1];
        if (/^GOES 1[3-9]/.test(ad)) return null;
        const c = /^Cubesat (3U|6U|8U|12U|16U)/.exec(bus);
        if (c && (/pan/i.test(o.sekil) || /^(Flock|Lemur)/.test(ad))) return [`cubesat-${{ "8U": "6u", "16U": "12u" }[c[1]] || c[1].toLowerCase()}-wings`, 1];
        if (/^HULIANWANG/.test(ad)) {
            const g = guowang.find((r) => r[0] === o.cospar?.slice(0, 8) || (o.no >= r[1] && o.no <= r[2]));
            return g ? [YAPAN[g[3]], 1] : null;
        }
        const g = GOVDE.find(([r]) => r.test(bus));
        return g ? [g[1], g[2]] : null;
    };
    return (o) => {
        const m = bul(o);
        return m && { dosya: m[0], yakinlik: tem.has(m[0]) ? 2 : m[1] };
    };
}
