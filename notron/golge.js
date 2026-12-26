// Işık izleme fizik.js ile aynı denklemi kullanır. Uzunluklar kilometre.
import { BAS } from "../ortak/golge.js";
import { GOK } from "../kara-delik/golge.js";

export const SAHNE = `${BAS}
uniform vec2 uBoyut, uKayma;
uniform float uAci, uR, uRs, uSilindir;
uniform vec3 uKonum;
uniform mat3 uKam;       // sütunlar: sağ, yukarı, ileri
uniform mat3 uManyetik;  // sütunlar: iki yan eksen ve manyetik eksen
uniform mat3 uGok;
uniform float uKare, uZaman, uAlan, uDemet;
uniform int uAdim;
uniform sampler3D uGurultu;
uniform sampler2D uSamanyolu, uYildiz;
out vec4 o;
const float PI = 3.14159265, UZAK = 420.;
${GOK}

// Uzaktaki alan dönüşe geç uyar: bilgi ışık hızıyla yayılır
vec3 govdeye(vec3 X, float r) {
  float a = (r - uR) / uSilindir, c = cos(a), s = sin(a);
  return vec3(c * X.x - s * X.y, s * X.x + c * X.y, X.z) * uManyetik;
}

// Manyetik alan çizgileri boyunca parlayan plazma ve kutuplardan çıkan demetler
vec3 plazma(vec3 X, float r, vec3 V) {
  vec3 q = govdeye(X, r) / r;
  float s2 = max(1. - q.z * q.z, 1e-4), L = r / s2;   // çift kutuplu alanda bir çizgi boyunca L sabittir
  vec3 c = vec3(0.);
  float az = atan(q.y, q.x) / (2. * PI);
  if (uAlan > 0. && L < 230.) {
    float l = log(L / uR);
    // Her tel sabit açı ve sabit L boyunca uzar; gürültünün sırtları telleri verir
    float a = textureLod(uGurultu, vec3(az * 2., l * .3, uZaman * .004), 0.).r - .47;
    float b = textureLod(uGurultu, vec3(az * 5. + .3, l * .55 + .5, uZaman * .007), 0.).g - .47;
    float t = textureLod(uGurultu, vec3(az * 7. + .6, l * 1.3, uZaman * .01), 0.).b;
    float s1 = clamp(1. - abs(a + b * .25) * 15., 0., 1.), s3 = clamp(1. - abs(b + a * .3) * 13., 0., 1.);
    float ip = s1 * s1 * s1 * 1.3 + s3 * s3 * s3 * s3 * .9;
    ip *= .08 + 1.6 * smoothstep(.42, .64, t);
    float g = exp(-l * 1.5) * smoothstep(200., 60., L) * pow(uR / r, .8) * smoothstep(1., 1.5, L / uR);
    vec3 rk = mix(vec3(.16, .36, 1.), vec3(.8, .34, 1.), smoothstep(.15, .9, uR / r));
    c += rk * ip * g * .27 * uAlan * smoothstep(14., 70., length(uKonum) - r * .3);
  }
  if (uDemet > 0.) {
    float aci = sqrt(s2), yon = sign(q.z);
    float w = .075 + .03 * smoothstep(uR, 200., r);
    float d = (exp(-aci * aci / (w * w)) + 1.6 * exp(-aci * aci / (w * w * .12))) * step(0., q.z * yon);
    float n = textureLod(uGurultu, vec3(az * 2., log(r) * .8 - uZaman * .12, .2), 0.).r;
    // Işık demet boyunca ileri gider: göze doğru dönünce parlar
    float goz = max(dot(-normalize(V), uManyetik[2] * yon), 0.);
    float p = .4 + 5. * pow(goz, 24.);
    c += vec3(.36, .66, 1.) * d * (.45 + 1.1 * n) * pow(uR / r, .8) * exp(-r / 230.) * .42 * p * uDemet;
  }
  return c;
}

vec3 yuzey(vec3 X, vec3 V) {
  vec3 n = X / uR, q = n * uManyetik;
  float mu = max(-dot(n, V), 0.), m2 = q.z * q.z;
  // Isı alan çizgileri boyunca taşınır: kutuplar sıcak, manyetik ekvator soğuk (Greenstein, Hartke 1983)
  float T4 = .08 + .92 * 4. * m2 / (1. + 3. * m2);
  float a = textureLod(uGurultu, q * .5 + .3, 0.).r - .47, b = textureLod(uGurultu, q * 1.3, 0.).g - .47, c = textureLod(uGurultu, q * 3.7, 0.).b - .47;
  float d = clamp(1. + 1.6 * a + 1.8 * b + 1.5 * c, .15, 2.2);
  float dam = pow(clamp(1. - abs(b + a * .5 + c * .3) * 11., 0., 1.), 3.);
  float s = clamp(T4 * T4 * d, 0., 1.6);
  vec3 r = mix(vec3(.03, .07, .5), vec3(.12, .36, 1.), smoothstep(.0, .5, s));
  r = mix(r, vec3(.55, .78, 1.), smoothstep(.5, 1.4, s)) * (.16 + 1.5 * s);
  r += vec3(.2, .48, 1.) * dam * (.16 + 1. * T4);
  // Kutup başlığı: demetin çıktığı, geri düşen parçacıkların ısıttığı yer
  float bas = smoothstep(.965, .993, abs(q.z) + b * .02);
  r += vec3(.85, .92, 1.) * bas * 6.;
  return r * (.3 + .7 * mu);
}

void main() {
  vec2 e = ((gl_FragCoord.xy + uKayma) * 2. - uBoyut) / uBoyut.y * uAci;
  vec3 V = normalize(uKam * vec3(e, 1.)), X = uKonum;
  float r = length(X), piksel = 2. * uAci / uBoyut.y;
  // Duran gözlemcinin gördüğü yönden koordinat yönüne
  vec3 n = X / r;
  float vr = dot(V, n);
  V = normalize(V - n * vr + n * vr * sqrt(1. - uRs / r));
  float gren = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uKare * .61803399);
  vec3 hv = cross(X, V);
  float h2 = dot(hv, hv);
  vec3 renk = vec3(0.), yon = V;
  bool carpti = false;

  // Uzaktaysa ilk yolu tek adımda al
  if (r > UZAK) {
    float b = dot(X, V), c = b * b - r * r + UZAK * UZAK;
    if (c > 0. && b < 0.) X += V * (-b - sqrt(c)); else X = vec3(UZAK * 2.);
  }
  for (int i = 0; i < uAdim; i++) {
    r = length(X);
    if (r > UZAK + 1. && dot(X, V) > 0.) break;
    float hiz = length(V);
    float ds = clamp((r - uR) * .11, .28, 12.) + max(r - 60., 0.) * .03;
    if (i == 0) ds *= .2 + .8 * gren;
    float dt = ds / hiz;
    vec3 A = -1.5 * uRs * h2 * X / pow(r, 5.);
    vec3 Xo = X + V * dt * .5, Vo = V + A * dt * .5;
    float ro = length(Xo);
    vec3 Ao = -1.5 * uRs * h2 * Xo / pow(ro, 5.);
    vec3 Y = X + Vo * dt;
    if (dot(Y, Y) < uR * uR) {
      vec3 u = normalize(Vo);
      float b = dot(X, u), c = b * b - dot(X, X) + uR * uR;
      vec3 S = X + u * (-b - sqrt(max(c, 0.)));
      renk += yuzey(normalize(S) * uR, u);
      carpti = true;
      break;
    }
    vec3 Z = mix(X, Y, gren);
    float rz = length(Z);
    renk += plazma(Z, rz, Vo) * ds;
    X = Y; V += Ao * dt;
  }
  yon = normalize(V);

  vec3 d = uGok * yon, jx = dFdx(d), jy = dFdy(d);
  if (!carpti) {
    float buyutme = piksel * piksel / max(length(cross(jx, jy)), 1e-12);
    vec3 s = gokyuzu(d, jx, jy, buyutme) * .4;
    // Yengeç Bulutsusu'nun içinden görünüş: mavi sis, kırmızı ve yeşil lifler (temsilî)
    float a = textureLod(uGurultu, d * .32 + .1, 0.).r, b = textureLod(uGurultu, d * .8 + .4, 0.).g, c = textureLod(uGurultu, d * 2.1, 0.).b;
    float lif = pow(clamp(1. - abs(b - .47 + (a - .47) * .7 + (c - .47) * .35) * 11., 0., 1.), 3.) * smoothstep(.4, .6, a + (c - .47) * .3);
    s += mix(vec3(.5, .1, .05), vec3(.1, .34, .24), smoothstep(.42, .56, c)) * lif * .16;
    s += vec3(.006, .012, .03) * smoothstep(.35, .7, a);
    renk += s;
  }
  o = vec4(min(renk, 40.), 1.);
}`;
