// Dil ana sayfadaki seçime uyar; seçim yoksa tarayıcının diline bakılır.
let kayitli = null;
try { kayitli = localStorage.getItem("lang"); } catch {}
export const en = kayitli ? kayitli === "en" : !(navigator.language || "tr").toLowerCase().startsWith("tr");

const SOZLUK = {
  "Rüzgâr tüneli": "Wind tunnel", "Görünüm": "View", "Akış": "Flow", "Hız": "Speed", "Basınç": "Pressure", "Girdap": "Vorticity",
  "Çizim aracı": "Drawing tool", "Çiz": "Draw", "Sil": "Erase", "Geri al": "Undo", "Paylaş": "Share", "Durdur": "Pause", "Başlat": "Play",
  "Ölçüm ve ayarlar": "Readings and settings", "Sürtünme": "Drag", "Kaldırma": "Lift", "Şekil": "Shape", "Rüzgâr": "Wind", "Eğim": "Tilt", "Hesap": "Method",
  "Tüneldeki şekil. Üstüne parmakla ya da fareyle çizilebilir.": "The shape in the tunnel. Draw on it with a finger or the mouse.",
  "2B kesit, Lattice Boltzmann yöntemi. Kuvvetler 1 metre genişlik içindir. Hava gerçeğinden ağdalı alınır: değerler şekilleri karşılaştırır, gerçek aracın değeri değildir.":
    "2D section, Lattice Boltzmann method. Forces are per 1 meter of width. The air is more viscous than in reality: values compare shapes and are not those of a real vehicle.",
  "Araba": "Car", "Spor araba": "Sports car", "Kamyon": "Truck", "Kamyon arkası": "Behind a truck", "Kanat": "Wing", "Top": "Ball", "Damla": "Teardrop", "Kutu": "Box", "Kendin çiz": "Your own",
  "Bir şekil çiz": "Draw a shape", "Ölçülüyor…": "Measuring…", "İlk hâliyle aynı": "Same as before", "Sola dönen": "Counterclockwise", "Sağa dönen": "Clockwise",
  "Tek başına": "On its own", "km/sa": "km/h", "Kopyalandı": "Copied", "Adres çubuğunda": "In address bar",
  "Tünel bu tarayıcıda çalışmıyor. Güncel bir Chrome, Firefox ya da Safari ile dene.": "The tunnel doesn't work in this browser. Try a recent Chrome, Firefox or Safari.",
};
export const c = (s) => (en && SOZLUK[s]) || s;
export const yerel = en ? "en-US" : "tr-TR";

export function sayfayiCevir() {
  if (!en) return;
  document.documentElement.lang = "en";
  document.title = c("Rüzgâr tüneli");
  const gez = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (gez.nextNode()) {
    const n = gez.currentNode, s = n.data.trim();
    if (SOZLUK[s]) n.data = n.data.replace(s, SOZLUK[s]);
  }
  for (const e of document.querySelectorAll("[aria-label]")) e.setAttribute("aria-label", c(e.getAttribute("aria-label")));
}
