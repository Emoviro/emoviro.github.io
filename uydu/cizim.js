// WebGL2 ile çizim: Dünya, atmosfer, cisimler ve seçili yörünge. Kütüphane yok.
// Eksenler TEME: z kuzey kutbu, birim Dünya yarıçapı. Kamera Dünya ile birlikte döner.
import { gunes } from "./gok.js";
import { RAD, YARICAP, yildizZamani } from "./yorunge.js";

const { sin, cos, tan } = Math;
const MU = 398600.8 / YARICAP ** 3;
const ACI = 40 * RAD;

const kure = {
    v: `in vec2 a;uniform mat4 u;uniform float gst,r;out vec3 n;out vec2 k;
void main(){float b=a.x*6.28318530718,e=(a.y-.5)*3.14159265359;n=vec3(cos(e)*cos(b),cos(e)*sin(b),sin(e));
k=vec2(a.x+.5,1.-a.y);float s=sin(gst),c=cos(gst);n=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z);gl_Position=u*vec4(n*r,1.);}`,
    f: `in vec3 n;in vec2 k;uniform sampler2D gunduz,gece;uniform vec3 gunes,goz;out vec4 c;
void main(){vec3 m=normalize(n);float g=dot(m,gunes);float d=smoothstep(-.12,.2,g);
vec3 a=pow(texture(gunduz,k).rgb,vec3(.8))*1.12;vec3 b=texture(gece,k).rgb*vec3(1.15,1.,.8)+a*.055;
vec3 y=mix(b,a*(.45+.55*clamp(g*1.4,0.,1.)),d);
float w=pow(1.-max(dot(m,normalize(goz-m)),0.),3.);y+=vec3(.25,.5,.85)*w*(.12+.55*d);c=vec4(y,1.);}`
};
const hava = {
    v: kure.v,
    f: `in vec3 n;in vec2 k;uniform vec3 gunes,goz;out vec4 c;
void main(){vec3 m=normalize(n);float w=max(dot(m,normalize(m-goz)),0.);float d=smoothstep(-.35,.4,dot(m,gunes));
c=vec4(vec3(.3,.58,1.)*pow(w*2.1,2.4)*(.08+.62*d),1.);}`
};
const nokta = {
    v: `layout(location=0)in vec3 p;layout(location=1)in vec3 h;layout(location=2)in float tur;
uniform mat4 u;uniform float dt,boy;uniform vec4 renk[5];uniform vec3 goz;out vec4 r;
void main(){float l=dot(p,p);if(l<.5||renk[int(tur)].a==0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;r=vec4(0.);return;}
vec3 q=p+h*dt-p*(${MU.toExponential(8)}*.5*dt*dt/(l*sqrt(l)));gl_Position=u*vec4(q,1.);
gl_PointSize=boy*clamp(3.2/distance(goz,q),.62,1.9);r=renk[int(tur)];}`,
    f: `in vec4 r;out vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(.65,1.,d);if(a<.02)discard;c=vec4(r.rgb,r.a*a);}`
};
const cizgi = {
    v: `in vec3 p;uniform mat4 u;void main(){gl_Position=u*vec4(p,1.);}`,
    f: `uniform vec4 renk;out vec4 c;void main(){c=renk;}`
};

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
        const prog = (o) => {
            const p = gl.createProgram();
            for (const [t, s] of [[gl.VERTEX_SHADER, o.v], [gl.FRAGMENT_SHADER, o.f]]) {
                const g = gl.createShader(t);
                gl.shaderSource(g, "#version 300 es\nprecision highp float;\n" + s);
                gl.compileShader(g);
                if (!gl.getShaderParameter(g, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(g));
                gl.attachShader(p, g);
            }
            gl.linkProgram(p);
            const u = {};
            for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
                const ad = gl.getActiveUniform(p, i).name;
                u[ad.replace("[0]", "")] = gl.getUniformLocation(p, ad);
            }
            return { p, u };
        };
        this.kure = prog(kure); this.hava = prog(hava); this.nokta = prog(nokta); this.cizgi = prog(cizgi);

        const X = 128, Y = 64, v = [], d = [];
        for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++) v.push(x / X, y / Y);
        for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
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
        this.bCizgi = dizi(null, 3);
        this.cizgiN = 0;

        this.gunduz = this.doku("gorsel/gunduz.webp", [22, 38, 58]);
        this.gece = this.doku("gorsel/gece.webp", [4, 7, 14]);
        gl.enable(gl.BLEND);
    }

    doku(adres, renk) {
        const gl = this.gl, t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(renk));
        const g = new Image();
        g.onload = () => {
            gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, g);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            const af = gl.getExtension("EXT_texture_filter_anisotropic");
            if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        };
        g.src = adres;
        return t;
    }

    // Cisimlerin türleri (renk sırası)
    turler(tur) {
        const gl = this.gl;
        this.n = tur.length;
        gl.bindVertexArray(this.vNokta);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bTur);
        gl.bufferData(gl.ARRAY_BUFFER, tur, gl.STATIC_DRAW);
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

    yorunge(noktalar) {
        const gl = this.gl;
        this.cizgiN = noktalar ? noktalar.length / 3 : 0;
        if (!noktalar) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bCizgi);
        gl.bufferData(gl.ARRAY_BUFFER, noktalar, gl.DYNAMIC_DRAW);
    }

    boyutla() {
        const o = Math.min(devicePixelRatio || 1, 2);
        const g = Math.round(this.tuval.clientWidth * o), y = Math.round(this.tuval.clientHeight * o);
        if (this.tuval.width !== g || this.tuval.height !== y) { this.tuval.width = g; this.tuval.height = y; }
        this.oran = o;
    }

    // kay: panellerin kapladığı yere göre merkezin kayması, [-1, 1]
    kamera(t, kay = [0, 0]) {
        const { en, boy, uzak } = this.kam, b = boy * RAD + yildizZamani(t), e = en * RAD;
        const ileri = [-cos(e) * cos(b), -cos(e) * sin(b), -sin(e)];
        const sag = [-sin(b), cos(b), 0];
        const ust = [-sin(e) * cos(b), -sin(e) * sin(b), cos(e)];
        const goz = this.goz = ileri.map((x) => -x * uzak);
        const oran = this.tuval.width / this.tuval.height;
        const f = 1 / tan(ACI / 2) * Math.min(1, oran * 1.05), yakin = Math.max(0.02, uzak - 1.25), uz = uzak + 60;
        const ic = (a) => -(a[0] * goz[0] + a[1] * goz[1] + a[2] * goz[2]);
        const bak = [sag[0], ust[0], -ileri[0], 0, sag[1], ust[1], -ileri[1], 0, sag[2], ust[2], -ileri[2], 0, ic(sag), ic(ust), -ic(ileri), 1];
        const izd = [f / oran, 0, 0, 0, 0, f, 0, 0, -kay[0], -kay[1], (uz + yakin) / (yakin - uz), -1, 0, 0, 2 * uz * yakin / (yakin - uz), 0];
        this.m = carp(izd, bak);
        // Dünya'nın ekrandaki yarıçapı (CSS pikseli)
        this.yaricap = f / Math.sqrt(uzak * uzak - 1) * this.tuval.clientHeight / 2;
    }

    ciz(t, renkler, secili, kay) {
        const gl = this.gl;
        this.boyutla();
        this.kamera(t, kay);
        gl.viewport(0, 0, this.tuval.width, this.tuval.height);
        gl.clearColor(0.027, 0.031, 0.043, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const g = gunes(t), gst = yildizZamani(t);

        gl.enable(gl.CULL_FACE);
        gl.bindVertexArray(this.vKure);
        for (const [o, r, yuz] of [[this.hava, 1.12, gl.FRONT], [this.kure, 1, gl.BACK]]) {
            const h = o === this.hava;
            gl.useProgram(o.p);
            gl.uniformMatrix4fv(o.u.u, false, this.m);
            gl.uniform1f(o.u.gst, gst); gl.uniform1f(o.u.r, r);
            gl.uniform3fv(o.u.gunes, g); gl.uniform3fv(o.u.goz, this.goz);
            gl.cullFace(yuz);
            if (h) { gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE); }
            else {
                gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ZERO);
                gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.gece); gl.uniform1i(o.u.gece, 1);
                gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.gunduz); gl.uniform1i(o.u.gunduz, 0);
            }
            gl.drawElements(gl.TRIANGLES, this.dizin, gl.UNSIGNED_SHORT, 0);
        }
        gl.disable(gl.CULL_FACE);
        gl.depthMask(false);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        if (this.cizgiN) {
            gl.useProgram(this.cizgi.p);
            gl.bindVertexArray(this.vCizgi);
            gl.uniformMatrix4fv(this.cizgi.u.u, false, this.m);
            gl.uniform4fv(this.cizgi.u.renk, secili.renk);
            gl.drawArrays(gl.LINE_STRIP, 0, this.cizgiN);
        }
        if (this.c && this.n) {
            const u = this.nokta.u;
            gl.useProgram(this.nokta.p);
            gl.bindVertexArray(this.vNokta);
            gl.uniformMatrix4fv(u.u, false, this.m);
            gl.uniform1f(u.dt, (t - this.t) / 1e3);
            gl.uniform1f(u.boy, 3.6 * this.oran);
            gl.uniform4fv(u.renk, renkler);
            gl.uniform3fv(u.goz, this.goz);
            gl.drawArrays(gl.POINTS, 0, this.n);
        }
        gl.depthMask(true);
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

    // Ekran noktasına en yakın görünür cisim, yoksa -1
    bul(px, py, t, acik, tur, sinir) {
        let en = -1, enD = sinir * sinir;
        for (let k = 0; k < this.n; k++) {
            if (!acik[tur[k]]) continue;
            const e = this.ekran(k, t);
            if (!e) continue;
            const d = (e[0] - px) ** 2 + (e[1] - py) ** 2;
            if (d < enD) { enD = d; en = k; }
        }
        return en;
    }
}
