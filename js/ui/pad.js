// Cambiar el sample de un pad.
import { GROUPS } from '../samples.js';
import { setPad } from '../songs.js';
import { h, icon, glyph, press, pick, slider, toggle } from './dom.js';
import { openSheet } from './sheet.js';
import { toast } from './toast.js';
import { recordView } from './grabar.js';
import { createView } from './crear.js';
import { searchView } from './buscar.js';
import { fileView } from './archivo.js';

/** Los que trae la app y los propios, para oírlos y elegir. */
function samplesView(app, { slot, sheet, show }) {
  const place = h('div', { class: 'field', style: 'gap:18px;--ph:58px' });
  const now = () => app.song().pads[slot];
  function choose(sound) { app.engine.unlock(); if (sound.id !== now()) app.change(setPad(app.song(), slot, sound.id), 'Sample', { join: true }); app.launchPad(slot); sheet.title(sound.name); draw(); }
  const tile = (sound) => h('button', { type: 'button', class: `pad ${sound.id === now() ? 'on' : ''}`, 'data-c': sound.color, 'data-sound': sound.id, 'aria-pressed': String(sound.id === now()), onclick: () => choose(sound) }, icon(sound.icon), h('b', null, sound.name));
  function draw() {
    const own = app.library.ownSounds(), house = app.library.houseSounds(), current = own.find((s) => s.id === now()), groups = [...(own.length ? [['mios', 'Los míos', own]] : []), ...GROUPS.map(([id, name]) => [id, name, house.filter((s) => s.group === id)])];
    place.replaceChildren(...(current ? [edit(current)] : []), h('p', { class: 'hint' }, 'Toca uno para oírlo: se queda puesto en este pad.'), ...groups.filter(([, , all]) => all.length).map(([id, name, all]) => h('section', { class: 'field', 'data-group': id }, h('h3', null, name), h('div', { class: 'pads' }, all.map(tile)))));
  }
  function edit(sound) {
    const input = h('input', { type: 'text', id: 'pad-name', maxlength: 24, autocomplete: 'off', enterkeyhint: 'done', value: sound.name, 'aria-label': 'Nombre del sample', onchange: () => { if (input.value.trim()) { app.editSound(sound.id, { name: input.value.trim() }); sheet.title(input.value.trim()); draw(); } } });
    return h('section', { class: 'notice', style: 'justify-items:stretch' }, input, h('div', { class: 'field' }, h('span', null, 'Volumen'), slider({ min: -18, max: 12, step: 1, value: Math.round(20 * Math.log10(sound.gain || 1)), label: 'Volumen del sample', onchange: (v) => { app.editSound(sound.id, { gain: 10 ** (v / 20) }); app.launchPad(slot); } })),
      toggle('Que se repita hasta tocarlo otra vez', sound.loop, (on) => app.editSound(sound.id, { loop: on })),
      sound.made && app.external && h('button', { type: 'button', class: 'chip', onclick: () => show('ia', sound.made) }, 'Otra versión con IA'),
      h('button', { type: 'button', class: 'danger', onclick: () => { const undo = app.removeSound(sound.id); toast(`«${sound.name}» borrado`, { action: 'Deshacer', onaction: undo }); sheet.close(); } }, glyph('trash'), 'Borrar este sample'));
  }
  sheet.foot.replaceChildren(h('button', { type: 'button', class: 'key', onclick: () => app.launchPad(slot) }, glyph('play'), 'Tocar'), h('button', { type: 'button', class: 'key cream', onclick: () => sheet.close() }, 'Listo')); draw();
  return { el: place };
}

const TABS = [['samples', 'Samples', samplesView], ['grabar', 'Grabar', recordView], ['ia', 'Con IA', createView], ['buscar', 'Buscar', searchView], ['archivo', 'Archivo', fileView]];

export function openPad(app, slot, tab = 'samples') {
  let view = null; const place = h('div'), sheet = openSheet({ title: app.soundOf(slot)?.name ?? `Pad ${slot + 1}`, tall: true, onclose: () => { view?.leave?.(); app.library.settle(); } });
  const tabs = pick(TABS.map(([id, name]) => [id, name]), tab, (id) => show(id), { 'aria-label': 'De dónde sale el sample' });
  /** `again`: con qué se hizo un sample, para pedir otra versión. */
  function show(id, again) { view?.leave?.(); tabs.set(id); sheet.foot.replaceChildren(); view = TABS.find(([t]) => t === id)[2](app, { slot, sheet, again, show }); place.replaceChildren(view.el); sheet.body.scrollTop = 0; }
  sheet.body.append(tabs, place); show(tab);
}
