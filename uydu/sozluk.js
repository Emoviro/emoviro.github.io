// Katalog kodlarının Türkçe karşılıkları ve uyduların görevleri.

export const ULKE = {
    US: "ABD", CN: "Çin", RU: "Rusya", SU: "Sovyetler Birliği", UK: "Birleşik Krallık", F: "Fransa", J: "Japonya", IN: "Hindistan",
    D: "Almanya", I: "İtalya", CA: "Kanada", "I-ESA": "Avrupa Uzay Ajansı", KR: "Güney Kore", L: "Lüksemburg", TR: "Türkiye", E: "İspanya",
    AU: "Avustralya", "I-EU": "Avrupa Birliği", TW: "Tayvan", NZ: "Yeni Zelanda", FI: "Finlandiya", BR: "Brezilya", IL: "İsrail",
    UAE: "Birleşik Arap Emirlikleri", "I-EUM": "EUMETSAT", ID: "Endonezya", GR: "Yunanistan", N: "Norveç", SG: "Singapur", IR: "İran",
    SA: "Suudi Arabistan", UY: "Uruguay", S: "İsveç", HK: "Hong Kong", "I-ARAB": "Arabsat", PL: "Polonya", EG: "Mısır", T: "Tayland",
    PK: "Pakistan", NL: "Hollanda", CH: "İsviçre", AR: "Arjantin", MY: "Malezya", B: "Belçika", MX: "Meksika", DK: "Danimarka",
    DZ: "Cezayir", "I-NATO": "NATO", P: "Portekiz", KZ: "Kazakistan", MN: "Moğolistan", CZ: "Çekya", MA: "Fas", NG: "Nijerya",
    BG: "Bulgaristan", RW: "Ruanda", CL: "Şili", VN: "Vietnam", AT: "Avusturya", BY: "Belarus", HU: "Macaristan", UA: "Ukrayna",
    CYM: "Cayman Adaları", VE: "Venezuela", AZ: "Azerbaycan", EC: "Ekvador", ZA: "Güney Afrika", PE: "Peru", AO: "Angola",
    SI: "Slovenya", KW: "Kuveyt", KP: "Kuzey Kore", SK: "Slovakya", RO: "Romanya", CSSR: "Çekoslovakya", CSFR: "Çekoslovakya",
    CO: "Kolombiya", EE: "Estonya", BO: "Bolivya", PG: "Papua Yeni Gine", MC: "Monako", LA: "Laos", IE: "İrlanda", BD: "Bangladeş",
    PH: "Filipinler", QA: "Katar", JO: "Ürdün", ET: "Etiyopya", LT: "Litvanya", BM: "Bermuda", OM: "Umman", HR: "Hırvatistan",
    DJ: "Cibuti", BW: "Botsvana", BH: "Bahreyn", SB: "Solomon Adaları", NP: "Nepal", TN: "Tunus", ME: "Karadağ"
};

const SSCB = "SSCB ordusu", RUS = "Rusya ordusu", HAVA = "ABD Hava Kuvvetleri", CASC = "Çin devlet uzay şirketi CASC";
const KURUM = {
    SPX: "SpaceX", SPXS: "SpaceX", ONEWEB: "OneWeb", ONEWEBN: "OneWeb", ONEWEBE: "OneWeb", KUIP: "Amazon", ISRO: "ISRO", NSIL: "ISRO",
    GSFC: "NASA", LERC: "NASA", LARCN: "NASA", JSC: "NASA", MSFC: "NASA", KSC: "NASA", JPL: "NASA", ARC: "NASA", NASA: "NASA",
    GUKOS: SSCB, UNKS: SSCB, VMF: SSCB, PVO: SSCB, PKO: SSCB, RVSN: SSCB, VTS: SSCB, GRU: SSCB, MSVYAZ: "SSCB Haberleşme Bakanlığı",
    GUKOSR: RUS, UNKSR: RUS, VMFR: RUS, KVR: RUS, "KVR?": RUS, VKS: RUS, VKSR: RUS, VVKO: RUS, VVKOV: RUS, RVSNR: RUS, VVSR: RUS, GRUR: RUS, MORF: RUS,
    AFSSD: HAVA, AFSSD2: HAVA, AFSMC: HAVA, SAMSO: HAVA, AFSD: HAVA, AFSPC: HAVA, STP: HAVA, AFRL: HAVA, AFSC: HAVA, AFBMD: HAVA, "10ADS": HAVA,
    S4300: HAVA, RSLP: HAVA, "3SLS": HAVA, "4SLS": HAVA, "2SLS": "Boeing", SFSSC: "ABD Uzay Kuvvetleri", SDA: "ABD Uzay Geliştirme Ajansı",
    NROC: "ABD casus uydu dairesi NRO", NRO: "ABD casus uydu dairesi NRO", SAFSP: HAVA, NRL: "ABD Deniz Kuvvetleri", USN: "ABD Deniz Kuvvetleri",
    NAVAIR: "ABD Deniz Kuvvetleri", BUWEPS: "ABD Deniz Kuvvetleri", NOAA: "NOAA", ESSA: "ESSA", ESA: "ESA", CNES: "CNES", COPERN: "Avrupa Birliği",
    ZZB: "Çin ordusu", ZLZB: "Çin ordusu", CNSA: "Çin Ulusal Uzay İdaresi", CNSAS: "Çin Ulusal Uzay İdaresi",
    CASC, CAST: CASC, SAST: CASC, CALT: CASC, CGWIC: CASC, ZHSH: CASC, CZHJ: CASC, ZKYT: "CAS Space", XIDO: "Galactic Energy", EXPACE: "ExPace",
    LANDSP: "LandSpace", DFK: "Orienspace", XJRY: "iSpace", YUANX: "Qianfan", ZXW: "China SatNet", GEESP: "GeeSpace", CGSTL: "Chang Guang",
    NSMC: "Çin Meteoroloji İdaresi", PLAN: "Planet", IRID: "Iridium", IRIDS: "Iridium", ORBC: "Orbcomm", GLOB: "Globalstar", GLOBL: "Globalstar", GLOBT: "Globalstar",
    OKB10: "Reşetnyov", NPOPM: "Reşetnyov", AE: "Arianespace", AESP: "Arianespace", ULAL: "ULA", ULAB: "ULA", ULAD: "ULA", KHRU: "Hruniçev", STSM: "Starsem",
    ILSK: "ILS", ILSL: "ILS", RLABN: "Rocket Lab", RLABU: "Rocket Lab", OSC: "Orbital Sciences", OSCC: "Orbital Sciences", NGIS: "Northrop Grumman",
    NGISC: "Northrop Grumman", NGISD: "Northrop Grumman", OATKC: "Orbital ATK", KTRAS: "Kosmotras", BLS: "Boeing", GKLS: "GK Launch Services", FKA: "Roskosmos",
    MDSSC: "McDonnell Douglas", MHI: "Mitsubishi Heavy Industries", RSC: "Rocket Systems Corporation", NASDA: "NASDA", JAXA: "JAXA", ISAS: "ISAS", KARI: "KARI",
    SEALP: "Sea Launch", SEALC: "Sea Launch", ELUS: "Sea Launch", SIS: "Space International Services", GDCLS: "General Dynamics", LMA: "Lockheed Martin",
    MMCLS: "Martin Marietta", MMA: "Martin Marietta", EUROK: "Eurockot", FFLY: "Firefly", AVIO: "Avio", IRSA: "İran Uzay Ajansı", ISA: "İsrail Uzay Ajansı",
    IRGC: "İran Devrim Muhafızları", KCST: "Kuzey Kore", ADD: "Güney Kore ordusu", RAE: "Royal Aircraft Establishment", ABMA: "ABD Kara Kuvvetleri",
    TURKP: "Türk Telekom", TURKT: "Türk Telekom", TURKS: "Türksat", EURSG: "Türksat ve Alcatel", MSBTR: "Millî Savunma Bakanlığı", TUBTU: "TÜBİTAK UZAY",
    ITUTR: "İTÜ", B1440: "Bureau 1440", PLNSST: "Plan-S", EUMET: "EUMETSAT", GSAEU: "Avrupa Birliği", EUTSA: "Eutelsat", TUB: "Berlin Teknik Üniversitesi",
    KACST: "KACST"
};
// Ortak işlerde ilk kurum yazılır. ad: katalogdaki kısa ad, karşılığı olmayanlar için.
export const kurumAdi = (kod, ad) => KURUM[kod] || KURUM[kod.split("/")[0]] || (ad && ad !== "-" ? ad.split(" / ")[0] : "");

export const SAHA = {
    CC: "Cape Canaveral, ABD", KSC: "Kennedy Uzay Merkezi, ABD", STB: "Starbase, ABD", SPFLA: "Cape Canaveral, ABD", V: "Vandenberg, ABD", VS: "Vandenberg, ABD", VSFB: "Vandenberg, ABD",
    VSFBS: "Vandenberg, ABD", PA: "Point Arguello, ABD", EAFB: "Kaliforniya üzerinde uçaktan", WI: "Wallops Adası, ABD", WIMB: "Wallops Adası, ABD",
    MARS: "Wallops Adası, ABD", KLC: "Kodiak, Alaska", KMR: "Kwajalein, Marshall Adaları", TYSC: "Taiyuan, Çin", XSC: "Xichang, Çin", JQ: "Jiuquan, Çin",
    WEN: "Wenchang, Çin", HCSLS: "Hainan, Çin", HHAI: "Sarıdeniz'de gemiden", YJ: "Yangjiang açıklarında gemiden", "NIIP-53": "Plesetsk, Rusya", GNIIPV: "Plesetsk, Rusya",
    GNIIP: "Plesetsk, Rusya", "GIK-1": "Plesetsk, Rusya", "NIIP-5": "Baykonur, Kazakistan", "GIK-5": "Baykonur, Kazakistan", VOST: "Vostoçni, Rusya",
    YAS: "Yasnıy, Rusya", "GTsMP-4": "Kapustin Yar, Rusya", "GTsP-4": "Kapustin Yar, Rusya", "GIK-2": "Svobodnıy, Rusya", CSG: "Kourou, Fransız Guyanası",
    SHAR: "Sriharikota, Hindistan", TNSC: "Tanegashima, Japonya", KASC: "Uchinoura, Japonya", USC: "Uchinoura, Japonya", MAHIA: "Mahia, Yeni Zelanda",
    KLA: "Büyük Okyanus'ta yüzer platformdan", NARO: "Naro, Güney Kore", JEJU: "Jeju açıkları, Güney Kore", SEM: "Semnan, İran", SHAHR: "Şahrud, İran",
    PALB: "Palmachim, İsrail", HMG: "Hammaguir, Cezayir", WOO: "Woomera, Avustralya", SOHAE: "Sohae, Kuzey Kore"
};

// Katalogdaki görev türü: [genel, askerî ise]
const AMAC = {
    COM: ["İletişim", "Askerî iletişim"],
    NAV: ["Konumlama"],
    IMG: ["Yer gözlem", "Askerî gözlem"],
    "IMG-R": ["Radarla yer gözlem", "Radarla askerî gözlem"],
    MET: ["Hava durumu", "Askerî hava durumu"],
    "MET-RO": ["Atmosfer sıcaklığı ve nemi ölçümü"],
    SCI: ["Bilimsel araştırma"],
    AST: ["Uzay teleskobu"],
    EOSCI: ["İklim ve yer bilimi"],
    GEOD: ["Dünya'nın biçimi ve kütle çekimi ölçümü"],
    TECH: ["Teknoloji denemesi"],
    SIG: ["Radyo ve radar sinyali dinleme", "Askerî dinleme"],
    EW: ["Füze erken uyarısı"],
    SS: ["İnsanlı uzay görevi"],
    CAL: ["Radar ayarı"],
    BIO: ["Canlı deneyleri"],
    EDU: ["Eğitim"],
    MGRAV: ["Ağırlıksız ortam deneyleri"],
    TARG: ["Silah denemesi hedefi"],
    WEAPON: ["Silah denemesi"],
    INF: ["Uydulara hizmet aracı"],
    PLAN: ["Derin uzay görevi"]
};

// Program adına göre
const SERI = [
    [/^Starlink/, "İnternet, Starlink"],
    [/^OneWeb/, "İnternet, OneWeb"],
    [/^Kuiper/, "İnternet, Amazon"],
    [/^Qianfan/, "İnternet, Qianfan"],
    [/^HWD/, "İnternet, Guowang"],
    [/^Rassvet/, "İnternet, Rassvet"],
    [/^GPS/, "Konumlama, GPS"],
    [/^Uragan/, "Konumlama, GLONASS"],
    [/^Galileo/, "Konumlama, Galileo"],
    [/^Beidou/, "Konumlama, Beidou"],
    [/^IRNSS/, "Konumlama, NavIC"],
    [/^(Parus|Tsikada|Sfera|Zaliv|Tsiklon|NNS)/, "Gemi ve denizaltı konumlama"],
    [/^(Strela|Rodnik|Gonets)/, "Mesaj iletimi"],
    [/^Iridium/, "Uydu telefonu, Iridium"],
    [/^Globalstar/, "Uydu telefonu, Globalstar"],
    [/^Orbcomm/, "Araç, gemi ve sayaç verisi iletimi"],
    [/^US-A$/, "Gemi izleyen nükleer reaktörlü radar"],
    [/^(Flock|Pelican|Skysat)/, "Yer gözlem, Planet"],
    [/^Spire/, "Hava durumu, uçak ve gemi takibi"],
    [/^TDRS/, "Uzay araçlarıyla haberleşme aktarımı"],
    [/^Sentinel/, "Yer gözlem, Copernicus"],
    [/^Turksat/, "Televizyon ve iletişim"],
    [/^Plan S/, "Nesnelerin interneti"],
    [/^Tselina/, "Askerî dinleme"],
    [/^Molniya/, "Kuzey bölgelerine yayın ve iletişim"]
];

// Katalog numarasına göre: [Türkçe ad ya da boş, görev, katalogdakinden farklıysa sahibi]
const OZEL = {
    25544: ["Uluslararası Uzay İstasyonu", "İnsanlı uzay istasyonu", "ABD, Rusya, Avrupa, Japonya ve Kanada"],
    48274: ["Tiangong uzay istasyonu", "İnsanlı uzay istasyonu"],
    20580: ["Hubble Uzay Teleskobu", "Uzay teleskobu"],
    56178: ["İMECE", "Yer gözlem"],
    60233: ["Türksat 6A", "Televizyon ve iletişim"],
    39030: ["Göktürk-2", "Yer gözlem"],
    41875: ["Göktürk-1", "Askerî gözlem"],
    39152: ["Türksat-3USat", "Amatör haberleşme"],
    8820: ["", "Lazerle kıta hareketi ölçümü"],
    22195: ["", "Lazerle kıta hareketi ölçümü"]
};

// Parçaları çok olan olaylar: kaynak cismin katalog numarasına göre
const OLAY = {
    25730: "Fengyun-1C, 2007 füze denemesi",
    22675: "Kosmos-2251, 2009 çarpışması",
    24946: "Iridium 33, 2009 çarpışması",
    13552: "Kosmos-1408, 2021 füze denemesi"
};

const TURK = [[/^Turksat/, "Türksat"], [/^Gokturk/, "Göktürk"], [/^IMECE$/, "İMECE"], [/^FY-/, "Fengyun "], [/^Feng Yun/, "Fengyun"]];
const duzelt = (ad) => TURK.reduce((a, [r, y]) => a.replace(r, y), ad);

export function adi(no, ad, tur) {
    if (OZEL[no]?.[0]) return OZEL[no][0];
    const s = duzelt(ad.replace(/^deb /, ""));
    return tur === 3 && /^deb | DEB$/.test(ad) ? `${s.replace(/ DEB$/, "")} parçası` : s;
}

// Bilinmiyorsa boş döner.
export function gorev({ no, tur, program, amac, askeri }) {
    if (OZEL[no]) return OZEL[no][1];
    if (tur > 1) return "";
    const s = SERI.find(([r]) => r.test(program || ""));
    if (s) return s[1];
    const a = AMAC[amac];
    return a ? (askeri && a[1]) || a[0] : "";
}
export const kaynak = (tur, ana) => tur === 3 ? OLAY[ana] || "" : "";

export const ortakSahip = (no) => OZEL[no]?.[2] || "";
