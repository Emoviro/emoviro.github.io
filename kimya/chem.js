// Kimya motoru. Miktarlar mmol, hacimler mL, derişimler mol/L (mmol/mL).
// Denge sabitleri 25 °C içindir; aktiflik katsayıları 1 kabul edilir.
(function (root) {
  const KW = 1e-14;
  const LN10 = Math.LN10;

  // Asit-baz ve hidroliz türleri. Her bileşenin çözünen türleri:
  // [yük, log K, H⁺ sayısı, oluşum entalpisi farkı]; derişim ∝ K·[H⁺]^h
  // Birinci tür her zaman serbest iyondur.
  const COMP = {
    Na: { hf: 0, sp: [[1, 0, 0, 0]] },
    K: { hf: 0, sp: [[1, 0, 0, 0]] },
    Cl: { hf: 0, sp: [[-1, 0, 0, 0]] },
    NO3: { hf: 0, sp: [[-1, 0, 0, 0]] },
    I: { hf: -55.2, sp: [[-1, 0, 0, 0]] },
    IO3: { hf: 636.1, sp: [[-1, 0, 0, 0]] },
    I2: { hf: 22.6, sp: [[0, 0, 0, 0]] },
    Ba: { hf: 0, sp: [[2, 0, 0, 0]] },
    Mg: { hf: -466.9, sp: [[2, 0, 0, 0], [1, -11.4, -1, 50]] },
    Zn: { hf: -153.9, sp: [[2, 0, 0, 0], [1, -9.0, -1, 50], [-2, 15.5 - 56, -4, 178]] },
    Cu: { hf: 64.8, sp: [[2, 0, 0, 0], [1, -7.6, -1, 40]] },
    Pb: { hf: -1.7, sp: [[2, 0, 0, 0], [1, -7.7, -1, 40], [-1, 13.9 - 42, -3, 120]] },
    Ag: { hf: 105.6, sp: [[1, 0, 0, 0]] },
    SO4: { hf: 0, sp: [[-2, 0, 0, 0], [-1, 1.99, 1, 22]] },
    CO3: { hf: 0, sp: [[-2, 0, 0, 0], [-1, 10.33, 1, -14.7], [0, 16.68, 2, -23.9]] },
    Ac: { hf: 0, sp: [[-1, 0, 0, 0], [0, 4.76, 1, 0.4]] },
  };

  // Katılar (ve CO₂ gazı). oh: çözünürlük çarpımındaki [OH⁻] üssü.
  // dh: iyonlarına göre entalpi (kJ/mol), suyun H⁺ vermesi üzerinden.
  const SOLID = {
    AgCl: { ions: { Ag: 1, Cl: 1 }, oh: 0, pk: 9.75, dh: -65.4 },
    AgI: { ions: { Ag: 1, I: 1 }, oh: 0, pk: 16.07, dh: -112.2 },
    Ag2CO3: { ions: { Ag: 2, CO3: 1 }, oh: 0, pk: 11.07, dh: -39.9 },
    Ag2SO4: { ions: { Ag: 2, SO4: 1 }, oh: 0, pk: 4.92, dh: -17.8 },
    Ag2O: { ions: { Ag: 2 }, oh: 2, pk: 15.4, dh: 43.5 },
    AgAc: { ions: { Ag: 1, Ac: 1 }, oh: 0, pk: 2.71, dh: -20 },
    PbI2: { ions: { Pb: 1, I: 2 }, oh: 0, pk: 8.01, dh: -63.4 },
    PbCl2: { ions: { Pb: 1, Cl: 2 }, oh: 0, pk: 4.77, dh: -23.3 },
    PbSO4: { ions: { Pb: 1, SO4: 1 }, oh: 0, pk: 7.6, dh: -9 },
    PbCO3: { ions: { Pb: 1, CO3: 1 }, oh: 0, pk: 13.13, dh: -20.3 },
    PbOH2: { ions: { Pb: 1 }, oh: 2, pk: 14.92, dh: 57.4 },
    BaSO4: { ions: { Ba: 1, SO4: 1 }, oh: 0, pk: 9.97, dh: -26.3 },
    BaCO3: { ions: { Ba: 1, CO3: 1 }, oh: 0, pk: 8.59, dh: -1.6 },
    CuOH2: { ions: { Cu: 1 }, oh: 2, pk: 19.32, dh: 57.0 },
    Cu2OH2CO3: { ions: { Cu: 2, CO3: 1 }, oh: 2, pk: 33.2, dh: 67.7 },
    MgOH2: { ions: { Mg: 1 }, oh: 2, pk: 11.25, dh: 114.0 },
    MgCO3: { ions: { Mg: 1, CO3: 1 }, oh: 0, pk: 5.17, dh: 48.2 },
    ZnOH2: { ions: { Zn: 1 }, oh: 2, pk: 16.5, dh: 83.6 },
    ZnCO3: { ions: { Zn: 1, CO3: 1 }, oh: 0, pk: 10.84, dh: 18.2 },
    // Köpürme: çözünen CO₂, 1 atm'deki doygunluğu (0,034 M) aşınca gaz çıkar.
    CO2: { ions: { CO3: 1 }, oh: -2, pk: -(Math.log10(0.034) - 16.68 + 28), dh: -3.6, gas: true },
  };
  const CUI_HF = -67.8;

  const METALS = {
    Mg: { E: -2.37, z: 2, acid: 0.9 },
    Zn: { E: -0.76, z: 2, acid: 0.22 },
    Pb: { E: -0.13, z: 2, acid: 0 },
    Cu: { E: 0.34, z: 2, acid: 0 },
    Ag: { E: 0.8, z: 1, acid: 0 },
  };

  const empty = () => ({ V: 0, T: 22, n: {}, s: {}, m: {}, ind: {}, CuI: 0, pH: 7, H2: 0, CO2: 0 });
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const add = (o, k, v) => { o[k] = (o[k] || 0) + v; if (o[k] < 1e-12) delete o[k]; };

  // Verilen pH'ta serbest iyon kesri ve ortalama yük
  function speciate(pH) {
    const free = {}, z = {}, frac = {};
    for (const k in COMP) {
      const w = COMP[k].sp.map((s) => Math.pow(10, s[1] - s[2] * pH));
      const sum = w.reduce((a, b) => a + b, 0);
      frac[k] = w.map((x) => x / sum);
      free[k] = frac[k][0];
      z[k] = COMP[k].sp.reduce((a, s, i) => a + s[0] * frac[k][i], 0);
    }
    return { free, z, frac };
  }

  // Sabit pH'ta çökelme dengesi. Her adım bir katıyı doygunluğa getirir ya da
  // ortak iyonlu iki katı arasında değişim yapar; serbest enerji dışbükey
  // olduğundan sıralı adımlar tek dengeye yakınsar.
  function precipitate(tot, sol, dirs, V, pH, sp) {
    const lOH = pH - 14;
    const d = { ...tot };
    for (const k in sol) for (const i in SOLID[k].ions) d[i] -= sol[k] * SOLID[k].ions[i];
    for (const i in d) if (d[i] < 0) d[i] = 0;
    for (let sweep = 0; sweep < 200; sweep++) {
      let moved = 0;
      for (const dir of dirs) {
        const c = dir.pk0 + dir.oh * lOH;
        const f = (x) => {
          let v = c;
          for (const i in dir.ions) {
            const nu = dir.ions[i], q = (d[i] - nu * x) * sp.free[i] / V;
            v += nu * (q > 0 ? Math.log10(q) : -300);
          }
          return v;
        };
        let lo = -Infinity, hi = Infinity;
        for (const k in dir.solids) {
          const nu = dir.solids[k];
          if (nu > 0) lo = Math.max(lo, -sol[k] / nu); else hi = Math.min(hi, sol[k] / -nu);
        }
        for (const i in dir.ions) {
          const nu = dir.ions[i];
          if (nu > 0) hi = Math.min(hi, d[i] / nu); else lo = Math.max(lo, d[i] / nu);
        }
        if (!(hi - lo > 1e-13)) continue;
        let x;
        if (f(lo) <= 0) x = lo;
        else if (f(hi) >= 0) x = hi;
        else {
          let a = lo, b = hi;
          for (let i = 0; i < 46; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m; }
          x = (a + b) / 2;
        }
        if (Math.abs(x) < 1e-13) continue;
        for (const k in dir.solids) sol[k] = Math.max(0, sol[k] + dir.solids[k] * x);
        for (const i in dir.ions) d[i] = Math.max(0, d[i] - dir.ions[i] * x);
        moved = Math.max(moved, Math.abs(x));
      }
      if (moved < 1e-9) break;
    }
    return d;
  }

  function directions(tot) {
    const ks = Object.keys(SOLID).filter((k) => Object.keys(SOLID[k].ions).every((i) => tot[i] > 1e-9));
    const dirs = ks.map((k) => ({ solids: { [k]: 1 }, ions: SOLID[k].ions, oh: SOLID[k].oh, pk0: SOLID[k].pk }));
    for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
      const A = SOLID[ks[a]], B = SOLID[ks[b]];
      for (const i in A.ions) if (B.ions[i]) {
        const r = A.ions[i] / B.ions[i], ions = {};
        for (const j in A.ions) ions[j] = A.ions[j];
        for (const j in B.ions) ions[j] = (ions[j] || 0) - r * B.ions[j];
        for (const j in ions) if (!ions[j]) delete ions[j];
        dirs.push({ solids: { [ks[a]]: 1, [ks[b]]: -r }, ions, oh: A.oh - r * B.oh, pk0: A.pk - r * B.pk });
      }
    }
    return { ks, dirs };
  }

  // pH, yük denkliğinden ikiye bölme ile bulunur.
  function equilibrate(st) {
    if (st.V <= 0) return st;
    const tot = { ...st.n };
    for (const k in st.s) for (const i in SOLID[k].ions) tot[i] = (tot[i] || 0) + st.s[k] * SOLID[k].ions[i];
    const { ks, dirs } = directions(tot);
    const sol = {};
    for (const k of ks) sol[k] = st.s[k] || 0;
    let lo = -1.5, hi = 15.5, d = tot;
    for (let it = 0; it < 44; it++) {
      const pH = (lo + hi) / 2, sp = speciate(pH);
      d = precipitate(tot, sol, dirs, st.V, pH, sp);
      let q = (Math.pow(10, -pH) - KW * Math.pow(10, pH)) * st.V;
      for (const i in d) q += d[i] * sp.z[i];
      if (q > 0) lo = pH; else hi = pH;
    }
    st.pH = (lo + hi) / 2;
    st.n = {}; st.s = {};
    for (const i in d) if (d[i] > 1e-10) st.n[i] = d[i];
    for (const k of ks) if (sol[k] > 1e-7) { if (SOLID[k].gas) st.CO2 += sol[k]; else st.s[k] = sol[k]; }
      else if (sol[k] > 0) for (const i in SOLID[k].ions) st.n[i] = (st.n[i] || 0) + sol[k] * SOLID[k].ions[i];
    return st;
  }

  // İyodür içeren hızlı yükseltgenme-indirgenmeler
  function iodine(st) {
    for (let k = 0; k < 40; k++) {
      const cu = st.n.Cu || 0, i = st.n.I || 0;
      const x = Math.min(cu, i / 2);
      if (x > 1e-4 * st.V / 10) {
        add(st.n, 'Cu', -x); add(st.n, 'I', -2 * x); add(st.n, 'I2', x / 2); st.CuI += x;
        equilibrate(st); continue;
      }
      const i2 = st.n.I2 || 0;
      if (i2 > 1e-5 && st.pH > 10) {
        const y = Math.min(i2 / 3, KW * Math.pow(10, st.pH) * st.V / 8);
        add(st.n, 'I2', -3 * y); add(st.n, 'I', 5 * y); add(st.n, 'IO3', y);
        equilibrate(st); continue;
      }
      const io = st.n.IO3 || 0;
      if (io > 1e-5 && i > 1e-5 && st.pH < 5) {
        const y = Math.min(io, i / 5, Math.pow(10, -st.pH) * st.V / 8);
        if (y < 1e-6) break;
        add(st.n, 'IO3', -y); add(st.n, 'I', -5 * y); add(st.n, 'I2', 3 * y);
        equilibrate(st); continue;
      }
      break;
    }
    return st;
  }

  // Toplam entalpi (J); H⁺ ve H₂O sıfır kabul edilir.
  function enthalpy(st) {
    if (st.V <= 0) return 0;
    const { frac } = speciate(st.pH);
    let h = KW * Math.pow(10, st.pH) * st.V * 55.8;
    for (const i in st.n) h += st.n[i] * (COMP[i].hf + COMP[i].sp.reduce((a, s, j) => a + s[3] * frac[i][j], 0));
    for (const k in st.s) {
      h += st.s[k] * SOLID[k].dh;
      for (const i in SOLID[k].ions) h += st.s[k] * SOLID[k].ions[i] * COMP[i].hf;
    }
    return h + st.CuI * CUI_HF + st.CO2 * SOLID.CO2.dh;
  }

  function solution(def, mL) {
    const st = empty();
    st.V = mL;
    for (const i in def) st.n[i] = def[i] * mL;
    return equilibrate(st);
  }

  // Bir çözeltiyi kaba ekler; açığa çıkan ısı sıcaklığa yansır.
  function pour(st, def, mL, T = 22) {
    const p = solution(def, mL);
    const before = enthalpy(st) + enthalpy(p);
    const V = st.V + mL;
    st.T = (st.T * st.V + T * mL) / V;
    st.V = V;
    for (const i in p.n) st.n[i] = (st.n[i] || 0) + p.n[i];
    for (const k in p.s) st.s[k] = (st.s[k] || 0) + p.s[k];
    equilibrate(st);
    iodine(st);
    st.T += (before - enthalpy(st)) / (V * 4.18);
    return st;
  }

  // Metallerin dt saniyelik tepkimesi. Hız sabitleri gösterim içindir;
  // hangi tepkimenin olacağını standart potansiyeller belirler.
  function react(st, dt) {
    if (st.V <= 0) return [];
    const out = [];
    const before = enthalpy(st);
    let changed = false;
    for (const M in METALS) {
      if (!(st.m[M] > 0)) continue;
      const me = METALS[M];
      for (const X in METALS) {
        const ox = METALS[X];
        if (ox.E - me.E < 0.2 || !(st.n[X] > 1e-4 * st.V)) continue;
        let x = Math.min(st.n[X] * (1 - Math.exp(-0.35 * dt)) + 2e-5 * st.V, st.n[X]);
        let y = (x * ox.z) / me.z;
        if (y > st.m[M]) { y = st.m[M]; x = (y * me.z) / ox.z; }
        add(st.n, X, -x); add(st.m, X, x); add(st.m, M, -y); add(st.n, M, y);
        out.push(M + '+' + X); changed = true;
        if (!st.m[M]) break;
      }
      if (st.m[M] > 0 && me.E < 0.3 && st.n.I2 > 1e-5) {
        const x = Math.min(st.n.I2, st.m[M], st.n.I2 * 0.3 * dt + 1e-4);
        add(st.n, 'I2', -x); add(st.n, 'I', 2 * x); add(st.m, M, -x); add(st.n, M, x);
        out.push(M + '+I2'); changed = true;
      }
      if (st.m[M] > 0 && me.acid) {
        const { frac } = speciate(st.pH);
        const h = Math.pow(10, -st.pH), ha = ((st.n.Ac || 0) / st.V) * frac.Ac[1];
        const hs = ((st.n.SO4 || 0) / st.V) * frac.SO4[1];
        const acid = h + hs + 0.15 * ha;
        if (acid > 1e-3) {
          const x = Math.min(st.m[M], me.acid * acid * dt * 2, ((h + ha + hs) * st.V) / 2.2);
          add(st.m, M, -x); add(st.n, M, x); st.H2 += x;
          out.push(M + '+H'); changed = true;
        }
      }
    }
    if (changed) {
      equilibrate(st); iodine(st);
      st.T += (before - enthalpy(st)) / (st.V * 4.18);
    }
    return out;
  }

  // Sodyum suyla anında tepkimeye girer: 2Na + 2H₂O → 2Na⁺ + 2OH⁻ + H₂
  function sodium(st, mmol) {
    const before = enthalpy(st) + mmol * 240.1;
    st.n.Na = (st.n.Na || 0) + mmol; st.H2 += mmol / 2;
    equilibrate(st); iodine(st);
    st.T += (before - enthalpy(st)) / (st.V * 4.18);
    return st;
  }

  function species(st) {
    const { frac } = speciate(st.pH), r = {};
    if (st.V <= 0) return r;
    r.H = Math.pow(10, -st.pH); r.OH = KW * Math.pow(10, st.pH);
    for (const i in st.n) COMP[i].sp.forEach((s, j) => { r[i + (j ? j : '')] = (st.n[i] * frac[i][j]) / st.V; });
    return r;
  }

  const api = { COMP, SOLID, METALS, empty, clone, equilibrate, pour, react, sodium, species, speciate, enthalpy, solution };
  if (typeof module !== 'undefined') module.exports = api; else root.Chem = api;
})(typeof self !== 'undefined' ? self : this);
