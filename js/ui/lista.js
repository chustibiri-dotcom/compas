// Lista de loops de la casa para una fila: se prueban con lo que está sonando y se ponen con un toque.
import { STYLES, FAMILIES, loopsOf } from '../loops/index.js';
import { SOUNDS } from '../sounds.js';
import { h, glyph, press, reveal } from './dom.js';

const about = (loop) => [STYLES.find((s) => s.id === loop.style).name, SOUNDS[loop.sound]?.name.toLowerCase()].filter(Boolean).join(' · ');

/** `skip`: loops que no hay que enseñar. `onpick(loop)`. */
export function loopList(app, { row, style = app.song().style, skip = [], onpick, label = 'Poner' }) {
  const own = style, el = h('div', { class: 'field' }), list = h('div', { class: 'list' }), strip = (label) => h('div', { class: 'scroll', role: 'group', 'aria-label': label }), chips = strip('Estilo'), kinds = strip('Tipo');
  const chip = (name, pick) => h('button', { type: 'button', class: 'chip', onclick: () => { style = pick(); draw(); } }, name), has = (family, id) => family.types.some((t) => t.id === id);
  // Un estilo con tipos enseña una segunda tira. Si el tema es de uno de ellos, se empieza por el suyo.
  const families = FAMILIES.map((f) => chip(f.name, () => (has(f, own) ? own : f.id))); chips.append(...families); el.append(chips, kinds, list);
  let current = null, shown = null;
  function paint() { for (const item of list.children) { const on = item.dataset.id === current; const play = item.querySelector('.try'); play.classList.toggle('on', on); play.replaceChildren(glyph(on ? 'stop' : 'play')); } }
  function draw() {
    const family = FAMILIES.find((f) => has(f, style)); families.forEach((b, i) => press(b, FAMILIES[i] === family));
    if (shown !== family) { shown = family; kinds.hidden = family.types.length < 2; kinds.replaceChildren(...(kinds.hidden ? [] : family.types.map((t) => chip(t.type, () => t.id)))); }
    [...kinds.children].forEach((b, i) => press(b, family.types[i].id === style));
    const loops = loopsOf(row, style).filter((l) => !skip.includes(l.id));
    list.replaceChildren(...loops.map((loop) => h('div', { class: 'item', 'data-row': row, 'data-id': loop.id },
      h('button', { type: 'button', class: 'try', 'aria-label': `Probar ${loop.name}`, onclick: () => { app.engine.unlock(); current = current === loop.id ? null : loop.id; app.live.audition(current ? loop : null); paint(); } }, glyph('play')),
      h('div', null, h('strong', null, loop.name), h('small', null, about(loop))),
      h('button', { type: 'button', class: 'take', 'aria-label': `${label} ${loop.name}`, onclick: () => { current = null; onpick(loop); } }, label))),
    ...(loops.length ? [] : [h('p', { class: 'hint' }, 'Los de este estilo ya los tienes puestos. Mira en los demás.')]));
    paint();
  }
  draw(); requestAnimationFrame(() => [chips, kinds].forEach(reveal));
  return { el, leave() { if (current) app.live.audition(null); current = null; }, setRow(next) { this.leave(); row = next; draw(); } };
}
