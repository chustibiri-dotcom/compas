// Lista de loops de la casa para una fila: se prueban con lo que está sonando y se ponen con un toque.
import { STYLES, loopsOf } from '../loops/index.js';
import { SOUNDS } from '../sounds.js';
import { h, glyph, press } from './dom.js';

const about = (loop) => [STYLES.find((s) => s.id === loop.style).name, SOUNDS[loop.sound]?.name.toLowerCase()].filter(Boolean).join(' · ');

/** `skip`: loops que no hay que enseñar. `onpick(loop)`. */
export function loopList(app, { row, style = app.song().style, skip = [], onpick, label = 'Poner' }) {
  const el = h('div', { class: 'field' }), chips = h('div', { class: 'scroll', role: 'group', 'aria-label': 'Estilo' }), list = h('div', { class: 'list' });
  const buttons = STYLES.map((s) => h('button', { type: 'button', class: 'chip', onclick: () => { style = s.id; draw(); } }, s.name)); chips.append(...buttons); el.append(chips, list);
  let current = null;
  function paint() { for (const item of list.children) { const on = item.dataset.id === current; const play = item.querySelector('.try'); play.classList.toggle('on', on); play.replaceChildren(glyph(on ? 'stop' : 'play')); } }
  function draw() {
    buttons.forEach((b, i) => press(b, STYLES[i].id === style));
    const loops = loopsOf(row, style).filter((l) => !skip.includes(l.id));
    list.replaceChildren(...loops.map((loop) => h('div', { class: 'item', 'data-row': row, 'data-id': loop.id },
      h('button', { type: 'button', class: 'try', 'aria-label': `Probar ${loop.name}`, onclick: () => { app.engine.unlock(); current = current === loop.id ? null : loop.id; app.live.audition(current ? loop : null); paint(); } }, glyph('play')),
      h('div', null, h('strong', null, loop.name), h('small', null, about(loop))),
      h('button', { type: 'button', class: 'take', 'aria-label': `${label} ${loop.name}`, onclick: () => { current = null; onpick(loop); } }, label))),
    ...(loops.length ? [] : [h('p', { class: 'hint' }, 'Los de este estilo ya los tienes puestos. Mira en los demás.')]));
    paint();
  }
  draw();
  return { el, leave() { if (current) app.live.audition(null); current = null; }, setRow(next) { this.leave(); row = next; draw(); } };
}
