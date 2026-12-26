// Evren haritasının çizimi. Katmanlar uzaktan yakına doğru üst üste gelir;
// her katmanın ne zaman göründüğünü kameranın uzaklığı belirler.
import { YILDIZ, NOKTA, KURE, GALAKSI, AG, FON, SAMANYOLU, BULUTSU, FOTO, CISIM, CIZGI } from "./golge.js";
import { GURULTU } from "../ortak/golge.js";
import { glAc, programlar, doku, gurultuYap, hdrHatti, biriktirici, kayma } from "../ortak/gl.js";
import { AB, PC, KPC, MPC, topla, carp, nokta, capraz, boy, birim, yumusak, sinirla, tutulumdan, gezegen, diskArdi, GM } from "./konum.js";

const TUTULUM = [tutulumdan([1, 0, 0]), tutulumdan([0, 1, 0]), tutulumdan([0, 0, 1])];

export async function cizimKur(tuval) {
  const gl = glAc(tuval);
  const P = await programlar(gl, {
    gurultu: GURULTU, yildiz: YILDIZ, nokta: NOKTA, kure: KURE, galaksi: GALAKSI, ag: AG, fon: FON, samanyolu: SAMANYOLU, bulutsu: BULUTSU, foto: FOTO, cisim: CISIM, cizgi: CIZGI,
  });
  const bos = gl.createVertexArray();
  gl.bindVertexArray(bos);
  const gurultu = gurultuYap(gl, P.gurultu), hat = hdrHatti(gl, P), bulut = biriktirici(gl, P), gaz = biriktirici(gl, P);
  let bw = 1, bh = 1;
  // Samanyolu bulutları ağırdır, küçük çizilip biriktirilir; geri kalan her şey tam çözünürlükte
  function boyutla(oran) {
    const W = tuval.width, H = tuval.height;
    hat.boyutla(W, H);
    bw = Math.max(2, Math.round(W * oran)); bh = Math.max(2, Math.round(H * oran));
    bulut.boyutla(bw, bh, W, H);
    gaz.boyutla(bw, bh, W, H);
  }

  const dokular = {};
  function dokuYukle(ad, resim) {
    const t = (dokular[ad] = doku(gl, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, resim);
    gl.generateMipmap(gl.TEXTURE_2D);
    t.an = performance.now();
    t.en = resim.width;
    if (ad === "galaksi") noktaYukle("kol", kolYildizlari(50000, resim));
    return t;
  }
  const siyah = doku(gl, gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  // Nokta kümeleri: [yer, boyut, tür, düzgelenmiş mi, bayt kayması]; tamsayı alan için son değer true
  const BICIM = {
    yildiz: [8, [0, 2, gl.SHORT, true, 0], [1, 1, gl.UNSIGNED_SHORT, false, 4], [2, 2, gl.UNSIGNED_BYTE, false, 6]],
    galaksi: [20, [0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 1, gl.UNSIGNED_BYTE, false, 15], [3, 1, gl.UNSIGNED_SHORT, false, 16], [4, 2, gl.UNSIGNED_BYTE, false, 18]],
    ag: [8, [0, 4, gl.SHORT, false, 0, true]],
    kume: [12, [0, 3, gl.FLOAT, false, 0]],
    kol: [12, [0, 3, gl.FLOAT, false, 0]],
    ulker: [16, [0, 3, gl.FLOAT, false, 0], [1, 4, gl.UNSIGNED_BYTE, true, 12]],
    kure: [16, [0, 3, gl.FLOAT, false, 0], [1, 4, gl.UNSIGNED_BYTE, true, 12]],
    kusak: [12, [0, 3, gl.FLOAT, false, 0]],
    oort: [12, [0, 3, gl.FLOAT, false, 0]],
    kuiper: [12, [0, 3, gl.FLOAT, false, 0]],
    disk: [12, [0, 3, gl.FLOAT, false, 0]],
  };
  // Samanyolu'nun kollarına ve diskine serpilen temsilî yıldızlar (kpc, merkeze göre).
  // Koldakiler üstten haritanın çevresinden parlak yerlerine düşer.
  function kolYildizlari(n, harita) {
    let t = 7;
    const r = () => (t = (t * 48271) % 2147483647) / 2147483647, nor = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
    const v = new Float32Array(n * 3);
    let agir, top = 0;
    const N = 512;
    if (harita) {
      const al = (en) => {
        const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
        c.width = c.height = N;
        x.drawImage(harita, 0, 0, en, en);
        if (en < N) x.drawImage(c, 0, 0, en, en, 0, 0, N, N);
        return x.getImageData(0, 0, N, N).data;
      };
      const g = al(N), y = al(32);
      agir = new Float64Array(N * N);
      for (let i = 0; i < N * N; i++) agir[i] = top += Math.max(g[i * 4 + 2] - y[i * 4 + 2] - 6, 0) ** 1.3;
    }
    for (let i = 0; i < n; i++) {
      if (harita) {
        const a = r() * top;
        let s = 0, e = N * N - 1;
        while (s < e) { const o = (s + e) >> 1; if (agir[o] < a) s = o + 1; else e = o; }
        v.set([(0.5 - (Math.floor(s / N) + r()) / N) * 40, (0.5 - ((s % N) + r()) / N) * 40, nor() * 0.06], i * 3);
      } else {
        let R;
        do R = -4.2 * Math.log(r() * r()); while (R > 9 + 9 * r());
        const b = 2 * Math.PI * r();
        v.set([-R * Math.cos(b), R * Math.sin(b), nor() * 0.22], i * 3);
      }
    }
    return v;
  }
  // Asteroit kuşağı, Jüpiter'in önünde ve arkasındaki Truvalılar, Kuiper Kuşağı: tek tek cisimler temsilî,
  // uzaklık, basıklık ve eğim dağılımı gerçektekine göre (AB, Güneş merkezli)
  function kusak(n, uzak) {
    let t = 11;
    const r = () => (t = (t * 48271) % 2147483647) / 2147483647, ray = (s) => s * Math.sqrt(-2 * Math.log(r()));
    const j = gezegen("jupiter", Date.now()), jb = Math.atan2(nokta(j, TUTULUM[1]), nokta(j, TUTULUM[0]));
    const v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let a, e, eg, M = 2 * Math.PI * r();
      const truva = !uzak && r() < 0.09;
      if (truva) { a = 5.2 + 0.08 * (r() - 0.5); e = Math.min(ray(0.05), 0.2); eg = ray(0.17); }
      else if (uzak) {
        const s = r();
        if (s < 0.62) { a = 42 + 5.6 * r(); e = Math.min(ray(0.05), 0.2); eg = ray(r() < 0.6 ? 0.04 : 0.16); }
        else if (s < 0.84) { a = 39.4 + 0.4 * (r() - 0.5); e = 0.1 + 0.2 * r(); eg = ray(0.17); }
        else { a = 48 + 26 * r() ** 2; e = Math.min(1 - 36 / a, 0.6) * (0.5 + 0.5 * r()); eg = ray(0.2); }
      } else {
        // Kirkwood boşlukları: Jüpiter'le uyumlu dönen yörüngeler boştur
        do a = 2.1 + 1.25 * Math.sqrt(r()); while ([2.5, 2.82, 2.96, 3.28].some((g) => Math.abs(a - g) < 0.022));
        e = Math.min(ray(0.1), 0.32); eg = ray(0.11);
      }
      let E = M;
      for (let k = 0; k < 5; k++) E = M + e * Math.sin(E);
      const w = truva ? jb + (r() < 0.6 ? 1 : -1) * (Math.PI / 3) + 0.2 * (r() + r() - 1) * 1.6 : 2 * Math.PI * r(), dug = 2 * Math.PI * r();
      const R = a * (1 - e * Math.cos(E)), b = truva ? w : w + 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
      const z = R * Math.sin(eg) * Math.sin(b - dug), y = Math.sqrt(R * R - z * z);
      v.set(topla(topla(carp(TUTULUM[0], y * Math.cos(b)), TUTULUM[1], y * Math.sin(b)), TUTULUM[2], z), i * 3);
    }
    return v;
  }
  // Küresel küme: çekirdeği sıkışık, 75 parsekte biten, hafif basık yıldız topu. Renkler yaşlı bir kümenin yıldız türlerinden.
  function kureYildizlari(n) {
    let t = 23;
    const r = () => (t = (t * 48271) % 2147483647) / 2147483647, A = 4.6, S = 75, N = 1024, birikim = new Float64Array(N);
    for (let i = 1; i < N; i++) { const R = S * (i / N) ** 2; birikim[i] = birikim[i - 1] + (R * R * (2 * S * i) / (N * N)) / (1 + (R / A) ** 2) ** 1.9 * (1 - R / S); }
    const v = new ArrayBuffer(n * 16), f = new Float32Array(v), b = new Uint8Array(v);
    for (let i = 0; i < n; i++) {
      const a = r() * birikim[N - 1];
      let s = 1, e = N - 1;
      while (s < e) { const o = (s + e) >> 1; if (birikim[o] < a) s = o + 1; else e = o; }
      const R = S * ((s - r()) / N) ** 2, z = 2 * r() - 1, q = Math.sqrt(1 - z * z), h = 2 * Math.PI * r(), c = r();
      f.set([R * q * Math.cos(h), R * q * Math.sin(h), R * z * 0.83], i * 4);
      // Parlaklık 2 tabanında: sönük anakol, altdevler, kırmızı devler, mavi yatay kol yıldızları
      const [renk, p] = c < 0.83 ? [[255, 238, 214], -5.8 + 3 * r() ** 2] : c < 0.93 ? [[255, 222, 180], -2.4 + 1.6 * r()] : c < 0.965 ? [[255, 186 - 40 * r(), 112], -0.6 + 3.8 * r() ** 2.2] : [[172, 205, 255], -0.4 + 0.9 * r()];
      b.set([...renk, ((p + 6) / 10) * 255], i * 16 + 12);
    }
    return v;
  }
  // Ülker'in parlak yıldızları: fotoğraftaki yeri, derinliği (temsilî), 2 tabanında parlaklığı
  const ULKER = [[-0.2093, -0.0666, 0.02, -1.6], [-0.772, -0.1364, 0.1, -2.6], [0.6601, -0.0625, -0.08, -2.7], [0.3459, 0.3123, 0.05, -2.9], [0.1737, -0.3012, -0.04, -3.1],
    [0.5526, 0.4567, 0.09, -3.2], [-0.7785, -0.0142, 0.16, -4], [0.6855, 0.195, -0.14, -4.3], [0.3205, 0.5862, 0.12, -4.4], [0.2738, 0.5477, 0.06, -5]];
  function ulkerYildizlari(q) {
    const v = new ArrayBuffer(ULKER.length * 16), f = new Float32Array(v), b = new Uint8Array(v);
    ULKER.forEach(([x, y, z, p], i) => {
      const o = (q.boy[0] * (q.bakis + z)) / q.bakis, e = (n) => q.gok.slice(n * 3, n * 3 + 3);
      f.set(carp(topla(topla(carp(e(0), (x - q.boy[2]) * o), e(1), (y - q.boy[3]) * o), e(2), z), q.r / PC), i * 4);
      b.set([198, 222, 255, ((p + 6) / 10) * 255], i * 16 + 12);
    });
    return v;
  }
  // Oort Bulutu: 2 bin ile 100 bin AB arası. İçi basık, dışı küre. Hiç gözlenmedi; cisimlerin tümü temsilî.
  function oort(n) {
    let t = 31;
    const r = () => (t = (t * 48271) % 2147483647) / 2147483647, v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const R = 2000 * 50 ** (r() ** 0.36), kure = yumusak(Math.log10(R), 3.8, 4.4), z = (2 * r() - 1) * (0.3 + 0.7 * kure), h = 2 * Math.PI * r(), q = Math.sqrt(1 - z * z);
      v.set(topla(topla(carp(TUTULUM[0], R * q * Math.cos(h)), TUTULUM[1], R * q * Math.sin(h)), TUTULUM[2], R * z), i * 3);
    }
    return v;
  }
  const kumeler = { oort: [], kusak: [], kuiper: [], yildiz: [], galaksi: [], ag: [], kume: [], kure: [], ulker: [], kol: [], disk: [] };
  function noktaYukle(tur, veri) {
    const [adim, ...alan] = BICIM[tur], vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, veri, gl.STATIC_DRAW);
    for (const [y, n, t, duz, kay, tam] of alan) {
      gl.enableVertexAttribArray(y);
      if (tam) gl.vertexAttribIPointer(y, n, t, adim, kay);
      else gl.vertexAttribPointer(y, n, t, duz, adim, kay);
    }
    gl.bindVertexArray(bos);
    kumeler[tur].push({ vao, n: veri.byteLength / adim });
  }

  noktaYukle("disk", kolYildizlari(40000));
  noktaYukle("kusak", kusak(16000, false));
  noktaYukle("kuiper", kusak(14000, true));
  noktaYukle("oort", oort(22000));

  const cizgiVao = gl.createVertexArray(), cizgiB = gl.createBuffer();
  gl.bindVertexArray(cizgiVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, cizgiB);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(bos);

  const bagla = (i, t, hedef = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(hedef, t); };
  let kare = 0;

  // k: { yer, sag, yukari, ileri, aci, d }  yer metre; d: odağa uzaklık
  // s.kisik: yıldızların pozundan düşülecek kadir
  // s: { cisimler, cizgiler, fotolar, hareket, kat, poz, adim }
  function ciz(k, s) {
    kare = (kare + 1) % 4096;
    const W = tuval.width, H = tuval.height, aci = [k.aci * W / H, k.aci];
    const [kx, ky] = kayma(kare), jit = [(2 * kx) / W, (2 * ky) / H];
    const K = [...k.sag, ...k.yukari, ...k.ileri];
    const D = boy(k.yer), lg = Math.log10(Math.max(D, 1));
    const olcek = s.kat;
    const kur = (ad) => {
      const { p, u } = P[ad];
      gl.useProgram(p);
      gl.uniformMatrix3fv(u("uKam"), false, K);
      gl.uniform2f(u("uAci"), ...aci);
      gl.uniform2f(u("uKayma"), ...jit);
      gl.uniform1f(u("uH"), H);
      gl.uniform1f(u("uOlcek"), olcek);
      return u;
    };
    const topluCiz = (tur) => {
      for (const q of kumeler[tur]) { gl.bindVertexArray(q.vao); gl.drawArrays(gl.POINTS, 0, q.n); }
      gl.bindVertexArray(bos);
    };

    // Milyonlarca ışık yılı ölçeğinde galaksiler olduğundan büyük çizilir; yoksa birer noktadır
    const zl = Math.log10(k.d), buyut = 1 + (9 * yumusak(zl, 21.8, 22.9) + 14 * yumusak(zl, 23.45, 24.1)) * (1 - yumusak(zl, 24.3, 24.95));
    // Samanyolu dışarıdan
    const syA = yumusak(lg, 18.6, 19.9), sy = carp(topla(k.yer, GM, -1), 1 / buyut), sd = boy(sy);
    let u, bulutlar = null;
    if (syA > 0 && sd < 60 * MPC && dokular.galaksi && dokular.galaksiToz) {
      gl.disable(gl.BLEND);
      bulut.basla();
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // Yalnızca galaksinin ekranda kapladığı kare çizilir
      const R = 20.2 * KPC, v = carp(sy, -1), z = nokta(v, k.ileri);
      let kutu = [0, 0, bw, bh];
      if (sd > R * 1.3) {
        const m = [nokta(v, k.sag) / z / aci[0], nokta(v, k.yukari) / z / aci[1]], r = (R / Math.sqrt(sd * sd - R * R)) * (1 + m[0] ** 2 + m[1] ** 2) * 1.15;
        const x0 = Math.floor((m[0] - r / aci[0] + 1) * bw / 2) - 2, y0 = Math.floor((m[1] - r / aci[1] + 1) * bh / 2) - 2;
        const x1 = Math.ceil((m[0] + r / aci[0] + 1) * bw / 2) + 2, y1 = Math.ceil((m[1] + r / aci[1] + 1) * bh / 2) + 2;
        kutu = z > 0 ? [sinirla(x0, 0, bw), sinirla(y0, 0, bh), sinirla(x1, 0, bw), sinirla(y1, 0, bh)] : [0, 0, 0, 0];
      }
      if (kutu[2] > kutu[0] && kutu[3] > kutu[1]) {
        u = kur("samanyolu");
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(kutu[0], kutu[1], kutu[2] - kutu[0], kutu[3] - kutu[1]);
        gl.uniform2f(u("uKayma"), (2 * kx) / bw, (2 * ky) / bh);
        gl.uniform2f(u("uBoyut"), bw, bh);
        gl.uniform3f(u("uKonum"), ...carp(sy, 1 / KPC));
        gl.uniform1f(u("uAgirlik"), syA * (0.12 + 0.88 * yumusak(Math.log10(Math.max(sd, 1)), 18.8, 20.6)));
        gl.uniform1f(u("uPoz"), 10 ** (-2 * (1 - yumusak(zl, 19.5, 21.05))));
        gl.uniform1f(u("uKare"), kare % 64);
        gl.uniform1i(u("uAdim"), s.adim);
        bagla(0, gurultu, gl.TEXTURE_3D);
        gl.uniform1i(u("uGurultu"), 0);
        bagla(1, dokular.galaksi); bagla(2, dokular.galaksiToz);
        gl.uniform1i(u("uHarita"), 1);
        gl.uniform1i(u("uToz"), 2);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
        bulutlar = bulut.bitir(0.06 + 0.49 * s.hareket, s.hareket, [-kx, -ky]);
      }
    }
    if (!bulutlar) bulut.sifirla();

    // Fotoğraftan çizilen bulutsular ve galaksiler: uzaktan yakına, her biri kendi karesinde
    let gazlar = null;
    const gorunen = s.fotolar.filter((q) => dokular[q.doku]).map((q) => ({ ...q, v: carp(topla(q.yer, k.yer, -1), q.tip === undefined ? 1 / buyut : 1) })).map((q) => ({ ...q, uz: boy(q.v), z: nokta(q.v, k.ileri) }))
      .map((q) => ({ ...q, gor: q.tip === undefined ? yumusak((q.r / q.uz / aci[1]) * H, 8, 26) * Math.min(1, (performance.now() - dokular[q.doku].an) / 600) : 1 }))
      .filter((q) => q.uz < q.r || (q.z > 0 && (q.r / q.uz / aci[1]) * bh > 3 && q.gor > 0)).sort((p, q) => q.uz - p.uz);
    if (gorunen.length) {
      gl.disable(gl.BLEND);
      gaz.basla();
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);
      for (const q of gorunen) {
        let x0 = 0, y0 = 0, x1 = bw, y1 = bh;
        if (q.uz > q.r * 1.3) {
          const m = [nokta(q.v, k.sag) / q.z / aci[0], nokta(q.v, k.yukari) / q.z / aci[1]], a = (q.r / Math.sqrt(q.uz ** 2 - q.r ** 2)) * (1 + (m[0] * aci[0]) ** 2 + (m[1] * aci[1]) ** 2) * 1.05;
          x0 = sinirla(Math.floor((m[0] - a / aci[0] + 1) * bw / 2) - 1, 0, bw); x1 = sinirla(Math.ceil((m[0] + a / aci[0] + 1) * bw / 2) + 1, 0, bw);
          y0 = sinirla(Math.floor((m[1] - a / aci[1] + 1) * bh / 2) - 1, 0, bh); y1 = sinirla(Math.ceil((m[1] + a / aci[1] + 1) * bh / 2) + 1, 0, bh);
        }
        if (x1 <= x0 || y1 <= y0) continue;
        gl.scissor(x0, y0, x1 - x0, y1 - y0);
        const gal = q.tip === undefined;
        u = kur(gal ? "foto" : "bulutsu");
        gl.uniform2f(u("uKayma"), (2 * kx) / bw, (2 * ky) / bh);
        gl.uniform2f(u("uBoyut"), bw, bh);
        gl.uniform1f(u("uKare"), kare % 64);
        gl.uniform3f(u("uKonum"), ...carp(q.v, -1 / q.birim));
        // Disksiz galaksinin fotoğrafı kameraya döner
        let gok = q.gok, bakis = q.bakis;
        if (gal && !q.bicim[2]) {
          const f = birim(q.v), y = topla(q.gok.slice(3, 6), f, -nokta(q.gok.slice(3, 6), f)), yu = boy(y) > 0.05 ? birim(y) : k.yukari;
          gok = [...capraz(f, yu), ...yu, ...f];
          bakis = q.uz / q.birim;
        }
        gl.uniformMatrix3fv(u("uGok"), false, gok);
        gl.uniform4f(u("uFotoBoy"), ...q.boy);
        gl.uniform1f(u("uBakis"), bakis);
        bagla(1, dokular[q.doku]);
        gl.uniform1i(u("uFoto"), 1);
        // İçine girince soluklaşır
        gl.uniform1f(u("uAgirlik"), (gal ? q.gor * (1 - 0.94 * syA * yumusak(zl, 19.8, 20.2) * diskArdi(k.yer, q.yer)) : yumusak((q.r / q.uz / aci[1]) * bh, 6, 30)) * yumusak(q.uz / q.r, 0.1, gal ? 0.7 : 1.2));
        if (gal) {
          gl.uniform3f(u("uDik"), ...q.dik);
          gl.uniform4f(u("uBicim"), ...q.bicim);
          gl.uniform1f(u("uAyar"), q.ayar * (0.94 + Math.min(buyut, 10) * 0.06) * (0.12 + 0.88 * yumusak(lg, 19.6, 20.9)));
          gl.uniform1f(u("uPiksel"), (1.5 * aci[1]) / H);
        } else {
          bagla(0, gurultu, gl.TEXTURE_3D);
          gl.uniform1i(u("uGurultu"), 0);
          gl.uniform1f(u("uYildiz"), Math.max(0.8, (s.kat * bh) / H));
          gl.uniform1i(u("uTip"), q.tip);
          gl.uniform1f(u("uLod"), Math.max(0, Math.log2(((2 * aci[1]) / H) * Math.max(q.uz / q.birim, 0.3) * dokular[q.doku].en / (2 * q.boy[0]))));
          gl.uniform1i(u("uAdim"), Math.round(s.adim * 1.1));
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gazlar = gaz.bitir(0.06 + 0.49 * s.hareket, s.hareket, [-kx, -ky]);
    } else gaz.sifirla();

    hat.basla();
    gl.disable(gl.BLEND);

    // En arkada gökyüzü
    u = kur("fon");
    gl.uniform2f(u("uBoyut"), W, H);
    gl.uniform1f(u("uIc"), dokular.samanyolu ? 1 - yumusak(lg, 18.6, 19.7) : 0);
    gl.uniform1f(u("uDis"), dokular.arkaPlan ? yumusak(lg, 25.7, 26.5) : 0);
    gl.uniform3f(u("uKonum"), ...carp(k.yer, 1 / (MPC * 1000)));
    bagla(0, dokular.samanyolu ?? siyah); bagla(1, dokular.arkaPlan ?? siyah);
    gl.uniform1i(u("uSamanyolu"), 0); gl.uniform1i(u("uArkaPlan"), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const agA = yumusak(lg, 23.6, 25);
    if (agA > 0 && kumeler.ag.length) {
      u = kur("ag");
      gl.uniform3f(u("uKonum"), ...carp(k.yer, 1 / MPC));
      gl.uniform1f(u("uD"), D / MPC);
      const n = kumeler.ag.reduce((t, q) => t + q.n, 0);
      gl.uniform1f(u("uAgirlik"), agA * 0.032 * (1 - 0.86 * yumusak(lg, 25.3, 26.3)) * (1 - 0.76 * yumusak(lg, 26, 26.9)) * (1e6 / n) ** 0.7 * 2.4);
      topluCiz("ag");
    }

    const galA = yumusak(lg, 20.3, 21.6);
    if (galA > 0 && kumeler.galaksi.length) {
      u = kur("galaksi");
      gl.uniform3f(u("uKonum"), ...carp(k.yer, 1 / MPC));
      // Galaksilere yakından bakarken de komşular görünür kalsın
      gl.uniform1f(u("uD"), sinirla(k.d / MPC, 1.5, 900));
      gl.uniform1f(u("uBuyut"), buyut);
      gl.uniform1f(u("uAg"), yumusak(zl, 23.7, 24.5));
      gl.uniform1f(u("uAgirlik"), (1 + Math.min(buyut, 10) * 0.1) * galA * (1 - 0.93 * yumusak(lg, 24.2, 25.2)));
      const gizli = new Float32Array(64);
      gorunen.filter((q) => q.tip === undefined).flatMap((q) => q.ayni.map((y) => [...carp(y, 1 / MPC), q.gor])).slice(0, 16).forEach((q, i) => gizli.set(q, i * 4));
      gl.uniform4fv(u("uGizli"), gizli);
      bagla(0, gurultu, gl.TEXTURE_3D);
      gl.uniform1i(u("uGurultu"), 0);
      topluCiz("galaksi");
    }

    if (bulutlar) {
      const { p, u: b } = P.kopya;
      gl.useProgram(p);
      bagla(0, bulutlar.t);
      gl.uniform1i(b("uKaynak"), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (syA > 0 && sd < 60 * MPC) {
      const yil = !dokular.galaksi ? 0 : syA * yumusak(Math.log10(Math.max(sd, 1)), 19.9, 20.6) * (1 - yumusak(lg, 21.4, 22.2))
        * (1 - 0.9 * (1 - yumusak(Math.abs(sy[2]) / sd, 0.04, 0.28)) * yumusak(Math.log10(Math.max(sd, 1)), 20.6, 20.9));   // yandan bakınca tozun arkasında kalırlar
      if (yil > 0) {
        u = kur("nokta");
        gl.uniform3f(u("uKonum"), ...carp(sy, 1 / KPC));
        // Yaklaştıkça tek tek yıldızlar seçilir
        const yk = 1 - yumusak(zl, 20.3, 21.05), kat = 1 + 5 * yk;
        gl.uniform1f(u("uBoy"), 0.55 + 0.3 * yk);
        gl.uniform1f(u("uCesit"), 1);
        gl.uniform3f(u("uRenk"), 0.1 * yil * kat, 0.13 * yil * kat, 0.19 * yil * kat);
        topluCiz("kol");
        gl.uniform3f(u("uRenk"), 0.1 * yil * kat, 0.078 * yil * kat, 0.055 * yil * kat);
        topluCiz("disk");
        gl.uniform1f(u("uCesit"), 0);
      }
      const kA = syA * (1 - yumusak(lg, 21.8, 22.8));
      if (kA > 0 && kumeler.kume.length) {
        u = kur("nokta");
        gl.uniform3f(u("uKonum"), ...carp(k.yer, 1 / KPC));
        gl.uniform3f(u("uRenk"), 0.34 * kA, 0.27 * kA, 0.19 * kA);
        gl.uniform1f(u("uBoy"), 1.15);
        topluCiz("kume");
      }
    }

    // Birkaç piksele indiğinde Samanyolu da öbür galaksiler gibi nokta olur
    const uzA = yumusak(lg, 23.7, 24.2) * (1 - yumusak(lg, 24.3, 25.2));
    if (uzA > 0) {
      u = kur("nokta");
      gl.uniform3f(u("uKonum"), ...carp(sy, 1 / sd));
      gl.uniform3f(u("uRenk"), 1.6 * uzA, 1.45 * uzA, 1.3 * uzA);
      gl.uniform1f(u("uBoy"), 2);
      gl.vertexAttrib3f(0, 0, 0, 0);
      gl.drawArrays(gl.POINTS, 0, 1);
    }

    const yA = (1 - yumusak(lg, 19.4, 20.6)) / (1 + (D / (170 * PC)) ** 1.25);
    if (yA > 0 && kumeler.yildiz.length) {
      u = kur("yildiz");
      gl.uniform3f(u("uKonum"), ...carp(k.yer, 1 / PC));
      // Uzaklaştıkça pozlama artar; yoksa yıldızlar birkaç yüz ışık yılı ötede görünmez olur
      gl.uniform1f(u("uSinir"), 4.6 + 4 * Math.log10(Math.max(1, D / (40 * PC))) - (s.kisik ?? 0));
      gl.uniform1f(u("uAgirlik"), yA);
      const ulker = gorunen.find((q) => q.tip === 3), w = ulker ? yumusak((ulker.r / ulker.uz / aci[1]) * bh, 6, 30) : 0;
      gl.uniform4f(u("uUlker"), ...(ulker ? birim(ulker.yer) : [0, 0, 0]), w);
      topluCiz("yildiz");
      if (w > 0) {
        if (!kumeler.ulker.length) noktaYukle("ulker", ulkerYildizlari(ulker));
        u = kur("kure");
        gl.uniform3f(u("uKonum"), ...carp(ulker.v, -1 / PC));
        gl.uniform1f(u("uAgirlik"), w);
        gl.uniform1f(u("uBoy"), 2.6 * yumusak((ulker.r / ulker.uz / aci[1]) * H, 60, 500));
        topluCiz("ulker");
      }
    }

    if (s.kure) {
      const v = topla(k.yer, s.kure, -1), a = 1 - yumusak(Math.log10(boy(v)), 19.5, 20.2);
      if (a > 0) {
        if (!kumeler.kure.length) noktaYukle("kure", kureYildizlari(90000));
        u = kur("kure");
        gl.uniform3f(u("uKonum"), ...carp(v, 1 / PC));
        gl.uniform1f(u("uAgirlik"), a);
        gl.uniform1f(u("uBoy"), 0);
        topluCiz("kure");
      }
    }

    if (gazlar) {
      const { p, u: b } = P.kopya;
      gl.useProgram(p);
      bagla(0, gazlar.t);
      gl.uniform1i(b("uKaynak"), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Kuşaklar yalnız Güneş Sistemi'ne uzaktan bakarken
    const kuA = yumusak(zl, 11.5, 12.2) * (1 - yumusak(lg, 13.7, 14.5));
    if (kuA > 0) {
      u = kur("nokta");
      gl.uniform3f(u("uKonum"), ...carp(k.yer, 1 / AB));
      gl.uniform1f(u("uCesit"), 1);
      gl.uniform1f(u("uBoy"), 0.5);
      gl.uniform3f(u("uRenk"), ...carp([0.21, 0.17, 0.12], kuA * (2.4 - 1.4 * yumusak(zl, 12.2, 12.9))));
      topluCiz("kusak");
      gl.uniform3f(u("uRenk"), 0.2 * kuA, 0.28 * kuA, 0.42 * kuA);
      topluCiz("kuiper");
      gl.uniform1f(u("uCesit"), 0);
    }

    const ooA = yumusak(zl, 14.4, 15.4) * (1 - yumusak(lg, 16.9, 17.4));
    if (ooA > 0) {
      u = kur("nokta");
      gl.uniform3f(u("uKonum"), ...carp(k.yer, 1 / AB));
      gl.uniform1f(u("uCesit"), 1);
      gl.uniform1f(u("uBoy"), 0.5);
      gl.uniform3f(u("uRenk"), 0.3 * ooA, 0.45 * ooA, 0.66 * ooA);
      topluCiz("oort");
      gl.uniform1f(u("uCesit"), 0);
    }

    // Yörünge çizgileri
    if (s.cizgiler.length) {
      u = kur("cizgi");
      gl.bindVertexArray(cizgiVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, cizgiB);
      for (const c of s.cizgiler) {
        const n = c.noktalar.length, v = new Float32Array(n * 4);
        c.noktalar.forEach((q, i) => {
          const r = topla(topla(q, c.merkez), k.yer, -1);
          v.set([r[0] / k.d, r[1] / k.d, r[2] / k.d, c.a * (0.18 + 0.82 * (i / (n - 1)) ** 1.5)], i * 4);
        });
        gl.bufferData(gl.ARRAY_BUFFER, v, gl.STREAM_DRAW);
        gl.uniform3f(u("uRenk"), ...c.renk);
        // Sık pikselli ekranda çizgi incecik kalmasın diye bir piksel yana ikinci kez çizilir
        for (let i = 0; i < (olcek > 1.4 ? 2 : 1); i++) {
          gl.uniform2f(u("uKayma"), jit[0] + (i * 1.4) / W, jit[1] + (i * 1.4) / H);
          gl.drawArrays(gl.LINE_STRIP, 0, n);
        }
      }
      gl.bindVertexArray(bos);
    }

    // Cisimler uzaktan yakına. Küçücük kalan cisim nokta olarak çizilir.
    const eksen = (v) => [nokta(v, k.sag), nokta(v, k.yukari), nokta(v, k.ileri)];
    const pik = (2 * k.aci) / H;
    const sirali = s.cisimler.map((c) => ({ c, v: topla(c.yer, k.yer, -1) })).map((q) => ({ ...q, u: boy(q.v) })).sort((p, q) => q.u - p.u);
    for (const { c, v, u: uz } of sirali) {
      const px = c.r / uz / pik, kv = eksen(v);
      if (px < 2.5) {
        const a = c.nokta(uz) * (1 - yumusak(px, 1.2, 2.5));
        if (a > 0.002 && kv[2] > 0) {
          u = kur("nokta");
          const b = carp(birim(v), 1);
          gl.uniform3f(u("uKonum"), -b[0], -b[1], -b[2]);
          gl.uniform3f(u("uRenk"), ...carp(c.renk, Math.min(a, 6)));
          gl.uniform1f(u("uBoy"), 1.6 + 1.5 * Math.sqrt(Math.max(a, 0)));
          gl.vertexAttrib3f(0, 0, 0, 0);
          gl.drawArrays(gl.POINTS, 0, 1);
        }
        if (px < 1.2) continue;
      }
      if (kv[2] < -c.r * 3) continue;
      u = kur("cisim");
      gl.uniform3f(u("uYer"), ...carp(kv, 1 / c.r));
      gl.uniform1f(u("uKutu"), c.tip === 3 || c.tip === 6 ? 2.35 : c.tip === 2 || c.tip === 5 ? 2.9 : 1.12);
      gl.uniform3f(u("uIsik"), ...eksen(birim(carp(c.yer, -1))));
      gl.uniformMatrix3fv(u("uGovde"), false, c.eksen.flatMap(eksen));
      gl.uniform1i(u("uTip"), c.tip);
      gl.uniform1f(u("uPiksel"), pik);
      gl.uniform1f(u("uParlak"), c.parlak ?? 1);
      gl.uniform1f(u("uKabarti"), c.kabarti ?? 0);
      gl.uniform3f(u("uRenk"), ...c.renk);
      bagla(0, dokular[c.doku] ?? siyah); bagla(1, (c.tip === 3 ? dokular["saturn-halka"] : dokular.gece) ?? siyah);
      bagla(2, gurultu, gl.TEXTURE_3D);
      bagla(3, dokular[c.doku + "-k"] ?? siyah); bagla(4, dokular.bulut ?? siyah);
      gl.uniform1i(u("uEgimler"), 3); gl.uniform1i(u("uBulut"), 4);
      gl.uniform1f(u("uEgim"), dokular[c.doku + "-k"] ? c.egim : 0);
      gl.uniform1f(u("uHava"), c.hava?.[0] ?? 0);
      gl.uniform3f(u("uHavaRenk"), ...(c.hava?.[1] ?? [0, 0, 0]));
      gl.uniform1i(u("uYuzey"), 0); gl.uniform1i(u("uGece"), 1); gl.uniform1i(u("uGurultu"), 2);
      gl.uniform1f(u("uZaman"), (performance.now() / 1000) % 36000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
    hat.bitir({ oran: 0.12 + 0.88 * s.hareket, hareket: 0, kay: [0, 0], poz: s.poz, karart: 1, kare });
  }

  return { gl, ciz, boyutla, dokuYukle, noktaYukle, varMi: (ad) => ad in dokular };
}
