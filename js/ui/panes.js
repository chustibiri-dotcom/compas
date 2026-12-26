// Lo que se toca con la música en marcha: samples, efectos y el volumen de cada fila.
import { ROWS, ROW_NAMES } from '../loops/index.js';
import { EFFECTS } from '../engine.js';
import { PADS } from '../songs.js';
import { createPresses } from '../press.js';
import { h, glyph, icon, press } from './dom.js';
import { ROW_ICONS } from './grid.js';
import { holds } from './hold.js';

const SMALL = [['a', 'Samples 1'], ['b', 'Samples 2'], ['fx', 'Efectos'], ['vol', 'Volumen']], WIDE = [['a', 'Samples y efectos'], ['vol', 'Volumen']];
const ON_PAD = ['repetir', 'freno', 'reverb', 'alreves', 'subida', 'cortes']; // en el iPad, el eco y el filtro van en el cuadro

/** `soundOf(casilla)` da el sample de un pad; `making(casilla)`, { name, progress } si se está creando. */
export function createPanes({ tabs, pane, wide, engine, getSong, soundOf, making, launch, onOpen, onRow, onMute, onVolume, getVolume, isEditing, start = 'a', onPane = () => {} }) {
  let view = start, pads = [], faders = [], fresh = null;
  const presses = createPresses({ instant: () => engine.instant, scrolls: () => false, unlock: engine.unlock, launch: (slot) => launch(slot) });

  function renderTabs() { const options = wide() ? WIDE : SMALL; if (!options.some(([id]) => id === view)) view = 'a'; tabs.replaceChildren(...options.map(([id, name]) => h('button', { type: 'button', 'data-pane': id, 'aria-pressed': String(id === view), onclick: () => show(id) }, name))); }
  function show(id) { view = id; onPane(id); render(); }

  // —— Samples ——
  function pad(slot) {
    const sound = soundOf(slot), job = making(slot), name = job?.name ?? sound?.name ?? 'Vacío';
    const el = h('button', { type: 'button', class: `pad ${job ? 'making' : ''}`, 'data-c': sound?.color ?? 'z', 'data-slot': slot, 'aria-label': job ? `${name}, creándose` : `Sample ${slot + 1}: ${name}` }, h('i', { class: 'sweep' }), icon(job ? 'robot' : sound?.icon ?? 'musical-note'), h('b', null, name), isEditing() && h('i', { class: 'edit' }, glyph('pencil')));
    const point = (e) => ({ x: e.clientX, y: e.clientY, pointerId: e.pointerId });
    el.addEventListener('pointerdown', (e) => { if (!e.button && !isEditing()) presses.down(slot, point(e)); });
    el.addEventListener('pointerup', (e) => { if (!isEditing()) presses.up(slot, point(e)); });
    el.addEventListener('pointercancel', (e) => presses.cancel(point(e)));
    el.addEventListener('click', () => { if (isEditing()) onOpen(slot); else presses.click(slot); });
    return el;
  }
  function padGrid(slots) { pads = slots.map(pad); const el = h('div', { class: 'pads' }, pads); holds(el, '.pad', (p) => onOpen(Number(p.dataset.slot)), () => !isEditing()); return el; }

  // —— Efectos que duran mientras se aprietan ——
  function effect(id, name) {
    const el = h('button', { type: 'button', class: 'key', 'data-fx': id, 'aria-label': `${name}, mantener pulsado` }, name), off = () => { if (el.classList.contains('down')) { el.classList.remove('down'); engine.release(id); } };
    el.addEventListener('pointerdown', (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); el.classList.add('down'); engine.press(id); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, off);
    el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { el.classList.add('down'); engine.press(id); } }); el.addEventListener('keyup', off); el.addEventListener('blur', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return el;
  }
  const effects = (ids) => h('div', { class: 'fx' }, EFFECTS.filter(([id]) => ids.includes(id)).sort(([a], [b]) => ids.indexOf(a) - ids.indexOf(b)).map(([id, name]) => effect(id, name)));

  function square() {
    const el = h('div', { class: 'xy', role: 'application', 'aria-label': 'Filtro y eco: arrastra el dedo' }, h('span', { style: 'left:12px;top:9px' }, 'más eco'), h('span', { style: 'left:12px;bottom:9px' }, 'oscuro'), h('span', { style: 'right:12px;bottom:9px' }, 'brillante'), h('i'));
    const move = (e) => { const box = el.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)), y = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)); el.style.setProperty('--x', `${x * 100}%`); el.style.setProperty('--y', `${y * 100}%`); engine.xy(x, 1 - y); };
    const end = () => { if (!el.classList.contains('down')) return; el.classList.remove('down'); el.style.setProperty('--x', '50%'); el.style.setProperty('--y', '100%'); engine.xy(null); };
    el.addEventListener('pointerdown', (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); el.classList.add('down'); move(e); });
    el.addEventListener('pointermove', (e) => { if (el.classList.contains('down')) move(e); });
    for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, end);
    return el;
  }

  // —— Volúmenes ——
  function fader({ row, name, drawing, get, set, mute }) {
    const input = h('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': `Volumen: ${name}`, value: Math.round(get() * 100), oninput: () => { set(input.value / 100, false); paint(); }, onchange: () => set(input.value / 100, true) });
    const el = h('div', { class: 'fader', 'data-row': row }, input, h('button', { type: 'button', 'aria-label': mute ? `Silenciar ${name}` : name, onclick: () => { if (dragged) { dragged = false; return; } mute?.(); paint(); } }, drawing));
    const paint = () => { const v = get(), off = Boolean(row) && getSong().rows[ROWS.indexOf(row)].mute; el.style.setProperty('--level', v); el.classList.toggle('low', v < 0.16); el.classList.toggle('mute', off); };
    let from = null, dragged = false; const move = (e) => { const box = el.getBoundingClientRect(), v = from.value - (e.clientY - from.y) / box.height; input.value = Math.round(Math.min(1, Math.max(0, v)) * 100); set(input.value / 100, false); paint(); };
    // Se arrastra desde donde se agarre: el volumen no da saltos al apoyar el dedo.
    el.addEventListener('pointerdown', (e) => { if (e.button) return; dragged = false; from = { y: e.clientY, value: get(), moved: false }; });
    el.addEventListener('pointermove', (e) => { if (!from) return; if (!from.moved && Math.abs(e.clientY - from.y) < 4) return; if (!from.moved) { from.moved = true; el.setPointerCapture(e.pointerId); } move(e); });
    for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, () => { if (from?.moved) { dragged = true; set(get(), true); } from = null; });
    paint(); return { el, paint };
  }
  function mixer() {
    faders = ROWS.map((row, i) => fader({ row, name: ROW_NAMES[row], drawing: icon(ROW_ICONS[row]), get: () => getSong().rows[i].vol, set: (v, end) => onRow(i, v, end), mute: () => onMute(i) }));
    const all = fader({ name: 'todo', drawing: glyph('volume'), get: getVolume, set: onVolume });
    faders.push(all); return h('div', { class: 'mixer' }, faders.map((f) => f.el));
  }

  /** Si la pantalla se rehace o se va con un dedo puesto, ningún efecto se queda enganchado. */
  function letGo() { for (const el of pane.querySelectorAll('.fx .down')) { el.classList.remove('down'); engine.release(el.dataset.fx); } const el = pane.querySelector('.xy.down'); if (el) { el.classList.remove('down'); engine.xy(null); } }

  function render() {
    letGo(); renderTabs(); pads = []; faders = [];
    const all = Array.from({ length: PADS }, (_, i) => i);
    if (view === 'vol') pane.replaceChildren(mixer());
    else if (wide()) pane.replaceChildren(padGrid(all), square(), effects(ON_PAD));
    else if (view === 'fx') pane.replaceChildren(effects(EFFECTS.map(([id]) => id)));
    else pane.replaceChildren(padGrid(all.slice(view === 'b' ? 8 : 0, view === 'b' ? 16 : 8)));
    if (fresh !== null) { pads.find((p) => Number(p.dataset.slot) === fresh)?.classList.add('fresh'); fresh = null; }
  }

  function frame() {
    let busy = false;
    for (const el of pads) {
      const slot = Number(el.dataset.slot), at = engine.hitProgress(`pad:${slot}`), job = el.classList.contains('making') ? making(slot) : null;
      el.classList.toggle('on', Boolean(at)); if (at) { busy = true; el.style.setProperty('--part', at.part.toFixed(3)); } else if (job) { busy = true; el.style.setProperty('--part', Math.max(0.06, job.progress ?? 0)); }
    }
    return busy;
  }

  return { render, frame, show, letGo, get view() { return view; }, paint: () => faders.forEach((f) => f.paint()), reveal(slot) { fresh = slot; if (view === 'vol' || view === 'fx' || !wide()) view = !wide() && slot >= 8 ? 'b' : 'a'; onPane(view); render(); } };
}
