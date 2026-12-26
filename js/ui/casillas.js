// El editor de casillas. Sirve para hacer un ritmo nuevo y para cambiar cualquier loop, también los de la casa.
import { lanesOf, cellAt, paint, resize, unitOf, BRUSHES } from '../editor.js';
import { KITS, SOUNDS, soundsFor } from '../sounds.js';
import { STEPS } from '../patterns.js';
import { h, press, pick } from './dom.js';

const KIT_LIST = Object.keys(KITS).filter((id) => id !== 'percu');
let brushes = { drums: 'X', notes: 2 }; // se recuerda con qué se estaba pintando

/** `onchange(loop)` en cada cambio; `onlane(casilla)` al tocar el nombre de una fila. */
export function stepsEditor(app, { loop, onchange, onlane }) {
  const wide = matchMedia('(min-width:700px)').matches, size = wide ? STEPS : STEPS / 2; let page = 0, all = false, columns = [], shown = -1;
  const lanes = h('div', { class: 'steps', role: 'grid', 'aria-label': 'Casillas' }), pager = h('div'), more = h('button', { type: 'button', class: 'chip', onclick: () => { all = !all; draw(); } }), tools = h('div', { class: 'field' });
  const tuned = h('p', { class: 'hint' }, 'Las notas largas se acomodan al acorde que suena, para que todo quede afinado.'), el = h('div', { class: 'field', style: 'gap:14px' }, lanes, pager, tuned, more, tools);
  const family = () => (loop.kind === 'drums' ? 'drums' : 'notes'), pages = () => unitOf(loop) * STEPS / size;

  function change(next) { loop = next; onchange(loop); }

  function dress(cell, lane, step) {
    const now = cellAt(loop, lane, step); cell.className = `st ${step % 4 === 0 ? 'beat1' : ''} ${now ? 'on' : ''} ${now && now.level < 0.6 ? 'soft' : now && now.level < 0.9 && family() === 'drums' && now.hits === 1 ? 'mid' : ''} ${now?.hits > 1 ? 'twice' : ''} ${now && !now.start ? 'tail' : ''}`;
    press(cell, Boolean(now));
  }

  function draw() {
    const from = page * size, count = Math.min(size, unitOf(loop) * STEPS), list = lanesOf(loop, app.song(), { all }); columns = Array.from({ length: count }, () => []); shown = -1;
    lanes.replaceChildren(...list.map((lane) => {
      const cells = Array.from({ length: count }, (_, i) => {
        const step = from + i, cell = h('button', { type: 'button', 'data-lane': lane.id, 'data-step': step, 'aria-label': `${lane.name || 'Nota'}, casilla ${step + 1}`, onclick: () => { app.engine.unlock(); change(paint(loop, lane.id, step, brushes[family()])); redress(); } });
        dress(cell, lane.id, step); columns[i].push(cell); return cell;
      });
      return h('div', { class: `lane ${family() === 'notes' ? 'note' : ''} ${lane.home ? 'home' : ''}`, 'data-row': loop.row, style: `--n:${count}` }, h('button', { type: 'button', 'aria-label': `Oír ${lane.name || 'nota'}`, onpointerdown: () => onlane?.(lane.id, loop), onclick: (e) => { if (!e.detail) onlane?.(lane.id, loop); } }, lane.name || '·'), cells);
    }));
    const n = pages(); if (page >= n) { page = n - 1; draw(); return; }
    pager.replaceChildren(...(n > 1 ? [pick(Array.from({ length: n }, (_, i) => [String(i), wide ? `Compás ${i + 1}` : n === 2 ? ['Tiempos 1 y 2', 'Tiempos 3 y 4'][i] : `${2 * i + 1}-${2 * i + 2}`]), String(page), (v) => { page = Number(v); draw(); }, { class: n > 4 ? 'many' : '', 'aria-label': 'Trozo que se ve' })] : [])); tuned.hidden = loop.kind !== 'melody'; pager.hidden = n < 2;
    more.hidden = loop.kind !== 'drums'; more.textContent = all ? 'Menos sonidos' : 'Más sonidos'; if (loop.kind === 'drums' && !all && lanesOf(loop, null, { all: true }).length === list.length) more.hidden = true;
  }
  const redress = () => { for (const cell of columns.flat()) dress(cell, cell.dataset.lane, Number(cell.dataset.step)); };

  function drawTools() {
    const drums = family() === 'drums', sounds = drums ? (loop.kit === 'percu' ? [] : KIT_LIST.map((id) => [id, KITS[id].name])) : soundsFor(loop.row).map((id) => [id, SOUNDS[id].name]), now = drums ? loop.kit : loop.sound;
    const chips = sounds.map(([id, name]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(id === now), 'data-sound': id, onclick: () => { change(drums ? { ...loop, kit: id } : { ...loop, sound: id }); chips.forEach((c) => press(c, c.dataset.sound === id)); draw(); } }, name));
    tools.replaceChildren(
      pick(BRUSHES[family()].map(([id, name]) => [String(id), name]), String(brushes[family()]), (v) => { brushes = { ...brushes, [family()]: drums ? v : Number(v) }; }, { 'aria-label': drums ? 'Fuerza del golpe' : 'Duración de la nota' }),
      ...(chips.length ? [h('h3', null, 'Sonido'), h('div', { class: 'scroll', role: 'group', 'aria-label': 'Sonido' }, chips)] : []),
      h('h3', null, drums ? 'Dura' : 'Se repite cada'), pick([['1', '1 compás'], ['2', '2'], ['4', '4 compases']], String(unitOf(loop)), (v) => { change(resize(loop, Number(v))); draw(); }, { 'aria-label': 'Compases' }));
  }

  function show(next) { loop = next; page = 0; all = false; draw(); drawTools(); }
  show(loop);
  return {
    el, show, get loop() { return loop; },
    /** Una vez por imagen: la casilla que está sonando. */
    frame() {
      const p = app.engine.position(), step = p && p.bar >= 0 ? (p.bar % unitOf(loop)) * STEPS + p.step - page * size : -1, now = step >= 0 && step < columns.length ? step : -1;
      if (now === shown) return; columns[shown]?.forEach((c) => c.classList.remove('now')); columns[now]?.forEach((c) => c.classList.add('now')); shown = now;
    },
  };
}
