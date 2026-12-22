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
uniform float uBoy;
out vec3 vRenk;
void main() {
  gl_Position = izdusum(aYer - uKonum);
  gl_PointSize = uBoy * uOlcek * 4.;
  vRenk = uRenk;
}`, `${BAS}
in vec3 vRenk;
out vec4 o;
void main() {
  vec2 p = (gl_PointCoord - .5) * 4.;
  o = vec4(vRenk * exp(-dot(p, p) * 2.), 0.);
}`];

/* ---------- Yakın galaksiler: gerçek yer, boy, eğim ve tür ---------- */

export const GALAKSI = [`${BAS}
layout(location=0) in vec3 aYer;    // Mpc
layout(location=1) in vec3 aDik;
layout(location=2) in float aTip;
layout(location=3) in float aCap;   // kpc x 200
layout(location=4) in float aM;
${KAMERA}
uniform vec3 uKonum;
uniform float uD, uAgirlik;
flat out vec3 vDik;
flat out float vTip, vBoy, vTohum;
flat out vec3 vRenk;
void main() {
  vec3 v = aYer - uKonum;
  float d = max(length(v), 1e-5);
  float px = aCap / 200. * 1e-3 / d / uAci.y * uH * .5;
  float L = exp2((aM / 16. + 8. - 20.) * 1.1);
  gl_Position = izdusum(v);
  vBoy = max(px * 1.3, (2. + 1.2 * min(uD / d, 1.5)) * uOlcek);
  gl_PointSize = min(vBoy, 1400.);
  // Diskin dikmesi kamera eksenlerinde, bakış yönüne göre
  vec3 e = normalize(v), y = normalize(cross(uKam[0], e)), x = cross(e, y);
  vDik = vec3(dot(aDik, x), dot(aDik, y), dot(aDik, e));
  vTip = aTip;
  vTohum = fract(sin(dot(aYer.xy, vec2(12.99, 78.23))) * 43758.5);
  vec3 c = aTip == 1. ? vec3(1., .8, .58) : aTip == 2. ? vec3(.68, .8, 1.) : vec3(.86, .88, 1.);
  float nokta = clamp(pow(L, .4) * 1.5 * pow(uD / d, 1.5), 0., 3.);
  float yuzey = .75 * clamp(.5 + L * .5, .5, 1.3) * min(1., pow(uD / d, 1.) * 2.);
  // Kamera galaksinin içine girince resmi ekranı kaplamasın
  vRenk = c * mix(nokta, yuzey, smoothstep(3., 9., px)) * uAgirlik * mix(1., .06, smoothstep(.6, 3., px / uH));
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
layout(location=0) in ivec4 aYer;   // 0,25 Mpc; w: tür
${KAMERA}
uniform vec3 uKonum;
uniform float uD, uAgirlik;
out vec3 vRenk;
void main() {
  vec3 v = vec3(aYer.xyz) * .25 - uKonum;
  float d = max(length(v), 1.);
  gl_Position = izdusum(v);
  float b = min(pow(uD / d, 2.2), 6.) * uAgirlik;
  gl_PointSize = clamp(1.1 + .7 * uD / d, 1.2, 2.6) * uOlcek * 1.25;
  // Gerçek tür renkleri: parlak yakın galaksi, kırmızı dev, yıldız doğuran mavi, kuasar
  vRenk = b * (aYer.w == 0 ? vec3(.9, .86, .8) : aYer.w == 1 ? vec3(1., .6, .34) : aYer.w == 2 ? vec3(.42, .68, 1.) : vec3(.78, .62, 1.));
}`, `${BAS}
in vec3 vRenk;
out vec4 o;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  o = vec4(vRenk * exp(-dot(p, p) * 2.4), 0.);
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
      if (t1 > 0.) c += kmb((uKonum + d * t1) / YARICAP) * .11 * uDis;
      if (t0 > 0.) {
        // Ön yüz saydam; kenara doğru yoğunlaşır
        float kenar = 1. - s / YARICAP;
        c += kmb((uKonum + d * t0) / YARICAP) * (.04 + .75 * pow(kenar, 2.5)) * uDis;
      }
    }
  }
  o = vec4(c, 0.);
}`;

/* ---------- Samanyolu dışarıdan: kollar ölçülen yerlerde, ayrıntı temsilî ---------- */

export const SAMANYOLU = `${BAS}
uniform mat3 uKam;
uniform vec2 uAci, uBoyut, uKayma;
uniform vec3 uKonum;       // kamera, kpc, galaksi merkezine göre
uniform sampler3D uGurultu;
uniform float uAgirlik, uKare;
uniform int uAdim;
out vec4 o;
const float PI = 3.14159265;
// Sarmal kolların evresi (derece), Reid ve ark. 2019 uyumlarından ortak 12,5° açıya indirgendi:
// Kalkan-Erboğa, Yay-Karina, Kahraman, Cetvel-Dış
const vec4 EVRE = vec4(74., 129., 244., 305.) * PI / 180.;
const vec4 GUC = vec4(1.15, .7, 1.1, .6);

void yogunluk(vec3 p, out vec3 isik, out vec3 toz) {
  float R = length(p.xy), z = abs(p.z);
  float beta = atan(p.y, -p.x);
  vec4 n = textureLod(uGurultu, vec3(p.xy * .055, p.z * .12 + .3), 0.);
  vec4 m = textureLod(uGurultu, vec3(p.xy * .19 + 3.1, p.z * .4), 0.);
  vec4 q3 = textureLod(uGurultu, vec3(p.xy * .62 + 7.7, p.z * .9), 0.);   // ince lifler
  float a = n.r - .47, b = m.g - .47, c = q3.g - .47;
  // Dört kola olan en yakın dik uzaklık
  vec4 f = vec4(beta + log(max(R, .5)) / .2217) - EVRE + a * 1.1;
  vec4 u = (fract(f / (2. * PI) + .5) - .5) * 2. * PI * R * .2164;
  float gen = .3 + R * .028;
  vec4 k = exp(-u * u / (2. * gen * gen)) * GUC;
  vec4 it = u + .34;   // toz şeridi kolun iç kenarında
  vec4 t = exp(-it * it / (.09 + R * .006)) * GUC;
  float kol = k.x + k.y + k.z + k.w, ser = t.x + t.y + t.z + t.w;
  // Güneş'in de içinde olduğu kısa Avcı kolu
  float yu = (beta + log(max(R, .5)) / .2 - 9. * PI / 180. - log(8.26) / .2) * R * .2 + a;
  kol += .55 * exp(-yu * yu / .12) * exp(-pow(beta * 1.6, 2.));
  float icte = smoothstep(2.6, 4.4, R), dista = smoothstep(16.5, 10., R);
  float disk = exp(-R / 3.2) * dista;
  float ince = exp(-z / .11), kalin = exp(-z / .32);
  float bulut = clamp(1. + 3.8 * b + 1.6 * a + 3.4 * c, .06, 4.);
  isik = vec3(1., .84, .66) * disk * kalin * .5;
  isik += vec3(.6, .78, 1.) * disk * ince * kol * icte * bulut * 2.1;
  float dogum = smoothstep(.6, .74, m.b + c * .35) * kol * icte * ince * disk;
  isik += vec3(1., .22, .36) * dogum * 5.;
  // Çubuk ve şişkin orta: uzun ekseni Güneş yönünden 28° dönük
  float cb = cos(28. * PI / 180.), sb = sin(28. * PI / 180.);
  vec3 q = vec3(-p.x * cb + p.y * sb, -p.x * sb - p.y * cb, p.z);
  float cubuk = exp(-length(vec3(q.x / 2.1, q.y / .72, q.z / .5)) * 1.7);
  isik += vec3(1., .72, .42) * cubuk * 2.6 + vec3(1., .85, .6) * exp(-dot(p, p) * 9.) * 7.;
  float tz = exp(-z / .075) * dista * clamp(1. + 5. * b + 2. * a + 5. * c, 0., 4.);
  toz = vec3(.55, .82, 1.25) * tz * (ser * 1.15 * icte + .12 + .5 * smoothstep(1.2, 2.6, R) * smoothstep(5., 3., R)) * exp(-R / 7.5) * 2.1;
}
void main() {
  vec2 e = (gl_FragCoord.xy / uBoyut * 2. - 1. - uKayma) * uAci;
  vec3 d = normalize(uKam * vec3(e, 1.));
  // Galaksiyi saran basık silindir
  const float RD = 17., HD = 2.2;
  float A = dot(d.xy, d.xy), B = dot(uKonum.xy, d.xy), C = dot(uKonum.xy, uKonum.xy) - RD * RD, h = B * B - A * C;
  o = vec4(0.);
  if (h <= 0.) return;
  float s = sqrt(h), dz = abs(d.z) < 1e-5 ? 1e-5 : d.z;
  float z0 = (-HD - uKonum.z) / dz, z1 = (HD - uKonum.z) / dz;
  float t0 = max(max((-B - s) / A, min(z0, z1)), 0.), t1 = min((-B + s) / A, max(z0, z1));
  if (t1 <= t0) return;
  float gren = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uKare * .61803399);
  vec3 renk = vec3(0.), gec = vec3(1.);
  // Düzleme yakın yerde sık adım: parametre düzlemi delme noktasında yoğunlaşır
  float tm = clamp(-uKonum.z / dz, t0, t1), g = .25 / max(abs(d.z), .05);
  float a0 = asinh((t0 - tm) / g), a1 = asinh((t1 - tm) / g), da = (a1 - a0) / float(uAdim);
  for (int i = 0; i < uAdim; i++) {
    float x = a0 + (float(i) + gren) * da;
    float t = tm + g * sinh(x), dt = g * cosh(x) * da;
    vec3 is, tz;
    yogunluk(uKonum + d * t, is, tz);
    vec3 k = exp(-tz * dt);
    renk += gec * is * dt;
    gec *= k;
  }
  renk *= 1.05;
  renk /= 1. + max(renk.r, renk.b) * .3;   // galaksinin içinden bakınca orta patlamasın
  o = vec4(renk * uAgirlik, (1. - dot(gec, vec3(.333))) * uAgirlik);
}`;

/* ---------- Bulutsular: yer ve boy gerçek, biçim temsilî ---------- */

export const BULUTSU = `${BAS}
uniform mat3 uKam;
uniform vec2 uAci, uBoyut, uKayma;
uniform vec3 uKonum;       // kamera, bulutsunun merkezine göre, yarıçap biriminde
uniform sampler3D uGurultu;
uniform float uAgirlik, uKare, uYildiz;   // uYildiz: bir ekran pikselinin buradaki boyu
uniform int uAdim, uTip;   // 0 Orion, 1 Yengeç, 2 Karina
out vec4 o;
float sirt(float n, float k) { return clamp(1. - abs(n) * k, 0., 1.); }
// Genç yıldızların oyduğu boşluğun duvarı ışır; arkadaki soğuk toz ışığı keser
void dogum(vec3 p, out vec3 isik, out vec3 toz) {
  vec3 t = vec3(float(uTip) * .37 + .11);
  vec3 w = p + (textureLod(uGurultu, p * .16 + t, 0.).rgb - .47) * 1.7;
  float a = textureLod(uGurultu, w * .26 + t, 0.).r - .47, b = textureLod(uGurultu, w * .34 + t, 0.).g - .47;
  float c = textureLod(uGurultu, w * 1.4, 0.).b - .47, d = textureLod(uGurultu, w * 2.4, 0.).g - .47;
  vec3 m = uTip == 0 ? vec3(.12, -.05, .08) : vec3(-.1, .08, .02);
  float r = length(p - m), dis = 1. - smoothstep(.42, .97, length(p) - a * 1.5 - c * .25);
  float bosluk = uTip == 0 ? .27 : .36;
  // f = 0: iyonlaşan yüzey. Dışarısı moleküler bulut, içerisi boş.
  float f = 1.9 * a + 1.5 * b + .55 * c + .4 * d + (r - bosluk) * .8;
  float duvar = (exp(-pow((f - .03) / .075, 2.)) + .28 * exp(-pow(f / .22, 2.))) * dis;
  float ay = 1. / (.085 + r * r * 2.6);
  float lif = pow(sirt(b + c * .4, 9.), 3.);
  vec3 ic = uTip == 0 ? vec3(.5, .95, .88) : vec3(.6, .85, 1.);
  vec3 orta = uTip == 0 ? vec3(1., .3, .46) : vec3(1., .46, .2), uc = uTip == 0 ? vec3(.85, .08, .1) : vec3(.8, .1, .05);
  vec3 rk = mix(ic, orta, smoothstep(.16, .44, r + a * .8 + c * .2));
  rk = mix(rk, uc, smoothstep(.45, .95, r + b * .5));
  isik = rk * duvar * ay * (.5 + 1.6 * lif) * 1.7;
  isik += ic * exp(-r * r * 34.) * .8;
  // Tozun yansıttığı mavi yıldız ışığı
  isik += vec3(.14, .3, .9) * dis * smoothstep(.02, .16, -a - c * .3) * exp(-r * 2.2) * 1.1;
  float yog = smoothstep(.03, .3, f) * dis;
  toz = vec3(.62, 1., 1.5) * (yog * yog * 1.5 * dis * dis * exp(-r * 1.2) + pow(sirt(a + b * .5 + c * .2, 16.), 2.) * dis * dis * 6.5 * exp(-r) * smoothstep(.12, .35, r));
}
// Genişleyen kalıntı: içeride mavi sinkrotron ışığı, iç içe kabuklarda gaz lifleri
void kalinti(vec3 p, out vec3 isik, out vec3 toz) {
  vec3 q = p / vec3(.92, .66, .68);
  vec3 w = q + (textureLod(uGurultu, q * .3, 0.).rgb - .47) * .8;
  float a = textureLod(uGurultu, w * .42 + .2, 0.).r - .47, b = textureLod(uGurultu, w * .3 + .6, 0.).g - .47, c = textureLod(uGurultu, w * 1.5, 0.).b - .47;
  float e = textureLod(uGurultu, q * .24 + .8, 0.).b - .47;
  float s = length(q) - e * .9 - c * .12;
  float k1 = exp(-pow((s - .86) / .05, 2.)), k2 = exp(-pow((s - .66) / .05, 2.)), k3 = exp(-pow((s - .45) / .05, 2.));
  float l1 = pow(sirt(a + c * .16, 24.), 2.), l2 = pow(sirt(b + c * .14, 24.), 2.), l3 = pow(sirt(c + a * .5, 12.), 3.);
  float kabuk = k1 * (l1 + l2 * .9 + l3 * .1) + k2 * (l2 + l1 * .7 + l3 * .1) + k3 * l1 * .6;
  vec3 rk = mix(vec3(1., .16, .05), vec3(1., .5, .16), smoothstep(-.05, .15, c));
  rk = mix(rk, vec3(.2, .9, .55), smoothstep(.02, .13, e + b * .5) * .8);
  isik = rk * kabuk * 17.;
  float ic = smoothstep(.98, .0, s);
  float tel = pow(sirt(textureLod(uGurultu, w * .7 + .1, 0.).r - .47, 7.), 2.);
  isik += vec3(.2, .4, 1.) * ic * ic * (.4 + 1.7 * tel) * 1.5 + vec3(.6, .78, 1.) * exp(-dot(q, q) * 40.) * 1.2;
  toz = vec3(.8, 1., 1.2) * kabuk * 1.6;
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
  for (int j = 0; j < (uTip == 1 ? 1 : 9); j++) {
    float n = float(j);
    vec3 y = uTip == 1 ? vec3(0.) : (uTip == 0 ? vec3(.12, -.05, .08) : vec3(-.1, .08, .02)) + (fract(sin(vec3(n * 12.99 + 1., n * 78.23 + 2., n * 37.72 + 3.)) * 43758.5) - .5) * (j < 4 ? .05 : .5);
    vec3 k = y - uKonum;
    float u = dot(k, d), g = length(k - d * u) / max(u * piksel, 1e-5) / uYildiz;
    if (u > 0.) yildiz += vec3(.72, .85, 1.) * (exp(-g * g * .9) * 7. + .05 * exp(-g * .35)) * (j < 4 ? 1. : .5);
  }
  vec3 renk = vec3(0.), gec = vec3(1.);
  for (int i = 0; i < uAdim; i++) {
    vec3 is, tz, p = uKonum + d * (t0 + (float(i) + gren) * dt);
    if (uTip == 1) kalinti(p, is, tz); else dogum(p, is, tz);
    renk += gec * is * dt;
    gec *= exp(-tz * dt);
    if (gec.r < .01) break;
  }
  renk /= 1. + max(renk.r, max(renk.g, renk.b)) * .22;
  renk += yildiz * mix(vec3(1.), gec, .5);
  o = vec4(renk * uAgirlik, (1. - dot(gec, vec3(.333))) * uAgirlik);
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
uniform sampler2D uYuzey, uGece;
uniform int uTip;           // 0 gezegen, 1 Dünya, 2 Güneş, 3 Satürn, 4 dokusuz, 5 başka yıldız
uniform float uPiksel, uParlak, uZaman;
uniform float uKabarti;     // yıldız: 0 pürüzsüz sıcak yüzey, 1 dev kabarcıklar
uniform sampler3D uGurultu;
uniform vec3 uRenk;
out vec4 o;
const float PI = 3.14159265;
vec3 yuzey(sampler2D t, vec3 b, float lod) {
  vec2 uv = vec2(.5 + atan(b.y, b.x) / (2. * PI), .5 - asin(clamp(b.z, -1., 1.)) / PI);
  return pow(textureLod(t, uv, lod).rgb, vec3(2.2));
}
// Güneş'in yüzü: parlak ağ, lekeler ve lifler. Yerleri temsilî, lekeler gerçekteki gibi 10-35 derece enlemlerde.
vec3 gunesYuzu(vec3 g, float mu, vec3 t) {
  float a = textureLod(uGurultu, g * .7 + uZaman * .0008, 0.).r - .47;
  float b = textureLod(uGurultu, g * 2.3 + a * .25 - uZaman * .0015, 0.).g - .47;
  float c = textureLod(uGurultu, g * 7. + b * .3 + uZaman * .003, 0.).b - .47;
  float d = textureLod(uGurultu, g * 19. - uZaman * .006, 0.).g - .47;
  float ag = pow(clamp(1. - abs(b + c * .5) * 6., 0., 1.), 2.);
  float en = abs(g.z), bant = smoothstep(.1, .24, en) * smoothstep(.62, .42, en);
  float e1 = textureLod(uGurultu, g * 1.15 + 3.3, 0.).b - .47, e2 = textureLod(uGurultu, g * 6.5 + 1.7, 0.).r - .47;
  float bolge = bant * smoothstep(.07, .2, e1 + b * .3);         // etkin bölge
  float cukur = bolge * smoothstep(.09, .21, e2 + d * .12);
  float leke = smoothstep(.42, .7, cukur), yari = smoothstep(.14, .34, cukur);
  float isi = .4 + .9 * b + 1.1 * c + 1. * d + .32 * ag + .3 * (dot(t, vec3(.33)) - .4);
  isi = isi * (.42 + .58 * pow(mu, .7)) + bolge * (.35 + 1.5 * ag + 1.2 * max(c, 0.));
  isi = mix(mix(max(isi, .04), .3 + .8 * d, yari * .8), .0, leke);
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
// Satürn'ün halkaları: C, B, Cassini boşluğu, A (yarıçap 60268 km)
vec2 halka(float r) {
  float w = fwidth(r) + .003, s = 0.;
  s += .2 * smoothstep(1.236 - w, 1.236 + w, r) * smoothstep(1.526 + w, 1.526 - w, r);
  s += .84 * smoothstep(1.526 - w, 1.526 + w, r) * smoothstep(1.951 + w, 1.951 - w, r);
  s += .1 * smoothstep(1.951 - w, 1.951 + w, r) * smoothstep(2.027 + w, 2.027 - w, r);
  s += .62 * smoothstep(2.027 - w, 2.027 + w, r) * smoothstep(2.27 + w, 2.27 - w, r);
  float ince = .9 + .1 * sin(r * 160.) * sin(r * 61.);
  return vec2(s, ince);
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
    vec3 c = uTip == 4 ? uRenk : yuzey(uYuzey, g, lod);
    float mu = max(-dot(n, e), 0.);
    if (uTip == 2) {
      c = gunesYuzu(g, mu, c) * uParlak;
    } else if (uTip == 5) {
      c = yildizYuzu(g, mu);
    } else {
      float s = dot(n, uIsik), gun = smoothstep(-.02, .06, s) * max(s, 0.);
      vec3 y = c * gun * 2.3;
      if (uTip == 1) {
        y += pow(textureLod(uGece, vec2(.5 + atan(g.y, g.x) / (2. * PI), .5 - asin(clamp(g.z, -1., 1.)) / PI), lod).rgb, vec3(2.2)) * vec3(1., .78, .5) * 1.6 * smoothstep(.05, -.12, s);
        // Denizden yansıyan Güneş
        float su = smoothstep(.02, .0, c.r - c.b * .75);
        y += su * pow(max(dot(reflect(e, n), uIsik), 0.), 12.) * .02 * gun;
        // Hava: gündüz yanında kenara doğru mavi
        y += vec3(.2, .42, 1.) * pow(1. - mu, 3.) * smoothstep(-.15, .4, s) * .5;
      }
      if (uTip == 3) {
        // Halkanın gezegene düşen gölgesi
        float k = -dot(n, uGovde[2]) / dot(uIsik, uGovde[2]);
        if (k > 0.) y *= 1. - .75 * halka(length(n + uIsik * k)).x;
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
  if (uTip == 1 && h > 1.) {
    vec3 n = -dik / h;
    float hava = exp(-(h - 1.) / .012) * smoothstep(-.25, .35, dot(n, uIsik));
    renk.rgb += vec3(.22, .45, 1.) * hava * .8 * (1. - ort) * (b > 0. ? 1. : 0.);
  }
  if (uTip == 3) {
    float k = dot(uYer, uGovde[2]) / dot(e, uGovde[2]);
    vec3 p = e * k - uYer;
    vec2 a = halka(length(p));
    if (k > 0. && a.x > 0.) {
      float golge = 1.;
      float q = dot(p, uIsik);
      if (q < 0.) golge = smoothstep(.97, 1.03, length(p - uIsik * q));
      // Güneş'in öbür yüzünden bakınca halka daha sönük
      float yuz = dot(uIsik, uGovde[2]) * dot(-e, uGovde[2]) > 0. ? 1. : .35;
      vec4 hr = vec4(vec3(.86, .75, .58) * a.y * (.04 + .75 * golge * yuz) * a.x, a.x);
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
