// Evren haritasının gölgelendiricileri. Her katman kendi biriminde çizilir;
// konumlar kameraya göre verildiği için 10^7 metreden 10^27 metreye aynı duyarlık kalır.
import { BAS } from "../ortak/golge.js";

const KAMERA = `
uniform mat3 uKam;      // sütunlar: sağ, yukarı, ileri
uniform vec2 uAci;      // yatay ve dikey yarı açının tanjantı
uniform vec2 uKayma;
uniform float uH, uOlcek;  // çizim yüksekliği (piksel), nokta ölçeği
vec4 izdusum(vec3 v) {     // v: kameraya göre konum
  vec3 k = v * uKam;
  return vec4(k.xy / uAci + uKayma * k.z, 0., k.z);
}`;

/* ---------- Yıldızlar ---------- */

export const YILDIZ = [`${BAS}
layout(location=0) in vec2 aYon;
layout(location=1) in float aUzak;
layout(location=2) in vec2 aIsik;  // kadir, renk
${KAMERA}
uniform vec3 uKonum;    // kamera, parsek
uniform float uSinir, uAgirlik;
uniform vec4 uUlker;    // Güneş'ten Ülker'in yönü; w: parlak üyelerini BULUTSU çiziyorsa 1
out vec3 vRenk;
out float vYari;
void main() {
  vec3 u = vec3(aYon, 1. - abs(aYon.x) - abs(aYon.y));
  if (u.z < 0.) u.xy = (1. - abs(u.yx)) * vec2(u.x >= 0. ? 1. : -1., u.y >= 0. ? 1. : -1.);
  float D = exp2(aUzak / 4000. - 1.);
  vec3 v = normalize(u) * D - uKonum;
  float d = max(length(v), 1e-6);
  float m = aIsik.x / 20. - 2. + 5. * log2(d / D) / 3.32192809;
  float L = exp2((uSinir - m) * 1.05);
  if (uUlker.w > 0. && dot(normalize(u), uUlker.xyz) > .99965 && D > 90. && D < 190. && aIsik.x / 20. - 2. < 5.9) L *= 1. - uUlker.w;
  float r = sqrt(max(log2(1. + L * 1.5), 0.));
  vYari = clamp(.72 + r * .34, .72, 3.6) * uOlcek;
  vRenk = vec3(0.);
  gl_PointSize = vYari * 5.;
  gl_Position = izdusum(v);
  // Çok yakında sayı duyarlığı yetmez; yıldızı orada CISIM çizer
  if (L < .015 || d < D * 1e-4) gl_Position = vec4(2., 2., 2., 1.);
  float bv = aIsik.y / 255. * 2.6 - .4;
  vec3 c = mix(vec3(.6, .74, 1.), vec3(1., .95, .88), smoothstep(-.3, .65, bv));
  c = mix(c, vec3(1., .6, .32), smoothstep(.6, 1.9, bv));
  vRenk = c * min(L * 1.3, 14.) * uAgirlik;
}`, `${BAS}
in vec3 vRenk;
in float vYari;
out vec4 o;
void main() {
  vec2 p = (gl_PointCoord - .5) * 5. * vYari;
  float q = dot(p, p) / (vYari * vYari);
  o = vec4(vRenk * (exp(-q * 2.2) + .02 * max(1. - q / 6.2, 0.)), 0.);
}`];

/* ---------- Tek nokta: uzaktan Güneş ve gezegenler, küresel kümeler ---------- */

export const NOKTA = [`${BAS}
layout(location=0) in vec3 aYer;
${KAMERA}
uniform vec3 uKonum, uRenk;
uniform float uBoy, uCesit;
out vec3 vRenk;
void main() {
  gl_Position = izdusum(aYer - uKonum);
  // Çoğu sönük, azı parlak
  float q = fract(sin(float(gl_VertexID) * 12.9898) * 43758.547), p = mix(1., .25 + 2.6 * pow(q, 9.), uCesit);
  gl_PointSize = uBoy * uOlcek * 4. * mix(1., .85 + .7 * pow(q, 9.), uCesit);
  vRenk = uRenk * p;
}`, `${BAS}
in vec3 vRenk;
out vec4 o;
void main() {
  vec2 p = (gl_PointCoord - .5) * 4.;
  o = vec4(vRenk * exp(-dot(p, p) * 2.), 0.);
}`];

/* ---------- Omega Centauri ve Ülker'in parlakları. Omega Centauri'nin boyu ve yoğunluk dağılımı ölçülmüş, tek tek yıldızları temsilî ---------- */

export const KURE = [`${BAS}
layout(location=0) in vec3 aYer;    // parsek, kümenin merkezine göre
layout(location=1) in vec4 aIsik;   // renk, parlaklık
${KAMERA}
uniform vec3 uKonum;
uniform float uAgirlik, uBoy;   // uBoy: Ülker'in parlakları yaklaşınca büyür
out vec3 vRenk;
out float vYari;
void main() {
  vec3 v = aYer - uKonum;
  float d = max(length(v), 1e-3);
  float L = exp2(aIsik.w * 10. - 6.) * pow(140. / d, 1.6);
  vYari = clamp(.62 + .36 * sqrt(max(log2(1. + L * 1.5), 0.)), .62, 3.4) * uOlcek * (1. + uBoy * pow(aIsik.w * 2.3, 2.));
  gl_PointSize = vYari * 5.;
  gl_Position = izdusum(v);
  vRenk = aIsik.rgb * aIsik.rgb * min(L, 12.) * uAgirlik;
  if (L * uAgirlik < .004) gl_Position = vec4(2., 2., 2., 1.);
}`, YILDIZ[1]];

/* ---------- Yakın galaksiler: gerçek yer, boy, eğim ve tür ---------- */

// Renk, çevredeki galaksi kalabalığı: boşlukta mavi, iplikte pembe, kümede sarı
const KALABALIK = `
vec3 kalabalik(float k) {
  vec3 c = mix(vec3(.10, .22, .75), vec3(.42, .30, .95), smoothstep(.1, .4, k));
  c = mix(c, vec3(1., .42, .55), smoothstep(.35, .62, k));
  return mix(c, vec3(1., .80, .45), smoothstep(.58, .9, k)) * (.8 + 5. * k * k);
}`;

export const GALAKSI = [`${BAS}
layout(location=0) in vec3 aYer;    // Mpc
layout(location=1) in vec3 aDik;
layout(location=2) in float aTip;
layout(location=3) in float aCap;   // kpc x 200
layout(location=4) in vec2 aEk;     // saltık parlaklık, kalabalık
${KAMERA}
${KALABALIK}
uniform vec3 uKonum;
uniform float uD, uAgirlik, uBuyut, uAg;
uniform vec4 uGizli[16];   // fotoğrafı çizilen galaksiler: yer, ne kadar gizleneceği
flat out vec3 vDik;
flat out float vTip, vBoy, vTohum;
flat out vec3 vRenk;
void main() {
  vec3 v = aYer - uKonum;
  float d = max(length(v), 1e-5);
  float px = aCap / 200. * 1e-3 / d / uAci.y * uH * .5 * uBuyut;
  float aM = aEk.x, M = aM / 16. + 8., L = exp2((M - 20.) * 1.1);
  gl_Position = izdusum(v);
  vBoy = max(px * 1.3, (2. + 1.2 * min(uD / d, 1.5)) * uOlcek);
  gl_PointSize = min(vBoy, 1400.);
  // Diskin dikmesi kamera eksenlerinde, bakış yönüne göre
  vec3 e = normalize(v), y = normalize(cross(uKam[0], e)), x = cross(e, y);
  vDik = vec3(dot(aDik, x), dot(aDik, y), dot(aDik, e));
  // Cüceler: kolsuz; ışığı geniş alana yayılan soluk görünür
  vTip = M < 14. ? 1. : aTip;
  vTohum = fract(sin(dot(aYer.xy, vec2(12.99, 78.23))) * 43758.5);
  vec3 c = aTip == 1. ? vec3(1., .8, .58) : aTip == 2. ? vec3(.68, .8, 1.) : vec3(.86, .88, 1.);
  c = mix(c, kalabalik(aEk.y / 255.) * 1.3, uAg);
  float nokta = clamp(pow(L, .4) * 1.5 * pow(uD / d, 1.5), 0., 3.);
  float yuzey = .75 * clamp(.5 + L * .5, .5, 1.3) * min(1., pow(uD / d, 1.) * 2.);
  yuzey *= clamp(pow(exp2((M - 18.) * 1.33) / pow(aCap / 200. / 12., 2.), .3), .03, 1.);
  // Kamera galaksinin içine girince resmi ekranı kaplamasın
  vRenk = c * mix(nokta, yuzey, smoothstep(3., 9., px)) * uAgirlik * mix(1., .06, smoothstep(.6, 3., px / uH));
  for (int i = 0; i < 16; i++) if (length(uGizli[i].xyz - aYer) < 1e-4) vRenk *= 1. - uGizli[i].w;
  if (max(vRenk.r, vRenk.b) < .004) gl_Position = vec4(2., 2., 2., 1.);
}`, `${BAS}
uniform sampler3D uGurultu;
flat in vec3 vDik;
flat in float vTip, vBoy, vTohum;
flat in vec3 vRenk;
out vec4 o;
void main() {
  vec2 p = (gl_PointCoord - .5) * vec2(2., -2.) * 1.3;
  float r2 = dot(p, p);
  if (vBoy < 6.) { o = vec4(vRenk * exp(-r2 * 2.6), 0.); return; }
  // Diskin düzlemindeki nokta: bakış ışını düzlemi nerede deler?
  float nz = abs(vDik.z) < .14 ? (vDik.z < 0. ? -.14 : .14) : vDik.z;
  vec3 q = vec3(p, -dot(vDik.xy, p) / nz);
  float R = length(q);
  float cekirdek = exp(-r2 * 60.) * 1.1;
  float k = 0.;
  vec3 c = vRenk;
  if (vTip == 1.) k = exp(-R * 3.4) * 1.3 + cekirdek;
  else {
    vec3 u = normalize(cross(vDik, abs(vDik.x) < .8 ? vec3(1, 0, 0) : vec3(0, 1, 0))), w = cross(vDik, u);
    vec2 s = vec2(dot(q, u), dot(q, w));
    float n = textureLod(uGurultu, vec3(s * .55 + vTohum * 7., vTohum * 3.), 0.).g - .47;
    float ay = smoothstep(40., 160., vBoy);   // yakından bakınca ince ayrıntı
    float n2 = (textureLod(uGurultu, vec3(s * 1.7 + vTohum * 5., vTohum * 9.), 0.).g - .47) * ay;
    float n3 = (textureLod(uGurultu, vec3(s * 4.3 + 2.7, vTohum * 6.), 0.).b - .47) * ay;
    float kol = vTip == 2. ? .5 + 3. * n : .5 + .5 * cos(2. * (atan(s.y, s.x) + (vTohum > .5 ? 1. : -1.) * log(R + .03) * (2.6 + 2. * vTohum)) + n * 4. + n2 * 2.);
    float toz = smoothstep(.1, .3, R) * smoothstep(.02, .22, n2 + n * .5 + .12 * (1. - kol)) * .75;
    float disk = exp(-R * 3.1) * smoothstep(1.05, .75, R);
    k = disk * (.45 + 1.3 * kol * smoothstep(.08, .3, R)) * max(1. + 1.3 * n + 2. * n2 + 1.1 * n3, .2) * (1. - toz * ay * .7);
    c = mix(c, c * vec3(.75, .9, 1.25), kol * smoothstep(.1, .5, R));
    k += vTip == 2. ? 0. : cekirdek;
    c = mix(c, vRenk * vec3(1.1, .85, .6), exp(-R * 9.));
  }
  o = vec4(c * max(k, 0.) * smoothstep(1.3, 1., length(p)), 0.);
}`];

/* ---------- DESI galaksileri: evrenin ağı ---------- */

export const AG = [`${BAS}
layout(location=0) in ivec4 aYer;   // 0,25 Mpc; w: tür + 4 x kalabalık
${KAMERA}
${KALABALIK}
uniform vec3 uKonum;
uniform float uD, uAgirlik;
out vec3 vRenk;
void main() {
  vec3 v = vec3(aYer.xyz) * .25 - uKonum;
  float d = max(length(v), 1.);
  gl_Position = izdusum(v);
  float k = float(aYer.w >> 2) / 255.;
  float b = min(pow(uD / d, 2.2), 6.) * uAgirlik;
  gl_PointSize = clamp(1.1 + .7 * uD / d, 1.2, 2.6) * uOlcek * 1.25;
  vRenk = b * kalabalik(k);
  // Altıda biri, kalabalık yerde ipliğin yaygın parıltısını taşır
  if (gl_VertexID % 6 == 0 && k > .4) {
    float s = min(6. / d / uAci.y * uH, 20. * uOlcek);
    if (s > gl_PointSize) { gl_PointSize = s; vRenk *= .17 * smoothstep(.25, .8, d / uD); }
  }
}`, `${BAS}
in vec3 vRenk;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float r = dot(p, p);
  o = vec4(vRenk * exp(-r * 2.8) * smoothstep(1., .7, r), 0.);
}`];

/* ---------- Arka plan: içeriden Samanyolu, en dışta Büyük Patlama'dan kalan ışık ---------- */

export const FON = `${BAS}
uniform mat3 uKam;
uniform vec2 uAci, uBoyut, uKayma;
uniform sampler2D uSamanyolu, uArkaPlan;
uniform float uIc, uDis;    // iki katmanın ağırlığı
uniform vec3 uKonum;        // kamera, Gpc
out vec4 o;
const float PI = 3.14159265, YARICAP = 13.87;
vec3 kmb(vec3 d) {
  vec2 uv = vec2(.5 - atan(d.y, d.x) / (2. * PI), .5 - asin(clamp(d.z, -1., 1.)) / PI);
  float t = textureLod(uArkaPlan, uv, 0.).r;
  vec3 c = mix(vec3(.02, .07, .3), vec3(.16, .42, .72), smoothstep(.1, .42, t));
  c = mix(c, vec3(.95, .82, .55), smoothstep(.4, .6, t));
  return mix(c, vec3(.85, .22, .03), smoothstep(.58, .9, t));
}
void main() {
  vec2 e = (gl_FragCoord.xy / uBoyut * 2. - 1. - uKayma) * uAci;
  vec3 d = normalize(uKam * vec3(e, 1.));
  vec3 c = vec3(0.);
  if (uIc > 0.) {
    vec2 uv = vec2(.5 - atan(d.y, d.x) / (2. * PI), .5 - asin(clamp(d.z, -1., 1.)) / PI);
    float iz = 2. * uAci.y / uBoyut.y * 3840. / (2. * PI);
    vec3 s = pow(textureLod(uSamanyolu, uv, max(log2(iz), 0.)).rgb, vec3(2.4)) * vec3(1.08, .95, .92);
    c += mix(vec3(dot(s, vec3(.2126, .7152, .0722))), s, .8) * .2 * uIc;
  }
  if (uDis > 0.) {
    float b = dot(uKonum, d), h = b * b - dot(uKonum, uKonum) + YARICAP * YARICAP;
    if (h > 0.) {
      float s = sqrt(h), t1 = -b + s, t0 = -b - s;
      if (t1 > 0.) c += kmb((uKonum + d * t1) / YARICAP) * .05 * uDis;
      if (t0 > 0.) {
        // Ön yüz saydam; kenara doğru yoğunlaşır
        float kenar = 1. - s / YARICAP;
        c += kmb((uKonum + d * t0) / YARICAP) * (.012 + .75 * pow(kenar, 2.2)) * uDis;
      }
    }
  }
  o = vec4(c, 0.);
}`;

/* ---------- Samanyolu dışarıdan: NASA'nın üstten haritasına kalınlık verilir ---------- */

export const SAMANYOLU = `${BAS}
uniform mat3 uKam;
uniform vec2 uAci, uBoyut, uKayma;
uniform vec3 uKonum;       // kamera, kpc, galaksi merkezine göre
uniform sampler3D uGurultu;
uniform sampler2D uHarita, uToz;
uniform float uAgirlik, uKare, uPoz;   // uPoz: yakındaki bir cisme bakarken kısılır, disk gri pusa dönmesin
uniform int uAdim;
out vec4 o;
const float PI = 3.14159265;
// Üstten harita: ışık ve toz. Düzleme dik toplam haritaya eşittir; kalınlık burada verilir.
void yogunluk(vec3 p, float lod, out vec3 isik, out vec3 toz) {
  float R = length(p.xy), z = abs(p.z);
  vec2 uv = vec2(.5 - p.y / 40., .5 - p.x / 40.);
  vec3 g = pow(textureLod(uHarita, uv, lod).rgb, vec3(2.2)), y = pow(textureLod(uHarita, uv, max(lod, 5.)).rgb, vec3(2.2));
  float t = textureLod(uToz, uv, max(lod - 1., 0.)).r;
  float n = textureLod(uGurultu, vec3(p.xy * .62 + 7.7, p.z * 1.6), 0.).g - .47;
  float m = textureLod(uGurultu, vec3(p.xy * .21 + 3.1, p.z * .7), 0.).r - .47;
  // Çubuk ve şişkin orta: uzun ekseni Güneş yönünden 28° dönük
  float cb = cos(28. * PI / 180.), sb = sin(28. * PI / 180.);
  vec2 q = vec2(-p.x * cb + p.y * sb, -p.x * sb - p.y * cb);
  float orta = exp(-dot(q / vec2(2.6, 1.5), q / vec2(2.6, 1.5)));
  float hk = mix(.26, .5, orta), hi = mix(.09, .22, orta);
  // Yaygın yaşlı yıldızlar kalın, kollar ince katmanda
  vec3 kalin = min(y, g) * mix(.45, .9, orta), ince = max(g - kalin, 0.);
  // Haritanın çözemediği yakınlıkta yıldız bulutları ve boşluklar: temsilî
  float yakin = smoothstep(1.5, .1, lod);
  if (yakin > 0.) {
    float b1 = textureLod(uGurultu, p * vec3(1.9, 1.9, 3.) + 1.3, 0.).g - .47, b2 = textureLod(uGurultu, p * 5.3 + 4.1, 0.).b - .47;
    ince *= mix(1., clamp(1. + 3.4 * b1 + 2.6 * b2, .12, 3.2), yakin);
    kalin *= mix(1., clamp(1. + 1.6 * b1 + 1. * b2, .4, 2.), yakin);
    m += (b1 * .8 + b2 * .8) * yakin;
  }
  // Çekirdek: haritada düz sarı kalan ortaya ışığın merkeze doğru artışı
  float cu = length(vec3(q.x / 1.9, q.y / .85, p.z / .6));
  kalin *= 1. - .6 * orta;
  ince *= 1. - .5 * orta;
  kalin = mix(kalin, dot(kalin, vec3(.33)) * vec3(1.2, 1., .74), orta * .75);
  isik = vec3(1., .82, .6) * (exp(-cu * 2.4) * 1.2 + exp(-dot(p, p) * 7.) * 3.) + kalin * exp(-z / hk) / (2. * hk) + ince * exp(-z / hi) / (2. * hi);
  t = pow(t, 1. + .5 * yakin);
  float tz = exp(-z / .085) / .17 * smoothstep(19., 13., R);
  toz = vec3(.5, .8, 1.25) * tz * (t * 1.1 + .22 * smoothstep(13., 4., R) * (1. - orta)) * clamp(1. + 3.2 * n + 2.2 * m, .1, 3.);
}
void main() {
  vec2 e = (gl_FragCoord.xy / uBoyut * 2. - 1. - uKayma) * uAci;
  vec3 d = normalize(uKam * vec3(e, 1.));
  // Galaksiyi saran basık silindir
  const float RD = 20., HD = 2.2;
  float A = dot(d.xy, d.xy), B = dot(uKonum.xy, d.xy), C = dot(uKonum.xy, uKonum.xy) - RD * RD, h = B * B - A * C;
  o = vec4(0.);
  if (h <= 0.) return;
  float s = sqrt(h), dz = abs(d.z) < 1e-5 ? 1e-5 : d.z;
  float z0 = (-HD - uKonum.z) / dz, z1 = (HD - uKonum.z) / dz;
  float t0 = max(max((-B - s) / A, min(z0, z1)), 0.), t1 = min((-B + s) / A, max(z0, z1));
  if (t1 <= t0) return;
  float gren = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uKare * .61803399);
  float piksel = 2. * uAci.y / uBoyut.y;
  vec3 renk = vec3(0.), gec = vec3(1.);
  // Düzleme yakın yerde sık adım: parametre düzlemi delme noktasında yoğunlaşır
  float tm = clamp(-uKonum.z / dz, t0, t1), g = .25 / max(abs(d.z), .05);
  float a0 = asinh((t0 - tm) / g), a1 = asinh((t1 - tm) / g), da = (a1 - a0) / float(uAdim);
  // Yandan bakınca kolların arasındaki toz üst üste biner, ortadan koyu bir şerit geçer
  float serit = smoothstep(.26, .03, abs(d.z));
  for (int i = 0; i < uAdim; i++) {
    float x = a0 + (float(i) + gren) * da;
    float t = tm + g * sinh(x), dt = g * cosh(x) * da;
    vec3 is, tz;
    yogunluk(uKonum + d * t, clamp(log2(piksel * t * 64.), 0., 9.), is, tz);
    vec3 k = exp(-tz * dt * (1. + 5. * serit));
    vec3 p = uKonum + d * t;
    float e = p.z / (.13 + .07 * textureLod(uGurultu, vec3(p.xy * .35, .3), 0.).g);
    is *= 1. - .93 * serit * exp(-e * e) * smoothstep(18., 13., length(p.xy));
    renk += gec * is * dt;
    gec *= k;
  }
  renk *= 2.4 * uPoz * (1. - .6 * serit);
  renk /= 1. + max(renk.r, renk.b) * .85;   // yandan ve içeriden bakınca orta patlamasın
  // Yıldızların sık olduğu yerde arkadaki galaksiler görünmez
  o = vec4(renk * uAgirlik, (1. - dot(gec, vec3(.333)) * exp(-4. * max(renk.r, renk.b))) * uAgirlik);
}`;

/* ---------- Bulutsular: yer ve boy gerçek, biçim temsilî ---------- */

export const BULUTSU = `${BAS}
uniform mat3 uKam;
uniform vec2 uAci, uBoyut, uKayma;
uniform vec3 uKonum;       // kamera, bulutsunun merkezine göre, yarıçap biriminde
uniform sampler3D uGurultu;
uniform float uAgirlik, uKare, uYildiz;   // uYildiz: bir ekran pikselinin buradaki boyu
uniform int uAdim, uTip;   // 0 Orion, 1 Yengeç, 2 Karina, 3 Ülker
out vec4 o;
uniform sampler2D uFoto;
uniform mat3 uGok;         // fotoğrafın sağı, yukarısı ve Güneş'ten uzağa bakan yön
uniform vec4 uFotoBoy;     // yarı eni, boyu / eni, merkezin fotoğraftaki yeri
uniform float uBakis;      // fotoğrafın yansıtıldığı nokta: varışta kameranın durduğu uzaklık
uniform float uLod;
float sirt(float n, float k) { return clamp(1. - abs(n) * k, 0., 1.); }
float can(float x, float w) { x /= w; return exp(-x * x) / (w * 1.7724539); }
float parlaklik(vec2 uv, float lod) { return dot(pow(textureLod(uFoto, uv, lod).rgb, vec3(2.2)), vec3(.3, .5, .2)); }
// Güneş'ten bakınca ışık fotoğraftaki gibi toplanır; derinlikteki dağılımı temsilîdir
vec3 gaz(vec3 p, float yan) {   // yan: 0 fotoğrafın yönünden, 1 yandan bakış
  vec3 q = p * uGok;
  vec2 f = q.xy * uBakis / max(uBakis + q.z, .3) / uFotoBoy.x + uFotoBoy.zw, uv = vec2(.5 + .5 * f.x, .5 - .5 * f.y / uFotoBoy.y);
  if (abs(uv.x - .5) > .5 || abs(uv.y - .5) > .5) return vec3(0.);
  float a = textureLod(uGurultu, p * .3 + .2, 0.).r - .47, b = textureLod(uGurultu, p * .8 + .6, 0.).g - .47, c = textureLod(uGurultu, p * 2.3, 0.).b - .47;
  vec2 kn = abs(uv * 2. - 1.);
  float kenar = smoothstep(1., .74, max(kn.x, kn.y) + max(a + b * .6, -.1) * .5) * smoothstep(1., .72, length(p) + (a + b) * .4);
  if (kenar <= 0.) return vec3(0.);
  // Derine yayılan ışık bulanık, yüzeydeki ışık keskin örneklenir; toplamları fotoğraftır
  vec3 r = pow(textureLod(uFoto, uv, uLod + yan * 3.5).rgb, vec3(2.2)), yay = pow(textureLod(uFoto, uv, 5.5).rgb, vec3(2.2));
  float z = q.z;
  if (yan > 0.) {
    // Fotoğraf derinliği göstermez; yandan bakınca çizgi çizgi uzamasın diye gaz temsilî lif ve topaklara ayrılır
    float e = textureLod(uGurultu, p * 1.5 + b * .3, 0.).r - .47, f2 = textureLod(uGurultu, p * 4.1 + c * .2, 0.).g - .47;
    float lf = pow(sirt(e + f2 * .5, 7.), 3.), tp = max(1. + 3.4 * b + 2.6 * c + 1.8 * f2, .04);
    float m = mix(1., uTip == 1 ? .25 + 3.2 * lf * tp : tp * (.55 + 1.3 * lf), yan);
    r *= m; yay *= mix(1., tp, yan * .7);
  }
  if (uTip == 1) {
    // Kabuk: lifler ön ve arka yüzde, mavi ışık içeride
    vec2 e = mat2(.707, -.707, .707, .707) * q.xy / vec2(.93, .7);
    float zk = .68 * sqrt(max(1. - dot(e, e), .02)) * (1. + a * .5), on = smoothstep(-.12, .12, b + c * .4);
    float lif = mix(can(z + zk, .07 + .06 * yan), can(z - zk, .07 + .06 * yan), on) * .7 + (can(z + zk * .55, .09) + can(z - zk * .55, .09)) * .15;
    vec3 ic = yay * vec3(.35, .55, .75) * .8;
    return (max(r - ic, 0.) * lif + min(ic, r + .1) * can(z, max(zk * .55, .08))) * kenar;
  }
  if (uTip == 3) {
    // İnce toz tülü: ışığı yansıtır, yıldızların çevresinde birkaç katmana dağılır
    float zt = .35 * a + .2 * b;
    return (r * .75 * can(z - zt, .1 + .06 * yan) + yay * .25 * can(z - zt * .5, .3)) * kenar;
  }
  // Işıyan gaz, arkadaki soğuk bulutun içbükey yüzünde
  float l5 = sqrt(parlaklik(uv, 6.)), l3 = sqrt(parlaklik(uv, 4.));
  float z0 = (uTip == 0 ? .3 - .55 * l5 : .1 - .35 * l5) - .28 * (l3 - l5) + .5 * a + .22 * b - .25 * dot(q.xy, q.xy);
  vec3 ic = yay * .3;
  return (max(r - ic, 0.) * can(z - z0, .06 + .05 * max(c + .3, 0.) + .1 * yan) + ic * can(z - z0 * .4 + .1, .3)) * kenar;
}
void main() {
  vec3 d = normalize(uKam * vec3((gl_FragCoord.xy / uBoyut * 2. - 1. - uKayma) * uAci, 1.));
  float b = dot(uKonum, d), h = b * b - dot(uKonum, uKonum) + 1.;
  o = vec4(0.);
  if (h <= 0.) return;
  float s = sqrt(h), t0 = max(-b - s, 0.), t1 = -b + s;
  if (t1 <= t0) return;
  float gren = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uKare * .61803399);
  float dt = (t1 - t0) / float(uAdim), piksel = 2. * uAci.y / uBoyut.y;
  // Bulutsuyu aydınlatan genç yıldızlar ya da ortadaki atarca
  vec3 yildiz = vec3(0.);
  if (uTip != 3) for (int j = 0; j < (uTip == 1 ? 1 : 9); j++) {
    float n = float(j);
    vec3 y = uTip == 1 ? vec3(0.) : (fract(sin(vec3(n * 12.99 + 1., n * 78.23 + 2., n * 37.72 + 3.)) * 43758.5) - .5) * (j < 4 ? .05 : .5);
    vec3 k = y - uKonum;
    float u = dot(k, d), g = length(k - d * u) / max(u * piksel, 1e-5) / uYildiz;
    if (u > 0.) yildiz += vec3(.72, .85, 1.) * (exp(-g * g * .9) * 7. + .05 * exp(-g * .35)) * (j < 4 ? 1. : .5);
  }
  vec3 renk = vec3(0.);
  float yan = smoothstep(.3, .8, sqrt(max(1. - pow(dot(normalize(uKonum), uGok[2]), 2.), 0.)));
  for (int i = 0; i < uAdim; i++) renk += gaz(uKonum + d * (t0 + (float(i) + gren) * dt), yan) * dt;
  renk *= uTip == 1 ? 1.15 : uTip == 3 ? 1.15 : 1.9;
  if (uTip == 3) renk = mix(renk, vec3(dot(renk, vec3(.33))), .22);
  // Gaz arkadaki yıldızları kısmen örter
  float ort = min(.85, max(renk.r, max(renk.g, renk.b)) * 1.2);
  o = vec4((renk + yildiz) * uAgirlik, ort * uAgirlik);
}`;

/* ---------- Fotoğrafı olan galaksiler ---------- */

// Fotoğraf, Güneş'ten bakış doğrultusunda galaksinin diskine ve yuvarlak topağına dağıtılır.
// Bizim baktığımız yerden fotoğrafın aynısı, başka yönden üç boyutlu hâli görünür.
export const FOTO = `${BAS}
uniform mat3 uKam, uGok;
uniform vec2 uAci, uBoyut, uKayma;
uniform vec3 uKonum, uDik;  // kamera ve diskin dikmesi; birim: fotoğrafın yarı eni
uniform vec4 uFotoBoy;
uniform vec4 uBicim;        // topağın boyu ve payı, diskin yarıçapı (0: disk yok) ve kalınlığı
uniform sampler2D uFoto;
uniform float uAgirlik, uKare, uAyar, uPiksel, uBakis;   // uPiksel: ekran pikselinin açısı, uBakis: bkz. BULUTSU
out vec4 o;
vec2 yer(vec3 p) {
  vec2 f = vec2(dot(p, uGok[0]), dot(p, uGok[1])) * uBakis / max(uBakis + dot(p, uGok[2]), .5) + uFotoBoy.zw;
  return vec2(.5 + .5 * f.x, .5 - .5 * f.y / uFotoBoy.y);
}
void main() {
  vec3 d = normalize(uKam * vec3((gl_FragCoord.xy / uBoyut * 2. - 1. - uKayma) * uAci, 1.));
  float b = dot(uKonum, d), h = b * b - dot(uKonum, uKonum) + 1.44;
  o = vec4(0.);
  if (h <= 0.) return;
  float s = sqrt(h), t0 = max(-b - s, 0.), t1 = -b + s;
  if (t1 <= t0) return;
  float gren = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uKare * .61803399);
  float A = uBicim.x, B = uBicim.y, Rd = uBicim.z, H = uBicim.w;
  float egim = max(abs(dot(uDik, uGok[2])), .06);
  // Işının diskten geçtiği aralık ayrı ve sık örneklenir
  float nz = dot(d, uDik), z0 = dot(uKonum, uDik), a0 = t1, a1 = t1;
  if (Rd > 0.) {
    float k = abs(nz) < 1e-4 ? 1e4 : 1. / nz, u = (-3. * H - z0) * k, v = (3. * H - z0) * k;
    a0 = clamp(min(u, v), t0, t1); a1 = clamp(max(u, v), t0, t1);
  }
  vec3 renk = vec3(0.);
  float gec = 1.;
  for (int i = 0; i < 52; i++) {
    float t, dt, n = float(i);
    if (i < 14) { dt = (a0 - t0) / 14.; t = t0 + (n + gren) * dt; }
    else if (i < 38) { dt = (a1 - a0) / 24.; t = a0 + (n - 14. + gren) * dt; }
    else { dt = (t1 - a1) / 14.; t = a1 + (n - 38. + gren) * dt; }
    if (dt <= 0.) continue;
    vec3 p = uKonum + d * t;
    float bk = dot(p, uGok[2]), r2 = dot(p, p), q2 = r2 - bk * bk, z = dot(p, uDik);
    // Topak (Plummer dağılımı) ve disk; topT ve disT bizim bakış doğrultumuzdaki toplam
    float top = B * .75 / A * pow(1. + r2 / (A * A), -2.5), topT = B * pow(1. + q2 / (A * A), -2.);
    float lod = max(log2(uPiksel * t * .5 * float(textureSize(uFoto, 0).x)), 0.);
    if (Rd <= 0.) {
      vec2 uv = yer(p);
      if (abs(uv.x - .5) < .5 && abs(uv.y - .5) < .5) renk += gec * pow(textureLod(uFoto, uv, lod).rgb, vec3(2.2)) * top / max(topT, .02) * dt;
      continue;
    }
    // Işık iki paydır: topakta bulanık, diskte keskin; bizim yönümüzden toplamları fotoğraftır
    vec2 uv = yer(p);
    if (abs(uv.x - .5) < .5 && abs(uv.y - .5) < .5) renk += gec * pow(textureLod(uFoto, uv, 4.5).rgb, vec3(2.2)) * top / (topT + 1.) * dt;
    if (abs(z) < 3. * H) {
      vec3 m = p - d * (z / (nz < 0. ? min(nz, -.12) : max(nz, .12)));   // ışının diski deldiği yer
      vec2 um = yer(m);
      float c = 1. / cosh(z / H), dis = smoothstep(1., .82, length(m) / Rd) * c * c / (2. * H) * egim;
      if (abs(um.x - .5) < .5 && abs(um.y - .5) < .5) {
        float mg = dot(m, uGok[2]), mt = B * pow(1. + (dot(m, m) - mg * mg) / (A * A), -2.);
        renk += gec * (pow(textureLod(uFoto, um, lod).rgb, vec3(2.2)) - pow(textureLod(uFoto, um, 4.5).rgb, vec3(2.2)) * mt / (mt + 1.)) * dis * dt;   // eksi: tozun kestiği ışık
      }
    }
    // Diskin ortasındaki toz, yandan bakınca karanlık bir şerit olur
    if (Rd > 0.) gec *= exp(-dt * .05 / H * exp(-z * z / (H * H * .12)) * smoothstep(Rd, Rd * .5, length(p)));
  }
  renk = max(renk, 0.) * uAyar;
  renk /= 1. + max(renk.r, max(renk.g, renk.b)) * .12;
  o = vec4(renk * uAgirlik, (1. - gec) * .5 * uAgirlik);
}`;

/* ---------- Gezegenler ve Güneş ---------- */

export const CISIM = [`${BAS}
uniform vec2 uAci;
uniform vec3 uYer;      // merkez, kamera eksenlerinde, yarıçap biriminde
uniform float uKutu;    // çizilecek karenin yarısı, yarıçap biriminde
out vec2 vE;
void main() {
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float d = length(uYer);
  // Küre yakınken görünen kenar teğet açısındadır
  float acisal = uYer.z > uKutu * 1.05 ? uKutu / sqrt(max(d * d - uKutu * uKutu, 1e-3)) * (1. + dot(uYer.xy, uYer.xy) / (uYer.z * uYer.z)) : 1e3;
  vec2 m = uYer.xy / uYer.z;
  vec2 p = acisal > 50. ? k * uAci : clamp(m + k * acisal, -uAci, uAci);
  vE = p;
  gl_Position = vec4(p / uAci, 0., 1.);
}`, `${BAS}
in vec2 vE;
uniform vec3 uYer, uIsik;   // uIsik: Güneş'in yönü
uniform mat3 uGovde;        // gövde eksenleri, kamera eksenlerinde
uniform sampler2D uYuzey, uGece, uEgimler, uBulut;
uniform float uEgim, uHava; // kabartı dosyasındaki en büyük eğim; kenardaki hava
uniform vec3 uHavaRenk;
uniform int uTip;           // 0 gezegen, 1 Dünya, 2 Güneş, 3 Satürn, 5 başka yıldız, 6 Uranüs
uniform float uPiksel, uParlak, uZaman;
uniform float uKabarti;     // yıldız: 0 pürüzsüz sıcak yüzey, 1 dev kabarcıklar
uniform sampler3D uGurultu;
uniform vec3 uRenk;
out vec4 o;
const float PI = 3.14159265;
vec2 harita(vec3 b) { return vec2(.5 + atan(b.y, b.x) / (2. * PI), .5 - asin(clamp(b.z, -1., 1.)) / PI); }
vec3 yuzey(sampler2D t, vec3 b, float lod) {
  vec2 uv = harita(b);
  return pow(textureLod(t, uv, lod).rgb, vec3(2.2));
}
// Ölçülmüş yükseklikten yüzeyin dikmesi. Üst yarı doğuya, alt yarı kuzeye eğim.
vec3 kabartiDik(vec3 g, float lod, float guc) {
  vec2 uv = harita(g);
  float y = clamp(uv.y, .002, .998) * .5, l = min(lod, 5.);
  vec2 e = (vec2(textureLod(uEgimler, vec2(uv.x, y), l).r, textureLod(uEgimler, vec2(uv.x, y + .5), l).r) - .502) * 2. * uEgim * guc;
  vec3 dogu = normalize(vec3(-g.y, g.x, 1e-5)), kuzey = cross(g, dogu);
  return normalize(g - dogu * e.x - kuzey * e.y);
}
// Bulut haritası 20 km'lik; daha ince ayrıntı temsilî
float bulut(vec3 g, float lod) {
  vec3 q = g + (textureLod(uGurultu, g * 3., 0.).rgb - .47) * .012;
  float b = textureLod(uBulut, harita(q), max(lod - 1., 0.)).r;
  if (lod < 1.6) {
    float n = textureLod(uGurultu, g * 9., 0.).g + textureLod(uGurultu, g * 23., 0.).b * .6 - .75;
    b *= 1. + n * 1.5 * smoothstep(1.6, .2, lod) * (1. - b * .7);
  }
  return smoothstep(.09, .95, b);
}
// Güneş'in yüzü: parlak ağ, lekeler ve lifler. Yerleri temsilî, lekeler gerçekteki gibi 10-35 derece enlemlerde.
vec3 gunesYuzu(vec3 g, float mu, vec3 t) {
  float a = textureLod(uGurultu, g * .7 + uZaman * .0008, 0.).r - .47;
  float b = textureLod(uGurultu, g * 2.3 + a * .25 - uZaman * .0015, 0.).g - .47;
  float c = textureLod(uGurultu, g * 7. + b * .3 + uZaman * .003, 0.).b - .47;
  float d = textureLod(uGurultu, g * 19. - uZaman * .006, 0.).g - .47;
  float ag = pow(clamp(1. - abs(b + c * .5) * 6., 0., 1.), 2.);
  float en = abs(g.z), bant = smoothstep(.1, .24, en) * smoothstep(.62, .42, en);
  float e1 = textureLod(uGurultu, g * 1.15 + 3.3, 0.).b - .47, e2 = textureLod(uGurultu, g * 4.6 + 1.7, 2.).r - .47;
  float bolge = bant * smoothstep(.07, .2, e1 + b * .3);         // etkin bölge
  float cukur = smoothstep(.25, .8, bolge) * smoothstep(.1, .185, e2 + d * .035);
  float leke = smoothstep(.42, .7, cukur), yari = smoothstep(.14, .34, cukur);
  float f = textureLod(uGurultu, g * 47. + d * .2 + uZaman * .01, 0.).b - .47;
  float isi = .47 + .55 * b + .45 * c + .75 * d + .7 * f + .3 * ag + .2 * (dot(t, vec3(.33)) - .4);
  isi = isi * (.36 + .64 * pow(mu, .6)) + bolge * (.2 + .95 * ag + .9 * max(c + d * .6, 0.));
  isi = mix(mix(max(isi, .04), .26 + .9 * f, yari * .85), .0, leke);
  float lif = pow(clamp(1. - abs(a + .05 + c * .12) * 14., 0., 1.), 2.) * smoothstep(.0, .06, b);
  isi *= 1. - .6 * lif;
  vec3 r = mix(vec3(.16, .012, .001), vec3(1.15, .25, .022), smoothstep(.0, .5, isi));
  r = mix(r, vec3(2.3, 1.05, .26), smoothstep(.5, 1.15, isi));
  return mix(r, vec3(5., 4., 2.6), smoothstep(1.15, 2.2, isi));
}
// Başka yıldızlar: renk sıcaklıktan, yüzey temsilî. Kırmızı devlerde birkaç dev kabarcık yüzeyi kaplar.
vec3 yildizYuzu(vec3 g, float mu) {
  float k = mix(2.4, .62, uKabarti);
  vec3 w = g * k + (textureLod(uGurultu, g * k * .5 + .2, 0.).rgb - .47) * .5;
  float a = textureLod(uGurultu, w + uZaman * .0009, 0.).r - .47, b = textureLod(uGurultu, w * 2.1 - uZaman * .0014, 0.).g - .47;
  float c = textureLod(uGurultu, w * 5.3 + uZaman * .002, 0.).b - .47, d = textureLod(uGurultu, w * 11., 0.).g - .47;
  float s = 1. + (1.9 * a + 1.3 * b + 1. * c + .7 * d) * mix(.35, 1.5, uKabarti);
  s -= pow(clamp(1. - abs(a + b * .5) * 8., 0., 1.), 2.) * .4 * uKabarti;
  s = clamp(s, .1, 2.2) * mix(.42, 1., pow(mu, .75));
  vec3 r = mix(pow(uRenk, vec3(2.6)) * .3, uRenk * vec3(1.05, .85, .8), smoothstep(.15, 1.15, s));
  return mix(r, mix(uRenk, vec3(1., .85, .7), .22) * 2.3, smoothstep(1.05, 2.1, s)) * mix(2.1, 1., uKabarti);
}
// Taç ve kenardan yükselen gaz. p: diskin düzleminde yön (gövde eksenleri), h: merkezden uzaklık
vec3 gunesTaci(vec3 p, float h) {
  float y = h - 1.;
  float a = textureLod(uGurultu, p * .9 + vec3(uZaman * .0005), 0.).r - .47;
  float b = textureLod(uGurultu, p * 3.1 + a * .3, 0.).g - .47;
  float isin = clamp(.5 + 2.2 * a + 1.5 * b, .06, 1.7);
  vec3 c = vec3(1., .62, .3) * (exp(-y * 9.) * .5 * (.5 + isin) + exp(-y * 2.6) * .17 * isin * isin);
  // Püskürtü: manyetik halkalara asılı gaz
  float k = textureLod(uGurultu, p * 1.3 + .37 + uZaman * .001, 0.).b - .47;
  vec3 q = p * (1.5 + y * 2.2) + vec3(0., 0., uZaman * .003);
  float n = textureLod(uGurultu, q, 0.).g - .47, m = textureLod(uGurultu, q * 2.1 + n * .4, 0.).b - .47;
  float boyu = .012 + .16 * smoothstep(.06, .2, k);
  float l = pow(clamp(1. - abs(n + m * .4) * 9., 0., 1.), 2.) * smoothstep(boyu, boyu * .35, y);
  c += vec3(2.2, .34, .06) * l * (.4 + 1.6 * smoothstep(.05, .16, k));
  c += vec3(2., .5, .1) * exp(-y / .006) * .8;
  return c;
}
// Uranüs'ün halkaları: x yarıçap, y en (gezegenin yarıçapı birimiyle), z donukluk. Yerleri ölçülmüş, enleri ve parlaklıkları artırılmıştır.
const vec3 INCE[10] = vec3[](vec3(1.6496, .0022, .34), vec3(1.6652, .0024, .34), vec3(1.6785, .0024, .34), vec3(1.7632, .0045, .5), vec3(1.8004, .0045, .5),
  vec3(1.8601, .0028, .34), vec3(1.8779, .003, .42), vec3(1.9044, .0038, .46), vec3(1.9724, .0024, .22), vec3(2.0168, .0095, .8));
// Satürn'ün halkaları: Cassini taramasından renk ve saydamlık (yarıçap 60268 km)
vec4 halka(float r, float lod) {
  if (uTip == 6) {
    // Pikselden ince halka, kapladığı pay kadar görünür. lod burada bir pikselin yarıçaptaki boyudur.
    float a = 0., w = max(lod, 1e-4);
    for (int i = 0; i < 10; i++) a = max(a, INCE[i].z * clamp((INCE[i].y + w - abs(r - INCE[i].x) * 2.) / (2. * w), 0., 1.) * min(1., 2. * INCE[i].y / w));
    return vec4(vec3(.5, .52, .54), a);
  }
  float x = (r - 1.2) / 1.14;
  if (x < 0. || x > 1.) return vec4(0.);
  vec4 c = textureLod(uGece, vec2(x, .5), lod);
  return vec4(pow(c.rgb, vec3(2.2)), c.a);
}
void main() {
  vec3 e = normalize(vec3(vE, 1.));
  float b = dot(uYer, e), d = length(uYer);
  vec3 dik = uYer - e * b;
  float h = length(dik), pik = uPiksel * d;
  float ort = b > 0. ? smoothstep(pik, -pik, h - 1.) : 0.;
  vec4 renk = vec4(0.);
  float t = b - sqrt(max(1. - h * h, 0.));
  if (ort > 0.) {
    vec3 n = normalize(e * t - uYer), g = n * uGovde;
    float lod = clamp(log2(pik * float(textureSize(uYuzey, 0).x) / (2. * PI)), 0., 8.);
    vec3 c = yuzey(uYuzey, g, lod);
    float mu = max(-dot(n, e), 0.);
    if (uTip == 2) {
      c = gunesYuzu(g, mu, c) * uParlak;
    } else if (uTip == 5) {
      c = yildizYuzu(g, mu);
    } else {
      float s = dot(n, uIsik), gun = smoothstep(-.02, .06, s) * max(s, 0.);
      vec3 y;
      if (uTip == 0 && uEgim > 0.) {
        // Tozlu, havasız yüzey: ışığı geldiği yöne de yansıtır, kenara doğru kararmaz (Lommel-Seeliger)
        vec3 kd = uGovde * kabartiDik(g, lod, 1.);
        float ks = max(dot(kd, uIsik), 0.) * smoothstep(-.03, .05, s), km = max(-dot(kd, e), .05);
        float ay = mix(2. * ks / (ks + km + .04), ks, uHava > 0. ? .75 : .35);
        y = c * ay * 2.1;
      } else if (uTip == 1) {
        float su = smoothstep(.02, .0, c.r - c.b * .75);
        vec3 kd = uGovde * kabartiDik(g, lod, 2.5);
        float ks = max(dot(kd, uIsik), 0.) * smoothstep(-.02, .06, s);
        // Bulutun yere düşen gölgesi
        vec3 ig = uIsik * uGovde, go = normalize(g + (ig - g * dot(ig, g)) * .006 / max(s, .25));
        float bl = bulut(g, lod), golge = bulut(go, lod);
        vec3 gunes = mix(vec3(1., .5, .24), vec3(1.), smoothstep(-.02, .32, s));   // alacakaranlık kızılı
        y = c * mix(vec3(1.12), vec3(.8, .95, 1.1), su) * ks * 2.3 * gunes * (1. - .6 * golge);
        // Denizden yansıyan Güneş
        vec3 yn = normalize(uIsik - e);
        y += su * (pow(max(dot(n, yn), 0.), 90.) * .5 + pow(max(dot(n, yn), 0.), 14.) * .05) * gunes * gun * (1. - bl);
        y += pow(textureLod(uGece, harita(g), lod).rgb, vec3(2.2)) * vec3(1., .78, .5) * 1.6 * smoothstep(.05, -.12, s) * (1. - bl * .8);
        float be = bulut(normalize(g + (ig - g * dot(ig, g)) * .004), lod);
        y = mix(y, vec3(.93, .96, 1.) * gunes * gun * (1.5 + clamp((bl - be) * 2., -.5, .5)), bl * .96);
        // Hava: gündüz yüzünde mavi tül, kenara doğru kalın
        float yol = 1. - exp(-.09 / max(mu, .06));
        y = y * (1. - yol * .55) + vec3(.16, .38, 1.) * yol * smoothstep(-.12, .35, s) * 1.15;
        y += vec3(1., .33, .1) * exp(-pow((s - .01) / .05, 2.)) * yol * .14;
      } else {
        // Kalın atmosfer: kenara doğru kararır
        y = c * gun * pow(max(mu, .02), uHava > 0. ? .28 : 0.) * 2.45;
      }
      if (uHava > 0.) y += uHavaRenk * (1. - exp(-uHava / max(mu, .05))) * smoothstep(-.1, .3, s);
      if (uTip == 3) {
        // Halkanın gezegene düşen gölgesi
        float k = -dot(n, uGovde[2]) / dot(uIsik, uGovde[2]);
        if (k > 0.) y *= 1. - .75 * halka(length(n + uIsik * k), 3.).a;
      }
      c = y;
    }
    renk = vec4(c, 1.) * ort;
  }
  if (uTip == 2 && h > 1. - pik) {
    vec3 n = -dik / h;
    renk.rgb += gunesTaci(n * uGovde, max(h, 1.)) * (1. - ort) * smoothstep(2.9, 1.6, h) * uParlak;
  }
  if (uTip == 5 && h > 1. - pik) {
    vec3 n = -dik / h;
    float y = max(h - 1., 0.), a = textureLod(uGurultu, n * uGovde * 1.1 + y * .3, 0.).r;
    renk.rgb += uRenk * (exp(-y * 16.) * .9 + exp(-y * 3.) * .3 * smoothstep(.25, .7, a)) * (1. - ort) * smoothstep(2.9, 1.6, h);
  }
  if (uHava > 0. && h > 1.) renk.rgb += uHavaRenk * exp(-(h - 1.) / .006) * smoothstep(-.2, .3, dot(-dik / h, uIsik)) * .7 * (1. - ort) * (b > 0. ? 1. : 0.);
  if (uTip == 1 && h > 1.) {
    vec3 n = -dik / h;
    float hava = exp(-(h - 1.) / .012) * smoothstep(-.25, .35, dot(n, uIsik));
    renk.rgb += vec3(.22, .45, 1.) * hava * .8 * (1. - ort) * (b > 0. ? 1. : 0.);
  }
  if (uTip == 3 || uTip == 6) {
    float k = dot(uYer, uGovde[2]) / dot(e, uGovde[2]);
    vec3 p = e * k - uYer;
    float yr = length(p);
    vec4 a = halka(yr, uTip == 6 ? fwidth(yr) * 1.4 : log2(max(fwidth(yr) * 4096. / 1.14, 1.)));
    if (k > 0. && a.a > 0.) {
      float golge = 1.;
      float q = dot(p, uIsik);
      if (q < 0.) golge = smoothstep(.97, 1.03, length(p - uIsik * q));
      // Güneş'in öbür yüzünden bakınca ışık halkadan süzülür: seyrek bölgeler parlar, B karanlık kalır
      bool ayni = dot(uIsik, uGovde[2]) * dot(-e, uGovde[2]) > 0.;
      float yuz = ayni ? 1. : 1.1 * (1. - a.a) * (.3 + a.a);
      // Tam karşıdan aydınlanınca buz taneleri kendi gölgesini örter ve parlar
      yuz *= 1. + .35 * pow(max(dot(e, -uIsik), 0.), 24.);
      vec4 hr = vec4(a.rgb * vec3(1.04, 1., .92) * (.03 + 1.05 * golge * yuz) * a.a, a.a);
      bool onde = k < t || ort < .5;
      renk = onde ? hr + renk * (1. - hr.a) : renk + hr * (1. - renk.a);
    }
  }
  o = renk;
}`];

export const CIZGI = [`${BAS}
layout(location=0) in vec4 aYer;   // kameraya göre konum, saydamlık
${KAMERA}
out float vA;
void main() { gl_Position = izdusum(aYer.xyz); vA = aYer.w; }`, `${BAS}
in float vA;
uniform vec3 uRenk;
out vec4 o;
void main() { o = vec4(uRenk * vA, 0.); }`];
