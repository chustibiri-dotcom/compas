// Mantener pulsado: otra manera de abrir lo que hay detrás de un cuadro o un sample.
const TIME = 450, SLACK = 10;

/** Llama a `onhold(elemento)` y se come el clic que viene después. `also()`: si hace falta cumplir algo más. */
export function holds(area, selector, onhold, also = () => true) {
  let timer = 0, from = null, done = false;
  const cancel = () => { clearTimeout(timer); from = null; };
  area.addEventListener('pointerdown', (e) => {
    const el = e.target.closest(selector); cancel(); done = false; if (!el || e.button || !also()) return;
    from = { x: e.clientX, y: e.clientY }; timer = setTimeout(() => { if (!from) return; from = null; done = true; onhold(el); }, TIME);
  });
  area.addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLACK) cancel(); });
  for (const type of ['pointerup', 'pointercancel']) area.addEventListener(type, cancel);
  area.addEventListener('scroll', cancel, true);
  area.addEventListener('click', (e) => { if (done) { done = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  area.addEventListener('contextmenu', (e) => e.preventDefault());
}
