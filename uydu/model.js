// Uydu modellerinin çizimi. Hem haritadaki hem karttaki tuval bunu kullanır.
import { modelKur } from "./sekil.js";

const V = `#version 300 es
precision highp float;
layout(location=0)in vec3 a;layout(location=1)in vec3 b;layout(location=2)in vec3 c;
uniform mat4 u;uniform mat3 yon;uniform vec3 yer;uniform float boy;out vec3 n,r;
void main(){n=yon*b;r=c;gl_Position=u*vec4(yer+yon*a*boy,1.);}`;
const F = `#version 300 es
precision highp float;
in vec3 n,r;uniform vec3 gunes,bak;uniform float isik;out vec4 c;
// Çanak ve ince panellerin iki yüzü de görünür; normal hep göze çevrilir.
void main(){vec3 m=normalize(n);if(dot(m,bak)<0.)m=-m;float d=max(dot(m,gunes),0.)*isik,y=pow(max(dot(m,normalize(gunes+bak)),0.),24.)*isik;
c=vec4(r*(.34+.2*max(dot(m,bak),0.)+.85*d)+y*.3,1.);}`;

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
    constructor(gl) { this.gl = gl; this.o = program(gl, V, F); this.hazir = new Map(); }

    al(a) {
        let m = this.hazir.get(a);
        if (m) return m;
        const gl = this.gl, { v, ...olcu } = modelKur(a);
        m = { d: gl.createVertexArray(), n: v.length / 9, ...olcu };
        gl.bindVertexArray(m.d);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
        for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
        this.hazir.set(a, m);
        return m;
    }

    // bak: modelden göze doğru birim vektör
    basla(u, gunes, bak) {
        const gl = this.gl;
        gl.useProgram(this.o.p);
        gl.enable(gl.DEPTH_TEST);
        gl.uniformMatrix4fv(this.o.u.u, false, u);
        gl.uniform3fv(this.o.u.gunes, gunes);
        gl.uniform3fv(this.o.u.bak, bak);
    }

    ciz(a, yer, yon, boy, isik) {
        const gl = this.gl, m = this.al(a), u = this.o.u;
        gl.bindVertexArray(m.d);
        gl.uniformMatrix3fv(u.yon, false, yon);
        gl.uniform3fv(u.yer, yer);
        gl.uniform1f(u.boy, boy);
        gl.uniform1f(u.isik, isik);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
}

// Karttaki dönen model
export class Vitrin {
    constructor(tuval) {
        this.tuval = tuval;
        this.gl = tuval.getContext("webgl2", { antialias: true, alpha: true });
        this.modeller = new Modeller(this.gl);
        this.aci = 0.6; this.egim = 0.35;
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

    ciz(a, dt) {
        const gl = this.gl, t = this.tuval, k = Math.min(devicePixelRatio || 1, 2);
        const g = Math.round(t.clientWidth * k), y = Math.round(t.clientHeight * k);
        if (!g || !y) return;
        if (t.width !== g || t.height !== y) { t.width = g; t.height = y; }
        if (!this.tutuluyor()) this.aci += dt * 0.0004;
        gl.viewport(0, 0, g, y);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const c = Math.cos(this.aci), s = Math.sin(this.aci), ce = Math.cos(this.egim), se = Math.sin(this.egim);
        // Sütunlar modelin x, y, z eksenlerinin ekrandaki karşılığı
        const yon = [c, se * s, -ce * s, s, -se * c, ce * c, 0, ce, se];
        const m = this.modeller.al(a), en = g / y;
        const b = 0.94 * Math.min(en / m.yan, 1 / (m.dik * ce + m.yan * Math.abs(se)));
        const u = [b / en, 0, 0, 0, 0, b, 0, 0, 0, 0, -0.5, 0, 0, 0, 0, 1];
        this.modeller.basla(u, [0.45, 0.6, 0.66], [0, 0, 1]);
        this.modeller.ciz(a, [0, 0, 0], yon, 1, 1);
    }
}
