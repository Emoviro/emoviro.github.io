// Maddeler, renkler ve tepkime metinleri. Biçim: ^üst^ ve _alt_.
const fmt = (s) => s.replace(/\^([^^]+)\^/g, '<sup>$1</sup>').replace(/_([^_]+)_/g, '<sub>$1</sub>');
const tr = (x, d) => (Object.is(+x.toFixed(d), -0) ? 0 : x).toFixed(d).replace('.', ',').replace('-', '−');
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const REAGENTS = [
  { id: 'HCl', f: 'HCl', ad: 'Hidroklorik asit', M: 1, c: { Cl: 1 } },
  { id: 'NaOH', f: 'NaOH', ad: 'Sodyum hidroksit', M: 1, c: { Na: 1 } },
  { id: 'HAc', f: 'CH_3_COOH', ad: 'Asetik asit', M: 1, c: { Ac: 1 } },
  { id: 'Soda', f: 'Na_2_CO_3_', ad: 'Sodyum karbonat', M: 1, c: { Na: 2, CO3: 1 } },
  { id: 'CuSO4', f: 'CuSO_4_', ad: 'Bakır(II) sülfat', M: 0.2, c: { Cu: 0.2, SO4: 0.2 } },
  { id: 'AgNO3', f: 'AgNO_3_', ad: 'Gümüş nitrat', M: 0.1, c: { Ag: 0.1, NO3: 0.1 } },
  { id: 'Pb', f: 'Pb(NO_3_)_2_', ad: 'Kurşun(II) nitrat', M: 0.1, c: { Pb: 0.1, NO3: 0.2 } },
  { id: 'KI', f: 'KI', ad: 'Potasyum iyodür', M: 0.2, c: { K: 0.2, I: 0.2 } },
  { id: 'BaCl2', f: 'BaCl_2_', ad: 'Baryum klorür', M: 0.1, c: { Ba: 0.1, Cl: 0.2 } },
  { id: 'NaCl', f: 'NaCl', ad: 'Sodyum klorür', M: 0.1, c: { Na: 0.1, Cl: 0.1 } },
  { id: 'MgCl2', f: 'MgCl_2_', ad: 'Magnezyum klorür', M: 0.2, c: { Mg: 0.2, Cl: 0.4 } },
  { id: 'su', f: 'H_2_O', ad: 'Saf su', M: 0, c: {} },
];

const METAL = {
  Mg: { ad: 'Magnezyum', rgb: [176, 180, 184], eq: 'Mg' },
  Zn: { ad: 'Çinko', rgb: [134, 146, 158] },
  Cu: { ad: 'Bakır', rgb: [190, 104, 62] },
  Ag: { ad: 'Gümüş', rgb: [160, 164, 168] },
  Pb: { ad: 'Kurşun', rgb: [92, 96, 104] },
};
const ION = { Mg: '^2+^', Zn: '^2+^', Cu: '^2+^', Pb: '^2+^', Ag: '^+^' };

const SOLIDS = {
  AgCl: { ad: 'gümüş klorür', renk: 'Beyaz', rgb: [240, 240, 238], eq: 'Ag^+^ + Cl^−^ → AgCl(k)' },
  AgI: { ad: 'gümüş iyodür', renk: 'Açık sarı', rgb: [243, 236, 168], eq: 'Ag^+^ + I^−^ → AgI(k)' },
  Ag2CO3: { ad: 'gümüş karbonat', renk: 'Soluk sarı', rgb: [226, 214, 158], eq: '2Ag^+^ + CO_3_^2−^ → Ag_2_CO_3_(k)' },
  Ag2SO4: { ad: 'gümüş sülfat', renk: 'Beyaz', rgb: [238, 238, 236], eq: '2Ag^+^ + SO_4_^2−^ → Ag_2_SO_4_(k)' },
  Ag2O: { ad: 'gümüş oksit', renk: 'Kahverengi', rgb: [92, 66, 48], eq: '2Ag^+^ + 2OH^−^ → Ag_2_O(k) + H_2_O' },
  AgAc: { ad: 'gümüş asetat', renk: 'Beyaz', rgb: [238, 238, 236], eq: 'Ag^+^ + CH_3_COO^−^ → AgCH_3_COO(k)' },
  PbI2: { ad: 'kurşun(II) iyodür', renk: 'Altın sarısı', rgb: [250, 200, 20], eq: 'Pb^2+^ + 2I^−^ → PbI_2_(k)' },
  PbCl2: { ad: 'kurşun(II) klorür', renk: 'Beyaz', rgb: [240, 240, 240], eq: 'Pb^2+^ + 2Cl^−^ → PbCl_2_(k)' },
  PbSO4: { ad: 'kurşun(II) sülfat', renk: 'Beyaz', rgb: [240, 240, 240], eq: 'Pb^2+^ + SO_4_^2−^ → PbSO_4_(k)' },
  PbCO3: { ad: 'kurşun(II) karbonat', renk: 'Beyaz', rgb: [240, 240, 238], eq: 'Pb^2+^ + CO_3_^2−^ → PbCO_3_(k)' },
  PbOH2: { ad: 'kurşun(II) hidroksit', renk: 'Beyaz', rgb: [238, 238, 238], eq: 'Pb^2+^ + 2OH^−^ → Pb(OH)_2_(k)', acid: 'Pb(OH)_2_(k) + 2H^+^ → Pb^2+^ + 2H_2_O', base: 'Pb(OH)_2_(k) + OH^−^ → Pb(OH)_3_^−^' },
  BaSO4: { ad: 'baryum sülfat', renk: 'Beyaz', rgb: [246, 246, 246], eq: 'Ba^2+^ + SO_4_^2−^ → BaSO_4_(k)' },
  BaCO3: { ad: 'baryum karbonat', renk: 'Beyaz', rgb: [244, 244, 242], eq: 'Ba^2+^ + CO_3_^2−^ → BaCO_3_(k)', acid: 'BaCO_3_(k) + 2H^+^ → Ba^2+^ + CO_2_ + H_2_O' },
  CuOH2: { ad: 'bakır(II) hidroksit', renk: 'Mavi', rgb: [70, 160, 220], eq: 'Cu^2+^ + 2OH^−^ → Cu(OH)_2_(k)', acid: 'Cu(OH)_2_(k) + 2H^+^ → Cu^2+^ + 2H_2_O' },
  Cu2OH2CO3: { ad: 'bazik bakır karbonat', renk: 'Mavi-yeşil', rgb: [72, 176, 160], eq: '2Cu^2+^ + 2CO_3_^2−^ + H_2_O → Cu_2_(OH)_2_CO_3_(k) + CO_2_', acid: 'Cu_2_(OH)_2_CO_3_(k) + 4H^+^ → 2Cu^2+^ + CO_2_ + 3H_2_O' },
  MgOH2: { ad: 'magnezyum hidroksit', renk: 'Beyaz', rgb: [242, 244, 246], eq: 'Mg^2+^ + 2OH^−^ → Mg(OH)_2_(k)', acid: 'Mg(OH)_2_(k) + 2H^+^ → Mg^2+^ + 2H_2_O' },
  MgCO3: { ad: 'magnezyum karbonat', renk: 'Beyaz', rgb: [244, 244, 244], eq: 'Mg^2+^ + CO_3_^2−^ → MgCO_3_(k)', acid: 'MgCO_3_(k) + 2H^+^ → Mg^2+^ + CO_2_ + H_2_O' },
  ZnOH2: { ad: 'çinko hidroksit', renk: 'Beyaz', rgb: [240, 242, 244], eq: 'Zn^2+^ + 2OH^−^ → Zn(OH)_2_(k)', acid: 'Zn(OH)_2_(k) + 2H^+^ → Zn^2+^ + 2H_2_O', base: 'Zn(OH)_2_(k) + 2OH^−^ → Zn(OH)_4_^2−^' },
  ZnCO3: { ad: 'çinko karbonat', renk: 'Beyaz', rgb: [242, 242, 242], eq: 'Zn^2+^ + CO_3_^2−^ → ZnCO_3_(k)', acid: 'ZnCO_3_(k) + 2H^+^ → Zn^2+^ + CO_2_ + H_2_O' },
  CuI: { ad: 'bakır(I) iyodür', renk: 'Kirli beyaz', rgb: [222, 212, 196] },
};
SOLIDS.PbCO3.acid = 'PbCO_3_(k) + 2H^+^ → Pb^2+^ + CO_2_ + H_2_O';
SOLIDS.Ag2CO3.acid = 'Ag_2_CO_3_(k) + 2H^+^ → 2Ag^+^ + CO_2_ + H_2_O';
SOLIDS.Ag2O.acid = 'Ag_2_O(k) + 2H^+^ → 2Ag^+^ + H_2_O';

// Çözeltide gösterilen tanecikler
const PART = {
  H: ['H⁺', '#e5322d'], OH: ['OH⁻', '#2f6fe4'], Na: ['Na⁺', '#f0a63a'], K: ['K⁺', '#a77be0'], Cl: ['Cl⁻', '#4fb063'],
  NO3: ['NO₃⁻', '#8d99a5'], I: ['I⁻', '#8a4b9e'], I2: ['I₂', '#8b3a12'], IO3: ['IO₃⁻', '#b58ac4'], Ba: ['Ba²⁺', '#9ac53e'],
  Mg: ['Mg²⁺', '#b9c0c6'], Mg1: ['MgOH⁺', '#cfd5da'], Zn: ['Zn²⁺', '#76879a'], Zn1: ['ZnOH⁺', '#94a3b3'], Zn2: ['Zn(OH)₄²⁻', '#5b6c80'],
  Cu: ['Cu²⁺', '#1698e6'], Cu1: ['CuOH⁺', '#5fb6e8'], Pb: ['Pb²⁺', '#5a6069'], Pb1: ['PbOH⁺', '#7b828c'], Pb2: ['Pb(OH)₃⁻', '#474c54'],
  Ag: ['Ag⁺', '#c3c7cb'], SO4: ['SO₄²⁻', '#e3cf2c'], SO41: ['HSO₄⁻', '#eadb6a'], CO3: ['CO₃²⁻', '#3d4650'], CO31: ['HCO₃⁻', '#6b7681'],
  CO32: ['CO₂', '#a3adb6'], Ac: ['CH₃COO⁻', '#d47f4a'], Ac1: ['CH₃COOH', '#e8a987'],
};

// Belirteçler: pH aralığına göre geçirgenlik rengi
const INDICATORS = {
  ff: { ad: 'Fenolftalein', pk: 9.4, a: [255, 255, 255], b: [240, 40, 150], chip: '#f02896' },
  btb: { ad: 'Bromtimol mavisi', pk: 7.1, a: [250, 215, 50], b: [40, 90, 220], chip: '#2f9e6a' },
  mo: { ad: 'Metil oranj', pk: 3.5, a: [240, 60, 50], b: [255, 190, 60], chip: '#f58a2c' },
  lahana: { ad: 'Kırmızı lahana', chip: '#8b3fa0', stops: [[1, [230, 30, 70]], [4, [225, 90, 160]], [6.5, [150, 90, 190]], [8, [70, 110, 205]], [10, [40, 150, 140]], [12, [70, 170, 80]], [13.5, [225, 205, 60]]] },
};
const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
function indColor(id, pH) {
  const d = INDICATORS[id];
  if (d.stops) {
    const s = d.stops;
    if (pH <= s[0][0]) return s[0][1];
    for (let i = 1; i < s.length; i++) if (pH < s[i][0]) return lerp(s[i - 1][1], s[i][1], (pH - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
    return s[s.length - 1][1];
  }
  const f = 1 / (1 + Math.pow(10, d.pk - pH));
  return lerp(d.a.map((x) => Math.log(x / 256)), d.b.map((x) => Math.log(x / 256)), f).map((x) => 256 * Math.exp(x));
}
// Beer-Lambert: her renkli tanecik ışığın bir bölümünü soğurur
function transmit(cu, i2, inds, pH) {
  const T = [Math.pow(10, -7 * cu - 1 * i2), Math.pow(10, -1.5 * cu - 14 * i2), Math.pow(10, -0.12 * cu - 70 * i2)];
  for (const id of inds) { const c = indColor(id, pH); for (let i = 0; i < 3; i++) T[i] *= Math.pow(c[i] / 256, 0.85); }
  return T;
}
// Geçirgenliği beyaz ve koyu zeminde okunan bir boyaya çevirir
function paint(T) {
  const m = Math.min(...T), a = 0.1 + 0.82 * (1 - m);
  return [...T.map((t) => Math.max(0, Math.min(255, 255 * ((t - (1 - a)) / a) * (1 - 0.0) ))), a];
}
const waterTint = (p) => (p[3] < 0.14 ? [150, 195, 225, 0.16] : p);
const css = (c, k = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${(c[3] ?? 1) * k})`;
function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height);
  return [g, r.width, r.height];
}
