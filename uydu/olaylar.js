// Uzayda iz bırakan büyük parçalanmalar. Kaç parça kaldığı katalogdan sayılır.
// uye: parçaların uluslararası numarasının başı; ikinci grup varsa ayrı renkle gösterilir.
export const OLAY = [
    {
        ad: "Çin'in füze denemesi", yil: 2007, uye: [["1999-025"]],
        yazi: "11 Ocak 2007'de Çin, kendi eski hava durumu uydusu Fengyun-1C'yi yerden attığı füzeyle vurdu. Tek seferde en çok çöp çıkaran olay bu. Yaklaşık 850 km yükseklikte hava çok ince olduğu için parçaların çoğu hâlâ düşmedi."
    },
    {
        ad: "İki uydunun çarpışması", yil: 2009, uye: [["1993-036"], ["1997-051"]], grup: ["Kosmos-2251", "Iridium 33"],
        yazi: "10 Şubat 2009'da çalışan Iridium 33 ile 1995'ten beri çalışmayan Kosmos-2251, Sibirya'nın 789 km üstünde saniyede 11,7 km hızla çarpıştı. İki uydu da parçalandı."
    },
    {
        ad: "NOAA 16'nın parçalanması", yil: 2015, uye: [["2000-055"]],
        yazi: "2014'te emekli edilen Amerikan hava durumu uydusu 25 Kasım 2015'te kendi kendine parçalandı. Pilinin patladığı düşünülüyor."
    },
    {
        ad: "Rusya'nın füze denemesi", yil: 2021, uye: [["1982-092"]],
        yazi: "15 Kasım 2021'de Rusya, eski uydusu Kosmos-1408'i füzeyle vurdu. 1.500'den fazla parça çıktı, istasyondaki yedi astronot kapsüllerine sığındı. Yörünge alçak olduğu için parçaların neredeyse hepsi atmosfere girip yok oldu."
    },
    {
        ad: "Çin roketinin dağılması", yil: 2022, uye: [["2022-151"]],
        yazi: "Yunhai-3 uydusunu taşıyan Uzun Yürüyüş 6A roketinin üst kademesi, Kasım 2022'de uyduyu bıraktıktan sonra dağıldı. Nedeni bilinmiyor."
    },
    {
        ad: "Aynı roket, bir daha", yil: 2024, uye: [["2024-140"]],
        yazi: "Uzun Yürüyüş 6A'nın üst kademesi 6 Ağustos 2024'te yine dağıldı. Roket ilk 18 Qianfan internet uydusunu taşıyordu. Parçalar 700 ile 800 km arasında saçıldı."
    }
];
