// Üç boyutlu görünümün WebGL2 sahnesi: ışıklı arazi, kesilmiş kaya blok ve küre depremler.
// Birim km'dir; x doğuya, y güneye, z yukarı. Kamera derinlik.js'ten gelir ve oradaki at() ile aynı izdüşümü kullanır.
import { golgele } from "./arazi.js";

const ORTAK = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec4 uDon;      // sin, cos (dönme), sin, cos (eğim)
uniform vec4 uKam;      // ekran merkezi x, y (px), ölçek (px/km), odak uzaklığı F (px)
uniform vec3 uEkran;    // en, boy (px), ortalanan yükseklik z0
vec4 izdusum(vec3 p) {
    float dy = p.x * uDon.x + p.y * uDon.y;
    float z = p.z - uEkran.z;
    float w = 1. - (dy * uDon.z + z * uDon.w) * uKam.z / uKam.w;
    vec2 e = vec2((p.x * uDon.y - p.y * uDon.x), dy * uDon.w - z * uDon.z) * uKam.z;
    return vec4((uKam.x * w + e.x) * 2. / uEkran.x - w, w - (uKam.y * w + e.y) * 2. / uEkran.y, 1.002 * w - .1, w);
}
`;
const GURULTU = `
float kar(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gur(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(kar(i), kar(i + vec2(1, 0)), f.x), mix(kar(i + vec2(0, 1)), kar(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * gur(p); p = p * 2.03 + 17.; a *= .5; } return s / .9375; }
`;
const DALGA = `
uniform vec4 uOdak;     // odağın yeri ve dalganın yarıçapı (km); yarıçap 0 ise dalga yok
uniform float uSon;     // dalganın sönme uzaklığı
float dalga(vec3 p) {
    float d = distance(p, uOdak.xyz);
    float k = uSon * .035;
    float iz = exp(-pow((d - uOdak.w) / k, 2.)) + .45 * exp(-pow((d - uOdak.w * .58) / k, 2.));
    return uOdak.w > 0. ? iz * (1. - smoothstep(.5, 1., uOdak.w / uSon)) : 0.;
}
`;
const ARAZI_V = `${ORTAK}
in vec2 aP;
uniform vec4 uAlan;     // batı, kuzey, doğu, güney (km)
uniform vec4 uDoku;     // km'den dokuya: kat, öteleme
uniform vec3 uYer;      // yükseklik katı, sıfır alınan yükseklik (km), yüzeyin kaldırıldığı yer
uniform sampler2D uYuk;
out vec2 vP;
void main() {
    vP = mix(uAlan.xy, uAlan.zw, aP);
    float h = max(0., texture(uYuk, vP * uDoku.xy + uDoku.zw).r);
    gl_Position = izdusum(vec3(vP, (h - uYer.y) * uYer.x + uYer.z));
}`;
const ARAZI_F = `${ORTAK}${GURULTU}${DALGA}
in vec2 vP;
uniform vec4 uAlan, uDoku;
uniform vec3 uYer;
uniform vec4 uKonum;    // odağın boylamı, enlemi, 1 km'nin derecesi (boylam), ortada boş bırakılan yarı en
uniform vec3 uGor;      // sis, gece, blokta mı
uniform vec4 uSis;      // renk, sisin tam kapladığı uzaklık (km)
uniform sampler2D uYuk, uCizgi, uGoruntu;
uniform float uTexel;   // dokudaki bir örneğin boyu (km)
uniform float uAcik;    // bloğun yarı eni (km)
uniform float uIc;      // iç katmanın kenarı silinmez: büyük değer
out vec4 oR;
void main() {
    bool blokta = uGor.z > .5;
    float uzak = max(abs(vP.x), abs(vP.y));
    if (uzak < uKonum.w) discard;
    vec2 uv = vP * uDoku.xy + uDoku.zw;
    vec2 yi = texture(uYuk, uv).rg; // yükseklik, gölge
    float h = yi.r;
    vec2 t = 1. / vec2(textureSize(uYuk, 0));
    vec2 g = vec2(texture(uYuk, uv + vec2(t.x, 0)).r - texture(uYuk, uv - vec2(t.x, 0)).r,
                  texture(uYuk, uv + vec2(0, t.y)).r - texture(uYuk, uv - vec2(0, t.y)).r) / (2. * uTexel);
    vec2 yuz = (vP - uAlan.xy) / (uAlan.zw - uAlan.xy);
    vec4 cizgi = texture(uCizgi, yuz);
    vec2 yer = vP + uKonum.xy * 97.;
    vec3 r = texture(uGoruntu, yuz).rgb;
    // Görüntünün çözünürlüğünü aşan yakınlıkta zemin pürüzü
    r *= .93 + .14 * fbm(yer * 2.6);
    vec3 nor = normalize(vec3(-g * uYer.x, 1.));
    // Işık güneyden gelir: uydu görüntüsündeki gölgeler de öyledir
    vec3 isik = normalize(vec3(.5, .5, .85));
    bool su = h <= 0.;
    if (su) nor = normalize(vec3((vec2(gur(yer * 2.3), gur(yer * 2.3 + 40.)) - .5) * .1, 1.));
    r *= (.5 + .74 * max(0., dot(nor, isik))) * mix(vec3(.86, .93, 1.08), vec3(1.05, 1.02, .97), yi.g) * yi.g;
    if (su) r += .1 * pow(max(0., dot(nor, normalize(isik + vec3(0, .55, .7)))), 40.);
    r = mix(r, vec3(1.), cizgi.r * (blokta ? .75 : .5));
    r = mix(r, vec3(.02), cizgi.b * .92);
    if (blokta) r += dalga(vec3(vP, 0.)) * vec3(1., .82, .5) * .85;
    // Kesitin çevresi gölgede kalır, göz bloğa gider.
    if (!blokta) r *= mix(1., .5 + .5 * smoothstep(0., 1.6 * uAcik, uzak - uAcik), uGor.x);
    r *= mix(vec3(1.), vec3(.56, .62, .7), uGor.y);
    r = mix(r, uSis.rgb, blokta ? 0. : smoothstep(.4, 1., length(vP) / uSis.w) * uGor.x);
    // Verinin bittiği kenar arka plana karışır
    vec4 k = vec4(vP - uAlan.xy, uAlan.zw - vP);
    float s = blokta ? 1. : smoothstep(0., 60., min(min(k.x, k.y), min(k.z, k.w)) + uIc);
    oR = vec4(r * s, s);
}`;
const KAYA_V = `${ORTAK}
in vec2 aP;             // x: kenar boyunca 0-1, y: 0 alt, 1 üst
uniform vec4 uKenar;    // kenarın iki ucu (km)
uniform vec4 uZ;        // üst, alt, üst araziyi izlesin mi, dalga için indirilecek yükseklik
uniform vec4 uDoku;
uniform vec3 uYer;
uniform sampler2D uYuk;
out vec3 vP;
out float vD;
void main() {
    // Zemin de aynı ızgarayla çizilir: uKenar'ın köşegeni, uZ.z = -1
    vec2 k = uZ.z < -.5 ? mix(uKenar.xy, uKenar.zw, aP) : mix(uKenar.xy, uKenar.zw, aP.x);
    float ust = uZ.x;
    if (uZ.z > .5) ust += (max(0., texture(uYuk, k * uDoku.xy + uDoku.zw).r) - uYer.y) * uYer.x;
    float z = uZ.z < -.5 ? uZ.y : mix(uZ.y, ust, aP.y);
    vD = ust - z;
    vP = vec3(k, z);
    gl_Position = izdusum(vP);
}`;
const KAYA_F = `${ORTAK}${GURULTU}${DALGA}
in vec3 vP;
in float vD;
uniform vec4 uKenar, uZ;
uniform vec4 uKaya;     // bloğun boyu D (km, çizimde), eni, derinlik çizgisi aralığı, ışık
uniform vec2 uDer;      // derinliğin büyütülme katı; 1: duvarın tamamı yüzey birimi (kapağın kenarı)
uniform sampler2D uJeo; // yüzey birimleri: renk, kayaç grubu / 8
uniform sampler2D uKabuk; // tortul, üst, orta ve alt kabuğun tabanı (km)
uniform float uGece;
out vec4 oR;
float tane(vec2 q, float a) { return gur(q * a) * .6 + kar(floor(q * a * 2.)) * .4; }
// Kesitin dokusu kayaç türüne göredir: tortulda ve karbonatta tabaka, volkanikte lav akıntısı, granitte tane, metamorfikte kıvrım
vec3 yuzeyKaya(vec3 r, float tur, vec2 q) {
    float dal = (fbm(vec2(q.x * .12, 4.)) - .5) * 2.6;
    if (tur < 3.5 || tur > 7.5) {
        float s = (q.y + dal) * (tur > 2.5 && tur < 3.5 ? 2.2 : 3.4);
        float n = kar(vec2(floor(s), 5.));
        r *= .84 + .28 * n;
        r *= .8 + .2 * smoothstep(0., .1, fract(s)) * smoothstep(1., .92, fract(s));
        if (tur > 2.5 && tur < 3.5) r *= .9 + .1 * smoothstep(0., .06, abs(fract(q.x * .7 + n * 3.) - .5));
    } else if (tur < 4.5) r *= .72 + .5 * fbm(vec2(q.x * .5, (q.y + dal) * 2.6));
    else if (tur < 6.5) r *= .78 + .42 * tane(q, 5.);
    else r *= .74 + .5 * smoothstep(.3, .7, fract((q.y + dal * 1.6 + fbm(q * .4) * 2.5) * 1.6));
    return r;
}
void main() {
    vec2 b = vP.xy / uKaya.y * 40.;
    float boy = b.x + b.y * 1.13;
    float zemin = uZ.z < -.5 ? 1. : 0.;
    vec2 q = zemin > .5 ? b : vec2(boy, vD / uKaya.y * 40.);
    float D = uKaya.x;
    vec2 yer = (vP.xy + uKaya.y * .5) / uKaya.y;
    vec4 jeo = texture(uJeo, yer);
    vec4 taban = texture(uKabuk, (yer * 31. + .5) / 32.);
    float km = vD / uDer.x;
    float ince = (fbm(vec2(boy * .35, 2.)) - .5) * .012 * D / uDer.x; // sınırlar cetvelle çizilmiş gibi durmasın
    // Yüzey birimi en az ince bir şerit kadar görünür; altı kabuk modelinin tortul kalınlığıdır.
    float tortul = max(taban.x, .045 * D / uDer.x);
    float d = km + ince;
    vec3 r;
    if (uDer.y > .5 || d < tortul) r = yuzeyKaya(jeo.rgb, jeo.a * 8., vec2(boy, vD / uKaya.y * 40.));
    else if (d < taban.y) r = vec3(.60, .49, .43) * (.84 + .3 * tane(q, 3.4));
    else if (d < taban.z) r = vec3(.43, .41, .44) * (.76 + .46 * fbm(vec2(q.x * .5 + q.y * .3, q.y * 3.)));
    else if (d < taban.w) r = vec3(.26, .27, .32) * (.78 + .44 * fbm(q * 2.2));
    else r = vec3(.36, .43, .22) * (.76 + .46 * fbm(q * 1.4));
    if (uDer.y < .5) {
        float e = fwidth(km) * 1.2 + 1e-4;
        vec4 u = abs(vec4(tortul, taban.yzw) - d);
        r *= .55 + .45 * smoothstep(e, 2.2 * e, min(min(u.x, u.y), min(u.z, u.w)));
    }
    float catlak = abs(fbm(q * vec2(.5, .32) + 30.) - .5);
    r *= .84 + .16 * smoothstep(0., .014, catlak);
    r = mix(vec3(.24, .17, .11), r, smoothstep(.0, .012, vD / uKaya.y + zemin));
    // Derine ve köşelere indikçe ışık azalır, odağın çevresi aydınlanır.
    vec2 ke = uKaya.y * .5 - abs(vP.xy);
    float kose = zemin > .5 ? min(ke.x, ke.y) : min(max(ke.x, ke.y), D - vD);
    r *= mix(1.18, .62, smoothstep(0., 1., vD / D)) * uKaya.w;
    if (uDer.y < .5) r *= .6 + .4 * smoothstep(0., .16 * uKaya.y, kose);
    if (uKaya.w > .75 && uDer.y < .5) {
        float uz = distance(vec3(vP.xy, vP.z - uZ.w), uOdak.xyz) / uKaya.y;
        r *= 1. + vec3(1.5, .95, .5) * exp(-uz * uz * 16.);
    }
    if (uKaya.z > 0. && zemin < .5) {
        float c = abs(fract(vD / uKaya.z - .5) - .5) * uKaya.z / fwidth(vD);
        r = mix(r, vec3(.95, .93, .86), .4 * (1. - smoothstep(.4, 1.4, c)) * step(uKaya.z * .5, vD));
    }
    r += dalga(vec3(vP.xy, vP.z - uZ.w)) * vec3(1., .7, .35) * .6;
    r *= mix(vec3(1.), vec3(.66, .7, .76), uGece);
    oR = vec4(r, 1.);
}`;
const KURE_V = `${ORTAK}
in vec2 aP;
in vec4 aYer;           // x, y, z (km), yarıçap (px)
in vec4 aRenk;          // renk, 1: seçili
out vec2 vK;
out vec4 vR;
out float vY;
void main() {
    float pay = aRenk.a > .5 ? 4.5 : 1.15;
    vec4 c = izdusum(aYer.xyz);
    // Derinliği kürenin önünden alınır, yoksa tabana yakın kürelerin alt yarısı kesilir.
    c.z = (1.002 - .1 / max(.05, c.w - 2. * aYer.w / uKam.w)) * c.w;
    vK = aP * pay;
    vR = aRenk;
    vY = aYer.w / c.w;
    gl_Position = c + vec4(aP * vec2(1, -1) * pay * aYer.w * 2. / uEkran.xy, 0., 0.);
}`;
const KURE_F = `${ORTAK}
in vec2 vK;
in vec4 vR;
in float vY;
out vec4 oR;
void main() {
    float u = length(vK);
    float k = 1. - smoothstep(1. - 1.4 / max(vY, 1.5), 1., u);
    vec3 n = vec3(vK, sqrt(max(0., 1. - u * u)));
    vec3 isik = normalize(vec3(-.45, -.6, .66));
    float d = max(0., dot(n, isik));
    vec3 r = mix(vR.rgb, vec3(1.), .1) * (.42 + .85 * d) + pow(max(0., dot(n, normalize(isik + vec3(0, 0, 1)))), 48.) * .55;
    r += mix(vR.rgb, vec3(1.), .4) * .5 * pow(1. - n.z, 2.);
    vec4 o = vec4(r, 1.) * k;
    if (vR.a > .5) {
        // Açık renkli küre patlamasın, biçimi seçilsin
        float parlak = 1. - .8 * smoothstep(.7, 1., min(vR.r, min(vR.g, vR.b)));
        o.rgb = o.rgb * mix(.82, 1., parlak) + vR.rgb * k * .35 * parlak;
        float hale = exp(-max(0., u - 1.) * 1.5) * smoothstep(4.5, 2.5, u) * .5;
        o += vec4(mix(vR.rgb, vec3(1., .85, .6), .35), .55) * hale * (1. - k);
    } else if (k < .5) discard;
    oR = o;
}`;

// #rrggbb'den 0-1 arası üçlüye
export const renge = (h) => {
    const m = h.replace("#", "");
    const u = m.length === 3 ? [...m].map((x) => x + x).join("") : m;
    return [0, 2, 4].map((i) => parseInt(u.slice(i, i + 2), 16) / 255);
};

export class Sahne {
    // dar: telefon; ızgara seyrelir
    constructor(tuval, dar) {
        this.tuval = tuval;
        this.incelik = 1; // çözünürlük çarpanı; yavaş ekran kartında düşer
        const gl = tuval.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
        if (!gl) return;
        this.gl = gl;
        const derle = (v, f, adlar) => {
            const p = gl.createProgram();
            for (const [tur, kod] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
                const s = gl.createShader(tur);
                gl.shaderSource(s, kod);
                gl.compileShader(s);
                gl.attachShader(p, s);
            }
            adlar.forEach((a, i) => gl.bindAttribLocation(p, i, a));
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(p));
            const u = {};
            for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
                const ad = gl.getActiveUniform(p, i).name;
                u[ad] = gl.getUniformLocation(p, ad);
            }
            return { p, u };
        };
        this.arazi = derle(ARAZI_V, ARAZI_F, ["aP"]);
        this.kaya = derle(KAYA_V, KAYA_F, ["aP"]);
        this.kureP = derle(KURE_V, KURE_F, ["aP", "aYer", "aRenk"]);
        this.izgara = this.izgaraYap(dar ? 256 : 420, dar ? 256 : 420);
        this.serit = this.izgaraYap(256, 1);
        this.kureler = gl.createVertexArray();
        this.kureTampon = gl.createBuffer();
        gl.bindVertexArray(this.kureler);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.kureTampon);
        for (const [i, o] of [[1, 0], [2, 16]]) {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o);
            gl.vertexAttribDivisor(i, 1);
        }
        gl.bindVertexArray(null);
        this.doku = {};
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthFunc(gl.LEQUAL);
    }

    // Canlandırma sırasında her karede çağrılır. Kareler art arda geç kalırsa çözünürlük düşer.
    hizOlc(t) {
        const ara = t - (this.sonKare || 0);
        this.sonKare = t;
        if (ara > 1000) return;
        this.gec = ara > 42 ? (this.gec || 0) + 1 : 0;
        if (this.gec < 5) return;
        this.gec = 0;
        this.incelik = Math.max(0.5, this.incelik * 0.75);
    }

    izgaraYap(n, m) {
        const { gl } = this;
        const v = new Float32Array((n + 1) * (m + 1) * 2);
        for (let j = 0, k = 0; j <= m; j++) for (let i = 0; i <= n; i++) { v[k++] = i / n; v[k++] = j / m; }
        const s = new Uint32Array(n * m * 6);
        for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++) {
            const a = j * (n + 1) + i;
            for (const x of [a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1]) s[k++] = x;
        }
        const d = gl.createVertexArray();
        gl.bindVertexArray(d);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s, gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        return { d, n: s.length };
    }

    dokuYukle(ad, yukle, suzgec) {
        const { gl } = this;
        this.doku[ad] ||= gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.doku[ad]);
        yukle(gl);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, suzgec);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    // ad: "blok", "cevre" ya da "genis". a: arazi.js'in alanı, goruntu: uydu görüntüsü, cizgi: sınır (kırmızı), fay (mavi) çizili tuval
    // alan: [batı, kuzey, doğu, güney], odaktan km
    alanYukle(ad, a, goruntu, cizgi, odak, birim, alan) {
        this.dokuYukle(ad, (gl) => {
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, a.w, a.h, 0, gl.RG, gl.FLOAT, golgele(a, a.adim / birim));
        }, this.gl.LINEAR);
        this.resimYukle(`${ad}Goruntu`, goruntu);
        this.cizgiYukle(ad, cizgi);
        const boy = a.adim / birim;
        this[ad] = {
            alan,
            doku: [1 / (boy * a.w), 1 / (boy * a.h), (odak.x - a.x0) / a.adim / a.w, (odak.y - a.y0) / a.adim / a.h],
            texel: boy
        };
    }

    // jeo: { n, renk (n x n RGBA), kn, taban (kn x kn x 4 km) }; bloğun karesini kaplar
    jeolojiYukle(jeo) {
        const { gl } = this;
        this.dokuYukle("jeo", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, jeo.n, jeo.n, 0, gl.RGBA, gl.UNSIGNED_BYTE, jeo.renk), gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        this.dokuYukle("kabuk", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, jeo.kn, jeo.kn, 0, gl.RGBA, gl.FLOAT, jeo.taban), gl.LINEAR);
    }

    cizgiYukle(ad, cizgi) {
        this.resimYukle(`${ad}Cizgi`, cizgi);
    }

    resimYukle(ad, tuval) {
        this.dokuYukle(ad, (gl) => {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, tuval);
            gl.generateMipmap(gl.TEXTURE_2D);
        }, this.gl.LINEAR_MIPMAP_LINEAR);
    }

    // K: derinlik.js kamerası (km). g: { yari, icYari (yakın çevre), D, zBlok, zUst, kalin, enAlcak (odağın altında kalan arazi), cukur, derKat (derinlik), kat (yükseklik), h0, cizgi, sis, ufuk, gece, konum, odak, dalga, kureler, secili (son küre seçilen deprem mi), arka }
    ciz(K, g) {
        const { gl, tuval } = this;
        const dpr = Math.min(devicePixelRatio || 1, 2) * this.incelik;
        const [w, h] = [Math.round(K.w * dpr), Math.round(K.h * dpr)];
        if (tuval.width !== w || tuval.height !== h) Object.assign(tuval, { width: w, height: h });
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        const kur = ({ p, u }) => {
            gl.useProgram(p);
            gl.uniform4f(u.uDon, K.sa, K.ca, K.se, K.ce);
            gl.uniform4f(u.uKam, K.cx, K.cy, K.s, K.F);
            gl.uniform3f(u.uEkran, K.w, K.h, K.z0);
            if (u.uOdak) {
                gl.uniform4f(u.uOdak, g.odak[0], g.odak[1], g.odak[2], g.dalga);
                gl.uniform1f(u.uSon, g.yari * 2.6);
            }
            return u;
        };
        const doku = (no, ad, yer) => {
            gl.activeTexture(gl.TEXTURE0 + no);
            gl.bindTexture(gl.TEXTURE_2D, this.doku[ad]);
            gl.uniform1i(yer, no);
        };
        const yuzey = (ad, z, bos) => {
            const u = kur(this.arazi);
            const a = this[ad];
            doku(0, ad, u.uYuk);
            doku(1, `${ad}Cizgi`, u.uCizgi);
            doku(2, `${ad}Goruntu`, u.uGoruntu);
            gl.uniform4fv(u.uAlan, a.alan);
            gl.uniform4fv(u.uDoku, a.doku);
            gl.uniform1f(u.uTexel, a.texel);
            gl.uniform1f(u.uAcik, g.yari);
            gl.uniform1f(u.uIc, ad === "cevre" ? 1e4 : 0);
            gl.uniform3f(u.uYer, g.kat, g.h0, z);
            gl.uniform4f(u.uKonum, g.konum[0], g.konum[1], g.konum[2], bos);
            gl.uniform3f(u.uGor, K.e, g.gece, ad === "blok" ? 1 : 0);
            gl.uniform4f(u.uSis, ...g.sis, g.ufuk);
            gl.bindVertexArray(this.izgara.d);
            gl.drawElements(gl.TRIANGLES, this.izgara.n, gl.UNSIGNED_INT, 0);
        };
        const { yari: r } = g;
        const kose = [[-r, -r], [r, -r], [r, r], [-r, r]];
        const duvar = (l, ust, alt, izle, indir, cizgi, isik, kapak = 0) => {
            const u = kur(this.kaya);
            doku(0, "blok", u.uYuk);
            doku(1, "jeo", u.uJeo);
            doku(2, "kabuk", u.uKabuk);
            gl.uniform2f(u.uDer, g.derKat, kapak);
            gl.uniform4fv(u.uDoku, this.blok.doku);
            gl.uniform3f(u.uYer, g.kat, g.h0, 0);
            gl.uniform4f(u.uZ, ust, alt, izle, indir);
            gl.uniform1f(u.uGece, g.gece);
            gl.bindVertexArray(this.serit.d);
            for (const i of l) {
                gl.uniform4f(u.uKaya, g.D, 2 * r, cizgi, isik * (i % 2 ? 1 : 0.8));
                gl.uniform4f(u.uKenar, ...kose[i], ...kose[(i + 1) % 4]);
                gl.drawElements(gl.TRIANGLES, this.serit.n, gl.UNSIGNED_INT, 0);
            }
        };
        const zemin = (ust, alt, indir, isik) => {
            const u = kur(this.kaya);
            doku(1, "jeo", u.uJeo);
            doku(2, "kabuk", u.uKabuk);
            gl.uniform2f(u.uDer, g.derKat, 0);
            gl.uniform4f(u.uZ, ust, alt, -1, indir);
            gl.uniform4f(u.uKaya, g.D, 2 * r, 0, isik);
            gl.uniform1f(u.uGece, g.gece);
            gl.uniform4f(u.uKenar, -r, -r, r, r);
            gl.bindVertexArray(this.serit.d);
            gl.drawElements(gl.TRIANGLES, this.serit.n, gl.UNSIGNED_INT, 0);
        };
        const on = [0, 1, 2, 3].filter((i) => !g.arka.includes(i));

        yuzey("genis", 0, g.icYari * 0.985); // katmanlar azıcık biner, arada çizgi kalmaz
        yuzey("cevre", 0, r);
        if (K.k > 0.001) {
            // Bloğun çıktığı çukur
            const dip = -(g.enAlcak + g.cukur * K.k);
            duvar(g.arka, 0, dip, 1, 0, 0, 0.55);
            zemin(0, dip, 0, 0.3);
            // Bloğun arka yüzleri ve tabanı; ön yüzleri açıktır
            duvar(g.arka, g.zBlok, g.zBlok - g.D, 0, g.zBlok, g.cizgi, 1);
            zemin(g.zBlok, g.zBlok - g.D, g.zBlok, 0.95);
        }
        this.kureleriCiz(g.kureler, kur);
        if (K.k > 0.001) duvar(on, g.zUst, g.zUst - g.kalin * K.k, 1, g.zUst, 0, 1.05, 1);
        yuzey("blok", g.zUst, 0);
        // Seçilen deprem kapağın ya da başka bir depremin arkasında kalmaz.
        gl.disable(gl.DEPTH_TEST);
        this.kureleriCiz(g.kureler.subarray(g.kureler.length - (g.secili ? 8 : 0)), kur);
        gl.bindVertexArray(null);
    }

    // kureler: Float32Array, küre başına x, y, z, yarıçap, renk, seçili
    kureleriCiz(l, kur) {
        const { gl } = this;
        if (!l.length) return;
        kur(this.kureP);
        gl.bindVertexArray(this.kureler);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.kureTampon);
        gl.bufferData(gl.ARRAY_BUFFER, l, gl.DYNAMIC_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.length / 8);
    }
}
