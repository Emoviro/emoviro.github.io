// GLSL gölgelendiriciler. Işık izleme fizik.js ile aynı denklemleri kullanır.

export const KOSE = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`;

const BAS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
`;

// Diskteki gaz için kendini tekrarlayan 3B gürültü. Açılışta bir kez üretilir.
export const GURULTU = `${BAS}
uniform float uZ;
out vec4 o;
uint kar(uvec3 p) {
  p = p * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint h = (p.x ^ p.y ^ p.z) * 1597334673u;
  h ^= h >> 15; h *= 2246822519u; h ^= h >> 13;
  return h;
}
float deger(vec3 p, int n, uint t) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  float s = 0.;
  for (int k = 0; k < 8; k++) {
    ivec3 d = ivec3(k & 1, (k >> 1) & 1, k >> 2);
    vec3 g = mix(1. - f, f, vec3(d));
    s += g.x * g.y * g.z * float(kar(uvec3((i + d) % n) + t) >> 8) / 16777216.;
  }
  return s;
}
float fbm(vec3 p, int n, uint t) {
  float s = 0., a = .5;
  for (int k = 0; k < 4; k++) { s += a * deger(p * float(n), n, t + uint(k) * 71u); a *= .55; n *= 2; }
  return s;
}
void main() {
  vec3 p = vec3(gl_FragCoord.xy / 128., uZ);
  o = vec4(fbm(p, 4, 3u), fbm(p, 8, 911u), fbm(p, 4, 2027u), 1.);
}`;

export const SAHNE = `${BAS}
uniform vec2 uBoyut, uKayma;
uniform float uAci;              // dikey görüş açısının yarısının tanjantı
uniform vec4 uT0, uT1, uT2, uT3; // kameranın yerel eksenleri: hız, sağ, yukarı, ileri (x, y, z, t)
uniform vec3 uKonum;
uniform float uA, uUfuk, uIc, uDis;
uniform float uZaman, uIsi, uDisk, uDoppler, uKare, uParlak;
uniform bool uIcte;
uniform int uAdim;
uniform mat3 uGok;
uniform sampler3D uGurultu;
uniform sampler2D uSamanyolu, uYildiz, uIsima;
out vec4 o;

const float PI = 3.14159265;

void turev(vec3 X, vec3 P, float pt, out float r, out vec3 dX, out vec3 dP) {
  float a = uA, a2 = a * a;
  float b = dot(X, X) - a2;
  float k = sqrt(b * b + 4. * a2 * X.z * X.z);
  float r2 = .5 * (b + k);
  r = sqrt(r2);
  float R = r2 + a2, Q = r2 * r2 + a2 * X.z * X.z, f = 2. * r * r2 / Q;
  vec3 l = vec3((r * X.x + a * X.y) / R, (r * X.y - a * X.x) / R, X.z / r);
  float s = dot(l, P) - pt;
  vec3 dr = vec3(X.xy * r / k, X.z * R / (r * k));
  float fr = 6. * r2 / Q - 8. * r2 * r2 * r2 / (Q * Q);
  float fz = -4. * r * r2 * a2 * X.z / (Q * Q);
  float xp = dot(X.xy, P.xy);
  float N = r * xp + a * (X.y * P.x - X.x * P.y);
  float sr = xp / R - 2. * r * N / (R * R) - X.z * P.z / r2;
  float A = .5 * s * s, B = f * s;
  dX = P - B * l;
  dP = (A * fr + B * sr) * dr
     + B * vec3((r * P.x - a * P.y) / R, (r * P.y + a * P.x) / R, P.z / r)
     + vec3(0., 0., A * fz);
}

// Kara cisim ışıması: rengi ve gözün gördüğü parlaklığı (log2) tablodan
vec3 isima(float T) {
  vec4 t = texture(uIsima, vec2(clamp(log2(T / 500.) / 7., .002, .998), .5));
  float taban = texture(uIsima, vec2(clamp(log2(uIsi / 500.) / 7., .002, .998), .5)).a;
  // Gerçek parlaklık aralığı ekrana sığmaz; oran üsle sıkıştırılır.
  return t.rgb * exp2((t.a - taban) * .55);
}

// Gazın dokusu. Farklı hızda dönen halkalar dokuyu iplik iplik sarar;
// doku sonsuza dek sarılmasın diye iki kopya sırayla tazelenir.
vec2 doku(float R, float fi, float zh, float omega, float iz) {
  const float T = 90.;
  vec2 s = vec2(0.);
  float g = 0.;
  for (int i = 0; i < 2; i++) {
    float u = uZaman / T + float(i) * .5, faz = fract(u), no = floor(u);
    float w = 1. - abs(2. * faz - 1.);
    float yas = 45. + (faz - .5) * T;
    float c = (fi - omega * yas) / (2. * PI);
    float kay = no * .37 + float(i) * .19;
    vec3 p = vec3(c * 1. + kay, R * .085 + kay * 1.7, zh * .05 + kay);
    vec3 q = vec3(c * 3. - kay, R * .31 + kay, zh * .11 - kay);
    float ayrinti = log2(max(iz * 40., 1.));
    float b = textureLod(uGurultu, p, max(ayrinti - 2., 0.)).r;
    vec2 n = textureLod(uGurultu, q, ayrinti).gb;
    s += w * vec2(b, n.x * .65 + n.y * .35);
    g += w * w;
  }
  // Karışım ortasında karşıtlık düşmesin
  return .47 + (s - .47) / sqrt(g);
}

// Diskten bir adımlık ışık. ds: gazın kendi ölçtüğü yol, oran: 1/E_gaz
void disk(vec3 X, vec3 P, float pt, float dl, float yol, inout vec3 renk, inout float gec) {
  float R = length(X.xy);
  if (R < uIc * .96 || R > uDis) return;
  float H = R * mix(.006, .02, smoothstep(uIc, uIc * 2.5, R));
  float zh = X.z / H;
  if (abs(zh) > 3.) return;
  float om = 1. / (pow(R, 1.5) + uA);
  float ut = (1. + uA * pow(R, -1.5)) / sqrt(max(1. - 3. / R + 2. * uA * pow(R, -1.5), 1e-3));
  float E = ut * (pt + om * (X.x * P.y - X.y * P.x));
  if (E <= 0.) return;
  vec2 n = doku(R, atan(X.y, X.x), zh, om, yol);
  float ic = smoothstep(uIc * .96, uIc * 1.12, R), dis = 1. - smoothstep(uDis * .3, uDis, R);
  float d = clamp((n.x - .33) * 2.6, 0., 1.5) * .55 + pow(clamp((n.y - .2) * 1.75, 0., 1.6), 3.) * 1.2;
  // Dışa doğru gaz seyrelir, parçalanır
  d = smoothstep(0., 1., d - (1. - dis) * .6) * d * (.06 + .94 * dis * dis) * ic * exp(-.5 * zh * zh);
  float tau = d * 2. / (H + .03) * E * dl;
  if (tau < 1e-5) return;
  float x = uIc / R;
  // İnce disk sıcaklığı (Shakura-Sunyaev), en yüksek değeri 1 olacak biçimde
  float T = 2.05 * pow(x, .75) * pow(max(1. - sqrt(x * .93), 0.), .25);
  float g = mix(1., 1. / E, uDoppler);
  float sicak = clamp(1. + 2.6 * (n.y - .47) + 1.1 * (n.x - .47), .25, 2.);
  vec3 S = isima(max(T * uIsi * g, 200.)) * sicak * 1.1;
  float k = exp(-tau);
  renk += gec * (1. - k) * S;
  gec *= k;
}

// Yıldızlar: gerçek konum, parlaklık ve renkler. J: bir pikselin gökyüzünde kapladığı alan.
vec3 yildizlar(vec3 d, vec3 jx, vec3 jy, float buyutme) {
  vec3 m = abs(d);
  int e = m.x > m.y ? (m.x > m.z ? 0 : 2) : (m.y > m.z ? 1 : 2);
  float ana = d[e];
  int yuz = e * 2 + (ana < 0. ? 1 : 0);
  int e1 = (e + 1) % 3, e2 = (e + 2) % 3;
  vec2 g = (vec2(d[e1], d[e2]) / abs(ana) * .5 + .5) * 96.;
  float a = dot(jx, jx), b = dot(jx, jy), c = dot(jy, jy), det = a * c - b * b;
  vec3 s = vec3(0.);
  if (det < 1e-24) return s;
  ivec2 t0 = ivec2(floor(g - .5));
  for (int i = 0; i < 4; i++) {
    ivec2 h = t0 + ivec2(i & 1, i >> 1);
    if (min(h.x, h.y) < 0 || max(h.x, h.y) > 95) continue;
    vec4 y = texelFetch(uYildiz, ivec2(h.x, h.y + yuz * 96), 0);
    if (y.b == 0.) continue;
    vec2 uv = ((vec2(h) + y.rg) / 96. - .5) * 2.;
    vec3 v;
    v[e] = sign(ana); v[e1] = uv.x; v[e2] = uv.y;
    v = normalize(v) - d;
    // Yıldızın ekrandaki uzaklığı (piksel)
    vec2 q = vec2(dot(v, jx), dot(v, jy));
    vec2 p = vec2(c * q.x - b * q.y, a * q.y - b * q.x) / det;
    float isik = exp2((5. - (y.b * 10.2 - 2.)) * 1.15) * .55;
    float par = exp(-dot(p, p) * 1.1);
    // Çok parlak yıldızların çevresinde hafif hale
    par += .012 * exp(-dot(p, p) * .06);
    float bv = y.a * 2.4 - .4;
    vec3 rk = mix(vec3(.62, .76, 1.), vec3(1., .94, .86), smoothstep(-.3, .65, bv));
    rk = mix(rk, vec3(1., .62, .34), smoothstep(.6, 1.9, bv));
    s += rk * isik * par;
  }
  return s * min(buyutme, 12.);
}

void main() {
  vec2 px = gl_FragCoord.xy + uKayma;
  vec2 e = (px * 2. - uBoyut) / uBoyut.y * uAci;
  vec3 n = normalize(vec3(e, 1.));
  vec4 q = -uT0 + n.x * uT1 + n.y * uT2 + n.z * uT3;

  vec3 X = uKonum;
  float a2 = uA * uA, b = dot(X, X) - a2;
  float r2 = .5 * (b + sqrt(b * b + 4. * a2 * X.z * X.z)), r = sqrt(r2), R = r2 + a2;
  vec3 l = vec3((r * X.x + uA * X.y) / R, (r * X.y - uA * X.x) / R, X.z / r);
  float L = 2. * r * r2 / (r2 * r2 + a2 * X.z * X.z) * (q.w + dot(l, q.xyz));
  float pt = L - q.w;
  vec3 P = q.xyz + L * l;

  // Adımların başı pikselden piksele kayar; bantlanma yerine ince gren olur.
  float gren = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uKare * .61803399);
  float sinir = 60. * max(1., abs(pt)), piksel = 2. * uAci / uBoyut.y;
  vec3 renk = vec3(0.), dX, dP, yon = vec3(0.);
  float gec = 1., yol = 0.;
  bool kacti = false;

  for (int i = 0; i < uAdim; i++) {
    turev(X, P, pt, r, dX, dP);
    if (r > 260. && dot(dX, X) > 0.) { kacti = true; yon = normalize(dX); break; }
    if (dot(P, P) > sinir * sinir || !(r > .05) || (!uIcte && r < uUfuk * 1.012)) break;
    float hiz = length(dX);
    float h = r * (.045 + .13 * clamp((r - 6.) / 54., 0., 1.));
    // Diske yaklaşırken ve içindeyken kısa adım
    if (uDisk > 0.) {
      float RR = length(X.xy), zz = abs(X.z), HH = .02 * min(RR, uDis);
      if (RR < uDis * 1.3 && RR > uIc * .8) {
        float vz = abs(dX.z) / hiz;
        float bosluk = zz - 3. * HH;
        h = min(h, bosluk > 0. ? max(bosluk / max(vz, .12), .5 * HH) : max(.45 * HH / max(vz, .3), .03));
      }
    }
    if (i == 0) h *= gren;
    float dl = h / hiz;
    float rr; vec3 oX, oP;
    turev(X + dX * dl * .5, P + dP * dl * .5, pt, rr, oX, oP);
    if (uDisk > 0.) {
      vec3 Y = X + oX * dl * gren;
      if (abs(Y.z) < .16 * length(Y.xy)) disk(Y, P + oP * dl * gren, pt, dl, yol * piksel, renk, gec);
      if (gec < .004) break;
    }
    X += oX * dl;
    P += oP * dl;
    yol += h;
  }
  renk *= uParlak;

  // Gökyüzü. Türevler dal dışında alınır.
  vec3 d = uGok * yon;
  vec3 jx = dFdx(d), jy = dFdy(d);
  if (kacti && gec > .004) {
    float alan = length(cross(jx, jy));
    float buyutme = piksel * piksel / max(alan, 1e-12);
    float kay = 1. / max(abs(pt), .02);      // uzaktan gelen ışığın frekans oranı
    float guc = clamp(kay * sqrt(kay), 0., 6.);
    vec2 uv = vec2(.5 - atan(d.y, d.x) / (2. * PI), .5 - asin(clamp(d.z, -1., 1.)) / PI);
    float iz = max(length(jx), length(jy)) * 3840. / (2. * PI);
    vec3 s = textureLod(uSamanyolu, uv, clamp(log2(iz), 0., 9.)).rgb;
    s = pow(s, vec3(2.7)) * vec3(1.12, .94, .92);
    s = mix(vec3(dot(s, vec3(.2126, .7152, .0722))), s, .75) * .17;
    s += yildizlar(d, jx, jy, buyutme) * .9;
    // Frekans kaymasının rengi: maviye ya da kırmızıya doğru
    vec3 ton = pow(vec3(kay), vec3(-.55, 0., .75));
    renk += gec * s * guc * clamp(ton, .2, 3.);
  }
  o = vec4(min(renk, 60.), 1.);
}`;

// Kareleri üst üste biriktirir: kenarlar yumuşar, gren kaybolur
export const BIRIK = `${BAS}
uniform sampler2D uYeni, uEski;
uniform float uOran;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 y = texelFetch(uYeni, p, 0).rgb;
  if (any(isnan(y)) || any(isinf(y))) y = vec3(0.);
  o = vec4(uOran >= 1. ? y : mix(texelFetch(uEski, p, 0).rgb, y, uOran), 1.);
}`;

export const KUCULT = `${BAS}
uniform sampler2D uKaynak;
uniform vec2 uAdimB;
uniform bool uIlk;
out vec4 o;
vec3 al(vec2 u) {
  vec3 c = texture(uKaynak, u).rgb;
  return uIlk ? c / (1. + max(c.r, max(c.g, c.b)) * .15) : c;
}
void main() {
  vec2 u = gl_FragCoord.xy * uAdimB * 2., d = uAdimB;
  vec3 s = al(u) * .125;
  s += (al(u + d * vec2(-2, -2)) + al(u + d * vec2(2, -2)) + al(u + d * vec2(-2, 2)) + al(u + d * vec2(2, 2))) * .03125;
  s += (al(u + d * vec2(0, -2)) + al(u + d * vec2(0, 2)) + al(u + d * vec2(-2, 0)) + al(u + d * vec2(2, 0))) * .0625;
  s += (al(u + d * vec2(-1, -1)) + al(u + d * vec2(1, -1)) + al(u + d * vec2(-1, 1)) + al(u + d * vec2(1, 1))) * .125;
  o = vec4(s, 1.);
}`;

export const BUYUT = `${BAS}
uniform sampler2D uKaynak;
uniform vec2 uHedef, uAdimB;
uniform float uGuc;
out vec4 o;
void main() {
  vec2 u = gl_FragCoord.xy / uHedef, d = uAdimB;
  vec3 s = texture(uKaynak, u).rgb * 4.;
  s += (texture(uKaynak, u + d * vec2(-1, 0)).rgb + texture(uKaynak, u + d * vec2(1, 0)).rgb
      + texture(uKaynak, u + d * vec2(0, -1)).rgb + texture(uKaynak, u + d * vec2(0, 1)).rgb) * 2.;
  s += texture(uKaynak, u + d * vec2(-1, -1)).rgb + texture(uKaynak, u + d * vec2(1, -1)).rgb
     + texture(uKaynak, u + d * vec2(-1, 1)).rgb + texture(uKaynak, u + d * vec2(1, 1)).rgb;
  o = vec4(s / 16. * uGuc, 1.);
}`;

export const SON = `${BAS}
uniform sampler2D uSahne, uParilti;
uniform vec2 uHedef;
uniform float uPoz, uKarart, uKare;
out vec4 o;
// ACES film eğrisi (S. Hill uyarlaması)
vec3 film(vec3 c) {
  c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c;
  c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
  return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
}
void main() {
  vec2 u = gl_FragCoord.xy / uHedef;
  vec3 c = texture(uSahne, u).rgb * .9 + texture(uParilti, u).rgb * .055;
  vec2 k = (u - .5) * vec2(min(uHedef.x / uHedef.y, 1.4), 1.);
  c *= uPoz * (1. - .35 * smoothstep(.3, 1., length(k))) * uKarart;
  c = film(c);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
  float g = fract(sin(dot(gl_FragCoord.xy + uKare, vec2(12.9898, 78.233))) * 43758.5453);
  o = vec4(c + (g - .5) / 255. * 1.6, 1.);
}`;
