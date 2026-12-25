// Uydu modellerinin çizimi. Hem haritadaki hem karttaki tuval bunu kullanır.
import { dosyaCoz, modelKur } from "./sekil.js";

// Dosyalar bir kez iner; harita ve kart aynı veriyi kullanır.
const inen = new Map();
function indir(ad) {
    if (!inen.has(ad)) inen.set(ad, fetch(`model/${ad}.gz`).then((y) => {
        if (!y.ok) throw new Error(`${ad}: ${y.status}`);
        return new Response(y.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    }).catch((e) => { inen.delete(ad); throw e; }));
    return inen.get(ad);
}

const V = `#version 300 es
precision highp float;
layout(location=0)in vec3 a;layout(location=1)in vec3 b;layout(location=2)in vec3 c;layout(location=3)in float d;
uniform mat4 u,golgeM;uniform mat3 yon;uniform vec3 yer;uniform float boy;out vec3 n,r,p,g;out float ao;
void main(){vec3 w=yon*a;n=yon*b;r=c;p=a;ao=d;g=(golgeM*vec4(w,1.)).xyz*.5+.5;gl_Position=u*vec4(yer+w*boy,1.);}`;

// Yüzeyin cinsi renginden anlaşılır: altın ve bakır tonları folyo, koyu mavi güneş hücresi, gri metal, gerisi boya.
// KART yalnızca büyük çizimde açılır: folyo kırışıkları, hücre çizgileri ve gölge.
const F = `#version 300 es
KART
precision highp float;precision highp sampler2DShadow;
in vec3 n,r,p,g;in float ao;uniform vec3 gunes,bak;uniform float isik,doku;uniform mat3 yon;out vec4 c;
#ifdef INCE
uniform sampler2DShadow golge;
vec3 rast(vec3 q){q=fract(q*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx);}
// Kırışık folyo: her parça kendi yönüne biraz yatık
vec3 kirisik(vec3 q){vec3 i=floor(q),f=q-i,s=vec3(0.);float e=9.;
for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 o=vec3(x,y,z),h=rast(i+o),d=o+h-f;float l=dot(d,d);if(l<e){e=l;s=rast(i+o+71.)-.5;}}return s;}
#endif
// Çevre: üstte loş gök, altta Dünya'nın mavi ışığı, yanda yumuşak bir parlama
vec3 cevre(vec3 d,float k){float y=d.y*.5+.5,m=mix(3.,1.,k);
return mix(vec3(.14,.18,.24),vec3(.31,.32,.34),smoothstep(.1,.9,y))*.75+vec3(1.,.97,.92)*(pow(max(dot(d,normalize(vec3(-.75,.35,.55))),0.),mix(24.,3.,k))*.55*m/3.*2.)+vec3(.5,.62,.78)*pow(max(-d.y,0.),2.)*.22;}
void main(){
vec3 m=normalize(n);if(dot(m,bak)<0.)m=-m;
float en=max(r.x,max(r.y,r.z)),az=min(r.x,min(r.y,r.z));
float folyo=smoothstep(1.3,1.6,r.x/(r.z+.01))*smoothstep(1.03,1.15,r.y/(r.z+.01))*smoothstep(.3,.45,r.x),panel=folyo*step(doku,.5);folyo*=step(abs(doku-1.),.5);
float hucre=smoothstep(1.35,1.6,r.z/(r.x+.01))*smoothstep(.8,.7,r.z)*step(r.y,r.z);
float metal=smoothstep(.25,.12,(en-az)/(en+.01))*smoothstep(.3,.4,en)*smoothstep(.86,.74,en);
vec3 t=pow(r,vec3(2.2));float ka=mix(.7,.38,metal),me=metal*.55;
ka=mix(ka,.3,folyo);me=mix(me,.92,folyo);ka=mix(ka,.2,hucre);
// Siyaha yakın paneller koyu zeminde seçilsin diye biraz açılır.
t+=vec3(.022,.027,.04)*smoothstep(.32,.12,en);
t=mix(t,t*vec3(1.35,1.04,.72)+vec3(.02,.01,0.),folyo);
t=mix(t,max(t*1.1,vec3(.008,.014,.045)),hucre);
float go=1.;
#ifdef INCE
if(folyo>.01){vec3 k=kirisik(p*15.)*.6+kirisik(p*38.+9.)*.34;m=normalize(m+yon*k*folyo);}
if(hucre+panel>.01){float sik=doku<.5?70.:26.;vec3 h=normalize(cross(dFdx(p),dFdy(p)));vec3 e=abs(h.z)<.9?vec3(0.,0.,1.):vec3(0.,1.,0.);vec3 a=normalize(e-h*dot(e,h)),b=cross(h,a);
vec2 q=vec2(dot(p,a),dot(p,b))*sik+.5,w=fwidth(q),k=abs(fract(q)-.5);vec2 l=smoothstep(.5-.045-w,vec2(.5-.02),k)*clamp(1.2-w*2.,0.,1.);
float cz=max(l.x,l.y);vec3 z=rast(vec3(floor(q),3.));t*=1.-cz*.45*panel;t*=1.+(z.x-.5)*.5*clamp(1.-max(w.x,w.y)*2.,0.,1.)*max(hucre,panel*.5);t=mix(t,vec3(.32,.36,.42),cz*.55*hucre);ka=mix(ka,.45,cz*hucre);}
vec3 gm=vec3(0.);go=0.;for(int i=0;i<9;i++){vec2 o=vec2(i%3-1,i/3-1)/1400.;go+=texture(golge,vec3(g.xy+o,g.z-.004));}go/=9.;
#endif
float nl=max(dot(m,gunes),0.),nv=max(dot(m,bak),.03);vec3 h=normalize(gunes+bak);float nh=max(dot(m,h),0.),vh=max(dot(bak,h),0.);
float a2=ka*ka;a2*=a2;float dd=nh*nh*(a2-1.)+1.,D=a2/(3.1416*dd*dd),kk=(ka+1.)*(ka+1.)/8.,G=.25/((nl*(1.-kk)+kk)*(nv*(1.-kk)+kk));
vec3 f0=mix(vec3(.04),t,me),fr=f0+(1.-f0)*pow(1.-vh,5.)*(1.-.75*folyo),fa=f0+(max(vec3(1.-ka),f0)-f0)*pow(1.-nv,5.)*(1.-.75*folyo);
float gol=ao*ao*.35+ao*.65;
vec3 s=(t*(1.-me)*(1.-fr)/3.1416+min(D*G,12.)*fr)*nl*go*isik*4.4;
s+=t*(1.-me)*cevre(m,1.)*1.15*gol+cevre(reflect(-bak,m),ka)*fa*mix(1.5,1.9,folyo)*mix(gol,1.,.15);
#ifndef INCE
// Haritada: karanlıkta da seçilsinler diye kenarlarda Dünya'nın mavi ışığı
s+=vec3(.3,.45,.7)*pow(1.-nv,2.5)*.35+t*.12;
#endif
s*=1.05;s=s*(2.51*s+.03)/(s*(2.43*s+.59)+.14);
c=vec4(pow(clamp(s,0.,1.),vec3(1./2.2)),1.);}`;
// Gölge haritası: yalnızca derinlik
const VG = `#version 300 es
layout(location=0)in vec3 a;uniform mat4 golgeM;uniform mat3 yon;void main(){gl_Position=golgeM*vec4(yon*a,1.);}`;
const FG = `#version 300 es
precision lowp float;void main(){}`;

const ROKET = /^m:.*(stage|blok|centaur|agena|fregat|breezem|-ps4)/;

export function program(gl, v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const g = gl.createShader(t);
        gl.shaderSource(g, s);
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
}

export class Modeller {
    // kart: büyük çizim. Ayrıntılı dosya, yüzey dokusu ve gölge açılır.
    constructor(gl, kart) {
        this.gl = gl;
        this.kart = kart;
        this.o = program(gl, V, F.replace("KART", kart ? "#define INCE" : ""));
        this.hazir = new Map();
        if (kart) this.golgeKur();
    }

    // "m:" ile başlayan anahtarlar model/ klasöründeki dosyalardır; inene kadar null döner.
    // Haritada küçük (.s) dosya yeter, kartta ve seçili uyduda ayrıntılısı kullanılır.
    al(a, ayrinti = this.kart) {
        const dosya = a.startsWith("m:"), ad = dosya && ayrinti ? `${a}+` : a, m = this.hazir.get(ad);
        if (m !== undefined) return m;
        if (!dosya) return this.yukle(ad, modelKur(a));
        this.hazir.set(ad, null);
        indir(a.slice(2) + (ayrinti ? "" : ".s")).then((t) => this.yukle(ad, dosyaCoz(t))).catch((e) => {
            console.warn(String(e));
            setTimeout(() => this.hazir.delete(ad), 10e3); // sonra yeniden denensin
        });
        return null;
    }

    yukle(a, { v, yer, normal, renk, liste, ...olcu }) {
        const gl = this.gl, m = { d: gl.createVertexArray(), n: liste ? liste.length : v.length / 9, ...olcu };
        const bagla = (i, dizi, boy, tur, tam, adim = 0, bas = 0) => {
            if (dizi) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, dizi, gl.STATIC_DRAW); }
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, boy, tur, tam, adim, bas);
        };
        gl.bindVertexArray(m.d);
        if (liste) {
            bagla(0, yer, 3, gl.SHORT, true, 8);
            bagla(1, normal, 3, gl.BYTE, true, 4);
            bagla(2, renk, 3, gl.UNSIGNED_BYTE, true, 4);
            bagla(3, null, 1, gl.UNSIGNED_BYTE, true, 4, 3);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, liste, gl.STATIC_DRAW);
            m.tur = liste.BYTES_PER_ELEMENT === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
        } else {
            for (let i = 0; i < 3; i++) bagla(i, i ? null : v, 3, gl.FLOAT, false, 36, i * 12);
        }
        gl.bindVertexArray(null);
        this.hazir.set(a, m);
        return m;
    }

    dok(m) {
        const gl = this.gl;
        gl.bindVertexArray(m.d);
        gl.vertexAttrib1f(3, 1);
        if (m.tur) gl.drawElements(gl.TRIANGLES, m.n, m.tur, 0);
        else gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }

    golgeKur() {
        const gl = this.gl, B = 1536;
        this.g = { o: program(gl, VG, FG), t: gl.createTexture(), f: gl.createFramebuffer(), b: B };
        gl.bindTexture(gl.TEXTURE_2D, this.g.t);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, B, B);
        for (const [k, x] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"], ["COMPARE_MODE", "COMPARE_REF_TO_TEXTURE"]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[x]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.g.f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.g.t, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // Güneşten bakınca görünen derinlik. Modelin en uzak köşesi 1 olduğundan birim küre yeter.
    golgele(m, yon, gunes) {
        const gl = this.gl, l = Math.hypot(...gunes), z = gunes.map((x) => x / l), xl = Math.hypot(z[2], z[0]);
        const x = [z[2] / xl, 0, -z[0] / xl], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
        this.gm = [x[0], y[0], -z[0], 0, x[1], y[1], -z[1], 0, x[2], y[2], -z[2], 0, 0, 0, 0, 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.g.f);
        gl.viewport(0, 0, this.g.b, this.g.b);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.useProgram(this.g.o.p);
        gl.uniformMatrix4fv(this.g.o.u.golgeM, false, this.gm);
        gl.uniformMatrix3fv(this.g.o.u.yon, false, yon);
        this.dok(m);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // bak: modelden göze doğru birim vektör
    basla(u, gunes, bak) {
        const gl = this.gl;
        gl.useProgram(this.o.p);
        gl.enable(gl.DEPTH_TEST);
        gl.uniformMatrix4fv(this.o.u.u, false, u);
        gl.uniform3fv(this.o.u.gunes, gunes);
        gl.uniform3fv(this.o.u.bak, bak);
        if (this.gm) gl.uniformMatrix4fv(this.o.u.golgeM, false, this.gm);
    }

    ciz(a, yer, yon, boy, isik, ayrinti) {
        const gl = this.gl, m = this.al(a, ayrinti) || (ayrinti && this.al(a, false)), u = this.o.u;
        if (!m) return;
        gl.uniformMatrix3fv(u.yon, false, yon);
        gl.uniform3fv(u.yer, yer);
        gl.uniform1f(u.boy, boy);
        gl.uniform1f(u.isik, isik);
        // İstasyonun panelleri ve roketlerin boyası altın renklidir ama folyo değildir. Panellerin iki yüzü üst üste olduğundan arkadaki elenir.
        const iss = a === "m:n-iss";
        gl.uniform1f(u.doku, iss ? 0 : ROKET.test(a) ? 2 : 1);
        if (iss) gl.enable(gl.CULL_FACE);
        this.dok(m);
        gl.disable(gl.CULL_FACE);
    }
}

// Karttaki dönen model
const GUNES = [0.6, 0.55, 0.58];
export class Vitrin {
    constructor(tuval) {
        this.tuval = tuval;
        this.gl = tuval.getContext("webgl2", { antialias: true, alpha: true });
        this.modeller = new Modeller(this.gl, true);
        this.aci = 0.6; this.egim = 0.35;
        // Telefon belleği boşaltınca ekran kartındaki her şey silinir; geri gelince yeniden kurulur.
        tuval.addEventListener("webglcontextlost", (e) => e.preventDefault());
        tuval.addEventListener("webglcontextrestored", () => { this.modeller = new Modeller(this.gl, true); });
        let o = null;
        tuval.addEventListener("pointerdown", (e) => { tuval.setPointerCapture(e.pointerId); o = [e.clientX, e.clientY]; });
        tuval.addEventListener("pointermove", (e) => {
            if (!o) return;
            this.aci += (e.clientX - o[0]) * 0.012;
            this.egim = Math.max(-1.5, Math.min(1.5, this.egim + (e.clientY - o[1]) * 0.012));
            o = [e.clientX, e.clientY];
        });
        const birak = () => { o = null; };
        tuval.addEventListener("pointerup", birak);
        tuval.addEventListener("pointercancel", birak);
        this.tutuluyor = () => !!o;
    }

    // esya: yanına konan karşılaştırma eşyasının [en, boy] ölçüsü, model biriminde. Yeri piksel olarak döner.
    ciz(a, dt, esya) {
        const gl = this.gl, t = this.tuval, k = Math.min(devicePixelRatio || 1, 2);
        const g = Math.round(t.clientWidth * k), y = Math.round(t.clientHeight * k);
        if (!g || !y) return;
        if (t.width !== g || t.height !== y) { t.width = g; t.height = y; }
        if (!this.tutuluyor()) this.aci += dt * 0.0004;
        const c = Math.cos(this.aci), s = Math.sin(this.aci), ce = Math.cos(this.egim), se = Math.sin(this.egim);
        // Sütunlar modelin x, y, z eksenlerinin ekrandaki karşılığı
        const yon = [c, se * s, -ce * s, s, -se * c, ce * c, 0, ce, se];
        const m = this.modeller.al(a), en = g / y;
        if (m) this.modeller.golgele(m, yon, GUNES);
        gl.viewport(0, 0, g, y);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (!m) return;
        const dik = m.dik * ce + m.yan * Math.abs(se), ara = esya ? 0.14 : 0;
        let b = 0.94 * Math.min(en / m.yan, 1 / dik), x = 0, yer = null;
        if (esya) {
            b = 0.94 * Math.min((2 * en - ara) / (2 * m.yan + esya[0]), 1 / dik, 2 / esya[1]);
            const top = b * (2 * m.yan + esya[0]) + ara, px = t.clientHeight / 2, alt = Math.min(-b * dik, -b * esya[1] / 2);
            x = b * m.yan - top / 2;
            yer = { sol: (en + top / 2 - b * esya[0]) * px, alt: (1 + alt) * px, en: b * esya[0] * px, boy: b * esya[1] * px };
        }
        const u = [b / en, 0, 0, 0, 0, b, 0, 0, 0, 0, -0.5, 0, x / en, 0, 0, 1];
        this.modeller.basla(u, GUNES, [0, 0, 1]);
        this.modeller.ciz(a, [0, 0, 0], yon, 1, 1);
        return yer;
    }
}
