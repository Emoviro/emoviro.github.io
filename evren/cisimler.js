// Haritadaki duraklar.
// boy: yarıçap (m); gor: etiketin göründüğü odak uzaklıkları (log10 metre); L: varışta uzaklık (log10 metre)
import { IY, KPC, MPC, gezegen, ay, topla, galaktik, yildizKonumu, galaksiKonumu, carp } from "./konum.js";

// Kara cisim renkleri, doğrusal: yaklaşık 3000, 3600, 3900, 5800, 7400, 9700 ve 12000 K
const KIRMIZI = [1, 0.36, 0.1], KIZIL = [1, 0.4, 0.12], TURUNCU = [1, 0.5, 0.2], SARI = [1, 0.84, 0.62], BEYAZ = [0.92, 0.94, 1], MAVI = [0.66, 0.79, 1], GOK = [0.55, 0.71, 1];

const G = 6.35e9; // Sgr A* için GM/c², metre
export const EVRELER = [
  { ad: "Dünya", L: 7.42, odak: "dunya" },
  { ad: "Güneş Sistemi", L: 12.95, odak: "gunes" },
  { ad: "Yakın yıldızlar", L: 17.35, odak: "gunes" },
  { ad: "Samanyolu", L: 21.15, odak: "samanyolu" },
  { ad: "Yakın galaksiler", L: 23.55, odak: "gunes" },
  { ad: "Galaksi ağı", L: 25.15, odak: "gunes" },
  { ad: "Evrenin sınırı", L: 27.12, odak: "arka" },
];

const g = (id, ad, r, gor, yazi, ek = {}) => ({ id, ad, tur: "Gezegen", boy: r, gor, yazi, grup: "Güneş Sistemi", yer: (t) => gezegen(id, t), ...ek });

export function cisimleriKur(veri) {
  const { ad, yildiz1, yildiz2, galaksi } = veri;
  const N1 = yildiz1.length / 8;
  // r: Güneş yarıçapı, renk: yüzey sıcaklığının rengi, kabarti: yüzeydeki kabarcıkların büyüklüğü (golge.js)
  const y = (hip, isim, yazi, onem, r, renk, kabarti = 0.1) => {
    const i = ad.yildiz[hip];
    if (i === undefined || (i >= N1 && !yildiz2)) return null;
    const p = i < N1 ? yildizKonumu(yildiz1, i) : yildizKonumu(yildiz2, i - N1);
    return { id: `hip${hip}`, ad: isim, tur: "Yıldız", boy: r * 6.957e8, renk, kabarti, gor: [8, onem > 7 ? 18.9 : 18.3], onem, yazi, grup: "Yıldızlar", yer: () => p };
  };
  // bulutsu: çizim türü (golge.js, BULUTSU); r o zaman gerçek yarıçaptır (ışık yılı)
  const b = (kod, isim, tur, yazi, r, gor = [18.6, 20.6], bulutsu) => {
    const p = carp(ad.kume[kod], KPC);
    return { id: kod, ad: isim, tur, boy: 0, enYakin: Math.log10(r * IY * (bulutsu === undefined ? 1 : 1.3)), L: Math.log10(r * (bulutsu === undefined ? 8 : 2.2) * IY), gor, onem: 4, yazi, grup: "Samanyolu", yer: () => p, bulutsu, r: r * IY };
  };
  const ga = (kod, isim, yazi, L, gor, onem = 5, ek = {}) => {
    const p = galaksiKonumu(galaksi, ad.galaksi[kod]);
    return { id: kod, ad: isim, tur: "Galaksi", boy: 0, enYakin: 20.6, L, gor, onem, yazi, grup: "Galaksiler", yer: () => p, ...ek };
  };
  const sabit = (id, p, o) => ({ id, boy: 0, yer: () => p, onem: 5, ...o });
  const m87 = galaksiKonumu(galaksi, ad.galaksi.M87);

  return [
    { id: "gunes", ad: "Güneş", tur: "Yıldız", boy: 6.957e8, gor: [9.2, 17.6], onem: 10, grup: "Güneş Sistemi", yer: () => [0, 0, 0],
      yazi: "Güneş Sistemi'nin kütlesinin yüzde 99,8'i. Lekelerin yeri ve renkler temsilî; gözle bakınca beyazdır." },
    g("merkur", "Merkür", 2.4397e6, [6, 11.9], "Yüzeyi gündüz 430, gece eksi 180 derece."),
    g("venus", "Venüs", 6.0518e6, [6, 12.2], "Yüzeyi 465 derece, gezegenlerin en sıcağı."),
    g("dunya", "Dünya", 6.371e6, [6, 12.6], "Aydınlık ve karanlık yüzü şu anki gibi.", { onem: 9 }),
    { id: "ay", ad: "Ay", tur: "Uydu", boy: 1.7374e6, gor: [6, 9.9], onem: 6, grup: "Güneş Sistemi", yer: (t) => topla(gezegen("dunya", t), ay(t)),
      yazi: "Dünya'nın çevresini 27,3 günde dolanır." },
    g("mars", "Mars", 3.3895e6, [6, 12.4], "Olympus Mons yanardağı 21 kilometreden yüksek."),
    g("jupiter", "Jüpiter", 6.9911e7, [7, 13.1], "Kütlesi öbür gezegenlerin toplamının 2,5 katı.", { onem: 7 }),
    g("saturn", "Satürn", 5.8232e7, [7, 13.2], "Halkaları buz ve kaya; kalınlığı çoğu yerde birkaç on metre.", { onem: 7, boyL: 8.65 }),
    g("uranus", "Uranüs", 2.5362e7, [7, 13.4], "Dönme ekseni 98 derece yatık. Bir yılı 84 Dünya yılı."),
    g("neptun", "Neptün", 2.4622e7, [7, 13.6], "Bir yılı 165 Dünya yılı."),

    y(70890, "Proxima Centauri", "Güneş'ten sonra en yakın yıldız. Çıplak gözle görünmez.", 8, 0.154, KIRMIZI, 0.45),
    y(71683, "Alfa Centauri", "Güneş'e benzeyen iki yıldızlı sistemin parlak üyesi.", 6, 1.22, SARI, 0.25),
    y(87937, "Barnard Yıldızı", "Gökyüzünde yerini en hızlı değiştiren yıldız.", 4, 0.187, KIRMIZI, 0.45),
    y(32349, "Sirius", "Gece gökyüzünün en parlak yıldızı.", 9, 1.71, MAVI, 0),
    y(91262, "Vega", "Yaklaşık 12 bin yıl sonra kutup yıldızı olacak.", 7, 2.4, MAVI, 0),
    y(11767, "Kutup Yıldızı", "Dünya'nın dönme eksenine 1 dereceden yakın.", 7, 46, SARI, 0.45),
    y(27989, "Betelgeuse", "Kızıl üstdev. Güneş'in yerinde olsa Mars'ın yörüngesini aşardı.", 8, 760, KIZIL, 1),
    y(24436, "Rigel", "Mavi üstdev. Çapı Güneş'in yaklaşık 80 katı.", 6, 79, GOK, 0.15),
    y(21421, "Aldebaran", "Kırmızı dev. Çapı Güneş'in yaklaşık 45 katı.", 5, 45, TURUNCU, 0.75),
    y(80763, "Antares", "Kızıl üstdev. Çapı Güneş'in yaklaşık 700 katı.", 6, 680, KIZIL, 1),
    y(30438, "Canopus", "Sirius'tan sonra gökyüzünün en parlak yıldızı.", 5, 72, BEYAZ, 0.3),

    b("M45", "Ülker", "Açık küme", "Yaklaşık 100 milyon yaşında, binden fazla yıldız.", 12, [17.6, 19.4]),
    b("M42", "Orion Bulutsusu", "Bulutsu", "Büyük yıldız doğum bölgelerinin en yakını, 24 ışık yılı genişliğinde. Biçimi temsilî.", 12, [17.4, 20], 0),
    b("M1", "Yengeç Bulutsusu", "Süpernova kalıntısı", "1054'te görülen süpernovadan kaldı. Saniyede yaklaşık 1500 km hızla genişliyor. Biçimi temsilî.", 5.5, [17.2, 20.6], 1),
    sabit("atarca", carp(ad.kume.M1, KPC), { ad: "Yengeç Atarcası", tur: "Nötron yıldızı", grup: "Samanyolu", L: 6.9, enYakin: 6.9, gor: [7, 16.6], onem: 6,
      sayfa: "notron", kara: "Yengeç Atarcası", yazi: "1054'te patlayan yıldızın çöken çekirdeği. Güneş'ten ağır, çapı yaklaşık 24 kilometre." }),
    b("NGC3372", "Karina Bulutsusu", "Bulutsu", "Eta Carinae yıldızını barındırır. Orion Bulutsusu'nun yaklaşık on katı genişlikte. Biçimi temsilî.", 115, [18.4, 20.6], 2),
    b("NGC5139", "Omega Centauri", "Küresel küme", "Samanyolu'nun en büyük küresel kümesi, yaklaşık 10 milyon yıldız.", 200, [19.2, 21]),
    sabit("sgra", [8.178 * KPC, 0, -0.02 * KPC], { ad: "Sagittarius A*", tur: "Kara delik", grup: "Samanyolu", L: Math.log10(58 * G), enYakin: Math.log10(58 * G), gor: [11, 21.2], onem: 9,
      kara: "Sagittarius A*", yazi: "Samanyolu'nun merkezinde. Kütlesi Güneş'in 4,3 milyon katı. Diski gerçekte sönük, burada parlak çizildi." }),

    sabit("samanyolu", [8.178 * KPC, 0, 0], { ad: "Samanyolu", tur: "Galaksi", grup: "Galaksiler", L: 21.15, enYakin: 20.3, gor: [21.35, 24.2], onem: 10,
      yazi: "Güneş merkezden 27 bin ışık yılı uzakta. Kolların yeri ölçülmüş, ayrıntıları temsilî." }),
    sabit("lmc", galaktik(280.47, -32.89, 49.6 * KPC), { ad: "Büyük Macellan Bulutu", tur: "Galaksi", grup: "Galaksiler", L: 21, enYakin: 20.6, gor: [20.8, 22.2], onem: 5,
      yazi: "Samanyolu'nun uydu galaksisi." }),
    ga("M31", "Andromeda", "En yakın büyük galaksi.", 21.6, [21.4, 24], 9),
    ga("M33", "Üçgen Galaksisi", "Yerel Grup'un üçüncü büyük galaksisi.", 21.3, [21.4, 23.2], 5),
    ga("M81", "M81", "Büyük Ayı yönünde sarmal galaksi.", 21.5, [22.3, 23.9], 4),
    ga("NGC5128", "Centaurus A", "Merkezindeki kara delik iki yana gaz püskürtür.", 21.6, [22.3, 24], 5),
    ga("M51", "Girdap Galaksisi", "Yanındaki küçük galaksiyle etkileşen sarmal.", 21.5, [22.6, 24], 5),
    ga("M104", "Sombrero Galaksisi", "Bizden neredeyse yandan görünür.", 21.5, [22.6, 24], 5),
    sabit("m87kara", m87, { ad: "M87*", tur: "Kara delik", grup: "Galaksiler", L: Math.log10(58 * 9.6e12), enYakin: Math.log10(58 * 9.6e12), gor: [14, 21.6], onem: 9,
      kara: "M87*", yazi: "Fotoğrafı çekilen ilk kara delik (2019). Kütlesi Güneş'in 6,5 milyar katı." }),
    ga("M87", "M87", "Başak Kümesi'nin ortasındaki dev galaksi.", 21.9, [22, 24.6], 7),
    ga("NGC1275", "Kahraman Kümesi", "Merkezindeki galaksi NGC 1275.", 23.2, [23.6, 25], 6, { tur: "Galaksi kümesi" }),
    ga("NGC4889", "Saç Kümesi", "Binden fazla galaksi. Merkezindekilerden biri NGC 4889.", 23.3, [23.6, 25.1], 7, { tur: "Galaksi kümesi" }),
    sabit("arka", [0, 0, 0], { ad: "Büyük Patlama'dan kalan ışık", tur: "Kozmik mikrodalga arka plan", grup: "En dış sınır", L: 27.12, gor: [99, 99], enYakin: 26.6, onem: 0,
      yazi: "Evren 380 bin yaşındayken yola çıktı. Mavi yerler ortalamadan soğuk, kırmızı yerler sıcak; fark on binde birkaç derece." }),
  ].filter(Boolean).map((c) => ({ onem: 5, ...c, L: c.L ?? c.boyL ?? Math.log10(c.boy * 4.2), enYakin: c.enYakin ?? Math.log10(c.boy * 1.35) }));
}
