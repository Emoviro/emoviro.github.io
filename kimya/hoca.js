// Sesler dosyasız, tarayıcıda üretilir
const Ses = (() => {
  let ac = null, off = false;
  try { off = localStorage.getItem('kimya-ses') === '0'; } catch (e) { }
  const ctx = () => { if (off || !(navigator.userActivation?.hasBeenActive ?? true)) return null; try { ac = ac || new AudioContext(); return ac; } catch (e) { return null; } };
  function boom(k) {
    const a = ctx(); if (!a) return;
    const n = a.sampleRate * (0.25 + k * 0.7), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = k < 0.6 ? 1800 : 420; g.gain.value = 0.55; s.connect(f).connect(g).connect(a.destination); s.start();
  }
  function ton(at, f0, f1, len, vol, type) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
  }
  // Hoca'nın mırıltısı: her heceye bir ses
  function konus(hece, tiz) { if (!ctx()) return; for (let i = 0; i < Math.min(hece, 16); i++) { const f = 150 * tiz * (0.8 + Math.random() * 0.55); ton(i * 0.105, f, f * (Math.random() < 0.5 ? 1.35 : 0.7), 0.09, 0.05, 'sawtooth'); } }
  const lup = () => { if (ctx()) for (let i = 0; i < 4; i++) ton(i * 0.11, 260 + i * 60, 620 + i * 80, 0.09, 0.09, 'sine'); };
  const uc = () => { if (ctx()) { ton(0.15, 300, 1900, 0.55, 0.08, 'sine'); ton(1.0, 1900, 220, 0.6, 0.08, 'sine'); } };
  const zafer = () => { if (ctx()) [392, 523, 659, 784, 659, 1046].forEach((f, i) => ton(i * 0.13, f, f, 0.2, 0.07, 'square')); };
  return { boom, konus, lup, uc, zafer, get off() { return off; }, toggle() { off = !off; try { localStorage.setItem('kimya-ses', off ? '0' : '1'); } catch (e) { } } };
})();

const Hoca = (() => {
  const K = '#1c1430';
  // Raf: id, ad, sıvı rengi, etiket rengi, şişe biçimi
  const SHELF = [
    ['HAc', 'Sirke', '#f3dfa0', '#e8523a', 0], ['HCl', 'Tuz ruhu', '#d9ecf5', '#f4b41a', 1], ['NaOH', 'Sud', '#cfe6f2', '#6a4fc4', 2], ['Soda', 'Soda', '#e6eef2', '#2f8fe0', 3], ['CuSO4', 'Göztaşı', '#1f9ff0', '#f07a2a', 1],
    ['AgNO3', 'Gümüş nitrat', '#e3e8ec', '#8b97a5', 0], ['Pb', 'Kurşun nitrat', '#e3ebee', '#4a4f63', 2], ['KI', 'Potasyum iyodür', '#eceff0', '#b04fb8', 3], ['lahana', 'Lahana suyu', '#8b3fc0', '#58b24a', 0], ['su', 'Su', '#bfe4fa', '#39b6d8', 1],
  ];
  const SHAPES = [
    ['M38 26V48Q20 60 20 80V134Q20 142 28 142H72Q80 142 80 134V80Q80 60 62 48V26Z', 34, 28],
    ['M40 26V62L15 128Q11 142 26 142H74Q89 142 85 128L60 62V26Z', 36, 28],
    ['M40 26V56A44 44 0 1 0 60 56V26Z', 36, 28],
    ['M30 36Q16 40 16 54V132Q16 142 26 142H74Q84 142 84 132V54Q84 40 70 36V30H30Z', 26, 48],
  ];
  const bottle = ([id, ad, liq, tag, k]) => {
    const [d, cx, cw] = SHAPES[k], ly = [84, 92, 88, 62][k];
    return `<button data-b="${id}"><svg viewBox="4 4 92 144" aria-hidden="true"><defs><clipPath id="b-${id}"><path d="${d}"/></clipPath></defs><path d="${d}" fill="#f4fbff"/><g clip-path="url(#b-${id})"><rect y="${ly - 14}" width="100" height="90" fill="${liq}"/><path d="M0 ${ly - 14}h100" stroke="#fff" stroke-width="4" opacity=".7"/><rect x="0" y="${ly + 8}" width="100" height="28" fill="${tag}"/><rect x="25" y="40" width="7" height="96" rx="3" fill="#fff" opacity=".55"/><path d="M78 0h30v150H78z" fill="${K}" opacity=".14"/></g><path d="${d}" fill="none" stroke="${K}" stroke-width="5" stroke-linejoin="round"/><rect x="${cx}" y="10" width="${cw}" height="19" rx="4" fill="#c98544" stroke="${K}" stroke-width="5"/></svg><span>${ad}</span></button>`;
  };
  const TOOLS = [['Mg', 'Magnezyum', '#c9ced3'], ['Zn', 'Çinko', '#8794a3'], ['Cu', 'Bakır', '#cf6b3c'], ['Na', 'Sodyum', '#e9e2cf'], ['kibrit', 'Kibrit', '#e23b2e']];

  // Yüz ifadeleri. goz: iki göz tipi, kas: [açı, yükseklik], cene: çenenin düşmesi, el: el duruşu, an: kafa hareketi
  const FACE = {
    bos: { goz: 'yarim', kas: [6, 0], agiz: 'yamuk', el: 'tezgah', an: 'nefes' },
    sikildi: { goz: 'bezgin', kas: [-10, 14], agiz: 'duz', el: 'cene', an: 'nefes' },
    uyku: { goz: 'kapali', kas: [-12, 12], agiz: 'salya', el: 'tezgah', an: 'uyu', ek: 'zzz' },
    mutlu: { goz: 'acik', kas: [-14, -20], agiz: 'sirit', el: 'parmak', an: 'zipla' },
    altin: { goz: 'yildiz', kas: [-16, -30], agiz: 'sirit', el: 'yanak', an: 'zipla', ek: 'pirilti' },
    sasir: { goz: 'firla', kas: [-8, -46], agiz: 'dus', cene: 52, el: 'yukari', an: 'boy' },
    igrenc: { goz: 'kisik', kas: [20, 10], agiz: 'dil', el: 'dur', an: 'salla', ten: '#c3dc7c' },
    kork: { goz: 'firla', kas: [-24, -34], agiz: 'tak', el: 'panik', an: 'titre', ek: 'ter' },
    kizgin: { goz: 'kizgin', kas: [28, 16], agiz: 'hirla', el: 'yumruk', an: 'titre', ten: '#ff8a6b', ek: 'buhar' },
    yanik: { goz: 'spiral', kas: null, agiz: 'dis', el: 'tezgah', an: 'salla', kul: 1, ek: 'duman' },
  };
  const EL = {
    tezgah: [[52, 446, -8, 'a'], [308, 446, 8, 'a']], cene: [[52, 446, -8, 'a'], [262, 372, -18, 'y']], parmak: [[52, 446, -8, 'a'], [330, 318, 10, 'p']], yanak: [[66, 316, 24, 'a'], [294, 316, -24, 'a']],
    yukari: [[6, 236, -26, 'a'], [354, 236, 26, 'a']], panik: [[0, 130, -24, 'a'], [360, 130, 24, 'a']], dur: [[40, 446, -8, 'a'], [338, 300, 12, 'a']], yumruk: [[26, 330, -10, 'y'], [334, 330, 10, 'y']],
  };
  let mood = 'bos', back = 0, idle = 0, on = false, want = 0, bozuk = 0, fin = false;

  function agiz(t, c) {
    const Y = 312, dis = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#fff" class="t"/>`;
    switch (t) {
      case 'yamuk': return `<path d="M112 ${Y - 4}Q176 ${Y + 34} 250 ${Y - 24}Q258 ${Y - 32} 262 ${Y - 22}" class="l"/>${dis(150, Y + 8, 20, 24)}`;
      case 'duz': return `<path d="M124 ${Y + 6}Q180 ${Y - 8} 240 ${Y + 8}" class="l"/><path d="M130 ${Y + 28}Q180 ${Y + 18} 226 ${Y + 28}" class="t" fill="none"/>`;
      case 'salya': return `<ellipse cx="196" cy="${Y + 6}" rx="26" ry="18" fill="#7a1b2e" class="s"/><path class="salya" d="M214 ${Y + 16}Q232 ${Y + 46} 222 ${Y + 58}Q206 ${Y + 58} 206 ${Y + 20}Z" fill="#a9e4ff" stroke="${K}" stroke-width="4"/>`;
      case 'sirit': return `<path d="M84 ${Y - 26}Q180 ${Y + 12} 276 ${Y - 26}Q280 ${Y + 58} 180 ${Y + 62}Q80 ${Y + 58} 84 ${Y - 26}Z" fill="#7a1b2e" class="s"/><path d="M96 ${Y - 20}Q180 ${Y + 14} 264 ${Y - 20}L260 ${Y + 6}Q180 ${Y + 36} 100 ${Y + 6}Z" fill="#fff" class="t"/><path d="M130 ${Y - 9}v28M160 ${Y - 3}v28M200 ${Y - 3}v28M230 ${Y - 9}v28" class="t"/><path d="M160 ${Y - 2}L200 ${Y - 2}L196 ${Y + 24}L164 ${Y + 24}Z" fill="#7a1b2e" class="t"/><path d="M132 ${Y + 50}Q180 ${Y + 26} 230 ${Y + 50}Q180 ${Y + 68} 132 ${Y + 50}Z" fill="#ff7d92"/>`;
      case 'dus': return `<path d="M122 ${Y - 8}Q180 ${Y - 34} 238 ${Y - 8}Q252 ${Y + 40 + c} 180 ${Y + 44 + c}Q108 ${Y + 40 + c} 122 ${Y - 8}Z" fill="#7a1b2e" class="s"/>${dis(156, Y - 16, 22, 24)}${dis(181, Y - 16, 22, 24)}<path d="M132 ${Y + 20 + c}Q180 ${Y - 14 + c} 228 ${Y + 20 + c}Q212 ${Y + 38 + c} 180 ${Y + 38 + c}Q148 ${Y + 38 + c} 132 ${Y + 20 + c}Z" fill="#ff7d92" class="t"/>`;
      case 'dil': return `<path d="M96 ${Y + 14}Q120 ${Y - 18} 144 ${Y + 6}T194 ${Y + 6}T260 ${Y - 8}" class="l"/><path class="dil" d="M178 ${Y + 8}Q170 ${Y + 78} 194 ${Y + 102}Q230 ${Y + 100} 226 ${Y + 2}Z" fill="#ff7d92" class="s"/><path d="M200 ${Y + 12}Q198 ${Y + 50} 204 ${Y + 74}" class="t" fill="none"/>`.replace('class="dil" ', '');
      case 'tak': return `<g><rect x="94" y="${Y - 24}" width="172" height="58" rx="22" fill="#fff" class="s"/><path d="M96 ${Y + 5}L118 ${Y - 3}L140 ${Y + 11}L162 ${Y - 3}L184 ${Y + 11}L206 ${Y - 3}L228 ${Y + 11}L264 ${Y + 1}M124 ${Y - 22}v54M152 ${Y - 22}v54M180 ${Y - 22}v54M208 ${Y - 22}v54M236 ${Y - 22}v54" class="t" fill="none"/></g>`;
      case 'hirla': return `<path d="M88 ${Y + 32}Q180 ${Y - 52} 272 ${Y + 32}Q180 ${Y + 14} 88 ${Y + 32}Z" fill="#fff" class="s"/><path d="M126 ${Y + 2}v18M154 ${Y - 8}v24M180 ${Y - 10}v24M206 ${Y - 8}v24M234 ${Y + 2}v18" class="t"/>`;
      default: return `<path d="M96 ${Y}Q180 ${Y + 20} 264 ${Y - 6}L258 ${Y + 28}Q180 ${Y + 48} 102 ${Y + 32}Z" fill="#7a1b2e" class="s"/>${dis(118, Y + 7, 24, 22)}${dis(206, Y + 8, 26, 18)}${dis(168, Y + 22, 18, 16)}`;
    }
  }
  const star = (x, y, R) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R * 0.45 : R; d += (i ? 'L' : 'M') + (x + r * Math.cos(a)).toFixed(1) + ' ' + (y + r * Math.sin(a)).toFixed(1); } return d + 'Z'; };
  function goz(t, x, y, r, i, ten) {
    const cam = (rr, ic) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="#fff" class="s"/>${ic}`;
    const beb = (p) => `<g class="pupil"><circle cx="${x}" cy="${y}" r="${p}" fill="${K}"/><circle cx="${x + p * 0.35}" cy="${y - p * 0.35}" r="${p * 0.32}" fill="#fff"/></g>`;
    const kapak = (o, eg = 0) => `<g clip-path="url(#g${i})"><g transform="rotate(${eg} ${x} ${y})"><rect x="${x - r * 1.5}" y="${y - r * 1.6}" width="${r * 3}" height="${r * (0.6 + 2 * o)}" fill="${ten}"/><path d="M${x - r * 1.5} ${y - r + 2 * r * o}h${r * 3}" stroke="${K}" stroke-width="7"/></g></g><circle cx="${x}" cy="${y}" r="${r}" fill="none" class="s"/>`;
    const kirp = `<g clip-path="url(#g${i})"><rect class="blink" style="transform-origin:0 ${y - r}px" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="${ten}"/></g><circle cx="${x}" cy="${y}" r="${r}" fill="none" class="s"/>`;
    switch (t) {
      case 'yarim': return cam(r, beb(r * 0.3)) + kapak(i ? 0.5 : 0.26, i ? 4 : -4) + kirp;
      case 'bezgin': return cam(r, beb(r * 0.26)) + kapak(0.62) + `<path d="M${x - r * 0.7} ${y + r + 10}Q${x} ${y + r + 24} ${x + r * 0.7} ${y + r + 10}" class="t" fill="none"/>`;
      case 'kapali': return `<circle cx="${x}" cy="${y}" r="${r}" fill="${ten}" class="s"/><path d="M${x - r * 0.6} ${y + 4}Q${x} ${y + r * 0.6} ${x + r * 0.6} ${y + 4}" class="l"/>`;
      case 'acik': return cam(r * 1.06, beb(r * 0.36)) + kirp.replaceAll(`r="${r}"`, `r="${r * 1.06}"`);
      case 'yildiz': return `<circle cx="${x}" cy="${y}" r="${r * 1.1}" fill="#fff" class="s"/><g class="don"><path d="${star(x, y, r * 0.86)}" fill="#ffc81f" class="t"/></g>`;
      case 'firla': return `<g class="firla">${cam(r * 1.42, `<path d="M${x - r * 1.3} ${y - 8}l${r * 0.45} 6l${r * 0.1} 12M${x + r * 1.3} ${y + 10}l-${r * 0.45} -4l-${r * 0.12} 10M${x - 4} ${y + r * 1.35}l4 -${r * 0.4}" stroke="#e8453c" stroke-width="3" fill="none"/>` + beb(r * 0.17))}</g>`;
      case 'kisik': return cam(r, beb(r * 0.28)) + kapak(0.46, i ? -14 : 14) + `<path d="M${x - r * 0.8} ${y + r * 0.55}Q${x} ${y + r * 0.2} ${x + r * 0.8} ${y + r * 0.55}" class="t" fill="none"/>`;
      case 'kizgin': return cam(r, beb(r * 0.22)) + kapak(0.34, i ? -22 : 22);
      default: { let d = `M${x} ${y}`; for (let a = 0.4; a < 15; a += 0.4) { const q = (r * 0.78 * a) / 15; d += `L${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; } return cam(r, `<g class="don"><path d="${d}" class="t" fill="none"/></g>`) + (i ? `<path d="M${x - 26} ${y - 24}l16 14-8 10 24 10" class="t" fill="none"/>` : ''); }
    }
  }
  const eldiven = ([x, y, rot, tip], sol) => {
    const g = tip === 'a' ? '<path d="M-24 34Q-34 8 -46 -6Q-50 -20 -36 -20Q-26 -16 -20 -4L-24 -42Q-22 -56 -10 -52Q-4 -48 -4 -14L2 -52Q8 -64 18 -56Q22 -50 14 -12L28 -40Q38 -50 44 -38Q46 -30 32 0Q34 20 26 36Z" fill="#ffd21f" class="s"/>'
      : tip === 'p' ? '<path d="M-30 -8Q-34 30 -8 32H22Q36 32 34 14Q40 4 32 -6Q34 -20 16 -20H2Q12 -50 2 -62Q-14 -66 -14 -46Q-14 -26 -30 -8Z" fill="#ffd21f" class="s"/><path d="M8 -4H30M8 14H32" class="t"/>'
        : '<path d="M-32 -4Q-36 30 -8 34H20Q36 32 34 8Q38 -26 14 -28H-14Q-32 -26 -32 -4Z" fill="#ffd21f" class="s"/><path d="M-12 -26V-4M4 -27V-4M20 -24V-4" class="t"/>';
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sol ? 1 : -1} 1)"><g class="${tip === 'a' && y < 260 ? 'salin' : ''}">${g}<path d="M-28 34Q0 44 30 34V46Q0 56 -28 46Z" fill="#ffb300" class="t"/></g></g>`;
  };
  const kol = (x0, [x, y], sol) => { const d = `M${x0} 424Q${sol ? Math.min(x - 10, 60) : Math.max(x + 10, 300)} ${y > 400 ? 470 : 430} ${x} ${Math.min(y + 44, 450)}`; return `<path d="${d}" fill="none" stroke="${K}" stroke-width="38" stroke-linecap="round"/><path d="${d}" fill="none" stroke="var(--onluk)" stroke-width="26" stroke-linecap="round"/>`; };
  function drawHoca() {
    const f = FACE[mood], ten = f.ten || '#ffc79a', kul = f.kul, c = f.cene || 0, sac = kul ? '#8a4a24' : '#ff7a1f', [L, R] = EL[f.el], ust = L[1] < 400 || R[1] < 400;
    const hair = kul
      ? '<path d="M100 150L34 118L84 104L30 40L104 70L98 -14L142 46L170 -36L192 44L240 -20L238 60L318 18L276 96L334 118L258 152Z"/>'
      : '<path d="M108 178Q62 206 48 172Q8 176 20 138Q-14 118 18 92Q12 52 54 60Q74 28 104 62Q124 84 114 122Z"/><path d="M254 178Q300 206 314 172Q354 176 342 138Q376 118 344 92Q350 52 308 60Q288 28 258 62Q238 84 248 122Z"/><path d="M166 66Q134 26 168 4Q160 26 184 20Q178 2 206 -4Q196 14 214 24Q226 44 198 66Z"/>';
    const kas = (x, y, s) => f.kas ? `<path class="kas" transform="translate(${x} ${y + f.kas[1]}) rotate(${s * f.kas[0]})" d="M-46 10Q-42 -14 -22 -8Q-10 -24 4 -12Q20 -24 28 -8Q48 -10 44 10Q20 18 0 10T-46 10Z" fill="${sac}" class="s"/>`.replace('class="kas" ', '') : '';
    const ek = { zzz: '<g class="zzz" fill="#fff" stroke="' + K + '" stroke-width="5" paint-order="stroke" font-family="Baloo 2,sans-serif" font-weight="800"><text x="276" y="70" font-size="44">Z</text><text x="312" y="26" font-size="60">Z</text></g><circle class="balon" cx="150" cy="270" r="26" fill="#d6f4ff" opacity=".85" stroke="' + K + '" stroke-width="4"/>',
      pirilti: [[18, 40, 22], [338, 24, 28], [350, 210, 18], [6, 200, 16]].map((s) => `<path class="pir" d="${star(...s)}" fill="#ffe45c" stroke="${K}" stroke-width="4"/>`).join(''),
      ter: [[60, 60], [300, 54], [32, 220], [330, 226]].map(([x, y]) => `<path class="ter" d="M${x} ${y}q16 24 0 32q-16 -8 0 -32z" fill="#8fdcff" stroke="${K}" stroke-width="4"/>`).join(''),
      buhar: `<g class="buhar" fill="#fff" stroke="${K}" stroke-width="4"><circle cx="36" cy="176" r="16"/><circle cx="10" cy="160" r="22"/><circle cx="326" cy="176" r="16"/><circle cx="352" cy="160" r="22"/></g>`,
      duman: '<g fill="#8d8594" class="duman"><circle cx="110" cy="-6" r="17"/><circle cx="188" cy="-34" r="22"/><circle cx="262" cy="-2" r="14"/></g>' }[f.ek] || '';
    const kafa = `<path d="M92 372Q180 ${400 + c * 0.7} 268 372L262 330H98Z" fill="${K}" opacity="0"/>
      <g fill="${sac}" class="s">${hair}</g>
      <path d="M108 172Q64 142 58 184Q60 224 100 216M252 172Q296 142 302 184Q300 224 260 216" fill="${ten}" class="s"/><path d="M80 180q10 4 8 18M280 180q-10 4 -8 18" class="t" fill="none"/>
      <path d="M108 142Q104 52 180 50Q256 52 252 142Q254 196 280 236Q318 ${312 + c * 0.6} 266 ${352 + c}Q222 ${384 + c} 180 ${372 + c}Q138 ${384 + c} 94 ${352 + c}Q42 ${312 + c * 0.6} 80 236Q106 196 108 142Z" fill="${ten}" class="s"/>
      <path d="M172 ${364 + c}Q180 ${352 + c} 188 ${364 + c}" class="t" fill="none"/>
      ${kul ? '<g fill="#6d6677" opacity=".85"><path d="M120 96l16-22 22 6 18-16 12 22 24 0-14 18-28-2-18 14-10-14z"/><path d="M250 246l22-10 14 22-4 30-18 10 0-22-16-8z"/><path d="M78 268l20-8 8 18 14 2-12 18-20 2z"/><path d="M196 356l18-10 18 6-14 14-20 4z"/></g>' : `<g fill="${ten === '#ffc79a' ? '#ff9f7d' : ten}" opacity=".7"><ellipse cx="86" cy="284" rx="17" ry="12"/><ellipse cx="276" cy="284" rx="17" ry="12"/></g><g fill="#c97f52"><circle cx="112" cy="${352 + c}" r="2.5"/><circle cx="130" cy="${360 + c}" r="2.5"/><circle cx="230" cy="${360 + c}" r="2.5"/><circle cx="248" cy="${352 + c}" r="2.5"/></g>`}
      <g class="agiz">${agiz(f.agiz, c)}</g>
      ${goz(f.goz, 134, 160, 48, 0, ten)}${goz(f.goz, 230, 168, 37, 1, ten)}
      <g class="burun"><path d="M172 176Q152 214 150 244Q150 288 186 288Q224 288 222 246Q218 212 196 176Q184 164 172 176Z" fill="${ten === '#ffc79a' ? '#ff9d77' : ten}" class="s"/><ellipse cx="174" cy="242" rx="8" ry="14" fill="#fff" opacity=".55"/><path d="M168 278q6 -8 14 -2M194 277q8 -6 14 2" class="t" fill="none"/></g>
      ${kas(132, 96, 1)}${kas(232, 112, -1)}`;
    $('hoca').innerHTML = `<defs><clipPath id="g0"><circle cx="134" cy="160" r="${f.goz === 'acik' ? 50 : 47}"/></clipPath><clipPath id="g1"><circle cx="230" cy="168" r="${f.goz === 'acik' ? 38 : 36}"/></clipPath></defs>
      <g class="govde" style="--onluk:${kul ? '#b9b2bd' : '#fff'}">
        <path d="M84 490Q86 396 142 384H218Q274 396 276 490Z" fill="var(--onluk)" class="s"/><path d="M148 384L180 470L212 384Z" fill="#17a596" class="s"/><path d="M172 392h16l8 62-16 22-16-22z" fill="#e8523a" class="s"/>
        ${ust ? '' : kol(108, L, 1) + kol(252, R, 0)}
        <g class="kafa an-${f.an}">${kafa}${ek}</g>
        ${ust ? kol(108, L, 1) + kol(252, R, 0) : ''}${eldiven(L, 1)}${eldiven(R, 0)}
      </g>`;
    const s = $('hoca'); s.classList.remove('gir'); void s.getBoundingClientRect(); s.classList.add('gir');
  }
  let sus = 0;
  function say(t) {
    const b = $('bubble'); b.textContent = t; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    const hece = (t.match(/[aeıioöuüâî]/gi) || []).length;
    $('hoca').classList.add('konusuyor'); clearTimeout(sus); sus = setTimeout(() => $('hoca').classList.remove('konusuyor'), Math.min(hece, 16) * 105);
    if (on) Ses.konus(hece, { kork: 1.9, sasir: 1.7, uyku: 0.55, kizgin: 0.75, yanik: 0.7, altin: 1.5 }[mood] || 1);
  }
  let son = '';
  const any = (a) => { const b = a.filter((x) => x !== son); son = (b.length ? b : a)[Math.floor(Math.random() * (b.length || a.length))]; return son; };
  function act(m, lines, sec = 4.5) { mood = m; drawHoca(); say(any(lines)); idle = 0; clearTimeout(back); back = setTimeout(rest, sec * 1000); }
  function rest() { mood = 'bos'; drawHoca(); say(WANT[want][1]); }

  // İstekler: tamamlayan olay, cümle
  const WANT = [
    [(t) => t === 'tasma' || t === 'kopuk', 'Köpürt şunu! Köpük istiyorum, KÖPÜK!'],
    [(t, d) => t === 'cokelek' && d === 'PbI2', 'Bana altın sarısı bir şey yap. Kirayı ödeyeceğim.'],
    [(t, d) => t === 'cokelek' && d === 'CuOH2', 'Dibine mavi çöktür. Mavi olmazsa ağlarım.'],
    [(t, d) => t === 'lahana' && d < 3, 'Lahana suyunu kırmızı yap. Lahana hazır, ben hazırım.'],
    [(t, d) => t === 'cokelek' && SOLIDS[d].renk === 'Beyaz', 'Ayran gibi bembeyaz bir şey istiyorum. İçmeyeceğim, söz.'],
    [(t, d) => t === 'kaplama' && d === 'Cu', 'Bir metali bakırla kapla. Anneme bilezik lazım.'],
    [(t, d) => t === 'lahana' && d > 9.5 && d < 12.7, 'Lahana suyunu yeşil yap. Marslı misafirim var.'],
    [(t) => t === 'notr', 'Asitle bazı barıştır. Üç gündür küsler!'],
    [(t) => t === 'sondu', 'Kibriti üflemeden söndür. Üfleyen kaybeder.'],
    [(t, d) => t === 'patlama' && d === 'pat', 'Asitle metalden gaz çıkar, kibriti çak. Ben şöyle saklanayım.'],
    [(t, d) => t === 'patlama' && d === 'bum', 'Sodyuma SAKIN dokunma. Suya hele HİÇ atma. Duydun mu? HİÇ!'],
  ];
  const SAY = {
    ilk: ['bos', ['Eee? Bu kadar mı? Alkışlayayım mı?', 'Tek malzemeli tarif. Büyük şef!', 'Nefesimi tuttum. Çabuk ol, morarıyorum.']],
    yok: ['sikildi', ['Hiçbir şey olmadı. HİÇ. BİR. ŞEY.', 'Tebrikler, dünyanın en pahalı çorbası!', 'Boya kuruması izlesem daha heyecanlıydı.', 'Babaannem uykusunda daha iyi karıştırır.']],
    su: ['sikildi', ['Suya su kattın. Nobel yolda!', 'Su mu? SU MU? Ben de deney sandım!']],
    kopuk: ['sasir', ['Burnuma kaçtı! Hapşu geliyor, HAP...', 'Kaynıyor! Makarna atın!']],
    tasma: ['kork', ['TAŞIYOR! Gemiyi terk edin!', 'Köpük canavarı! Önce kravatımı yiyecek!', 'Paspas! Kova! ANNEEE!']],
    isindi: ['sasir', ['Yandı yandı yandı! Üstünde yumurta pişer!', 'Beher ateşlendi! Doktor çağırın!']],
    notr: ['mutlu', ['Barıştılar! Düğün var, takılar bende!', 'Asit bitti, baz bitti. Kaldı tuzlu su. Turşu kuralım!']],
    cozundu: ['sasir', ['Yok oldu! Beherde kara delik var!', 'Nereye gitti? Cebime mi girdi?']],
    kaplama: ['altin', ['Metal kostüm giydi! Maskeli balo!', 'Kuyumcu açıyoruz! Ortağız, yüzde doksan benim!']],
    hidrojen: ['sasir', ['Fokur fokur! Benim adımı sayıklıyor!', 'Hidrojen çıkıyor! Kibriti kim sakladı?']],
    metalyok: ['sikildi', ['Metal jakuziye girdi. Havlu da ister şimdi.', 'Çaya kaşık attın. Bravo, evladım. Bravo.']],
    kuru: ['kizgin', ['Su yokmuş. Ömrümden on yıl gitti!', 'Bırak onu! Yavaşça! Göz teması kurma!']],
    kibrit: ['sikildi', ['Doğum günüm mü? Pasta nerede?', 'Yandı, söndü. Benim futbol kariyerim gibi.']],
    sondu: ['sasir', ['Kibriti karbondioksit boğdu! Katil gaz!', 'Görünmez itfaiyeci! Alkış!']],
    dolu: ['kizgin', ['DOLDU! Bu beher, yüzme havuzu değil!', 'Yeter! Beherin de bir gururu var!']],
    bosalt: ['bos', ['Lavabo ağladı ama tertemiz.', 'Balıklardan ben özür dilerim.']],
    yeni: ['kizgin', ['Yeni beher. Buna adını koydum: Cemil. CEMİL\'E DOKUNMA!', 'Bu beheri maaşımdan kestiler. Maaşım bir beher.']],
    durt: ['kizgin', ['Elleme! Gıdıklanıyorum!', 'Burnum düğme değil!', 'Bir daha dürtersen asistanım olursun. Maaş yok!']],
  };
  const COLOR = {
    PbI2: ['altin', ['ALTIN! Zengin olduk! Yat alıyorum!', 'Altın yağıyor! Şemsiyeyi ters tut!']], CuOH2: ['mutlu', ['Mavi jöle! Kaşığım nerede? Şaka, YEME!', 'Şirinler hamamı burası!']], Ag2O: ['igrenc', ['Öğk! Bataklık yaptın! Timsah çıkacak!', 'Iyy! Çoraplarımın suyu bu!']],
    CuI: ['igrenc', ['Lağım patladı! Burun kıllarım istifa etti!']], Cu2OH2CO3: ['mutlu', ['Heykel yeşili! Yanında dur, güvercin konsun.']], AgI: ['igrenc', ['Muhallebi bozulmuş! Üç yıl önce!']],
    beyaz: ['igrenc', ['Süt kesildi! İnek dava açacak!', 'Kar yağdı! Okullar tatil!', 'Yoğurt oldu! Kaymağı benim!']],
  };
  const BUM = {
    bum: [() => 'Demiştim. DEMİŞTİM! Kaşlarımı gören var mı?', () => 'Kulağım çınlıyor! Alo? Anne sen misin?', () => 'Uçtum! Aşağıda evi gördüm, ocak açık kalmış!', () => `Kırılan beher: ${bozuk}. Kalan akıl: sıfır!`],
    pat: [() => 'Bıyığım olsa yanardı! Yok, çok şükür!', () => 'Kalbim durdu! Tamam, geri geldi.'],
  };

  function react(t, d) {
    if (!on || fin) return;
    const ok = WANT[want][0](t, d);
    if (t === 'yeni') { if (mood === 'yanik') setTimeout(() => on && !fin && act(...SAY.yeni, 5), 2600); return; }
    if (t === 'patlama') {
      const g = $('game'); g.classList.remove('sars', 'ucur'); void g.offsetWidth; g.classList.add('sars'); setTimeout(() => g.classList.remove('sars'), 900);
      if (d === 'bum') {
        bozuk++; g.classList.add('ucur'); setTimeout(() => g.classList.remove('ucur'), 1700);
        mood = 'kork'; drawHoca(); say('AAAAAAAA!'); clearTimeout(back); setTimeout(Ses.uc, 0);
        setTimeout(() => { if (on) act('yanik', BUM.bum.map((l) => l()), 6); }, 1000);
      } else act('yanik', BUM.pat.map((l) => l()), 5);
    } else if (t === 'cokelek') act(...(COLOR[d] || COLOR.beyaz));
    else if (t === 'lahana') { if (ok) act('mutlu', d < 7 ? ['Kıpkırmızı! Lahana utandı!'] : ['Yemyeşil! Marslılar bayılacak!']); }
    else if (t === 'yok' && d === 'su') act(...SAY.su);
    else if (SAY[t]) act(...SAY[t]);
    if (ok) {
      want++; const bitti = want === WANT.length; drawStars();
      if (bitti) { fin = true; want = 0; setTimeout(final, 6200); }
      try { localStorage.setItem('kimya-istek2', want); } catch (e) { }
    }
  }
  function final() {
    fin = false; if (!on) { drawStars(); return; }
    act('altin', ['BÜTÜN YILDIZLAR! Diplomanı peçeteye yazdım!', 'BİTİRDİN! Laboratuvar senin! Borçları da!'], 8); Ses.zafer();
    const r = ['#ffe45c', '#e8523a', '#2f8fe0', '#ff7a1f', '#fff', '#b04fb8'], k = document.createElement('div'); k.className = 'konfeti';
    k.innerHTML = Array.from({ length: calm ? 0 : 90 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${r[i % 6]};animation-delay:${(Math.random() * 1.6).toFixed(2)}s;--d:${(Math.random() * 160 - 80).toFixed(0)}px"></i>`).join('');
    $('game').append(k); setTimeout(() => { k.remove(); drawStars(); }, 6000);
  }
  const drawStars = () => { $('stars').innerHTML = WANT.map((_, i) => `<i class="${i < want ? 'on' : ''}"></i>`).join(''); };

  function start() {
    try { want = (+localStorage.getItem('kimya-istek2') || 0) % WANT.length; } catch (e) { }
    $('shelves').innerHTML = SHELF.map(bottle).join('');
    $('tools').innerHTML = TOOLS.map(([id, ad, c]) => `<button data-m="${id}"><svg viewBox="0 0 40 40" aria-hidden="true">${id === 'kibrit' ? `<path d="M8 34L27 13" stroke="${K}" stroke-width="9" stroke-linecap="round"/><path d="M8 34L27 13" stroke="#f0c98a" stroke-width="4" stroke-linecap="round"/><circle cx="29" cy="11" r="6" fill="${c}" stroke="${K}" stroke-width="3"/>` : id === 'Na' ? `<path d="M7 27L13 11L28 9L35 22L27 33L13 34Z" fill="${c}" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/><path d="M14 16l10-2" stroke="#fff" stroke-width="3"/>` : `<path d="M11 6h13l5 28H16z" fill="${c}" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/><path d="M16 11l3 18" stroke="#fff" stroke-width="3" opacity=".7"/>`}</svg>${ad}</button>`).join('');
    $('shelves').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; look(-12, 4); Ses.lup(); if (b.dataset.b === 'lahana') Mix.indicator('lahana'); else { Mix.setAmount(20); Mix.pour(b.dataset.b); Mix.setAmount(10); } };
    $('tools').onclick = (e) => { const b = e.target.closest('button'); if (b) Mix.tool(b.dataset.m); };
    $('gclear').onclick = () => { Mix.clear(); if (mood !== 'yanik') act(...SAY.bosalt, 3); };
    const mu = () => { $('mute').textContent = Ses.off ? 'Sesi aç' : 'Sesi kapat'; }; mu(); $('mute').onclick = () => { Ses.toggle(); mu(); };
    addEventListener('pointermove', (e) => { if (!on || calm) return; const r = $('hoca').getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height * 0.42, k = Math.hypot(x, y) || 1; look((x / k) * 15, (y / k) * 13); });
    $('hoca').onclick = () => { if (fin || mood === 'yanik' || mood === 'kork') return; act(...SAY.durt, 3); };
    Mix.on(react); drawHoca(); drawStars(); rest();
    if (!calm) setInterval(() => { if (on && !document.hidden && ++idle === 22 && mood === 'bos') act('uyku', ['Horrr... beş dakika daha anne... horrr...', 'Zzz... patates... sodyum... zzz...'], 9); }, 1000);
  }
  const look = (x, y) => { $('hoca').style.setProperty('--px', x + 'px'); $('hoca').style.setProperty('--py', y + 'px'); };
  function active(v) { if (on === v) return; on = v; clearTimeout(back); if (v) { Mix.clear(); rest(); } }
  return { start, active, act, _mood: () => mood };
})();
