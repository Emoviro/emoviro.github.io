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
  function konus(hece, tiz) { if (!ctx()) return; for (let i = 0; i < Math.min(hece, 16); i++) { const f = 150 * tiz * (0.9 + Math.random() * 0.2); ton(i * 0.105, f, f * (Math.random() < 0.5 ? 1.1 : 0.88), 0.09, 0.035, 'sawtooth'); } }
  const lup = () => { if (ctx()) for (let i = 0; i < 4; i++) ton(i * 0.11, 260 + i * 60, 620 + i * 80, 0.09, 0.09, 'sine'); };
  const zafer = () => { if (ctx()) [392, 523, 659, 784, 659, 1046].forEach((f, i) => ton(i * 0.13, f, f, 0.2, 0.07, 'square')); };
  return { boom, konus, lup, zafer, get off() { return off; }, toggle() { off = !off; try { localStorage.setItem('kimya-ses', off ? '0' : '1'); } catch (e) { } } };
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
    bos: { goz: 'yarim', kas: [4, 4], agiz: 'yamuk', el: 'cene' },
    sikildi: { goz: 'bezgin', kas: [-4, 12], agiz: 'duz', el: 'cene' },
    uyku: { goz: 'kapali', kas: [-6, 12], agiz: 'duz', el: 'cene', an: 'uyu' },
    mutlu: { goz: 'yarim', kas: [2, -4], tek: 1, agiz: 'yamuk', el: 'parmak' },
    sasir: { goz: 'acik', kas: [0, -4], tek: 1, agiz: 'ufak', el: 'tezgah' },
    igrenc: { goz: 'kisik', kas: [12, 10], agiz: 'burus', el: 'tezgah' },
    kizgin: { goz: 'bezgin', kas: [14, 12], agiz: 'burus', el: 'dur' },
    yanik: { goz: 'bezgin', kas: null, agiz: 'duz', el: 'tezgah', kul: 1, ek: 'duman' },
  };
  const EL = {
    tezgah: [[60, 446, -8, 'y'], [300, 446, 8, 'y']], cene: [[60, 446, -8, 'y'], [268, 372, -18, 'y']], parmak: [[60, 446, -8, 'y'], [326, 330, 8, 'p']], dur: [[60, 446, -8, 'y'], [332, 320, 10, 'a']],
  };
  let mood = 'bos', back = 0, idle = 0, on = false, want = 0, bozuk = 0, fin = false;

  function agiz(t, c) {
    const Y = 312, dis = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#fff" class="t"/>`;
    const kurdan = `<path d="M236 ${Y - 6}L292 ${Y - 24}" stroke="${K}" stroke-width="9" stroke-linecap="round"/><path d="M238 ${Y - 7}L291 ${Y - 24}" stroke="#f0c98a" stroke-width="4" stroke-linecap="round"/>`;
    switch (t) {
      case 'yamuk': return `<path d="M128 ${Y + 8}Q186 ${Y + 20} 240 ${Y - 10}Q248 ${Y - 18} 252 ${Y - 8}" class="l"/>${kurdan}`;
      case 'ufak': return `<ellipse cx="190" cy="${Y + 8}" rx="13" ry="10" fill="#7a1b2e" class="s"/>`;
      case 'burus': return `<path d="M130 ${Y + 14}Q160 ${Y - 4} 190 ${Y + 6}T246 ${Y + 2}" class="l"/>`;
      default: return `<path d="M132 ${Y + 6}Q186 ${Y + 2} 240 ${Y + 6}" class="l"/>`;
    }
  }
  function goz(t, x, y, r, i, ten) {
    const cam = (rr, ic) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="#fff" class="s"/>${ic}`;
    const beb = (p) => `<g class="pupil"><circle cx="${x}" cy="${y}" r="${p}" fill="${K}"/><circle cx="${x + p * 0.35}" cy="${y - p * 0.35}" r="${p * 0.32}" fill="#fff"/></g>`;
    const kapak = (o, eg = 0) => `<g clip-path="url(#g${i})"><g transform="rotate(${eg} ${x} ${y})"><rect x="${x - r * 1.5}" y="${y - r * 1.6}" width="${r * 3}" height="${r * (0.6 + 2 * o)}" fill="${ten}"/><path d="M${x - r * 1.5} ${y - r + 2 * r * o}h${r * 3}" stroke="${K}" stroke-width="7"/></g></g><circle cx="${x}" cy="${y}" r="${r}" fill="none" class="s"/>`;
    const kirp = `<g clip-path="url(#g${i})"><rect class="blink" style="transform-origin:0 ${y - r}px" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="${ten}"/></g><circle cx="${x}" cy="${y}" r="${r}" fill="none" class="s"/>`;
    switch (t) {
      case 'yarim': return cam(r, beb(r * 0.3)) + kapak(i ? 0.48 : 0.36) + kirp;
      case 'bezgin': return cam(r, beb(r * 0.3)) + kapak(0.5) + `<path d="M${x - r * 0.7} ${y + r + 10}Q${x} ${y + r + 24} ${x + r * 0.7} ${y + r + 10}" class="t" fill="none"/>`;
      case 'kapali': return `<circle cx="${x}" cy="${y}" r="${r}" fill="${ten}" class="s"/><path d="M${x - r * 0.6} ${y + 4}Q${x} ${y + r * 0.6} ${x + r * 0.6} ${y + 4}" class="l"/>`;
      case 'acik': return cam(r * 1.06, beb(r * 0.36)) + kirp.replaceAll(`r="${r}"`, `r="${r * 1.06}"`);
      case 'kisik': return cam(r, beb(r * 0.28)) + kapak(0.46, i ? -14 : 14) + `<path d="M${x - r * 0.8} ${y + r * 0.55}Q${x} ${y + r * 0.2} ${x + r * 0.8} ${y + r * 0.55}" class="t" fill="none"/>`;
    }
  }
  const eldiven = ([x, y, rot, tip], sol) => {
    const g = tip === 'a' ? '<path d="M-24 34Q-34 8 -46 -6Q-50 -20 -36 -20Q-26 -16 -20 -4L-24 -42Q-22 -56 -10 -52Q-4 -48 -4 -14L2 -52Q8 -64 18 -56Q22 -50 14 -12L28 -40Q38 -50 44 -38Q46 -30 32 0Q34 20 26 36Z" fill="#ffd21f" class="s"/>'
      : tip === 'p' ? '<path d="M-30 -8Q-34 30 -8 32H22Q36 32 34 14Q40 4 32 -6Q34 -20 16 -20H2Q12 -50 2 -62Q-14 -66 -14 -46Q-14 -26 -30 -8Z" fill="#ffd21f" class="s"/><path d="M8 -4H30M8 14H32" class="t"/>'
        : '<path d="M-32 -4Q-36 30 -8 34H20Q36 32 34 8Q38 -26 14 -28H-14Q-32 -26 -32 -4Z" fill="#ffd21f" class="s"/><path d="M-12 -26V-4M4 -27V-4M20 -24V-4" class="t"/>';
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sol ? 1 : -1} 1)"><g >${g}<path d="M-28 34Q0 44 30 34V46Q0 56 -28 46Z" fill="#ffb300" class="t"/></g></g>`;
  };
  const kol = (x0, [x, y], sol) => { const d = `M${x0} 424Q${sol ? Math.min(x - 10, 60) : Math.max(x + 10, 300)} ${y > 400 ? 470 : 430} ${x} ${Math.min(y + 44, 450)}`; return `<path d="${d}" fill="none" stroke="${K}" stroke-width="38" stroke-linecap="round"/><path d="${d}" fill="none" stroke="var(--onluk)" stroke-width="26" stroke-linecap="round"/>`; };
  function drawHoca() {
    const f = FACE[mood], ten = f.ten || '#ffc79a', kul = f.kul, c = f.cene || 0, sac = kul ? '#8a4a24' : '#ff7a1f', [L, R] = EL[f.el], ust = L[1] < 400 || R[1] < 400;
    const hair = kul
      ? '<path d="M100 150L34 118L84 104L30 40L104 70L98 -14L142 46L170 -36L192 44L240 -20L238 60L318 18L276 96L334 118L258 152Z"/>'
      : '<path d="M108 178Q62 206 48 172Q8 176 20 138Q-14 118 18 92Q12 52 54 60Q74 28 104 62Q124 84 114 122Z"/><path d="M254 178Q300 206 314 172Q354 176 342 138Q376 118 344 92Q350 52 308 60Q288 28 258 62Q238 84 248 122Z"/><path d="M166 66Q134 26 168 4Q160 26 184 20Q178 2 206 -4Q196 14 214 24Q226 44 198 66Z"/>';
    const kas = (x, y, s) => f.kas ? `<path class="kas" transform="translate(${x} ${y + f.kas[1]}) rotate(${s * f.kas[0]})" d="M-46 10Q-42 -14 -22 -8Q-10 -24 4 -12Q20 -24 28 -8Q48 -10 44 10Q20 18 0 10T-46 10Z" fill="${sac}" class="s"/>`.replace('class="kas" ', '') : '';
    const ek = f.ek ? '<g fill="#8d8594" class="duman"><circle cx="110" cy="-6" r="17"/><circle cx="188" cy="-34" r="22"/><circle cx="262" cy="-2" r="14"/></g>' : '';
    const kafa = `<path d="M92 372Q180 ${400 + c * 0.7} 268 372L262 330H98Z" fill="${K}" opacity="0"/>
      <g fill="${sac}" class="s">${hair}</g>
      <path d="M108 172Q64 142 58 184Q60 224 100 216M252 172Q296 142 302 184Q300 224 260 216" fill="${ten}" class="s"/><path d="M80 180q10 4 8 18M280 180q-10 4 -8 18" class="t" fill="none"/>
      <path d="M108 142Q104 52 180 50Q256 52 252 142Q254 196 280 236Q318 ${312 + c * 0.6} 266 ${352 + c}Q222 ${384 + c} 180 ${372 + c}Q138 ${384 + c} 94 ${352 + c}Q42 ${312 + c * 0.6} 80 236Q106 196 108 142Z" fill="${ten}" class="s"/>
      <path d="M172 ${364 + c}Q180 ${352 + c} 188 ${364 + c}" class="t" fill="none"/>
      ${kul ? '<g fill="#6d6677" opacity=".85"><path d="M120 96l16-22 22 6 18-16 12 22 24 0-14 18-28-2-18 14-10-14z"/><path d="M250 246l22-10 14 22-4 30-18 10 0-22-16-8z"/><path d="M78 268l20-8 8 18 14 2-12 18-20 2z"/><path d="M196 356l18-10 18 6-14 14-20 4z"/></g>' : `<g fill="${ten === '#ffc79a' ? '#ff9f7d' : ten}" opacity=".7"><ellipse cx="86" cy="284" rx="17" ry="12"/><ellipse cx="276" cy="284" rx="17" ry="12"/></g><g fill="#c97f52"><circle cx="112" cy="${352 + c}" r="2.5"/><circle cx="130" cy="${360 + c}" r="2.5"/><circle cx="230" cy="${360 + c}" r="2.5"/><circle cx="248" cy="${352 + c}" r="2.5"/></g>`}
      <g class="agiz">${agiz(f.agiz, c)}</g>
      ${goz(f.goz, 134, 160, 48, 0, ten)}${goz(f.goz, 230, 164, 42, 1, ten)}
      <g class="burun"><path d="M172 176Q152 214 150 244Q150 288 186 288Q224 288 222 246Q218 212 196 176Q184 164 172 176Z" fill="${ten === '#ffc79a' ? '#ff9d77' : ten}" class="s"/><ellipse cx="174" cy="242" rx="8" ry="14" fill="#fff" opacity=".55"/><path d="M168 278q6 -8 14 -2M194 277q8 -6 14 2" class="t" fill="none"/></g>
      ${kas(132, 100, 1)}${kas(230, f.tek ? 84 : 106, f.tek ? -3 : -1)}`;
    $('hoca').innerHTML = `<defs><clipPath id="g0"><circle cx="134" cy="160" r="${f.goz === 'acik' ? 50 : 47}"/></clipPath><clipPath id="g1"><circle cx="230" cy="164" r="${f.goz === 'acik' ? 44 : 41}"/></clipPath></defs>
      <g class="govde" style="--onluk:${kul ? '#b9b2bd' : '#fff'}">
        <path d="M84 490Q86 396 142 384H218Q274 396 276 490Z" fill="var(--onluk)" class="s"/><path d="M148 384L180 470L212 384Z" fill="#17a596" class="s"/><path d="M172 392h16l8 62-16 22-16-22z" fill="#e8523a" class="s"/>
        ${ust ? '' : kol(108, L, 1) + kol(252, R, 0)}
        <g class="kafa an-${f.an || 'nefes'}">${kafa}${ek}</g>
        ${ust ? kol(108, L, 1) + kol(252, R, 0) : ''}${eldiven(L, 1)}${eldiven(R, 0)}
      </g>`;
    const s = $('hoca'); s.classList.remove('gir'); void s.getBoundingClientRect(); s.classList.add('gir');
  }
  let sus = 0;
  function say(t) {
    const b = $('bubble'); b.textContent = t; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    const hece = (t.match(/[aeıioöuüâî]/gi) || []).length;
    $('hoca').classList.add('konusuyor'); clearTimeout(sus); sus = setTimeout(() => $('hoca').classList.remove('konusuyor'), Math.min(hece, 16) * 105);
    if (on) Ses.konus(hece, mood === 'sasir' ? 0.95 : 0.72);
  }
  let son = '';
  const any = (a) => { const b = a.filter((x) => x !== son); son = (b.length ? b : a)[Math.floor(Math.random() * (b.length || a.length))]; return son; };
  function act(m, lines, sec = 4.5) { mood = m; drawHoca(); say(any(lines)); idle = 0; clearTimeout(back); back = setTimeout(rest, sec * 1000); }
  function rest() { mood = 'bos'; drawHoca(); say(WANT[want][1]); }

  // İstekler: tamamlayan olay, cümle
  const WANT = [
    [(t) => t === 'tasma' || t === 'kopuk', 'Köpürt şunu da görelim.'],
    [(t, d) => t === 'cokelek' && d === 'PbI2', 'Altın sarısı bir şey yap. Yapabilirsen.'],
    [(t, d) => t === 'cokelek' && d === 'CuOH2', 'Dibine mavi çöktür. Zor değil.'],
    [(t, d) => t === 'lahana' && d < 3, 'Lahana suyunu kırmızı yap.'],
    [(t, d) => t === 'cokelek' && SOLIDS[d].renk === 'Beyaz', 'Bembeyaz bir çökelek ver bana.'],
    [(t, d) => t === 'kaplama' && d === 'Cu', 'Bir metali bakırla kapla. Beklerim.'],
    [(t, d) => t === 'lahana' && d > 9.5 && d < 12.7, 'Bu sefer lahana suyu yeşil olsun.'],
    [(t) => t === 'notr', 'Asitle bazı eşitle. Göz kararı olmaz.'],
    [(t) => t === 'sondu', 'Kibriti üflemeden söndür.'],
    [(t, d) => t === 'patlama' && d === 'pat', 'Asitle metalden gaz çıkar, kibriti çak.'],
    [(t, d) => t === 'patlama' && d === 'bum', 'Sodyumu suya atma. Benden söylemesi.'],
  ];
  const SAY = {
    ilk: ['bos', ['Eee?', 'Tamam. Sonra?', 'Bakıyorum, devam et.']],
    yok: ['sikildi', ['Olmadı.', 'Bir şey mi yaptın?', 'Ben bunu biliyordum.', 'Neyse, denedin.']],
    su: ['sikildi', ['Su kattın. Güzel.', 'Sulandırma işi bitti mi?']],
    kopuk: ['mutlu', ['Fena değil.', 'Bak, oluyormuş.']],
    tasma: ['sikildi', ['Onu sen silersin.', 'Taştı. Ben temizlemem.', 'Bez orada.']],
    isindi: ['bos', ['Isındı. Elleme, sonra ağlama.', 'Normal o.']],
    notr: ['mutlu', ['Tutturdun. Şans.', 'Ben de böyle yapardım.']],
    cozundu: ['sasir', ['Gitti o. Geçmiş olsun.', 'Vardı, yok oldu.']],
    kaplama: ['mutlu', ['Kapladın. Eyvallah.', 'Ucuz bakır ama olsun.']],
    hidrojen: ['bos', ['Hidrojen o. Kibriti ben getirmem.', 'Gaz çıkıyor. Haberin olsun.']],
    metalyok: ['sikildi', ['Islattın. Tebrikler.', 'Öyle durur o.']],
    kuru: ['bos', ['Su yok. İyi ki yok.', 'Kuru kapta bir şey olmaz.']],
    kibrit: ['sikildi', ['Yaktın, söndü. Eee?', 'Boşa gitti kibrit.']],
    sondu: ['mutlu', ['Karbondioksit söndürdü. Ben anlatmıştım.', 'Üflemedin, saydım.']],
    dolu: ['kizgin', ['Doldu. Görüyorsun.', 'Almıyor işte.']],
    bosalt: ['bos', ['Dök dök, bizim zaten.', 'Baştan alalım.']],
    yeni: ['kizgin', ['Yeni beher. Parasını sonra konuşuruz.', 'Bu sonuncu. Her seferinde diyorum.']],
    durt: ['kizgin', ['Hayırdır?', 'Çek elini.', 'İşine bak.']],
  };
  const COLOR = {
    PbI2: ['mutlu', ['Altın değil o. Sevinme.', 'Güzel renk. Bana çekmiş.']], CuOH2: ['mutlu', ['Mavi. İstediğim ton değil ama neyse.', 'Oldu bu.']], Ag2O: ['igrenc', ['Kahverengi. Bilerek mi?']],
    CuI: ['igrenc', ['Bunu kimseye gösterme.']], Cu2OH2CO3: ['mutlu', ['Eski heykel rengi. Severim.']], AgI: ['igrenc', ['Sarı desen sarı değil.']],
    beyaz: ['bos', ['Beyaz. Heyecanlandım, belli etmiyorum.', 'Çöktü. Ben de çökeceğim birazdan.', 'Ayran değil, içme.']],
  };
  const BUM = {
    bum: [() => 'Söylemiştim.', () => 'Dinlemiyorsun ki.', () => 'Önlük yeniydi.', () => `${bozuk}. beher. Sayıyorum.`],
    pat: [() => 'Hıh. Bu muydu?', () => 'Kaşım vardı benim.'],
  };

  function react(t, d) {
    if (!on || fin) return;
    const ok = WANT[want][0](t, d);
    if (t === 'yeni') { if (mood === 'yanik') setTimeout(() => on && !fin && act(...SAY.yeni, 5), 2600); return; }
    if (t === 'patlama') {
      const g = $('game'); g.classList.remove('sars'); void g.offsetWidth; g.classList.add('sars'); setTimeout(() => g.classList.remove('sars'), 900);
      if (d === 'bum') bozuk++;
      mood = 'yanik'; drawHoca(); say('...'); clearTimeout(back);
      back = setTimeout(() => { if (on) act('yanik', BUM[d].map((l) => l()), 5); }, d === 'bum' ? 1500 : 900);
    } else if (t === 'cokelek') act(...(COLOR[d] || COLOR.beyaz));
    else if (t === 'lahana') { if (ok) act('mutlu', d < 7 ? ['Kırmızı. Aferin, hadi.'] : ['Yeşil. Tamam, geçtin.']); }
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
    act('mutlu', ['Bitirdin. Fena değilsin, şımarma.', 'Hepsi tamam. Ben öğrettim tabii.'], 8); Ses.zafer();
    const r = ['#ffe45c', '#e8523a', '#2f8fe0', '#ff7a1f', '#fff', '#b04fb8'], k = document.createElement('div'); k.className = 'konfeti';
    k.innerHTML = Array.from({ length: calm ? 0 : 36 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${r[i % 6]};animation-delay:${(Math.random() * 1.6).toFixed(2)}s;--d:${(Math.random() * 160 - 80).toFixed(0)}px"></i>`).join('');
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
    $('hoca').onclick = () => { if (fin || mood === 'yanik') return; act(...SAY.durt, 3); };
    Mix.on(react); drawHoca(); drawStars(); rest();
    if (!calm) setInterval(() => { if (on && !document.hidden && ++idle === 22 && mood === 'bos') act('uyku', ['Uyumuyorum, gözümü dinlendiriyorum.'], 9); }, 1000);
  }
  const look = (x, y) => { $('hoca').style.setProperty('--px', x + 'px'); $('hoca').style.setProperty('--py', y + 'px'); };
  function active(v) { if (on === v) return; on = v; clearTimeout(back); if (v) { Mix.clear(); rest(); } }
  return { start, active, act, _mood: () => mood };
})();
