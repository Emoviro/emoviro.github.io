// Hava akışı: iki boyutlu Lattice Boltzmann (D2Q9), ekran kartında.
// Çarpışma adımı düzenlileştirilmiş BGK, küçük girdaplar için Smagorinsky.
// Hücrelerde f yerine f - w saklanır; küçük sayılar yuvarlama hatasını azaltır.
//
// Doku düzeni: A = (D, B, K, G)  B = (KD, GB, KB, GD)  C = (f0, rho-1, ux, uy)
// Engel dokusu: r = 0 hava, 1 şekil, 2 yol, 3 öndeki araç; g, b ve a = o yönün
// geldiği komşu şekil (g), yol (b) ya da öndeki araç (a) ise bir bit. Bit sırası dokulardaki yön sırasıdır.

const YON = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [-1, 1], [1, -1]];
const YUZEY_UC = 28;         // şeklin yüzeyinden çıkan duman sayısı
const LISTE_EN = 128, LISTE_BOY = 64;

const TAM = `#version 300 es
void main(){ gl_Position = vec4(vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.-1., 0., 1.); }`;

const BAS = `#version 300 es
precision highp float; precision highp int;
precision highp sampler2D; precision highp usampler2D;
uniform sampler2D uA, uB, uC; uniform usampler2D uE;
uniform float uU; uniform ivec2 uN;
vec4 hucre(vec2 p){
  p = clamp(p, vec2(0.5), vec2(uN) - 0.51) - 0.5;
  ivec2 i = ivec2(p); vec2 k = p - vec2(i); ivec2 s = uN - 1;
  return mix(mix(texelFetch(uC, i, 0), texelFetch(uC, min(i+ivec2(1,0), s), 0), k.x),
             mix(texelFetch(uC, min(i+ivec2(0,1), s), 0), texelFetch(uC, min(i+1, s), 0), k.x), k.y);
}`;

const ADIM = `${BAS}
uniform float uTau, uYan, uSerit;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oC;
const vec4 AX = vec4(1,-1,0,0), AY = vec4(0,0,1,-1), BX = vec4(1,-1,-1,1), BY = vec4(1,-1,1,-1);
void yaz(float r, vec2 u, vec3 P){
  float rho = 1. + r, uu = 1.5 * dot(u, u);
  // Üçüncü derece terimler (özyinelemeli düzenlileştirme) ince havada hesabı kararlı tutar.
  vec2 T = vec2(rho*u.x*u.y*u.y + u.x*P.y + 2.*u.y*P.z, rho*u.x*u.x*u.y + u.y*P.x + 2.*u.x*P.z);
  vec4 a = AX*u.x + AY*u.y, b = BX*u.x + BY*u.y;
  oA = (r + rho*(3.*a + 4.5*a*a - uu) + 4.5*((AX*AX-1./3.)*P.x + (AY*AY-1./3.)*P.y) - 4.5*(AX*T.x + AY*T.y)) / 9.;
  oB = (r + rho*(3.*b + 4.5*b*b - uu) + 4.5*(2./3.*(P.x+P.y) + 2.*BX*BY*P.z) + 9.*(BX*T.x + BY*T.y)) / 36.;
  oC = vec4((r - rho*uu - 1.5*(P.x+P.y)) * 4./9., r, u);
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  uvec4 e = texelFetch(uE, p, 0);
  if (e.r != 0u) { oA = oB = vec4(0); oC = vec4(0, 0, e.r == 2u ? uU : 0., 0); return; }
  if (p.x == 0) { yaz(texelFetch(uC, p+ivec2(1,0), 0).y, vec2(uU, 0), vec3(0)); return; }
  if (p.x == uN.x-1) { yaz(0., vec2(uU, 0), vec3(0)); return; }
  // Tünelin alt ve üst duvarı pürüzsüzdür: hava boyunca kayar, içinden geçemez.
  if (p.y == 0 || p.y == uN.y-1) {
    vec4 k = texelFetch(uC, p + ivec2(0, p.y == 0 ? 1 : -1), 0);
    yaz(k.y, vec2(k.z, 0), vec3(0)); return;
  }

  vec4 a0 = texelFetch(uA, p, 0), b0 = texelFetch(uB, p, 0), a, b;
  uint k = e.g | e.b | e.a;
  a.x = (k&1u)   != 0u ? a0.y : texelFetch(uA, p-ivec2(1,0), 0).x;
  a.y = (k&2u)   != 0u ? a0.x : texelFetch(uA, p+ivec2(1,0), 0).y;
  a.z = (k&4u)   != 0u ? a0.w : texelFetch(uA, p-ivec2(0,1), 0).z;
  a.w = (k&8u)   != 0u ? a0.z : texelFetch(uA, p+ivec2(0,1), 0).w;
  b.x = (k&16u)  != 0u ? b0.y : texelFetch(uB, p-ivec2(1,1), 0).x;
  b.y = (k&32u)  != 0u ? b0.x : texelFetch(uB, p+ivec2(1,1), 0).y;
  b.z = (k&64u)  != 0u ? b0.w : texelFetch(uB, p-ivec2(-1,1), 0).z;
  b.w = (k&128u) != 0u ? b0.z : texelFetch(uB, p-ivec2(1,-1), 0).w;
  // Yol rüzgârla birlikte kayar: havayı frenlemez, aşağı ineni ayna gibi yukarı yollar.
  if ((e.b & 16u) != 0u && ((e.g | e.a) & 1u) == 0u) b.x = texelFetch(uB, p-ivec2(1,0), 0).w;
  if ((e.b & 64u) != 0u && ((e.g | e.a) & 2u) == 0u) b.z = texelFetch(uB, p+ivec2(1,0), 0).y;

  vec4 bir = vec4(1);
  float r = texelFetch(uC, p, 0).x + dot(a, bir) + dot(b, bir), rho = 1. + r;
  vec2 u = vec2(dot(a, AX) + dot(b, BX), dot(a, AY) + dot(b, BY)) / rho;
  // Giriş ve çıkıştaki şeritler havayı düz akışa çeker: girdapları ve ses dalgalarını
  // yutar, yoksa bunlar uçlardan yansıyıp dumanı titretir. Şeritler ekranda görünmez.
  float gir = 1. - smoothstep(0., uSerit, float(p.x)), cik = 1. - smoothstep(0., uSerit, float(uN.x - 1 - p.x));
  float yut = max(0.04*gir*gir, 0.12*cik*cik);
  r *= 1. - cik*cik*0.12; rho = 1. + r;
  u = mix(u, vec2(uU, uYan), yut);
  u *= min(1., 0.4 / max(length(u), 1e-6));
  float sb = dot(b, bir);
  vec3 P = vec3(a.x+a.y+sb - r/3. - rho*u.x*u.x, a.z+a.w+sb - r/3. - rho*u.y*u.y, dot(b, BX*BY) - rho*u.x*u.y);
  float tau = uTau;
  float Q = sqrt(2. * (P.x*P.x + P.y*P.y + 2.*P.z*P.z));
  tau = 0.5 * (tau + sqrt(tau*tau + 18. * 0.0225 * Q / rho));
  // Yine de bozulan hücre olursa akışın geri kalanına yayılmadan düzeltilir.
  if (!(abs(r) < 0.4 && Q < 0.2)) { r = clamp(texelFetch(uC, p-ivec2(1,0), 0).y, -.1, .1); u = vec2(uU, 0); P = vec3(0); }
  yaz(r, u, P * (1. - 1./tau));
}`;

// Şekle değen her hücrede havanın duvara bıraktığı momentum.
const KUVVET = `${BAS}
uniform usampler2D uL; uniform int uSay; out vec4 o;
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy); o = vec4(0);
  if (q.y*${LISTE_EN} + q.x >= uSay) return;
  ivec2 p = ivec2(texelFetch(uL, q, 0).xy);
  uint k = texelFetch(uE, p, 0).g;
  vec4 a = texelFetch(uA, p, 0).yxwz * vec4(notEqual(uvec4(k) & uvec4(1,2,4,8), uvec4(0)));
  vec4 b = texelFetch(uB, p, 0).yxwz * vec4(notEqual(uvec4(k) & uvec4(16,32,64,128), uvec4(0)));
  o.xy = 2. * vec2(a.y - a.x + b.y + b.z - b.x - b.w, a.w - a.z + b.y + b.w - b.x - b.z);
}`;

// Duman tanecikleri: her satır bir duman ucu, her sütun oradan çıkan bir tanecik.
const TANE = `${BAS}
uniform sampler2D uP; uniform float uDt, uAra; uniform int uBas, uYeni, uUc; uniform vec2 uYer[${YUZEY_UC}]; out vec4 o;
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy);
  if (uYeni == 1 && q.x == uBas) {
    o = vec4(2., (float(q.y)+0.5)*uAra, 1., 1.);
    if (q.y >= uUc) { o.xy = uYer[q.y - uUc]; o.zw = vec2(o.x > 0. ? 1. : 0., 0.); }
    return;
  }
  o = texelFetch(uP, q, 0);
  if (o.z < 0.5) return;
  vec2 u = hucre(o.xy + 0.5*uDt*hucre(o.xy).zw).zw;
  o.xy += uDt * u;
  o.w = length(u) / max(uU, 1e-4);
  ivec2 c = ivec2(o.xy);
  if (o.x > float(uN.x)-3. || o.y < 1. || o.y > float(uN.y)-1. || texelFetch(uE, c, 0).r != 0u) o.z = 0.;
}`;

// Akış yazılımlarının gökkuşağı ölçeği (Turbo, A. Mikhailov). 0: mavi, 1: kırmızı.
const RENK = `
vec3 renk(float x){
  x = .1 + .82*clamp(x, 0., 1.);
  vec4 v = vec4(1., x, x*x, x*x*x); vec2 w = v.zw*v.z;
  return clamp(vec3(
    dot(v, vec4(.13572138, 4.61539260, -42.66032258, 132.13108234)) + dot(w, vec2(-152.94239396, 59.28637943)),
    dot(v, vec4(.09140261, 2.19418839, 4.84296658, -14.18503333)) + dot(w, vec2(4.27729857, 2.82956604)),
    dot(v, vec4(.10667330, 12.64194608, -60.58204836, 110.36276771)) + dot(w, vec2(-89.90310912, 27.34824973))), 0., 1.);
}`;
export const HIZ_UST = 2.1;     // ölçeğin üst ucu, rüzgâr hızının katı
export const CP = [-3, 1.5];    // basınç katsayısı ölçeğinin iki ucu; alt uç şekle göre değişebilir

const PARCA = 3;         // her duman parçasındaki doğru sayısı

const CIZGI_V = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uP; uniform int uBas, uBoy; uniform vec4 uBak; uniform vec2 uEkran;
uniform float uKalin, uOnce;
out float vYan, vHiz, vAlfa;
void main(){
  int n = uBoy - 1, yas = gl_InstanceID % n, sat = gl_InstanceID / n;
  vec4 a = texelFetch(uP, ivec2((uBas - yas + uBoy) % uBoy, sat), 0);
  vec4 b = texelFetch(uP, ivec2((uBas - yas - 1 + uBoy*2) % uBoy, sat), 0);
  float boy = distance(a.xy, b.xy);
  vAlfa = a.z*b.z * min(1., pow(uOnce / max(boy, 1e-3), 0.55)) * smoothstep(22., 9., boy) * smoothstep(1., 0.8, float(yas)/float(n));
  if (vAlfa < 0.01) { gl_Position = vec4(2,2,2,1); return; }
  // Parça, komşularından da geçen bir eğridir: gerilen çizgi girdapta köşe yapmaz, ek yerinde çatlamaz.
  vec4 o = texelFetch(uP, ivec2((uBas - max(yas - 1, 0) + uBoy) % uBoy, sat), 0);
  vec4 c = texelFetch(uP, ivec2((uBas - min(yas + 2, n) + uBoy*2) % uBoy, sat), 0);
  // Komşusu kopmuş uç sönerek biter; iki yanı da kopuk parça hiç çizilmez, yoksa saman çöpü gibi durur.
  float bagO = yas == 0 ? 1. : o.z * smoothstep(20., 8., distance(o.xy, a.xy));
  float bagC = yas + 2 > n ? 1. : c.z * smoothstep(20., 8., distance(c.xy, b.xy));
  if (yas == 0 || o.z < .5 || distance(o.xy, a.xy) > 24.) o = 2.*a - b;
  if (yas + 2 > n || c.z < .5 || distance(c.xy, b.xy) > 24.) c = 2.*b - a;
  vec2 olc = uEkran / uBak.zw, d1 = (b.xy - o.xy)*.5, d2 = (c.xy - a.xy)*.5;
  // Eşit aralıklı olmayan noktalarda eğri ilmek atmasın.
  d1 *= min(1., 1.2*boy / max(length(d1), 1e-4)); d2 *= min(1., 1.2*boy / max(length(d2), 1e-4));
  float s = float(gl_VertexID & 1)*2. - 1., t = float(gl_VertexID >> 1) / ${PARCA}., t2 = t*t, t3 = t2*t;
  vec2 yer = (2.*t3 - 3.*t2 + 1.)*a.xy + (t3 - 2.*t2 + t)*d1 + (3.*t2 - 2.*t3)*b.xy + (t3 - t2)*d2;
  vec2 d = (6.*t2 - 6.*t)*(a.xy - b.xy) + (3.*t2 - 4.*t + 1.)*d1 + (3.*t2 - 2.*t)*d2;
  vAlfa *= mix(bagO, bagC, t);
  d = normalize(d * olc + 1e-5);
  float g = uKalin*0.5 + 0.75;
  vec2 r = (yer - uBak.xy) * olc + vec2(-d.y, d.x)*s*g;
  vYan = s*g; vHiz = mix(a.w, b.w, t);
  gl_Position = vec4(r / uEkran * 2. - 1., 0, 1);
}`;
const CIZGI_F = `#version 300 es
precision highp float;
in float vYan, vHiz, vAlfa; uniform float uKalin, uAlfa; uniform int uKip; out vec4 o;
${RENK}
void main(){
  vec3 c = uKip == 0 ? renk(vHiz / ${HIZ_UST}) : vec3(1);
  // Şeklin dokunmadığı hava geri planda kalır, hızlanan ve yavaşlayan hava parlar.
  float sakin = uKip == 0 ? mix(.34, 1., smoothstep(.04, .42, abs(vHiz - 1.))) : 1.;
  float a = sakin * vAlfa * uAlfa * clamp(uKalin*0.5 + 0.5 - abs(vYan), 0., 1.);
  o = vec4(c*a, a);
}`;

// Yüzeyden kopan duman: şekle değen havayı boyar, akışla taşınır, arkadaki girdapları doldurur.
const PUS = `${BAS}
uniform sampler2D uD; uniform float uDt, uSon, uKalin; out vec4 o;
float al(vec2 p){
  // Catmull-Rom: tekrar tekrar taşınan dumanı doğrusal örnekleme kadar bulanıklaştırmaz.
  vec2 s = floor(p - .5) + .5, f = p - s, n = 1. / vec2(uN);
  vec2 a = f*(-.5 + f*(1. - .5*f)), b = 1. + f*f*(-2.5 + 1.5*f), c = f*(.5 + f*(2. - 1.5*f)), d = f*f*(-.5 + .5*f);
  vec2 bc = b + c, q = (s + c/bc)*n, y = (s - 1.)*n, z = (s + 2.)*n;
  float t = texture(uD, q).r*bc.x*bc.y + texture(uD, vec2(q.x, y.y)).r*bc.x*a.y + texture(uD, vec2(q.x, z.y)).r*bc.x*d.y
    + texture(uD, vec2(y.x, q.y)).r*a.x*bc.y + texture(uD, vec2(z.x, q.y)).r*d.x*bc.y;
  return t / (bc.x*bc.y + bc.x*(a.y + d.y) + bc.y*(a.x + d.x));
}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy); uvec4 e = texelFetch(uE, c, 0);
  if (e.r != 0u || c.x < 2) { o = vec4(0); return; }
  vec2 p = gl_FragCoord.xy;
  float kaynak = 0.;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7854;
    uint t = texelFetch(uE, clamp(ivec2(p + uKalin*vec2(cos(a), sin(a))), ivec2(0), uN - 1), 0).r;
    if (t == 1u || t == 3u) kaynak = 1.;
  }
  p -= uDt * hucre(p - .5*uDt*hucre(p).zw).zw;
  o = vec4(max(clamp(al(p), 0., 1.) * uSon, kaynak));
}`;

// Son geçiş: parlak dumanın çevresine yaydığı ışık ve ıslak zemindeki yansıması.
const SON = `#version 300 es
precision highp float;
uniform sampler2D uS; uniform vec2 uEkran; uniform float uYol, uIsima, uMetre; out vec4 o;
vec3 yumusak(vec2 u, float l){
  vec2 d = exp2(l) * .5 / uEkran;
  return .25 * (textureLod(uS, u + d, l).rgb + textureLod(uS, u - d, l).rgb
    + textureLod(uS, u + vec2(d.x, -d.y), l).rgb + textureLod(uS, u + vec2(-d.x, d.y), l).rgb);
}
void main(){
  vec2 u = gl_FragCoord.xy / uEkran;
  vec3 c = textureLod(uS, u, 0.).rgb;
  float der = (uYol - gl_FragCoord.y) / uMetre;
  if (der > 0.) c += yumusak(vec2(u.x, (2.*uYol - gl_FragCoord.y) / uEkran.y), 1. + 3.*min(der*1.6, 1.)) * .34 * exp(-der*2.6) * smoothstep(0., .03, der);
  else if (uIsima > 0.) c += uIsima * (yumusak(u, 2.)*.5 + yumusak(u, 3.5)*.6 + yumusak(u, 5.)*.7);
  // Koyu geçişlerde bant oluşmasın diye yarım basamaklık kum.
  float kum = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  o = vec4(c + kum / 255., 1);
}`;

const ZEMIN = `${BAS}
uniform sampler2D uD; uniform vec2 uIsik; uniform float uEmis;
uniform vec4 uBak; uniform vec2 uEkran; uniform int uKip; uniform float uYol, uKay, uMetre; out vec4 o;
${RENK}
void main(){
  vec2 p = uBak.xy + gl_FragCoord.xy / uEkran * uBak.zw;
  // Deney odasının arka duvarı: şeklin arkasından vuran ışık ve panel ekleri.
  vec2 q = (p - uIsik) / uMetre;
  float isik = exp(-dot(q*vec2(.3,.5), q*vec2(.3,.5)));
  vec3 z = mix(vec3(.014,.018,.026), vec3(.105,.135,.175), isik);
  // Paneller: her biri biraz farklı parlar, ek yerleri koyu, üst kenarları ışık alır, köşelerinde cıvata var.
  vec2 pn = vec2(2.4, 1.6), hc = q / pn + vec2(.5, .15), no = floor(hc), ic = (fract(hc) - .5) * pn, kn = pn*.5 - abs(ic);
  float px = uBak.z / uEkran.x / uMetre, ek = min(kn.x, kn.y);
  z *= .86 + .28 * fract(sin(dot(no, vec2(12.99, 78.23))) * 43758.5);
  z *= 1. + .16 * ic.y;
  z *= mix(.35, 1., smoothstep(.008, .008 + 1.5*px, ek));
  z += .05 * isik * smoothstep(1.5*px, 0., abs(pn.y*.5 - ic.y - .02));
  z *= mix(.5, 1., smoothstep(.018, .018 + 1.5*px, length(kn - .11)));
  if (p.y < uYol) {
    float der = (uYol - p.y) / uMetre;
    z = mix(vec3(.075,.088,.108), vec3(.02,.025,.034), smoothstep(0., .55, der)) * (.55 + .6*exp(-q.x*q.x*.09));
    if (der < .025) z = vec3(.42,.46,.52);
    else if (der > .07 && der < .095 && fract((p.x - uKay) / uMetre / 1.6) < .5) z = vec3(.3,.33,.38);
    o = vec4(z, 1); return;
  }
  vec4 h = hucre(p);
  float U = max(uU, 1e-4);
  if (uKip == 0) {
    float d = texture(uD, p / vec2(uN)).r;
    z = mix(z, renk(length(h.zw) / U / ${HIZ_UST}) * .62, d * .45);
  } else if (uKip == 1) {
    z = renk(length(h.zw) / U / ${HIZ_UST});
    // Hız bir yükselti gibi sol üstten ışıklandırılır; renkler ölçekteki yerinde kalır.
    vec2 e = vec2(.04 * uMetre, 0);
    vec2 g = vec2(length(hucre(p + e).zw) - length(hucre(p - e).zw), length(hucre(p + e.yx).zw) - length(hucre(p - e.yx).zw)) / U;
    vec3 n = normalize(vec3(-g * 1.6, 1.));
    z *= clamp(.88 + .55 * (dot(n, normalize(vec3(-.5, .7, 1.))) - .76), .55, 1.15);
  }
  else if (uKip == 2) {
    z = vec3(.022,.027,.037);
    float cp = h.y / 1.5 / (U*U);
    float g = min(cp > 0. ? cp / ${CP[1].toFixed(1)} : cp / uEmis, 1.);
    z = mix(z, cp > 0. ? vec3(.86,.18,.1) : vec3(.1,.36,.86), min(g*2., 1.));
    z = mix(z, cp > 0. ? vec3(1.,.72,.3) : vec3(.42,.84,1.), max(g*2. - 1., 0.));
    // Eş basınç eğrileri.
    float s = cp / .25, m = fwidth(s);
    z += .16 * smoothstep(.4, .15, abs(cp) < .12 ? 1. : m) * smoothstep(1.4, .4, abs(fract(s) - .5 > 0. ? 1. - fract(s) : fract(s)) / max(m, 1e-4));
  } else if (uKip == 3) {
    float w = (hucre(p+vec2(1,0)).w - hucre(p-vec2(1,0)).w - hucre(p+vec2(0,1)).z + hucre(p-vec2(0,1)).z) * .5 * uMetre / U;
    float g = 1. - exp(-abs(w) / 5.);
    z = mix(z, w > 0. ? vec3(1.,.3,.2) : vec3(.2,.56,1.), g);
    z = mix(z, vec3(1), .55 * smoothstep(.8, 1., g));
  }
  o = vec4(z, 1);
}`;

export class Akis {
  constructor(tuval) {
    const gl = (this.gl = tuval.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" }));
    if (!gl) throw new Error("webgl2 yok");
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("float doku yok");
    gl.bindVertexArray(gl.createVertexArray());
    this.p = {
      adim: this.#program(TAM, ADIM), kuvvet: this.#program(TAM, KUVVET), tane: this.#program(TAM, TANE),
      cizgi: this.#program(CIZGI_V, CIZGI_F), zemin: this.#program(TAM, ZEMIN),
      pus: this.#program(TAM, PUS), son: this.#program(TAM, SON),
    };
    this.kDoku = this.#doku(gl.RGBA32F, LISTE_EN, LISTE_BOY);
    this.kTampon = this.#tampon([this.kDoku]);
    this.pbo = gl.createBuffer();
    this.lDoku = gl.createTexture();
    this.eDoku = gl.createTexture();
  }

  // en, boy: hücre sayısı. uc: duman ucu sayısı. nu: havanın koyuluğu (kafes birimi).
  // serit: giriş ve çıkıştaki yutucu şeridin kalınlığı (hücre).
  kur(en, boy, uc, nu, serit) {
    const gl = this.gl;
    this.#sil();
    Object.assign(this, { en, boy, uc, serit, U: 0, tau: 3 * nu + 0.5, sira: 0, bas: 0, birikim: 0, kay: 0, toplamAdim: 0 });
    this.tBoy = Math.ceil((en / 1.5) * 1.9);
    this.hal = [0, 1].map(() => {
      const d = [0, 1, 2].map(() => this.#doku(gl.RGBA32F, en, boy));
      return { d, t: this.#tampon(d) };
    });
    this.tane = [0, 1].map(() => {
      const d = this.#doku(gl.RGBA32F, this.tBoy, uc + YUZEY_UC);
      return { d, t: this.#tampon([d]) };
    });
    // Tünel boş açılmasın: duman çizgileri baştan düz uzanır, rüzgâr başlayınca şekle göre kıvrılır.
    const ilk = new Float32Array(this.tBoy * uc * 4);
    for (let y = 0; y < uc; y++) for (let k = 0; 2 + k * 1.5 < en - 4; k++)
      ilk.set([2 + k * 1.5, ((y + 0.5) * boy) / uc, 1, 1], (y * this.tBoy + ((this.tBoy - k) % this.tBoy)) * 4);
    gl.bindTexture(gl.TEXTURE_2D, this.tane[0].d);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.tBoy, uc, gl.RGBA, gl.FLOAT, ilk);
    this.pus = [0, 1].map(() => {
      const d = this.#doku(gl.R16F, en, boy, gl.LINEAR);
      return { d, t: this.#tampon([d]) };
    });
    this.engelKoy(new Uint8Array(en * boy), 0);
  }

  // dolu: 1 şekil, 3 kuvveti ölçülmeyen öndeki araç (y yukarı). yol: yol yüzeyinin altındaki satır sayısı.
  engelKoy(dolu, yol) {
    const { gl, en, boy } = this, e = new Uint8Array(en * boy * 4), liste = [], onde = [];
    const tur = (x, y) => (y < yol ? 2 : x < 0 || x >= en || y >= boy ? 0 : dolu[y * en + x]);
    for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) {
      const i = (y * en + x) * 4, t = (e[i] = tur(x, y));
      if (t || !x || !y || x === en - 1 || y === boy - 1) continue;
      YON.forEach(([cx, cy], b) => {
        const k = tur(x - cx, y - cy);
        if (k) e[i + k] |= 1 << b;
      });
      if (e[i + 3]) onde.push(x, y);
      if (e[i + 1] && liste.length < LISTE_EN * LISTE_BOY * 2) liste.push(x, y);
    }
    this.yol = yol;
    this.#yuzeyUclari(liste, onde, e);
    this.say = liste.length / 2;
    const l = new Uint16Array(LISTE_EN * LISTE_BOY * 2);
    l.set(liste);
    const koy = (d, ic, w, h, f, t, v) => {
      gl.bindTexture(gl.TEXTURE_2D, d);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, ic, w, h, 0, f, t, v);
      this.#yakin();
    };
    koy(this.eDoku, gl.RGBA8UI, en, boy, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, e);
    koy(this.lDoku, gl.RG16UI, LISTE_EN, LISTE_BOY, gl.RG_INTEGER, gl.UNSIGNED_SHORT, l);
  }

  // Yüzeye eşit aralıkla duman uçları dizer; bunlar şeklin arkasındaki girdapları görünür kılar.
  #yuzeyUclari(liste, onde, e) {
    this.yuzey = new Float32Array(YUZEY_UC * 2);
    this.kabuk = this.#kabukBul(liste, e, 1);     // şekle değen hücreler: [x, y, dışa bakan yön]
    const grup = [this.kabuk, this.#kabukBul(onde, e, 3)].filter((g) => g.length), pay = YUZEY_UC / grup.length;
    grup.forEach((g, s) => {
      const mx = g.reduce((t, h) => t + h[0], 0) / g.length, my = g.reduce((t, h) => t + h[1], 0) / g.length;
      const sirali = [...g].sort((p, q) => Math.atan2(p[1] - my, p[0] - mx) - Math.atan2(q[1] - my, q[0] - mx));
      for (let i = 0; i < pay; i++) {
        const [x, y, nx, ny] = sirali[Math.floor(((i + 0.5) * g.length) / pay)];
        this.yuzey.set([x + nx * 1.5, y + ny * 1.5], (s * pay + i) * 2);
      }
    });
  }
  #kabukBul(liste, e, kanal) {
    const h = [];
    for (let i = 0; i < liste.length; i += 2) {
      const x = liste[i], y = liste[i + 1], b = e[(y * this.en + x) * 4 + kanal];
      let nx = 0, ny = 0;
      YON.forEach(([cx, cy], k) => { if (b & (1 << k)) { nx += cx; ny += cy; } });
      const l = Math.hypot(nx, ny) || 1;
      h.push([x + 0.5, y + 0.5, nx / l, ny / l]);
    }
    return h;
  }

  // n adım ilerletir; rüzgâr hedef hıza yavaşça yaklaşır.
  ilerle(n, hedef) {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, this.en, this.boy);
    for (let i = 0; i < n; i++) {
      this.U += Math.max(-6e-5, Math.min(6e-5, hedef - this.U));
      const p = this.#kullan("adim", this.hal[this.sira]);
      gl.uniform1f(p.uTau, this.tau);
      gl.uniform1f(p.uSerit, this.serit);
      // İlk esinti hafif yandan gelir ki simetrik şekillerin arkasında da girdaplar başlasın.
      gl.uniform1f(p.uYan, this.kay < this.en ? 0.06 * this.U * Math.sin((this.kay / this.en) * 6.283) : 0);
      this.sira ^= 1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hal[this.sira].t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.kay += this.U;
    }
    this.toplamAdim += n;
    this.birikim += n * this.U;
    const yeni = this.birikim >= 1.5;
    if (yeni) { this.birikim %= 1.5; this.bas = (this.bas + 1) % this.tBoy; }
    const p = this.#kullan("tane", this.hal[this.sira]);
    this.#bagla(p.uP, 4, this.tane[0].d);
    gl.uniform1f(p.uDt, n);
    gl.uniform1f(p.uAra, this.boy / this.uc);
    gl.uniform1i(p.uBas, this.bas);
    gl.uniform1i(p.uYeni, yeni ? 1 : 0);
    gl.uniform1i(p.uUc, this.uc);
    gl.uniform2fv(p["uYer[0]"], this.yuzey);
    gl.viewport(0, 0, this.tBoy, this.uc + YUZEY_UC);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.tane[1].t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.tane.reverse();
    const q = this.#kullan("pus", this.hal[this.sira]);
    this.#bagla(q.uD, 4, this.pus[0].d);
    gl.uniform1f(q.uDt, n);
    gl.uniform1f(q.uSon, Math.exp((-n * this.U) / (0.6 * this.en)));
    gl.uniform1f(q.uKalin, 1 + this.serit / 24);
    gl.viewport(0, 0, this.en, this.boy);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pus[1].t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.pus.reverse();
  }

  // bak: görünen alan (hücre): sol, alt, en, boy. metre: bir metredeki hücre sayısı.
  // isik: arkadaki ışığın yeri (hücre). emis: basınç ölçeğinin alt ucu.
  ciz(ekranEn, ekranBoy, bak, kip, kalin, metre, isik, emis) {
    const gl = this.gl;
    if (this.sahne?.en !== ekranEn || this.sahne.boy !== ekranBoy) {
      if (this.sahne) { gl.deleteTexture(this.sahne.d); gl.deleteFramebuffer(this.sahne.t); }
      const d = this.#doku(gl.RGBA8, ekranEn, ekranBoy, gl.LINEAR, 7);
      this.sahne = { en: ekranEn, boy: ekranBoy, d, t: this.#tampon([d]) };
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sahne.t);
    gl.viewport(0, 0, ekranEn, ekranBoy);
    let p = this.#kullan("zemin", this.hal[this.sira]);
    gl.uniform4f(p.uBak, ...bak);
    gl.uniform2f(p.uEkran, ekranEn, ekranBoy);
    gl.uniform1i(p.uKip, kip);
    gl.uniform1f(p.uYol, this.yol);
    gl.uniform1f(p.uKay, this.kay % (metre * 1.6));
    gl.uniform1f(p.uMetre, metre);
    gl.uniform2f(p.uIsik, ...isik);
    gl.uniform1f(p.uEmis, emis);
    this.#bagla(p.uD, 4, this.pus[0].d);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    p = this.p.cizgi;
    gl.useProgram(p.id);
    this.#bagla(p.uP, 4, this.tane[0].d);
    gl.uniform1i(p.uBas, this.bas);
    gl.uniform1i(p.uBoy, this.tBoy);
    gl.uniform4f(p.uBak, ...bak);
    gl.uniform2f(p.uEkran, ekranEn, ekranBoy);
    gl.uniform1f(p.uOnce, 1.6);
    gl.uniform1i(p.uKip, kip);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // Küçük ekranda çizgiler sıklaşır; hale daraltılmazsa birbirine karışır.
    const hale = 1 + 4 * Math.min(1, (metre * ekranBoy) / bak[3] / kalin / 100) ** 2;
    for (const [k, a] of kip ? [[1, [0, 0.35, 0.14, 0.13][kip]]] : [[hale, 0.12], [1, 0.95]]) {
      gl.uniform1f(p.uKalin, kalin * k);
      gl.uniform1f(p.uAlfa, a);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * PARCA + 2, (this.tBoy - 1) * (this.uc + YUZEY_UC));
    }

    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    p = this.p.son;
    gl.useProgram(p.id);
    this.#bagla(p.uS, 4, this.sahne.d);
    gl.generateMipmap(gl.TEXTURE_2D);
    const oran = ekranBoy / bak[3];
    gl.uniform2f(p.uEkran, ekranEn, ekranBoy);
    gl.uniform1f(p.uYol, (this.yol - bak[1]) * oran);
    gl.uniform1f(p.uMetre, metre * oran);
    gl.uniform1f(p.uIsima, [0.4, 0, 0.1, 0.35][kip]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Şekle binen kuvveti okur. Ekran kartı bekletilmez: sonuç birkaç kare sonra gelir.
  kuvvet() {
    const gl = this.gl;
    let sonuc = null;
    if (this.bekle) {
      const d = gl.clientWaitSync(this.bekle.s, 0, 0);
      if (d === gl.TIMEOUT_EXPIRED) return null;
      gl.deleteSync(this.bekle.s);
      const v = new Float32Array(LISTE_EN * this.bekle.h * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, v);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      let x = 0, y = 0;
      for (let i = 0; i < v.length; i += 4) { x += v[i]; y += v[i + 1]; }
      sonuc = { x, y, U: this.bekle.U, adim: this.bekle.adim, v, kabuk: this.bekle.kabuk };
      this.bekle = null;
    }
    const h = Math.max(1, Math.ceil(this.say / LISTE_EN));
    gl.disable(gl.BLEND);
    const p = this.#kullan("kuvvet", this.hal[this.sira]);
    this.#bagla(p.uL, 5, this.lDoku);
    gl.uniform1i(p.uSay, this.say);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.kTampon);
    gl.viewport(0, 0, LISTE_EN, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, LISTE_EN * h * 16, gl.STREAM_READ);
    gl.readPixels(0, 0, LISTE_EN, h, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.bekle = { s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), h, U: this.U, adim: this.toplamAdim, kabuk: this.kabuk };
    gl.flush();
    return sonuc;
  }

  #kullan(ad, hal) {
    const gl = this.gl, p = this.p[ad];
    gl.useProgram(p.id);
    [p.uA, p.uB, p.uC].forEach((u, i) => this.#bagla(u, i, hal.d[i]));
    this.#bagla(p.uE, 3, this.eDoku);
    gl.uniform1f(p.uU, this.U);
    gl.uniform2i(p.uN, this.en, this.boy);
    return p;
  }
  #bagla(yer, birim, doku) {
    const gl = this.gl;
    if (!yer) return;
    gl.activeTexture(gl.TEXTURE0 + birim);
    gl.bindTexture(gl.TEXTURE_2D, doku);
    gl.uniform1i(yer, birim);
  }
  #program(v, f) {
    const gl = this.gl, id = gl.createProgram(), p = { id };
    for (const [t, k] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, k);
      gl.compileShader(s);
      gl.attachShader(id, s);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(id) + gl.getAttachedShaders(id).map((s) => gl.getShaderInfoLog(s)).join("\n"));
    const n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(id, i).name; p[u] = gl.getUniformLocation(id, u); }
    return p;
  }
  #yakin() {
    const gl = this.gl;
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  #doku(ic, w, h, suz, kat = 1) {
    const gl = this.gl, d = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, d);
    gl.texStorage2D(gl.TEXTURE_2D, Math.min(kat, Math.floor(Math.log2(Math.max(w, h))) + 1), ic, w, h);
    this.#yakin();
    if (suz) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, suz);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, kat > 1 ? gl.LINEAR_MIPMAP_LINEAR : suz);
    }
    return d;
  }
  #tampon(dokular) {
    const gl = this.gl, t = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, t);
    dokular.forEach((d, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, d, 0));
    gl.drawBuffers(dokular.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error("tampon kurulamadı");
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return t;
  }
  #sil() {
    const gl = this.gl;
    for (const h of [...(this.hal || []), ...(this.tane || []), ...(this.pus || [])]) { [h.d].flat().forEach((d) => gl.deleteTexture(d)); gl.deleteFramebuffer(h.t); }
    if (this.bekle) gl.deleteSync(this.bekle.s);
    this.bekle = null;
  }
}
