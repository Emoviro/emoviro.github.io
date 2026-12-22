// Fare, parmak, tekerlek ve klavye. cevir(dx, dy): piksel; yaklas(k): uzaklığın çarpanı.
const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
const TUS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

export function gezinme(tuval, { cevir, yaklas }) {
  const tutan = new Map(), basili = new Set();
  let aralik = 0;
  const parmakArasi = () => { const [p, q] = [...tutan.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
  tuval.addEventListener("pointerdown", (e) => {
    tuval.setPointerCapture(e.pointerId);
    tutan.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (tutan.size === 2) aralik = parmakArasi();
    tuval.classList.add("tut");
  });
  tuval.addEventListener("pointermove", (e) => {
    const p = tutan.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (tutan.size === 1) cevir(dx, dy);
    else if (tutan.size === 2) { const y = parmakArasi(); if (y > 0 && aralik > 0) yaklas(aralik / y); aralik = y; }
  });
  for (const ad of ["pointerup", "pointercancel"]) {
    tuval.addEventListener(ad, (e) => { tutan.delete(e.pointerId); if (!tutan.size) tuval.classList.remove("tut"); });
  }
  tuval.addEventListener("wheel", (e) => {
    e.preventDefault();
    yaklas(Math.exp(sinirla(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * 0.0016));
  }, { passive: false });
  tuval.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (TUS[e.key] || "+=-".includes(e.key)) { basili.add(e.key); e.preventDefault(); }
  });
  addEventListener("keyup", (e) => basili.delete(e.key));
  addEventListener("blur", () => basili.clear());
  return {
    // Her karede çağrılır: basılı tuşları uygular
    tuslar(dt) {
      for (const t of basili) {
        if (TUS[t]) cevir(TUS[t][0] * dt * 220, TUS[t][1] * dt * 220);
        else yaklas(Math.exp((t === "-" ? 1 : -1) * dt * 0.9));
      }
    },
  };
}
