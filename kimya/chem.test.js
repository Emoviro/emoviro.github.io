const C = require('./chem.js');
let fail = 0;
const near = (name, a, b, tol) => { const ok = Math.abs(a - b) <= tol; if (!ok) fail++; console.log(ok ? 'ok  ' : 'HATA', name, a.toFixed(4), 'beklenen', b); };
const yes = (name, ok) => { if (!ok) fail++; console.log(ok ? 'ok  ' : 'HATA', name); };
const mix = (...p) => { const s = C.empty(); for (const [d, v] of p) C.pour(s, d, v); return s; };
const HCl = { Cl: 1 }, NaOH = { Na: 1 }, HAc = { Ac: 1 }, Soda = { Na: 2, CO3: 1 }, CuS = { Cu: .2, SO4: .2 },
  Ag = { Ag: .1, NO3: .1 }, Pb = { Pb: .1, NO3: .2 }, KI = { K: .2, I: .2 }, NaCl = { Na: .1, Cl: .1 }, Ba = { Ba: .1, Cl: .2 }, W = {};
const dil = (d, f) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v * f]));

near('su pH', mix([W, 50]).pH, 7, .001);
near('1 M HCl', mix([HCl, 50]).pH, 0, .01);
near('0,1 M sirke asidi', mix([dil(HAc, .1), 50]).pH, 2.88, .01);
near('0,1 M NaOH', mix([dil(NaOH, .1), 50]).pH, 13, .01);
near('0,1 M NaHCO3', mix([{ Na: .1, CO3: .1 }, 50]).pH, 8.34, .03);
near('0,1 M Na2CO3', mix([dil(Soda, .1), 50]).pH, 11.65, .05);
near('HCl+NaOH esit', mix([HCl, 25], [NaOH, 25]).pH, 7, .001);
near('notrlesme isinmasi', mix([HCl, 50], [NaOH, 50]).T - 22, 55.8 * .5 / 4.18, .05);
near('HAc yari esdeger', mix([dil(HAc, .1), 25], [dil(NaOH, .1), 12.5]).pH, 4.76, .01);
near('HAc esdeger', mix([dil(HAc, .1), 25], [dil(NaOH, .1), 25]).pH, 8.73, .02);
let s = mix([Ag, 20], [NaCl, 20]);
near('AgCl cokelegi', s.s.AgCl, 2, .002); near('AgCl cozunen', C.species(s).Ag, 1.33e-5, 2e-7);
s = mix([Pb, 20], [KI, 20]); near('PbI2', s.s.PbI2, 1.97, .05);
s = mix([CuS, 20], [NaOH, 20]); near('Cu(OH)2', s.s.CuOH2, 4, .01);
C.pour(s, HCl, 30); yes('Cu(OH)2 asitte cozunur', !s.s.CuOH2 && s.pH < 2);
s = mix([Soda, 20], [HCl, 45]); yes('CO2 cikar', s.CO2 > 15 && s.pH < 3);
s = mix([Soda, 20], [CuS, 20]); yes('bazik bakir karbonat', s.s.Cu2OH2CO3 > 1.9);
s = mix([Ag, 20], [NaCl, 20], [KI, 20]); yes('AgCl -> AgI', s.s.AgI > 1.99 && !(s.s.AgCl > .01));
s = mix([Ba, 20], [CuS, 20]); near('BaSO4', s.s.BaSO4, 2, .01);
s = mix([NaCl, 20], [KI, 20]); yes('NaCl+KI tepkime yok', !Object.keys(s.s).length && !s.CuI);
s = mix([CuS, 20], [KI, 40]); near('CuI', s.CuI, 4, .1); near('I2', s.n.I2, 2, .05);
C.pour(s, NaOH, 20); yes('I2 bazda solar', !(s.n.I2 > .01));
s = mix([Pb, 20], [NaOH, 4]); yes('Pb(OH)2', s.s.PbOH2 > 1.5); C.pour(s, NaOH, 40); yes('Pb(OH)2 fazla bazda cozunur', !(s.s.PbOH2 > .3));
const run = (s, t) => { for (let i = 0; i < t * 10; i++) C.react(s, .1); return s; };
s = mix([CuS, 50]); s.m.Zn = 15; run(s, 60); yes('Zn + Cu2+', s.m.Cu > 9.5 && s.n.Zn > 9); near('kutle: Zn', s.m.Zn + s.n.Zn + (s.s.ZnOH2 || 0), 15, .001);
s = mix([HCl, 50]); s.m.Cu = 10; run(s, 30); near('Cu + HCl tepkimez', s.m.Cu, 10, 0);
s = mix([Ag, 50]); s.m.Cu = 10; run(s, 60); yes('Cu + Ag+', s.m.Ag > 4.8);
s = mix([HCl, 50]); s.m.Mg = 10; run(s, 60); yes('Mg + HCl', !(s.m.Mg > .01) && Math.abs(s.H2 - 10) < .01);
s = mix([HCl, 50]); s.m.Zn = 5; const a = C.clone(s); a.m = { Mg: 5 }; run(s, 3); run(a, 3); yes('Mg, Zn den hizli', a.H2 > s.H2);

s = mix([W, 40]); C.sodium(s, 5); near('Na + su pH', s.pH, 13.097, .01); near('Na + su isinma', s.T - 22, 184.3 * 5 / 40 / 4.18, .1);

// Rastgele karışımlar: kütle ve yük korunumu, süre
const R = [HCl, NaOH, HAc, Soda, CuS, Ag, Pb, KI, NaCl, Ba, W];
let seed = 7, worst = 0, mb = 0, slow = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let t = 0; t < 400; t++) {
  const st = C.empty(), tot = {};
  for (let k = 0; k < 6; k++) {
    const d = R[Math.floor(rnd() * R.length)], t0 = performance.now();
    C.pour(st, d, 10); slow = Math.max(slow, performance.now() - t0);
    for (const i in d) tot[i] = (tot[i] || 0) + d[i] * 10;
  }
  const sp = C.speciate(st.pH); let q = (10 ** -st.pH - 10 ** (st.pH - 14)) * st.V;
  for (const i in st.n) q += st.n[i] * sp.z[i];
  worst = Math.max(worst, Math.abs(q));
  for (const e of ['Ag', 'Pb', 'Ba', 'Cu', 'SO4', 'Cl', 'CO3']) {
    let m = st.n[e] || 0; for (const k in st.s) m += st.s[k] * (C.SOLID[k].ions[e] || 0);
    if (e === 'Cu') m += st.CuI; if (e === 'CO3') m += st.CO2;
    mb = Math.max(mb, Math.abs(m - (tot[e] || 0)));
  }
  // aşırı doygunluk kalmamalı
  const f = C.species(st);
  for (const k in C.SOLID) { const o = C.SOLID[k]; if (!Object.keys(o.ions).every((i) => st.n[i] > 0)) continue;
    let si = o.pk + o.oh * (st.pH - 14); for (const i in o.ions) si += o.ions[i] * Math.log10(f[i]);
    if (si > .02 || (st.s[k] > .001 && si < -.02)) { fail++; console.log('HATA doygunluk', k, si, st); } }
}
yes('rastgele 400: yuk dengesi ' + worst.toExponential(1), worst < 1e-3);
yes('rastgele 400: kutle korunumu ' + mb.toExponential(1), mb < 1e-4);
console.log('en yavas ekleme ms', slow.toFixed(0)); console.log(fail ? fail + ' HATA' : 'hepsi gecti'); process.exit(fail ? 1 : 0);
