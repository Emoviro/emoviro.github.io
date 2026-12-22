// "Adım adım" anlatılar. Sayılar ve uzaklıklar açılınca arşivden hesaplanır, buraya elle yazılmaz.
// kutu: [batı, güney, doğu, kuzey]. t: adımın anı (UTC). yazi(k): k.say(bas, son) kutudaki deprem sayısı, k.km(t1, t2) iki deprem arası uzaklık.
const M1 = "2023-02-06T01:17:36Z";
const M2 = "2023-02-06T10:24:49Z";
const HATAY = "2023-02-20T17:04:29Z";
const IZMIT = "1999-08-17T00:01:38Z";
const DUZCE = "1999-11-12T16:57:21Z";
const VAN = "2011-10-23T10:41:22Z";
const batida = (once, bu) => (k) => `Öncekinin yaklaşık ${k.km(once, bu)} km batısında.`;
const KAF = ["1939-12-26T23:57:23Z", "1942-12-20T14:03:09Z", "1943-11-26T22:20:48Z", "1944-02-01T03:22:40Z", "1957-05-26T06:33:37Z", "1967-07-22T16:56:57Z"];

// yalniz: haritada yalnızca adımlardaki depremler durur.
export const HIKAYELER = [
    {
        id: "maras", ad: "Kahramanmaraş, 6 Şubat 2023", donem: "2023-02-06_2023-02-28", kutu: [35.4, 35.7, 39.4, 38.7],
        adimlar: [
            { t: M1, ad: "04:17, ilk deprem", yazi: () => "Büyüklüğü USGS'ye göre 7,8, AFAD'a göre 7,7." },
            { t: "2023-02-06T10:24:00Z", ad: "İlk dokuz saat", yazi: (k) => `Bölgede ${k.say(M1, "2023-02-06T10:24:00Z")} deprem daha kaydedildi.` },
            { t: M2, ad: "13:24, ikinci büyük deprem", yazi: (k) => `İlkinin yaklaşık ${k.km(M1, M2)} km kuzeyinde. USGS'ye göre 7,5, AFAD'a göre 7,6.` },
            { t: HATAY, ad: "20 Şubat, Hatay", yazi: () => "İki hafta sonra güney uçta 6,3 büyüklüğünde bir deprem oldu." },
            { t: "2023-02-28T20:59:00Z", ad: "Şubat sonu", yazi: (k) => `6-28 Şubat arasında bölgede ${k.say(M1, "2023-02-28T20:59:00Z")} deprem daha kaydedildi.` }
        ]
    },
    {
        id: "izmit", ad: "İzmit ve Düzce, 1999", donem: "1999-08-17_1999-12-31", kutu: [28.4, 40.1, 32.2, 41.4],
        adimlar: [
            { t: IZMIT, ad: "17 Ağustos, 03:01", yazi: () => "Büyüklüğü 7,6, merkezi Gölcük yakınında." },
            { t: "1999-11-12T16:56:00Z", ad: "Sonraki 87 gün", yazi: (k) => `Bölgede ${k.say(IZMIT, "1999-11-12T16:56:00Z")} deprem daha kaydedildi.` },
            { t: DUZCE, ad: "12 Kasım, 18:57", yazi: (k) => `Bu kez Düzce'de, ilk depremin yaklaşık ${k.km(IZMIT, DUZCE)} km doğusunda. Büyüklüğü 7,2.` },
            { t: "1999-12-31T20:59:00Z", ad: "Yıl sonu", yazi: (k) => `Düzce depreminden sonra bölgede ${k.say(DUZCE, "1999-12-31T20:59:00Z")} deprem daha kaydedildi.` }
        ]
    },
    {
        id: "kaf", ad: "Kuzey Anadolu Fayı, 1939-1999", donem: "1939-01-01_1999-12-31", kutu: [28.6, 38.9, 40.6, 41.8], enAz: 7, fay: "buyuk", yalniz: true,
        adimlar: [
            { t: KAF[0], ad: "1939, Erzincan", yazi: () => "Büyüklüğü 7,8. Sonraki büyük depremler fay boyunca batıya ilerledi. Haritada yalnızca bu dizi var." },
            { t: KAF[1], ad: "1942, Niksar ve Erbaa", yazi: batida(KAF[0], KAF[1]) },
            { t: KAF[2], ad: "1943, Tosya ve Ladik", yazi: batida(KAF[1], KAF[2]) },
            { t: KAF[3], ad: "1944, Bolu ve Gerede", yazi: batida(KAF[2], KAF[3]) },
            { t: KAF[4], ad: "1957, Abant", yazi: batida(KAF[3], KAF[4]) },
            { t: KAF[5], ad: "1967, Mudurnu", yazi: batida(KAF[4], KAF[5]) },
            { t: IZMIT, ad: "1999, İzmit", yazi: batida(KAF[5], IZMIT) },
            { t: DUZCE, ad: "1999, Düzce", yazi: (k) => `Üç ay sonra, İzmit depreminin yaklaşık ${k.km(IZMIT, DUZCE)} km doğusunda.` }
        ]
    },
    {
        id: "van", ad: "Van, 2011", donem: "2011-10-23_2011-12-31", kutu: [42.3, 38, 44.4, 39.4],
        adimlar: [
            { t: VAN, ad: "23 Ekim, 13:41", yazi: () => "Büyüklüğü 7,1, merkezi Van'ın kuzeyinde." },
            { t: "2011-10-24T10:41:00Z", ad: "İlk 24 saat", yazi: (k) => `Bölgede ${k.say(VAN, "2011-10-24T10:41:00Z")} deprem daha kaydedildi.` },
            { t: "2011-11-09T19:23:35Z", ad: "9 Kasım, 21:23", yazi: (k) => `5,6 büyüklüğündeki bu deprem ilkinin yaklaşık ${k.km(VAN, "2011-11-09T19:23:35Z")} km güneyinde oldu.` },
            { t: "2011-12-31T20:59:00Z", ad: "Yıl sonu", yazi: (k) => `23 Ekim'den yıl sonuna kadar bölgede ${k.say(VAN, "2011-12-31T20:59:00Z")} deprem daha kaydedildi.` }
        ]
    }
];
