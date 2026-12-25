// WebGL2 ile çizim: Dünya, atmosfer, cisimler ve seçili yörünge. Kütüphane yok.
// Eksenler TEME: z kuzey kutbu, birim Dünya yarıçapı. Kamera Dünya ile birlikte döner.
import { golgede, gunes } from "./gok.js";
import { Modeller, program } from "./model.js";
import { RAD, YARICAP, yildizZamani } from "./yorunge.js";

const { sin, cos, tan } = Math;
const MU = 398600.8 / YARICAP ** 3;
const ACI = 40 * RAD;

const kure = {
    v: `in vec2 a;uniform mat4 u;uniform float gst,r;out vec3 n;out vec2 k;
void main(){float b=a.x*6.28318530718,e=(a.y-.5)*3.14159265359;n=vec3(cos(e)*cos(b),cos(e)*sin(b),sin(e));
k=vec2(a.x+.5,1.-a.y);float s=sin(gst),c=cos(gst);n=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z);gl_Position=u*vec4(n*r,1.);}`,
    f: `in vec3 n;in vec2 k;uniform sampler2D gunduz,gece;uniform vec3 gunes,goz;uniform float binek,belirgin;uniform vec4 kesit;out vec4 c;
void main(){vec2 k=k*kesit.xy-kesit.zw;vec3 m=normalize(n);float g=dot(m,gunes);float d=smoothstep(-.12,.2,g);
vec3 a=pow(texture(gunduz,k).rgb,vec3(.8))*1.12;vec3 b=texture(gece,k).rgb*vec3(1.15,1.,.8)+a*.055;
vec3 y=mix(b,a*(.45+.55*clamp(g*1.4,0.,1.)),d),bak=normalize(goz-m);
// Gün batımı çizgisinde ışık kızarır, denizde güneş parlar.
y*=mix(vec3(1.),vec3(1.25,.88,.66),exp(-pow((g-.03)/.1,2.))*.75);
float su=smoothstep(.02,.12,a.b-a.r)*smoothstep(-.02,.15,g),ya=max(dot(m,normalize(gunes+bak)),0.);
y+=mix(vec3(1.,.62,.36),vec3(1.,.95,.85),smoothstep(.05,.5,g))*su*(pow(ya,40.)*.16+pow(ya,260.)*.42);
float w=pow(1.-max(dot(m,bak),0.),3.);y+=vec3(.25,.5,.85)*w*(binek>0.?.05+.38*d:.12+.55*d);c=vec4(y,belirgin);}`
};
const hava = {
    v: kure.v,
    f: `in vec3 n;in vec2 k;uniform vec3 gunes,goz;uniform float r,binek;out vec4 c;
void main(){vec3 m=normalize(n);
// Uydunun içinden bakınca: ışının yere en çok yaklaştığı yükseklikteki hava
if(binek>0.){vec3 y=normalize(m*r-goz);float b=min(dot(goz,y),0.);vec3 q=goz-y*b;float h=max(length(q)-1.,0.),d=smoothstep(-.12,.25,dot(normalize(q),gunes)),o=max(dot(y,gunes),0.);
// Güneş ufkun yakınındayken hava onun çevresinde kızarıp parlar.
float t=smoothstep(-.2,-.02,dot(normalize(q),gunes))*(pow(o,14.)*.5+pow(o,120.));
c=vec4((vec3(.62,.8,1.)*exp(-h/.0022)+vec3(.12,.36,1.)*exp(-h/.0065))*(.03+.75*d)*(1.-.75*min(t,1.))+(vec3(1.,.52,.2)*exp(-h/.0035)*1.1+vec3(.5,.5,.75)*exp(-h/.011)*.45)*t,1.);return;}
// Dışarıdan: kenarda ince parlak hava, üstünde sönen mavi; gün batımı çizgisinde turuncu
vec3 y=normalize(m*r-goz),q=goz-y*dot(goz,y);float h=max(length(q)-1.,0.),s=dot(normalize(q),gunes),o=pow(max(dot(y,gunes),0.),30.),d=smoothstep(-.25,.35,s)*(1.-.8*o),k2=exp(-pow((s+.02)/.16,2.));
c=vec4(mix(vec3(.5,.76,1.),vec3(1.,.6,.32),k2*.75)*exp(-h/.0085)*(.1+.8*d)+vec3(.13,.4,1.)*exp(-h/.024)*(.1+.62*d)
+vec3(1.,.55,.26)*exp(-h/.011)*o*1.3,1.);}`
};
const nokta = {
    v: `layout(location=0)in vec3 p;layout(location=1)in vec3 h;layout(location=2)in float tur;
uniform mat4 u;uniform float dt,boy,acilis;uniform vec4 renk[5];uniform vec3 goz,gunes;out vec4 r;
void main(){float l=dot(p,p);if(l<.5||renk[int(tur)].a==0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;r=vec4(0.);return;}
vec3 q=p+h*dt-p*(${MU.toExponential(8)}*.5*dt*dt/(l*sqrt(l)));gl_Position=u*vec4(q,1.);
// Dünya'nın gölgesindekiler sönük, güneş alanlar parlak. Açılışta parçalar sırayla belirir.
float s=dot(q,gunes),isik=s<0.?smoothstep(.97,1.03,length(q-gunes*s)):1.,sira=fract(float(gl_VertexID)*.618034),a=smoothstep(sira*.7,sira*.7+.3,acilis);
gl_PointSize=boy*1.5*clamp(3.2/distance(goz,q),.6,2.1)*mix(.82,1.,isik)*(.75+.5*fract(float(gl_VertexID)*.7548777));r=renk[int(tur)];r=vec4(r.rgb*mix(.5,1.,isik),r.a*a*mix(.75,1.,isik));}`,
    f: `in vec4 r;out vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float o=1.-smoothstep(.42,.62,d),a=o+(1.-o)*.28*pow(max(1.-d,0.),1.5)*3.;if(a<.02)discard;c=vec4(r.rgb+vec3(.35)*o*(1.-smoothstep(0.,.4,d))*r.a,r.a*min(a,1.));}`
};
// Yörünge: her parça ekranda sabit kalınlıkta bir şerit. Uydunun hemen ardı parlak, geriye doğru söner.
const cizgi = {
    v: `layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform mat4 u;uniform vec2 ekran;uniform float kalin,simdi;uniform int kesik;out float yan,iz;
void main(){vec4 p=u*vec4(a.xyz,1.),q=u*vec4(b.xyz,1.);float s=float(gl_VertexID/2);yan=float(gl_VertexID%2)*2.-1.;
if(p.w<.01||q.w<.01||b.w<a.w||kesik>0&&(gl_InstanceID+kesik)%2==0){gl_Position=vec4(2.,2.,2.,1.);return;}
vec2 y=normalize((q.xy/q.w-p.xy/p.w)*ekran+1e-6);vec4 o=mix(p,q,s);o.xy+=vec2(-y.y,y.x)*yan*(kalin+1.)/ekran*o.w;gl_Position=o;
float x=mix(a.w,b.w,.5);iz=fract(simdi-x);yan*=kalin+1.;}`,
    f: `in float yan,iz;uniform float kalin,taban;uniform vec4 renk;out vec4 c;
void main(){c=vec4(renk.rgb,renk.a*(taban+(1.-taban)*exp(-iz*5.))*clamp(kalin+1.-abs(yan),0.,1.));}`
};
// Gerçek yıldızlar, sonsuz uzakta. Parlaklık kadirden, renk B-V'den.
const yildiz = {
    v: `layout(location=0)in vec3 p;layout(location=1)in vec2 o;uniform mat4 u;uniform float oran;out vec4 r;
void main(){float m=o.x*255.*.05-2.,bv=o.y*255.*.01-.4,g=pow(10.,-.16*(m-1.));vec4 q=u*vec4(p,0.);gl_Position=vec4(q.xy,q.w*.99999,q.w);
gl_PointSize=oran*clamp(1.7+1.7*g,1.7,5.);vec3 k=bv<.4?mix(vec3(.68,.79,1.),vec3(1.),(bv+.4)/.8):mix(vec3(1.),vec3(1.,.72,.46),clamp((bv-.4)/1.2,0.,1.));r=vec4(k,clamp(.24+.72*g,0.,1.));}`,
    f: `in vec4 r;out vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;c=vec4(r.rgb*r.a*exp(-d*d*2.6)*smoothstep(1.,.7,d),1.);}`
};
// Güneş: gerçek görünür boyunda bir disk ve parıltısı
const gunesi = {
    v: `uniform mat4 u;uniform vec3 gunes;uniform float boy,oran;out vec2 k;
void main(){k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 q=u*vec4(gunes,0.);if(q.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}gl_Position=vec4(q.xy/q.w+k*boy*vec2(1./oran,1.),.9999,1.);}`,
    f: `in vec2 k;out vec4 c;void main(){float d=length(k);if(d>1.)discard;float s=1.-d;
c=vec4(vec3(1.,.97,.9)*smoothstep(.026,.02,d)+vec3(1.,.86,.66)*(exp(-d*22.)*.9+exp(-d*6.)*.32)*s*s,1.);}`
};

const MODEL = 420; // bir karede çizilen en çok model
const yumusa = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

function carp(a, b) {
    const c = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) c[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j];
    return c;
}

export class Sahne {
    constructor(tuval) {
        this.tuval = tuval;
        const gl = this.gl = tuval.getContext("webgl2", { antialias: true, alpha: false });
        if (!gl) throw new Error("WebGL2 yok");
        this.kam = { en: 32, boy: 32, uzak: 4.2 };
        this.n = 0;
        const BAS = "#version 300 es\nprecision highp float;\n", prog = (o) => program(gl, BAS + o.v, BAS + o.f);
        this.kure = prog(kure); this.hava = prog(hava); this.nokta = prog(nokta); this.cizgi = prog(cizgi); this.yildiz = prog(yildiz); this.gunesi = prog(gunesi);
        this.modeller = new Modeller(gl, false);
        this.yakin = []; this.gor = new Map(); this.onceki = 0;

        const X = 128, Y = 64, v = [], d = [];
        for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++) v.push(x / X, y / Y);
        // Üçgenler 8x4 karo hâlinde sıralanır ki yakındaki karolar net görüntüyle ayrıca çizilebilsin (0. boylamdan doğuya, kuzeyden güneye).
        const K = X / 8;
        for (let s = 0; s < X * Y; s++) {
            const q = Math.floor(s / (K * K)), x = q % 8 * K + s % K, y = Y - 1 - (Math.floor(q / 8) * K + Math.floor(s / K) % K);
            const a = y * (X + 1) + x, b = a + X + 1;
            d.push(a, a + 1, b, b, a + 1, b + 1);
        }
        this.dizin = d.length;
        const dizi = (veri, boyut) => {
            const b = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            if (veri) gl.bufferData(gl.ARRAY_BUFFER, veri, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, boyut, gl.FLOAT, false, 0, 0);
            return b;
        };
        this.vKure = gl.createVertexArray();
        gl.bindVertexArray(this.vKure);
        dizi(new Float32Array(v), 2);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(d), gl.STATIC_DRAW);

        this.vNokta = gl.createVertexArray();
        this.bKonum = gl.createBuffer();
        this.bTur = gl.createBuffer();
        this.vCizgi = gl.createVertexArray();
        gl.bindVertexArray(this.vCizgi);
        const serit = () => {
            const b = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            for (const i of [0, 1]) {
                gl.enableVertexAttribArray(i);
                gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 16, i * 16);
                gl.vertexAttribDivisor(i, 1);
            }
            return b;
        };
        this.bCizgi = serit();
        this.vIz = gl.createVertexArray();
        gl.bindVertexArray(this.vIz);
        this.bIz = serit();
        this.cizgiN = 0;
        this.vYildiz = gl.createVertexArray();
        this.yildizN = 0;
        this.yildizla();

        this.karolar = new Map();
        this.netlik = 2; // piksel oranının üst sınırı; yavaş cihazda app.js düşürür
        this.gunduz = this.doku("gorsel/gunduz.webp", [22, 38, 58]);
        this.gece = this.doku("gorsel/gece.webp", [4, 7, 14]);
        gl.enable(gl.BLEND);
    }

    async yildizla() {
        const y = await fetch("veri/yildiz.bin").catch(() => null);
        if (!y?.ok) return;
        const v = await y.arrayBuffer(), gl = this.gl;
        gl.bindVertexArray(this.vYildiz);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(0, 3, gl.SHORT, true, 8, 0);
        gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, true, 8, 6);
        this.yildizN = v.byteLength / 8;
    }

    // Yıldızlar ve Güneş her şeyin arkasındadır.
    gokyuzu(g) {
        const gl = this.gl;
        gl.disable(gl.DEPTH_TEST);
        gl.blendFunc(gl.ONE, gl.ONE);
        if (this.yildizN) {
            gl.useProgram(this.yildiz.p);
            gl.bindVertexArray(this.vYildiz);
            gl.uniformMatrix4fv(this.yildiz.u.u, false, this.m);
            gl.uniform1f(this.yildiz.u.oran, this.oran);
            gl.drawArrays(gl.POINTS, 0, this.yildizN);
        }
        const u = this.gunesi.u;
        gl.useProgram(this.gunesi.p);
        gl.bindVertexArray(this.vBos ||= gl.createVertexArray());
        gl.uniformMatrix4fv(u.u, false, this.m);
        gl.uniform3fv(u.gunes, g);
        gl.uniform1f(u.boy, 0.00465 / 0.023 * this.odak);
        gl.uniform1f(u.oran, this.tuval.width / this.tuval.height);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    doku(adres, renk, bitince) {
        const gl = this.gl, t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(renk));
        // Resim arka planda çözülür, sayfa takılmaz. İnmezse bir süre sonra yeniden denenir.
        const yukle = () => fetch(adres).then((y) => { if (!y.ok) throw new Error(y.status); return y.blob(); }).then(createImageBitmap).then((g) => {
            if (!gl.isTexture(t)) return g.close();
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, g);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, bitince ? gl.CLAMP_TO_EDGE : gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            const af = gl.getExtension("EXT_texture_filter_anisotropic");
            if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 8);
            g.close();
            bitince?.();
        }).catch((e) => {
            console.warn(adres, String(e));
            setTimeout(() => { if (gl.isTexture(t)) yukle(); }, 10e3);
        });
        yukle();
        return t;
    }

    // Yere yakınken kameranın altındaki karoların net görüntüsü yüklenir. En çok altısı bellekte kalır.
    karoSec(t) {
        const g = this.goz, u = Math.hypot(...g), h = u - 1, l = [];
        if (h < 1.5) {
            const en = Math.asin(g[2] / u) / RAD, boy = ((Math.atan2(g[1], g[0]) - yildizZamani(t)) / RAD + 720) % 360;
            for (let q = 0; q < 32; q++) {
                const orta = q % 8 * 45 + 22.5, alt = 45 - Math.floor(q / 8) * 45;
                const de = Math.max(0, alt - en, en - alt - 45), db = Math.max(0, Math.abs((boy - orta + 540) % 360 - 180) - 22.5) * cos(en * RAD);
                const d = Math.hypot(de, db);
                if (d < (this.binek ? 20 : 8 + h * 20)) l.push([d, q]);
            }
        }
        const sec = l.sort((a, b) => a[0] - b[0]).slice(0, 6).map((x) => x[1]), gl = this.gl;
        for (const q of sec) {
            let k = this.karolar.get(q);
            if (k) this.karolar.delete(q);
            else {
                k = { n: 0, a: 0 };
                const ad = `${(q + 4) % 8}${Math.floor(q / 8)}.webp`, bitti = () => { k.n++; };
                k.gunduz = this.doku(`gorsel/gunduz/${ad}`, [0, 0, 0], bitti);
                k.gece = this.doku(`gorsel/gece/${ad}`, [0, 0, 0], bitti);
            }
            this.karolar.set(q, k);
        }
        for (const [q, k] of this.karolar) {
            if (this.karolar.size <= 6) break;
            if (sec.includes(q)) continue;
            gl.deleteTexture(k.gunduz); gl.deleteTexture(k.gece);
            this.karolar.delete(q);
        }
        for (const [q, k] of this.karolar) k.a = k.n === 2 && sec.includes(q) ? Math.min(1, k.a + 0.05) : 0;
        this.karoBeliren = sec.some((q) => { const { a } = this.karolar.get(q); return a > 0 && a < 1; });
    }

    karoCiz() {
        const gl = this.gl, u = this.kure.u;
        gl.depthFunc(gl.LEQUAL);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        for (const [q, k] of this.karolar) {
            if (!k.a) continue;
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, k.gece);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.gunduz);
            gl.uniform4f(u.kesit, 8, 4, q % 8 + 4, Math.floor(q / 8));
            gl.uniform1f(u.belirgin, k.a);
            gl.drawElements(gl.TRIANGLES, this.dizin / 32, gl.UNSIGNED_SHORT, q * this.dizin / 32 * 2);
        }
        gl.depthFunc(gl.LESS);
    }

    // sira: her cismin nokta rengi; verilmezse kendi türü
    turler(tur, sira = tur) {
        const gl = this.gl;
        this.n = tur.length; this.tur = tur; this.sira = sira;
        this.noktaBas = performance.now();
        gl.bindVertexArray(this.vNokta);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bTur);
        gl.bufferData(gl.ARRAY_BUFFER, sira, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 0, 0);
    }

    konumlar(c, t) {
        const gl = this.gl;
        this.c = c; this.t = t;
        gl.bindVertexArray(this.vNokta);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bKonum);
        gl.bufferData(gl.ARRAY_BUFFER, c, gl.DYNAMIC_DRAW);
        for (const [i, o] of [[0, 0], [1, 12]]) {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, o);
        }
    }

    // noktalar: [x, y, z, kaçıncı tur]; 0 uydunun t anındaki yeri. tur: bir turun süresi (ms)
    yorunge(noktalar, t, tur) {
        const gl = this.gl;
        this.cizgiN = noktalar ? noktalar.length / 4 - 1 : 0;
        this.cizgiT = t; this.cizgiTur = tur;
        if (!noktalar) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bCizgi);
        gl.bufferData(gl.ARRAY_BUFFER, noktalar, gl.DYNAMIC_DRAW);
    }

    boyutla() {
        const o = Math.min(devicePixelRatio || 1, this.netlik);
        const g = Math.round(this.tuval.clientWidth * o), y = Math.round(this.tuval.clientHeight * o);
        if (this.tuval.width !== g || this.tuval.height !== y) { this.tuval.width = g; this.tuval.height = y; }
        this.oran = o;
    }

    // Uydunun gözünden: binek = { p, v, yon, egim, aci } (radyan; yön gidiş yönünden, eğim ufuktan ölçülür)
    binekKamera({ p, v, yon, egim, aci }) {
        const l = Math.hypot(...p), z = p.map((x) => x / l), d = v[0] * z[0] + v[1] * z[1] + v[2] * z[2];
        const i = v.map((x, j) => x - z[j] * d), il = Math.hypot(...i), on = i.map((x) => x / il);
        const yan = [on[1] * z[2] - on[2] * z[1], on[2] * z[0] - on[0] * z[2], on[0] * z[1] - on[1] * z[0]];
        const duz = on.map((x, j) => x * cos(yon) + yan[j] * sin(yon)), sag = on.map((x, j) => yan[j] * cos(yon) - x * sin(yon));
        return { goz: p, sag, ileri: duz.map((x, j) => x * cos(egim) + z[j] * sin(egim)), ust: duz.map((x, j) => z[j] * cos(egim) - x * sin(egim)), f: 1 / tan(aci / 2) };
    }

    // kay: panellerin kapladığı yere göre merkezin kayması, [-1, 1]
    kamera(t, kay = [0, 0]) {
        const { en, boy, uzak } = this.kam, b = boy * RAD + yildizZamani(t), e = en * RAD;
        let ileri = [-cos(e) * cos(b), -cos(e) * sin(b), -sin(e)];
        let sag = [-sin(b), cos(b), 0];
        let ust = [-sin(e) * cos(b), -sin(e) * sin(b), cos(e)];
        let goz = ileri.map((x) => -x * uzak);
        const oran = this.tuval.width / this.tuval.height;
        let f = 1 / tan(ACI / 2) * Math.min(1, oran * 1.05), yakin = Math.max(0.02, Math.min(0.1, uzak - 1.25)); // yüksektekiler kameraya Dünya'dan yakın olabilir
        const uz = uzak + 60;
        if (this.binek) { ({ goz, sag, ileri, ust, f } = this.binekKamera(this.binek)); yakin = 0.004; }
        this.goz = goz;
        const ic = (a) => -(a[0] * goz[0] + a[1] * goz[1] + a[2] * goz[2]);
        const bak = [sag[0], ust[0], -ileri[0], 0, sag[1], ust[1], -ileri[1], 0, sag[2], ust[2], -ileri[2], 0, ic(sag), ic(ust), -ic(ileri), 1];
        const izd = [f / oran, 0, 0, 0, 0, f, 0, 0, -kay[0], -kay[1], (uz + yakin) / (yakin - uz), -1, 0, 0, 2 * uz * yakin / (yakin - uz), 0];
        this.m = carp(izd, bak);
        this.odak = f;
        // Dünya'nın ekrandaki yarıçapı (CSS pikseli)
        this.yaricap = f / Math.sqrt(uzak * uzak - 1) * this.tuval.clientHeight / 2;
    }

    // secili: { k, renk }. noktalar: nokta olarak çizilecek sıraların renkleri ya da null
    ciz(t, noktalar, secili, kay) {
        const gl = this.gl;
        this.boyutla();
        this.kamera(t, kay);
        this.karoSec(t);
        gl.viewport(0, 0, this.tuval.width, this.tuval.height);
        gl.clearColor(0.027, 0.031, 0.043, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const g = gunes(t), gst = yildizZamani(t);

        this.gokyuzu(g);
        gl.enable(gl.CULL_FACE);
        gl.bindVertexArray(this.vKure);
        for (const [o, r, yuz] of [[this.hava, 1.12, gl.FRONT], [this.kure, 1, gl.BACK]]) {
            const h = o === this.hava;
            gl.useProgram(o.p);
            gl.uniformMatrix4fv(o.u.u, false, this.m);
            gl.uniform1f(o.u.gst, gst); gl.uniform1f(o.u.r, r);
            gl.uniform1f(o.u.binek, this.binek ? 1 : 0);
            gl.uniform3fv(o.u.gunes, g); gl.uniform3fv(o.u.goz, this.goz);
            gl.cullFace(yuz);
            if (h) { gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); }
            else {
                gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ZERO);
                gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.gece); gl.uniform1i(o.u.gece, 1);
                gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.gunduz); gl.uniform1i(o.u.gunduz, 0);
                gl.uniform4f(o.u.kesit, 1, 1, 0, 0); gl.uniform1f(o.u.belirgin, 1);
            }
            gl.drawElements(gl.TRIANGLES, this.dizin, gl.UNSIGNED_SHORT, 0);
        }
        this.karoCiz();
        gl.disable(gl.CULL_FACE);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        if (this.binek) {
            this.cizilen = [];
            const { yol } = this.binek;
            if (!yol) return;
            gl.depthMask(false);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.bIz);
            gl.bufferData(gl.ARRAY_BUFFER, yol, gl.DYNAMIC_DRAW);
            this.seritCiz(this.vIz, yol.length / 4 - 1, [...secili.renk.slice(0, 3), 0.75], 1.5, 0.12, 0, this.binek.kesik);
            gl.depthMask(true);
            return;
        }
        gl.depthMask(false);

        this.izle(t, secili.k);
        if (this.cizgiN) {
            this.seritCiz(this.vCizgi, this.cizgiN, secili.renk, 1.5, 0.2, (t - this.cizgiT) / this.cizgiTur);
        }
        if (this.c && this.n && noktalar) {
            const u = this.nokta.u;
            gl.useProgram(this.nokta.p);
            gl.bindVertexArray(this.vNokta);
            gl.uniformMatrix4fv(u.u, false, this.m);
            gl.uniform1f(u.dt, (t - this.t) / 1e3);
            gl.uniform1f(u.boy, (this.sira === this.tur ? 3.6 : 5) * this.oran);
            gl.uniform4fv(u.renk, noktalar);
            gl.uniform3fv(u.gunes, g);
            gl.uniform1f(u.acilis, Math.min(1, (performance.now() - this.noktaBas) / 900));
            gl.uniform3fv(u.goz, this.goz);
            gl.drawArrays(gl.POINTS, 0, this.n);
        }
        gl.depthMask(true);
        if (this.c && this.anahtar) this.modelle(t, g, secili.k);
    }

    // kesik: 0 düz çizgi, 1 ya da 2 kesik çizgi (çizilen ilk parça)
    seritCiz(dizi, n, renk, kalin, taban, simdi, kesik = 0) {
        const gl = this.gl, u = this.cizgi.u;
        gl.useProgram(this.cizgi.p);
        gl.bindVertexArray(dizi);
        gl.uniformMatrix4fv(u.u, false, this.m);
        gl.uniform4fv(u.renk, renk);
        gl.uniform2f(u.ekran, this.tuval.width, this.tuval.height);
        gl.uniform1f(u.kalin, kalin * this.oran);
        gl.uniform1f(u.taban, taban);
        gl.uniform1f(u.simdi, simdi);
        gl.uniform1i(u.kesik, kesik);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }

    // Zaman hızlanınca her uydunun ardında son izSn saniyede geçtiği yol kalır. Kısa olduğu için çember yayı sayılır.
    izle(t, secili) {
        if (!this.izSn || !this.c || !this.gor.size) return;
        const N = 10, d = this.izVeri ||= new Float32Array((MODEL * 2 + 1) * (N + 1) * 4), c = this.c, dt = (t - this.t) / 1e3;
        let n = 0;
        for (const [k, v] of this.gor) {
            const i = k * 6, x = c[i], y = c[i + 1], z = c[i + 2], l = x * x + y * y + z * z;
            if (k === secili || l < 0.5 || n + (N + 1) * 4 > d.length) continue;
            const r = Math.sqrt(l), vr = (x * c[i + 3] + y * c[i + 4] + z * c[i + 5]) / r;
            // p: yer, q: gidiş yönü (birim); açısal hız w
            const p = [x / r, y / r, z / r], h = p.map((a, j) => c[i + 3 + j] - a * vr), hl = Math.hypot(...h), w = hl / r;
            const boy = Math.min(this.izSn, 0.5 / w) * v;
            for (let j = 0; j <= N; j++) {
                const s = -boy * (1 - j / N), a = w * (dt + s), ca = cos(a), sa = sin(a), R = r + vr * (dt + s);
                for (let m = 0; m < 3; m++) d[n + m] = (p[m] * ca + h[m] / hl * sa) * R;
                d[n + 3] = (j / N - 1) * 0.8;
                n += 4;
            }
        }
        if (!n) return;
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bIz);
        gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n), gl.DYNAMIC_DRAW);
        this.seritCiz(this.vIz, n / 4 - 1, [0.62, 0.8, 1, 0.6], 1, 0, 0);
    }

    // Hangi uydular çizilecek: öncelik sırasıyla seçilir, üst üste binecek olan atlanır. Yaklaştıkça araları açılır ve yenileri belirir.
    // uygun(k): bu uydu şu an gösteriliyor mu
    yakinlar(t, uygun, secili) {
        const W = this.tuval.clientWidth, H = this.tuval.clientHeight, l = [];
        // Seyrek ızgara: her göz, en yakın yerleşmiş uydunun kenarına uzaklığı tutar (içerideyse artı).
        const D = 10, P = 60, en = Math.ceil((W + 2 * P) / D), boy = Math.ceil((H + 2 * P) / D), izgara = new Float32Array(en * boy).fill(-1e3);
        const koy = (x, y, r) => {
            const a = (x + P) / D, b = (y + P) / D, n = (r + P) / D;
            for (let j = Math.max(0, Math.floor(b - n)); j < Math.min(boy, b + n); j++) for (let i = Math.max(0, Math.floor(a - n)); i < Math.min(en, a + n); i++) {
                const d = r - Math.hypot(i + 0.5 - a, j + 0.5 - b) * D;
                if (d > izgara[j * en + i]) izgara[j * en + i] = d;
            }
        };
        const c = this.c, m = this.m, g = this.goz, gg = g[0] ** 2 + g[1] ** 2 + g[2] ** 2, dt = (t - this.t) / 1e3;
        const s = secili >= 0 && this.ekran(secili, t);
        if (s) koy(s[0], s[1], this.boyu(secili, secili) * 1.2);
        for (const k of this.oncelik) {
            if (l.length >= MODEL) break;
            if (k === secili || !uygun(k)) continue;
            // Ekran dışındakiler ve Dünya'nın arkasındakiler ucuz bir hesapla baştan elenir.
            const i = k * 6, x = c[i] + c[i + 3] * dt, y = c[i + 1] + c[i + 4] * dt, z = c[i + 2] + c[i + 5] * dt;
            const w = m[3] * x + m[7] * y + m[11] * z + m[15], n = x * g[0] + y * g[1] + z * g[2];
            if (w <= 0) continue;
            const ex = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * W, ey = (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * H;
            if (ex < -40 || ex > W + 40 || ey < -40 || ey > H + 40) continue;
            const bosluk = -izgara[Math.floor((ey + P) / D) * en + Math.floor((ex + P) / D)];
            if (bosluk < 8) continue;
            if (n < 0 && x * x + y * y + z * z - n * n / gg < 1) continue;
            // Görünen uydu yerini kolay bırakmaz, yoksa sınırdakiler yanıp söner.
            const r = this.boyu(k, secili) * (this.gor.has(k) ? 1.15 : 1.4);
            if (bosluk < r || !this.ekran(k, t)) continue;
            koy(ex, ey, r);
            l.push(k);
        }
        this.yakin = l;
    }

    // Modelin ekrandaki yarıçapı (CSS pikseli)
    boyu(k, secili) {
        const b = 13 + 14 * Math.log10(1 + this.genislik[k]);
        return k === secili ? Math.max(34, b * 1.3) : b * (1 - 0.35 * yumusa(1.8, 4, this.kam.uzak));
    }

    // Uydular büyüyerek belirir, küçülerek kaybolur.
    belir(secili) {
        const simdi = performance.now(), a = Math.min(1, (simdi - this.onceki) / 260), yakin = new Set(this.yakin);
        this.onceki = simdi;
        if (secili >= 0) yakin.add(secili);
        for (const k of yakin) this.gor.set(k, Math.min(1, (this.gor.get(k) || 0) + a));
        this.beliren = false;
        for (const [k, v] of this.gor) if (v < 1 || !yakin.has(k)) { this.beliren = true; break; }
        for (const [k, v] of this.gor) if (!yakin.has(k)) { if (v > a) this.gor.set(k, v - a); else this.gor.delete(k); }
    }

    modelle(t, g, secili) {
        const gl = this.gl, dt = (t - this.t) / 1e3, H = this.tuval.clientHeight;
        this.belir(secili);
        const liste = [...this.gor.keys()].filter((k) => k !== secili);
        if (secili >= 0 && this.anahtar[secili]) liste.push(secili);
        const cizilecek = [];
        this.cizilen = [];
        for (const k of liste) {
            const c = this.c, i = k * 6, x = c[i], y = c[i + 1], z = c[i + 2], l = x * x + y * y + z * z;
            if (l < 0.5) continue;
            const a = 1 - MU * 0.5 * dt * dt / (l * Math.sqrt(l)), v = [c[i + 3], c[i + 4], c[i + 5]];
            const p = [x * a + v[0] * dt, y * a + v[1] * dt, z * a + v[2] * dt];
            const u = Math.hypot(p[0] - this.goz[0], p[1] - this.goz[1], p[2] - this.goz[2]), px = this.boyu(k, secili) * yumusa(0, 1, this.gor.get(k) || 0);
            const e = px > 1 && this.izdusum(...p);
            if (!e) continue;
            cizilecek.push([k, p, this.durus(k, p, v, t), px * e[2] * 2 / (this.odak * H)]);
            this.cizilen.push([k, e[0], e[1], px, u]);
        }
        if (!cizilecek.length) return;
        const b = Math.hypot(...this.goz);
        this.modeller.basla(this.m, g, this.goz.map((x) => x / b));
        for (const [k, p, yon, r] of cizilecek) {
            // Seçili uydu en sonda ve komşularının önünde.
            if (k === secili) gl.clear(gl.DEPTH_BUFFER_BIT);
            this.modeller.ciz(this.anahtar[k], p, yon, r, golgede(p.map((x) => x * YARICAP), g) ? (k === secili ? 1 : 0.5) : 1, k === secili || undefined);
        }
    }

    // Çalışan uydunun altı Dünya'ya bakar. Çöpler yavaşça takla atar; gerçek duruşları bilinmez.
    durus(k, p, v, t) {
        const l = Math.hypot(...p), z = p.map((x) => x / l);
        const h = [p[1] * v[2] - p[2] * v[1], p[2] * v[0] - p[0] * v[2], p[0] * v[1] - p[1] * v[0]], hl = Math.hypot(...h) || 1, y = h.map((x) => x / hl);
        const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
        if (this.tur[k] === 0) return [...x, ...y, ...z];
        const a = k * 2.4 + t / 1e3 * (0.05 + (k % 7) * 0.02), c = cos(a), s = sin(a);
        return [...x.map((q, i) => q * c + z[i] * s), ...y, ...z.map((q, i) => q * c - x[i] * s)];
    }

    // k. cismin ekrandaki yeri; görünmüyorsa null
    ekran(k, t) {
        const c = this.c, i = k * 6, dt = (t - this.t) / 1e3;
        const x = c[i], y = c[i + 1], z = c[i + 2], l = x * x + y * y + z * z;
        if (l < 0.5) return null;
        const a = 1 - MU * 0.5 * dt * dt / (l * Math.sqrt(l));
        return this.izdusum(x * a + c[i + 3] * dt, y * a + c[i + 4] * dt, z * a + c[i + 5] * dt);
    }

    izdusum(x, y, z) {
        const m = this.m, w = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (w <= 0) return null;
        // Dünya'nın arkasında mı?
        const g = this.goz, dx = x - g[0], dy = y - g[1], dz = z - g[2];
        const A = dx * dx + dy * dy + dz * dz, B = g[0] * dx + g[1] * dy + g[2] * dz, C = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 - 1;
        const D = B * B - A * C;
        if (D > 0 && (-B - Math.sqrt(D)) / A < 1) return null;
        return [
            ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * this.tuval.clientWidth,
            (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * this.tuval.clientHeight,
            w
        ];
    }

    // Ekran noktasına en yakın görünür cisim, yoksa -1. nokta: nokta olarak çizilen sıralar
    bul(px, py, t, nokta, sinir) {
        // Önce modeller: üst üste binenlerden öndeki seçilir.
        let en = -1, enU = Infinity;
        for (const [k, x, y, r, u] of this.cizilen || []) if (u < enU && Math.hypot(x - px, y - py) < Math.max(sinir, r * 0.75)) { en = k; enU = u; }
        if (en >= 0) return en;
        if (!nokta.includes(true)) return -1;
        let enD = sinir * sinir;
        for (let k = 0; k < this.n; k++) {
            if (!nokta[this.sira[k]]) continue;
            const e = this.ekran(k, t);
            if (!e) continue;
            const d = (e[0] - px) ** 2 + (e[1] - py) ** 2;
            if (d < enD) { enD = d; en = k; }
        }
        return en;
    }
}
