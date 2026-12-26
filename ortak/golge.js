// Ortak GLSL parçaları

export const BAS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
`;

export const KOSE = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`;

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

// Kareleri üst üste biriktirir: kenarlar yumuşar, gren kaybolur. Sahne ekrandan küçük
// çizilmişse her kare biraz kaydırıldığı için eksik pikseller zamanla dolar.
export const BIRIK = `${BAS}
uniform sampler2D uYeni, uEski;
uniform vec2 uHedef, uKayma;    // çıkış boyutu; örneklerin piksel ortasından kayması
uniform float uOran, uHareket;  // uHareket 1: eski kare kullanılamıyor
out vec4 o;
void main() {
  vec2 b = vec2(textureSize(uYeni, 0)), s = uHedef / b;
  vec2 x = gl_FragCoord.xy / s - uKayma, i = floor(x), f = (x - i - .5) * s;
  float w = exp(-dot(f, f) * 1.4);
  vec4 y = mix(texelFetch(uYeni, clamp(ivec2(i), ivec2(0), ivec2(b) - 1), 0), texture(uYeni, x / b), uHareket);
  if (any(isnan(y)) || any(isinf(y))) y = vec4(0.);
  o = uOran >= 1. ? y : mix(texelFetch(uEski, ivec2(gl_FragCoord.xy), 0), y, uOran * mix(w, 1., uHareket));
}`;

export const KOPYA = `${BAS}
uniform sampler2D uKaynak;
out vec4 o;
void main() { o = texelFetch(uKaynak, ivec2(gl_FragCoord.xy), 0); }`;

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
