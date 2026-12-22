// Katalog kodlarının Türkçe karşılıkları ve bilinen uyduların kısa tanıtımları.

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
    COM: ["Telefon, internet ve yayın sinyali taşıyan iletişim uydusu.", "Askerî iletişim uydusu."],
    NAV: ["Konum bulmaya yarayan seyir uydusu.", "Konum bulmaya yarayan seyir uydusu."],
    IMG: ["Yeryüzünün fotoğrafını çeken gözlem uydusu.", "Askerî gözlem uydusu."],
    "IMG-R": ["Yeryüzünü radarla görüntüler, bulut ve karanlık engel olmaz.", "Radarla çalışan askerî gözlem uydusu."],
    MET: ["Hava durumu uydusu.", "Askerî hava durumu uydusu."],
    "MET-RO": ["Atmosferin sıcaklık ve nemini ölçer, hava tahminlerinde kullanılır."],
    SCI: ["Bilimsel araştırma uydusu."],
    AST: ["Uzay teleskobu."],
    EOSCI: ["Dünya'yı ve iklimi ölçen bilim uydusu."],
    GEOD: ["Dünya'nın biçimini ve kütle çekimini ölçmeye yarar."],
    TECH: ["Yeni teknolojileri denemek için gönderildi."],
    SIG: ["Radyo ve radar sinyallerini dinler.", "Askerî dinleme uydusu."],
    EW: ["Füze fırlatmalarını haber veren erken uyarı uydusu."],
    SS: ["İnsanlı uzay görevlerinin parçası."],
    CAL: ["Yerdeki radarların ayarını yapmakta kullanılır."],
    BIO: ["Canlıların uzayda nasıl etkilendiğini inceler."],
    EDU: ["Eğitim amaçlı uydu."],
    MGRAV: ["Ağırlıksız ortam deneyleri için gönderildi."],
    TARG: ["Uydu vurma ya da füze denemelerinde hedef olarak kullanıldı."],
    WEAPON: ["Silah denemesi için gönderildi."],
    INF: ["Başka uydulara hizmet veren yardımcı araç."],
    PLAN: ["Derin uzay görevi."]
};

// Program adına göre
const SERI = [
    [/^Starlink/, "Uzaydan internet sağlayan Starlink ağının parçası."],
    [/^OneWeb/, "Uzaydan internet sağlayan OneWeb ağının parçası."],
    [/^Kuiper/, "Amazon'un uzaydan internet ağının parçası."],
    [/^(Qianfan|HWD)/, "Çin'in uzaydan internet ağlarından birinin parçası."],
    [/^Rassvet/, "Rusya'nın uzaydan internet ağının parçası."],
    [/^GPS/, "GPS uydusu. Telefonların ve araçların konumunu bulmasını sağlar."],
    [/^Uragan/, "Rusya'nın konum sistemi GLONASS'ın uydusu."],
    [/^Galileo/, "Avrupa'nın konum sistemi Galileo'nun uydusu."],
    [/^Beidou/, "Çin'in konum sistemi Beidou'nun uydusu."],
    [/^IRNSS/, "Hindistan'ın konum sistemi NavIC'in uydusu."],
    [/^(Parus|Tsikada|Sfera|Zaliv|Tsiklon|NNS)/, "Gemilerin ve denizaltıların yerini bulması için kullanılan eski seyir uydusu."],
    [/^(Strela|Rodnik|Gonets)/, "Mesajları alıp başka yerde ileten iletişim uydusu."],
    [/^Iridium/, "Dünyanın her yerinden uydu telefonuyla görüşmeyi sağlayan Iridium ağının parçası."],
    [/^Globalstar/, "Uydu telefonu ve acil mesaj ağı Globalstar'ın parçası."],
    [/^Orbcomm/, "Araçlar, gemiler ve sayaçlar gibi makinelerin mesajlarını taşır."],
    [/^US-A$/, "Nükleer reaktörle çalışan Sovyet radar uydusu. Gemileri izliyordu."],
    [/^(Flock|Pelican|Skysat)/, "Her gün yeryüzünün fotoğrafını çeken Planet uydularından."],
    [/^Spire/, "Hava durumunu, uçakları ve gemileri izleyen küçük uydu."],
    [/^TDRS/, "Uzay İstasyonu gibi araçların Dünya ile haberleşmesini aktarır."],
    [/^Sentinel/, "Avrupa'nın Copernicus programında yeryüzünü, denizi ve havayı izler."],
    [/^Turksat/, "Türkiye'nin televizyon ve iletişim uydusu."],
    [/^Plan S/, "Türk şirketi Plan-S'nin nesnelerin interneti uydusu."],
    [/^Tselina/, "Sovyetlerin askerî dinleme uydusu."],
    [/^Molniya/, "Kuzey bölgelerine yayın için çok basık yörüngede dolaşan iletişim uydusu."]
];

// Katalog numarasına göre: [Türkçe ad ya da boş, tanıtım, katalogdakinden farklıysa sahibi]
const OZEL = {
    25544: ["Uluslararası Uzay İstasyonu", "Astronotların yaşadığı ve deney yaptığı istasyon. 2000'den beri içinde hep insan var.", "ABD, Rusya, Avrupa, Japonya ve Kanada"],
    48274: ["Tiangong uzay istasyonu", "Çin'in uzay istasyonu. İçinde üç kişilik ekipler dönüşümlü kalıyor."],
    20580: ["Hubble Uzay Teleskobu", "Yıldızların ve uzak galaksilerin fotoğrafını çeken teleskop."],
    5: ["", "Yörüngedeki en eski uydu. 1964'te sustu, hâlâ dönüyor."],
    27386: ["", "Avrupa'nın 8 tonluk çevre uydusu. 2012'de aniden sustu, yörüngedeki en büyük çöplerden biri."],
    56178: ["İMECE", "Türkiye'nin kendi yaptığı yüksek çözünürlüklü gözlem uydusu."],
    60233: ["Türksat 6A", "Türkiye'de yapılan ilk haberleşme uydusu. Televizyon ve veri yayını taşır."],
    39030: ["Göktürk-2", "Türkiye'de yapılan gözlem uydusu."],
    41875: ["Göktürk-1", "Türk Silahlı Kuvvetleri için yeryüzünün fotoğrafını çeker."],
    39152: ["Türksat-3USat", "İTÜ öğrencilerinin yaptığı küçük haberleşme uydusu."],
    49260: ["", "1972'den beri yeryüzünün değişimini kaydeden Landsat serisinin son uydusu."],
    8820: ["", "Aynalarla kaplı küre. Lazerle ölçülerek kıtaların hareketi izlenir, elektroniği yoktur."],
    22195: ["", "Aynalarla kaplı küre. Lazerle ölçülerek kıtaların hareketi izlenir, elektroniği yoktur."]
};

// Parçaları çok olan olaylar: kaynak cismin katalog numarasına göre
const OLAY = {
    25730: "Çin'in 2007'de kendi uydusunu füzeyle vurmasıyla saçıldı.",
    22675: "2009'da iki uydunun çarpışmasıyla saçıldı.",
    24946: "2009'da iki uydunun çarpışmasıyla saçıldı.",
    13552: "Rusya'nın 2021'de kendi uydusunu füzeyle vurmasıyla saçıldı."
};

const TURK = [[/^Turksat/, "Türksat"], [/^Gokturk/, "Göktürk"], [/^IMECE$/, "İMECE"], [/^FY-/, "Fengyun "], [/^Feng Yun/, "Fengyun"]];
const duzelt = (ad) => TURK.reduce((a, [r, y]) => a.replace(r, y), ad);

export function adi(no, ad, tur) {
    if (OZEL[no]?.[0]) return OZEL[no][0];
    const s = duzelt(ad.replace(/^deb /, ""));
    return tur === 3 && /^deb | DEB$/.test(ad) ? `${s.replace(/ DEB$/, "")} parçası` : s;
}

// Ne işe yarıyor? Bilinmiyorsa boş döner.
export function gorev({ no, tur, program, amac, askeri, ana }) {
    if (OZEL[no]) return OZEL[no][1];
    if (tur === 3) return OLAY[ana] || "Bir uydu ya da roketten kopan parça.";
    if (tur === 2) return "Uyduyu yörüngeye çıkarıp orada kalan roket parçası.";
    const s = SERI.find(([r]) => r.test(program || ""));
    if (s) return s[1];
    const a = AMAC[amac];
    return a ? (askeri && a[1]) || a[0] : "";
}

export const ortakSahip = (no) => OZEL[no]?.[2] || "";
