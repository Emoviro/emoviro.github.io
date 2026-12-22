{
  const VIEWS = { ortaokul: Mix, lise: Mix, titrasyon: Titr, alev: Flame };
  let view = 'ortaokul', last = performance.now();
  const show = () => {
    const h = location.hash.slice(1); view = VIEWS[h] ? h : 'ortaokul';
    if (view !== 'titrasyon') Titr.stop();
    if (view === 'ortaokul' || view === 'lise') Mix.setScreen(view === 'lise' ? 'cv' : 'gcv');
    for (const v in VIEWS) { document.getElementById('v-' + v).hidden = v !== view; const a = document.querySelector(`nav a[href="#${v}"]`); if (v === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    Hoca.active(view === 'ortaokul');
  };
  Mix.start(); Hoca.start(); Titr.start(); Flame.start(); show(); addEventListener('hashchange', show);
  const loop = (t) => { const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; VIEWS[view].tick(dt); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
