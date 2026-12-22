// Sesler dosyasız, tarayıcıda üretilir
const Ses = (() => {
  let ac = null, off = false;
  try { off = localStorage.getItem('kimya-ses') === '0'; } catch (e) { }
  function boom(k) {
    if (off) return;
    try {
      ac = ac || new AudioContext(); const n = ac.sampleRate * (0.25 + k * 0.7), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = k < 0.6 ? 1800 : 420; g.gain.value = 0.55; s.connect(f).connect(g).connect(ac.destination); s.start();
    } catch (e) { }
  }
  return { boom, get off() { return off; }, toggle() { off = !off; try { localStorage.setItem('kimya-ses', off ? '0' : '1'); } catch (e) { } } };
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

  // Yüz ifadeleri. lid: göz kapağı (0 açık, 1 kapalı), kas: [açı, yükseklik], agiz: çizim
  const M = {
    smug: '<path d="M138 296Q176 316 216 288" class="l"/>', sirit: '<path d="M126 284Q178 300 232 280Q226 340 178 342Q134 340 126 284Z" fill="#7a1b2e" class="s"/><path d="M134 289Q178 302 224 286L222 301Q178 316 138 303Z" fill="#fff" class="t"/>',
    o: '<ellipse cx="180" cy="312" rx="24" ry="30" fill="#7a1b2e" class="s"/><path d="M164 330Q180 318 196 330Q190 342 180 342Q170 342 164 330Z" fill="#f0788a"/>', duz: '<path d="M142 304H218" class="l"/>',
    igrenc: '<path d="M134 310Q150 292 164 308T194 308T226 302" class="l"/><path d="M186 311Q184 346 200 346Q214 344 208 307Z" fill="#f0788a" class="s"/>', titrek: '<path d="M132 306l12-10 12 12 12-12 12 12 12-12 12 12 14-10" class="l"/>', ters: '<path d="M138 316Q178 286 220 314" class="l"/>',
  };
  const FACE = {
    bos: { lid: 0.42, kas: [4, 0], agiz: 'smug' }, sikildi: { lid: 0.66, kas: [-3, 5], agiz: 'duz' }, mutlu: { lid: 0, kas: [-8, -10], agiz: 'sirit' }, sasir: { lid: 0, kas: [-6, -22], agiz: 'o', p: 7 },
    igrenc: { lid: 0.5, kas: [16, 6], agiz: 'igrenc', ten: '#c5d88a' }, kork: { lid: 0, kas: [-20, -16], agiz: 'titrek', p: 5, el: 1 }, kizgin: { lid: 0.3, kas: [22, 10], agiz: 'ters' }, yanik: { lid: 0, kas: [-6, -14], agiz: 'titrek', p: 6, kul: 1 },
  };
  let mood = 'bos', back = 0, idle = 0, on = false, want = 0, stars = 0;

  function drawHoca() {
    const f = FACE[mood], ten = f.ten || '#ffc79a', kul = f.kul, p = f.p || 11, sac = kul ? '#8a4a24' : '#ff7a1f';
    const eye = (x) => `<g><circle cx="${x}" cy="196" r="41" fill="#fff" class="s"/><g class="pupil"><circle cx="${x}" cy="196" r="${p}" fill="${K}"/><circle cx="${x + p * 0.35}" cy="${196 - p * 0.35}" r="${p * 0.3}" fill="#fff"/></g><g clip-path="url(#g${x})"><rect class="lid" x="${x - 44}" y="152" width="88" height="${88 * f.lid}" fill="${ten}"/>${f.lid ? `<path class="lid" d="M${x - 44} ${152 + 88 * f.lid}h88" stroke="${K}" stroke-width="6"/>` : ''}<rect class="blink" x="${x - 44}" y="152" width="88" height="90" fill="${ten}"/></g><circle cx="${x}" cy="196" r="41" fill="none" class="s"/>${kul ? `<path d="M${x - 28} 178l18 12-8 12 20 8" class="t" fill="none"/>` : ''}</g>`;
    const brow = (x, s) => `<path transform="translate(${x} ${140 + f.kas[1]}) rotate(${s * f.kas[0]})" d="M-34 6Q-30 -12 0 -12T34 4Q20 12 0 8T-34 6Z" fill="${sac}" class="s"/>`;
    // normalde yanlardan fırlayan kıvırcık tutamlar; patlamadan sonra dimdik
    const hair = kul
      ? '<path d="M92 150L52 92L98 112L88 40L128 92L142 14L170 82L196 6L212 84L254 26L250 100L302 74L268 152Z"/>'
      : '<path d="M92 210Q52 226 46 194Q14 186 32 156Q14 126 48 118Q56 86 88 100Q106 104 104 128Z"/><path d="M266 210Q308 228 314 194Q346 186 328 156Q346 126 312 118Q304 86 272 100Q252 104 256 128Z"/><path d="M168 74Q150 34 184 22Q172 40 192 44Q214 46 200 74Z"/>';
    const el = (x, s) => f.el
      ? `<g transform="translate(${x} 262) scale(${s} 1)"><path d="M-30 100Q-34 40 -20 18Q-16 -18 -4 -16Q4 -14 2 4Q6 -26 18 -22Q28 -18 22 6Q30 -16 40 -8Q46 0 34 24Q28 60 26 104Z" fill="#ffd21f" class="s"/></g>`
      : `<g transform="translate(${x} 432) scale(${s} 1)"><path d="M-42 34Q-46 -2 -18 -8Q-8 -20 4 -10Q14 -20 24 -8Q36 -12 40 4Q46 20 40 34Z" fill="#ffd21f" class="s"/><path d="M-6 -4V12M10 -6V12M25 -2V13" class="t"/></g>`;
    $('hoca').innerHTML = `<defs><clipPath id="g136"><circle cx="136" cy="196" r="40"/></clipPath><clipPath id="g226"><circle cx="226" cy="196" r="40"/></clipPath></defs>
      <path d="M22 480Q20 392 104 366L180 392L256 366Q340 392 338 480Z" fill="${kul ? '#b9b2bd' : '#fff'}" class="s"/><path d="M130 356L180 480L230 356Z" fill="#17a596" class="s"/>
      <path d="M112 362L128 350L172 480H128L98 430L118 420Z" fill="${kul ? '#cfc8d2' : '#eef3f6'}" class="s"/><path d="M248 362L232 350L188 480H232L262 430L242 420Z" fill="${kul ? '#cfc8d2' : '#eef3f6'}" class="s"/>
      <path d="M280 424h36v34h-36z" fill="none" class="t"/><path d="M288 424v-18M298 424v-24" stroke="#e8523a" stroke-width="6"/>
      <g class="kafa"><g fill="${sac}" class="s">${hair}</g>
        <path d="M92 214Q66 194 64 222Q66 250 98 246M268 214Q294 194 296 222Q294 250 262 246" fill="${ten}" class="s"/>
        <path d="M92 176Q86 76 180 72Q274 76 268 176Q272 236 262 292Q250 372 180 374Q110 372 98 292Q88 236 92 176Z" fill="${ten}" class="s"/>
        ${kul ? '' : '<path d="M262 130Q276 236 250 306Q236 354 196 368Q246 368 260 292Q272 236 266 176Z" fill="#e8955f" opacity=".55"/>'}
        ${kul ? '<g fill="#6d6677" opacity=".85"><path d="M112 118l14-20 18 8 16-16 10 22 22 2-14 16-26-2-16 12-8-14z"/><path d="M232 262l18-8 6 16-4 26-14 8 2-16-14-6z"/><path d="M104 268l16-6 8 14 12 2-10 14-16 2z"/><path d="M196 346l16-8 14 6-12 14-18 2z"/><path d="M206 96l14 4 10 14-16 2z"/></g>' : ''}${M[f.agiz]}${eye(136)}${eye(226)}<path d="M177 190Q181 184 185 190" class="s" fill="none"/>${kul ? '' : brow(134, 1) + brow(228, -1)}
        <path d="M160 238Q152 272 182 274Q212 272 202 238Q194 216 181 216Q168 216 160 238Z" fill="#ff9d77" class="s"/><ellipse cx="173" cy="240" rx="6" ry="9" fill="#fff" opacity=".55"/>
        ${kul ? '<g fill="#8d8594" class="duman"><circle cx="120" cy="30" r="13"/><circle cx="216" cy="14" r="16"/><circle cx="262" cy="42" r="10"/></g>' : ''}
      </g>${el(f.el ? 84 : 84, 1)}${el(f.el ? 276 : 276, -1)}`;
  }
  function say(t) { const b = $('bubble'); b.textContent = t; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  function act(m, lines, sec = 4) { if (mood !== m) { mood = m; drawHoca(); } say(any(lines)); idle = 0; clearTimeout(back); back = setTimeout(rest, sec * 1000); }
  function rest() { mood = 'bos'; drawHoca(); say(WANT[want % WANT.length][1]); }

  // İstekler: tamamlayan olay, cümle
  const WANT = [
    [(t) => t === 'tasma' || t === 'kopuk', 'Köpürt şunu.'],
    [(t, d) => t === 'cokelek' && d === 'PbI2', 'Altın sarısı bir şey istiyorum.'],
    [(t, d) => t === 'cokelek' && d === 'CuOH2', 'Dibine mavi çöktür.'],
    [(t, d) => t === 'lahana' && d < 3, 'Lahana suyunu kırmızı yap.'],
    [(t, d) => t === 'kaplama' && d === 'Cu', 'Bir metali bakırla kapla.'],
    [(t, d) => t === 'lahana' && d > 9.5 && d < 12.7, 'Şimdi de lahanayı yeşil yap.'],
    [(t, d) => t === 'patlama' && d === 'pat', 'Metalle gaz çıkar, kibriti çak.'],
    [(t, d) => t === 'patlama' && d === 'bum', 'Sodyuma sakın dokunma.'],
  ];
  const SAY = {
    ilk: ['bos', ['E, sonra?', 'Güzel. Tek başına sıkıcı.', 'Devam et, bakıyorum.']],
    yok: ['sikildi', ['Hiçbir şey olmadı.', 'Çorba yaptın.', 'Uykum geldi.', 'Annem de böyle karıştırırdı.']],
    kopuk: ['sasir', ['Gıdıklanıyor bu!', 'Gazoz mu bu?']],
    tasma: ['kork', ['Taşıyor! Taşıyor!', 'Tezgâhı yeni sildim!', 'Köpük banyosu istemedim!']],
    isindi: ['sasir', ['Ooo, ısındı bu.', 'Çay demleyelim mi?']],
    notr: ['mutlu', ['Barıştılar.', 'Asit bitti, baz bitti. Tuzlu su kaldı.']],
    cozundu: ['sasir', ['Nereye gitti o?', 'Vay, yok oldu.']],
    kaplama: ['mutlu', ['Metal kılık değiştirdi!', 'Kuyumcu musun sen?']],
    hidrojen: ['sasir', ['Hidrojen çıkıyor. Kibrit nerede?', 'Fokur fokur. Adımı söylüyor.']],
    metalyok: ['sikildi', ['Metal banyo yapıyor. O kadar.', 'Kaşık koymuş gibi oldun.']],
    kuru: ['kizgin', ['Su yok. Şükür.', 'Bırak onu yerine.']],
    kibrit: ['sikildi', ['Doğum günüm değil.', 'Yandı, söndü, bitti.']],
    sondu: ['sasir', ['Kibriti karbondioksit söndürdü!', 'Bedava yangın tüpü.']],
    dolu: ['kizgin', ['Doldu! Dur!', 'Kova mı bu?']],
    yeni: ['kizgin', ['Yeni beher. Harçlığından kestim.', 'Buna dokunma, son beher.']],
  };
  const COLOR = { PbI2: ['mutlu', ['Altın! Zengin olduk!', 'Altın değilmiş. Olsun.']], CuOH2: ['mutlu', ['Mavi jöle! Yeme.', 'Şirin ezmesi gibi.']], Ag2O: ['igrenc', ['Bu renk hoşuma gitmedi.', 'Iyy, çamur.']], CuI: ['igrenc', ['Kanalizasyon mu bu?', 'Kokusu bana kadar geldi.']], Cu2OH2CO3: ['mutlu', ['Heykel yeşili!', 'Özgürlük Heykeli eridi mi?']], AgI: ['igrenc', ['Muhallebi bozulmuş.']] };
  const BUM = { bum: ['Demiştim.', 'Kaşlarım nerede?', 'Kulağım çınlıyor. Efendim?', 'Müdüre sen anlatırsın.'], pat: ['Bıyığım olsa yanardı!', 'Bir daha! Yok, yapma.'] };

  function react(t, d) {
    if (!on) return;
    if (t === 'yeni' && mood === 'yanik') { setTimeout(() => on && act(...SAY.yeni), 1800); return; }
    if (t === 'patlama') act('yanik', BUM[d], 6);
    else if (t === 'cokelek') act(...(COLOR[d] || ['igrenc', ['Süt mü kesildi?', 'Ayran olmuş.', 'Dibe kar yağdı.']]));
    else if (t === 'lahana') { const [f] = WANT[want % WANT.length]; if (!f(t, d)) return; }
    else if (SAY[t]) act(...SAY[t]);
    if (WANT[want % WANT.length][0](t, d)) {
      want++; stars++; try { localStorage.setItem('kimya-istek', want); } catch (e) { }
      if (t === 'lahana') act('mutlu', ['İşte bu!', 'Salata değil, bilim!']);
      drawStars();
    }
  }
  const drawStars = () => { $('stars').innerHTML = WANT.map((_, i) => `<i class="${i < Math.min(want, WANT.length) ? 'on' : ''}"></i>`).join(''); };

  function start() {
    try { want = +localStorage.getItem('kimya-istek') || 0; } catch (e) { }
    $('shelves').innerHTML = SHELF.map(bottle).join('');
    $('tools').innerHTML = TOOLS.map(([id, ad, c]) => `<button data-m="${id}"><svg viewBox="0 0 40 40" aria-hidden="true">${id === 'kibrit' ? `<path d="M8 34L27 13" stroke="${K}" stroke-width="9" stroke-linecap="round"/><path d="M8 34L27 13" stroke="#f0c98a" stroke-width="4" stroke-linecap="round"/><circle cx="29" cy="11" r="6" fill="${c}" stroke="${K}" stroke-width="3"/>` : id === 'Na' ? `<path d="M7 27L13 11L28 9L35 22L27 33L13 34Z" fill="${c}" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/><path d="M14 16l10-2" stroke="#fff" stroke-width="3"/>` : `<path d="M11 6h13l5 28H16z" fill="${c}" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/><path d="M16 11l3 18" stroke="#fff" stroke-width="3" opacity=".7"/>`}</svg>${ad}</button>`).join('');
    $('shelves').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; look(-6, -2); if (b.dataset.b === 'lahana') Mix.indicator('lahana'); else { Mix.setAmount(20); Mix.pour(b.dataset.b); Mix.setAmount(10); } };
    $('tools').onclick = (e) => { const b = e.target.closest('button'); if (b) Mix.tool(b.dataset.m); };
    $('gclear').onclick = () => { Mix.clear(); if (mood !== 'yanik') act('bos', ['Lavaboya değil! Neyse.', 'Tertemiz.'], 2.5); };
    const mu = () => { $('mute').textContent = Ses.off ? 'Sesi aç' : 'Sesi kapat'; }; mu(); $('mute').onclick = () => { Ses.toggle(); mu(); };
    addEventListener('pointermove', (e) => { if (!on || calm) return; const r = $('hoca').getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height * 0.42, k = Math.hypot(x, y) || 1; look((x / k) * 15, (y / k) * 13); });
    Mix.on(react); drawHoca(); drawStars(); rest();
    if (!calm) setInterval(() => { if (on && !document.hidden && ++idle === 25 && mood === 'bos') act('sikildi', ['Uyudun mu?', 'Ben beklerim. Maaşım işliyor.'], 3); }, 1000);
  }
  const look = (x, y) => { $('hoca').style.setProperty('--px', x + 'px'); $('hoca').style.setProperty('--py', y + 'px'); };
  function active(v) { if (on === v) return; on = v; clearTimeout(back); if (v) { Mix.clear(); rest(); } }
  return { start, active, act, _mood: () => mood };
})();
