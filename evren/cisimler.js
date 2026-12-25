// Haritadaki duraklar.
// boy: yarıçap (m); gor: etiketin göründüğü odak uzaklıkları (log10 metre); L: varışta uzaklık (log10 metre)
import { IY, KPC, MPC, gezegen, ay, topla, galaktik, yildizKonumu, galaksiKonumu, carp, capraz, gokEksenleri, boy } from "./konum.js";

// Kara cisim renkleri, doğrusal: yaklaşık 3000, 3600, 3900, 5800, 7400, 9700 ve 12000 K
const KIRMIZI = [1, 0.36, 0.1], KIZIL = [1, 0.4, 0.12], TURUNCU = [1, 0.5, 0.2], SARI = [1, 0.84, 0.62], BEYAZ = [0.92, 0.94, 1], MAVI = [0.66, 0.79, 1], GOK = [0.55, 0.71, 1];

const G = 6.35e9; // Sgr A* için GM/c², metre
const RAD = Math.PI / 180;

// Fotoğraftan çizilen cisimler (doku/, foto-yap.py). yari: fotoğrafın yarı eni (yay dakikası), oran: boyu / eni,
// yukari: fotoğrafın yukarısının konum açısı, merkez: cismin fotoğraftaki yeri.
// Diski olmayan (bicim[2] = 0) galaksi her yönden bizim gördüğümüz gibi çizilir.
// Diskli galaksi: eksen: uzun eksenin fotoğraftaki yönü, egim: diskin eğimi, bicim: golge.js, FOTO
const FOTOLAR = {
  M31: { doku: "m31", yari: 76.7, oran: 0.25, yukari: 128, eksen: 0, egim: 77, bicim: [0.1, 1.3, 0.97, 0.006] },
  M33: { doku: "m33", yari: 11.7, oran: 1.25, yukari: 0, eksen: 113, egim: 54, bicim: [0.04, 0.4, 1.12, 0.02], ayar: 1.7 },
  M51: { doku: "m51", yari: 4.8, oran: 0.694, yukari: 92.7, eksen: 167, egim: 22, bicim: [0.05, 0.6, 1.3, 0.016], merkez: [-0.227, 0.022] },
  // Kızılötesi; yönü ve ölçeği dört bulutsunun (Tarantula, N11, N44, N79) gökyüzündeki yerinden
  LMC: { doku: "lmc", yari: 224.5, oran: 1, yukari: 26.5, eksen: 32.7, egim: 26, bicim: [0.3, 0.06, 1.2, 0.03], merkez: [-0.225, -0.207], ayar: 1.3 },
  // Ölçek ve yön NGC 346, NGC 83, N81, N88 ve NGC 602'nin yerinden
  SMC: { doku: "smc", yari: 130.4, oran: 0.9, yukari: -158.8, eksen: 60, egim: 20, bicim: [0.35, 0.12, 1.4, 0.07], merkez: [-0.14, 0.05], ayar: 0.9 },
  M81: { doku: "m81", yari: 9.5, oran: 0.67, yukari: 246, eksen: -10, egim: 59, bicim: [0.12, 1.6, 1.12, 0.01] },
  M104: { doku: "m104", yari: 4.4, oran: 0.6, yukari: 0, bicim: [0.3, 1, 0, 1] },
  M87: { doku: "m87", yari: 1.41, oran: 1, yukari: 0, bicim: [0.3, 1, 0, 1] },
  NGC1275: { doku: "n1275", yari: 1.44, oran: 1, yukari: 0, bicim: [0.3, 1, 0, 1], ayar: 1.5 },
  NGC5128: { doku: "cena", yari: 6, oran: 1, yukari: 0, bicim: [0.3, 1, 0, 1] },
  // Ölçek, yön ve merkez altı parlak yıldızın yerinden
  M45: { doku: "m45", yari: 41, oran: 0.7207, yukari: -0.55, tip: 3, merkez: [-0.0489, -0.0553] },
  M42: { doku: "m42", yari: 15, oran: 1, yukari: 0, tip: 0, merkez: [-0.125, 0.175] },
  M1: { doku: "m1", yari: 3.2, oran: 1, yukari: 0, tip: 1, merkez: [0.12, 0] },
  NGC3372: { doku: "karina", yari: 12.5, oran: 0.484, yukari: 0, tip: 2 },
};
function fotoKur(kod, p, galaksi) {
  const f = FOTOLAR[kod];
  if (!f) return null;
  const e = gokEksenleri(p, f.yukari), yari = boy(p) * Math.tan((f.yari / 60) * RAD), gal = f.tip === undefined;
  // Disk: uzun eksen gökyüzü düzleminde, dikmesi bize doğru egim kadar yatık
  const uzun = topla(carp(e[0], Math.cos((f.eksen ?? 0) * RAD)), e[1], Math.sin((f.eksen ?? 0) * RAD)), kisa = capraz(uzun, e[2]);
  const dik = topla(carp(e[2], Math.cos((f.egim ?? 0) * RAD)), kisa, Math.sin((f.egim ?? 0) * RAD));
  const r = yari * (gal ? 1.2 : 1.05);
  // Fotoğrafta zaten görünen uydu galaksiler ayrıca çizilmez
  const ayni = [];
  if (gal) for (let i = 0; i < galaksi.length / 20 && ayni.length < 3; i++) {
    const q = galaksiKonumu(galaksi, i), d = boy(q);
    if (Math.abs(d / boy(p) - 1) < 0.25 && boy(topla(carp(q, 1 / d), e[2], -1)) < (f.yari / 60) * RAD * 0.8) ayni.push(q);
  }
  return { doku: f.doku, tip: f.tip, ayni, r, birim: gal ? yari : r, gok: e.flat(), boy: [gal ? 1 : yari / r, f.oran, ...(f.merkez ?? [0, 0])], dik, bicim: f.bicim, ayar: f.ayar ?? 1.2, yari, bakis: gal ? 12 : 2.1 };
}

export const EVRELER = [
  { ad: "Dünya", L: 7.42, odak: "dunya" },
  { ad: "Güneş Sistemi", L: 13.07, odak: "gunes" },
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
  // r: yarıçap, ışık yılı. Fotoğrafı olanda ölçü fotoğraftan gelir.
  const b = (kod, isim, tur, yazi, r, gor = [18.6, 20.6], uzak = 2.1) => {
    const p = carp(ad.kume[kod], KPC), foto = fotoKur(kod, p), R = foto?.r ?? r * IY;
    return { id: kod, ad: isim, tur, boy: 0, enYakin: Math.log10(R * (foto ? 1.15 : 1)), L: Math.log10(R * uzak), gor, onem: 4, yazi, grup: "Samanyolu", yer: () => p, foto };
  };
  const ga = (kod, isim, yazi, L, gor, onem = 5, ek = {}) => {
    const p = galaksiKonumu(galaksi, ad.galaksi[kod]), foto = fotoKur(kod, p, galaksi);
    return { id: kod, ad: isim, tur: "Galaksi", boy: 0, enYakin: foto ? Math.log10(foto.yari * 0.9) : 20.6, L: L ?? Math.log10(foto.yari * 2.9), gor, onem, yazi, grup: "Galaksiler", yer: () => p, foto, ...ek };
  };
  const sabit = (id, p, o) => ({ id, boy: 0, yer: () => p, onem: 5, ...o });
  const lmc = galaktik(280.47, -32.89, 49.6 * KPC), lmcFoto = fotoKur("LMC", lmc, galaksi);
  const smc = galaktik(302.12, -44.31, 62.4 * KPC), smcFoto = fotoKur("SMC", smc, galaksi);
  const m87 = galaksiKonumu(galaksi, ad.galaksi.M87);

  return [
    { id: "gunes", ad: "Güneş", tur: "Yıldız", boy: 6.957e8, gor: [9.2, 17.6], onem: 10, grup: "Güneş Sistemi", yer: () => [0, 0, 0],
      yazi: "Güneş Sistemi'nin kütlesinin yüzde 99,8'i. Lekelerin yeri ve renkler temsilî; gözle bakınca beyazdır." },
    g("merkur", "Merkür", 2.4397e6, [6, 11.9], "Yüzeyi gündüz 430, gece eksi 180 derece."),
    g("venus", "Venüs", 6.0518e6, [6, 12.2], "Yüzeyi 465 derece, gezegenlerin en sıcağı. Yüzey radarla ölçüldü, rengi temsilî; gözle yalnızca bulutları görünür."),
    g("dunya", "Dünya", 6.371e6, [6, 12.6], "Aydınlık ve karanlık yüzü şu anki gibi.", { onem: 9 }),
    { id: "ay", ad: "Ay", tur: "Uydu", boy: 1.7374e6, gor: [6, 9.9], onem: 6, grup: "Güneş Sistemi", yer: (t) => topla(gezegen("dunya", t), ay(t)),
      yazi: "Dünya'nın çevresini 27,3 günde dolanır." },
    g("mars", "Mars", 3.3895e6, [6, 12.4], "Olympus Mons yanardağı 21 kilometreden yüksek."),
    g("jupiter", "Jüpiter", 6.9911e7, [7, 13.1], "Kütlesi öbür gezegenlerin toplamının 2,5 katı.", { onem: 7 }),
    g("saturn", "Satürn", 5.8232e7, [7, 13.2], "Halkaları buz ve kaya; kalınlığı çoğu yerde birkaç on metre.", { onem: 7, boyL: 8.65 }),
    g("uranus", "Uranüs", 2.5362e7, [7, 13.4], "Dönme ekseni 98 derece yatık. Bir yılı 84 Dünya yılı.", { boyL: 8.24 }),
    g("neptun", "Neptün", 2.4622e7, [7, 13.6], "Bir yılı 165 Dünya yılı."),

    { id: "oort", ad: "Oort Bulutu", tur: "Buzlu cisimler", boy: 0, L: 16.28, enYakin: 15.2, gor: [99, 99], onem: 4, grup: "Güneş Sistemi", yer: () => [0, 0, 0],
      yazi: "Uzun dönemli kuyrukluyıldızların geldiği bölge: Güneş'ten yaklaşık 2 bin ile 100 bin astronomik birim arası. Doğrudan gözlenmedi, cisimler temsilî." },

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

    b("M45", "Ülker", "Açık küme", "Yaklaşık 100 milyon yaşında, binden fazla yıldız. Mavi ışık, içinden geçtikleri toz bulutundan yansıyor.", 0, [17.2, 19.4]),
    b("M42", "Orion Bulutsusu", "Bulutsu", "Büyük yıldız doğum bölgelerinin en yakını. Görünen bölüm 12 ışık yılı genişliğinde.", 0, [17.4, 20]),
    b("M1", "Yengeç Bulutsusu", "Süpernova kalıntısı", "1054'te görülen süpernovadan kaldı. Saniyede yaklaşık 1500 km hızla genişliyor.", 0, [17.2, 20.6]),
    sabit("atarca", carp(ad.kume.M1, KPC), { ad: "Yengeç Atarcası", tur: "Nötron yıldızı", grup: "Samanyolu", L: 6.9, enYakin: 6.9, gor: [7, 16.6], onem: 6,
      sayfa: "notron", kara: "Yengeç Atarcası", yazi: "1054'te patlayan yıldızın çöken çekirdeği. Güneş'ten ağır, çapı yaklaşık 24 kilometre." }),
    b("NGC3372", "Karina Bulutsusu", "Bulutsu", "Eta Carinae yıldızını barındırır. Orion Bulutsusu'nun yaklaşık on katı genişlikte; görünen bölüm ortadaki 53 ışık yılı.", 0, [18, 20.6]),
    b("NGC5139", "Omega Centauri", "Küresel küme", "Samanyolu'nun en büyük küresel kümesi, yaklaşık 10 milyon yıldız.", 200, [19.2, 21], 2.3),
    sabit("sgra", [8.178 * KPC, 0, -0.02 * KPC], { ad: "Sagittarius A*", tur: "Kara delik", grup: "Samanyolu", L: Math.log10(58 * G), enYakin: Math.log10(58 * G), gor: [11, 21.2], onem: 9,
      kara: "Sagittarius A*", yazi: "Samanyolu'nun merkezinde. Kütlesi Güneş'in 4,3 milyon katı. Diski gerçekte sönük, burada parlak çizildi." }),

    sabit("samanyolu", [8.178 * KPC, 0, 0], { ad: "Samanyolu", tur: "Galaksi", grup: "Galaksiler", L: 21.15, enYakin: 20.3, gor: [21.35, 24.2], onem: 10,
      yazi: "Güneş merkezden 27 bin ışık yılı uzakta. Kolların yeri ölçülmüş, ayrıntıları temsilî." }),
    sabit("lmc", lmc, { foto: lmcFoto, ad: "Büyük Macellan Bulutu", tur: "Galaksi", grup: "Galaksiler", L: Math.log10(lmcFoto.yari * 3.5), enYakin: Math.log10(lmcFoto.yari * 0.9), gor: [20.3, 22.2], onem: 5,
      yazi: "Samanyolu'nun uydu galaksisi. Kızılötesi fotoğraftan: kırmızı yerler toz, mavi yerler yıldızlar." }),
    sabit("smc", smc, { foto: smcFoto, ad: "Küçük Macellan Bulutu", tur: "Galaksi", grup: "Galaksiler", L: Math.log10(smcFoto.yari * 3.3), enYakin: Math.log10(smcFoto.yari * 0.9), gor: [20, 21], onem: 4,
      yazi: "Samanyolu'nun uydu galaksisi. Kızılötesi fotoğraftan: kırmızı yerler toz, mavi yerler yıldızlar." }),
    ga("M31", "Andromeda", "En yakın büyük galaksi.", null, [21.4, 24], 9),
    ga("M33", "Üçgen Galaksisi", "Yerel Grup'un üçüncü büyük galaksisi.", null, [21.4, 23.2], 5),
    ga("M81", "M81", "Büyük Ayı yönünde sarmal galaksi.", null, [22.3, 23.9], 4),
    ga("NGC5128", "Centaurus A", "Merkezindeki kara delik iki yana gaz püskürtür.", null, [22.3, 24], 5),
    ga("M51", "Girdap Galaksisi", "Yanındaki küçük galaksiyle etkileşen sarmal.", null, [22.6, 24], 5),
    ga("M104", "Sombrero Galaksisi", "Bizden neredeyse yandan görünür.", null, [22.6, 24], 5),
    sabit("m87kara", m87, { ad: "M87*", tur: "Kara delik", grup: "Galaksiler", L: Math.log10(58 * 9.6e12), enYakin: Math.log10(58 * 9.6e12), gor: [14, 21.6], onem: 9,
      kara: "M87*", yazi: "Fotoğrafı çekilen ilk kara delik (2019). Kütlesi Güneş'in 6,5 milyar katı." }),
    ga("M87", "M87", "Başak Kümesi'nin ortasındaki dev galaksi.", null, [22, 24.6], 7),
    ga("NGC1275", "Kahraman Kümesi", "Merkezindeki galaksi NGC 1275.", 23.2, [23.6, 25], 6, { tur: "Galaksi kümesi" }),
    ga("NGC4889", "Saç Kümesi", "Binden fazla galaksi. Merkezindekilerden biri NGC 4889.", 23.3, [23.6, 25.1], 7, { tur: "Galaksi kümesi" }),
    sabit("arka", [0, 0, 0], { ad: "Büyük Patlama'dan kalan ışık", tur: "Kozmik mikrodalga arka plan", grup: "En dış sınır", L: 27.12, gor: [99, 99], enYakin: 26.6, onem: 0,
      yazi: "Evren 380 bin yaşındayken yola çıktı. Mavi yerler ortalamadan soğuk, kırmızı yerler sıcak; fark on binde birkaç derece." }),
  ].filter(Boolean).map((c) => ({ onem: 5, ...c, L: c.L ?? c.boyL ?? Math.log10(c.boy * 4.2), enYakin: c.enYakin ?? Math.log10(c.boy * 1.35) }));
}
