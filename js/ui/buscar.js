// Buscar: primero lo que trae la app y, si se escribe algo, en los bancos de sonidos.
import { ROW_NAMES } from '../loops/index.js';
import { IDEAS } from '../finder.js';
import { suggestIcon } from '../icons.js';
import { shortName } from '../venice.js';
import { h, glyph, clock, loading } from './dom.js';
import { rowPicker } from './filas.js';
import { loopList } from './lista.js';
import { toast } from './toast.js';

let last = { loop: '', sample: '' };

/** `slot`: si es para un pad; si no, para una fila. */
export function searchView(app, { row = 'bateria', column, slot, sheet }) {
  const { finder, preview, importer } = app, pad = slot !== undefined, kind = pad ? 'sample' : 'loop'; let list = null, timer;
  const input = h('input', { type: 'search', id: 'search', placeholder: pad ? 'Claxon, trueno, aplausos…' : 'Congas, piano, guitarra…', enterkeyhint: 'search', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', 'aria-label': 'Buscar en los bancos de sonidos', value: last[kind] });
  const results = h('div', { class: 'results' }), form = h('form', { onsubmit: (e) => { e.preventDefault(); input.blur(); search(); } }, input);
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 650); });
  const picker = !pad && rowPicker(row, (v) => { row = v; column = undefined; if (input.value.trim().length < 2) home(); });

  async function take(sound, button) {
    button.disabled = true; button.replaceChildren('…'); preview.stop();
    try {
      const response = await fetch(sound.audio); if (!response.ok) throw new Error('El banco no ha dejado descargar este sonido.');
      const data = { bytes: await response.arrayBuffer(), mime: response.headers.get('content-type')?.split(';')[0] || 'audio/mpeg' }, words = input.value.trim(), credit = { title: sound.title, author: sound.author, bank: sound.bank, page: sound.page, license: sound.license };
      if (pad) { const made = await importer.toSound(data, { name: shortName(words), icon: suggestIcon(`${words} ${sound.title}`), source: 'buscado', credit }); app.putPad(slot, made.id); } else {
        const loop = await importer.toLoop(data, { row, title: sound.title, name: shortName(words), source: 'buscado', credit }), { row: r, column: c } = app.putLoop(loop, { column, quiet: true }); column = undefined;
        toast(`«${loop.name}» está en ${ROW_NAMES[row]}`, { action: 'Ajustar', onaction: () => { sheet.close(); app.openLoop(r, c); } });
      }
      button.replaceChildren(glyph('check'), 'Puesto'); app.saved();
    } catch (error) { button.disabled = false; button.replaceChildren('Poner'); toast(error instanceof TypeError ? 'No he podido descargar este sonido. Prueba con otro.' : error.message); }
  }

  function item(sound) {
    const attempt = h('button', { type: 'button', class: 'try', 'aria-label': `Escuchar ${sound.title}`, onclick: () => { app.engine.unlock(); preview.toggle(sound.id, sound.audio, (state) => { attempt.className = `try ${state}`; attempt.replaceChildren(glyph(state === 'on' ? 'stop' : 'play')); }); } }, glyph('play'));
    const button = h('button', { type: 'button', class: 'take', 'aria-label': `Poner ${sound.title}`, onclick: () => take(sound, button) }, 'Poner');
    return h('div', { class: 'item' }, attempt, h('div', null, h('strong', null, sound.title), h('small', null, [clock(sound.duration), sound.author, sound.license.label].filter(Boolean).join(' · '))), button);
  }

  function section(part, settled) {
    const rows = h('div', { class: 'list' }), foot = h('div'), el = h('section', { 'data-bank': part.id }, h('h3', null, part.name), rows, foot); let page = 1;
    async function load() {
      foot.replaceChildren(loading());
      try {
        const found = await part.load(page++); rows.append(...found.sounds.map(item)); foot.replaceChildren(...(found.more ? [h('button', { type: 'button', class: 'chip', onclick: load }, 'Ver más')] : [])); el.hidden = !rows.children.length; settled(found.sounds.length);
      } catch (error) {
        if (error.name === 'AbortError') return; page--; const keyed = error.kind === 'key' || (part.id === 'openverse' && error.kind === 'limit');
        foot.replaceChildren(h('p', { class: 'hint' }, part.id === 'openverse' && error.kind === 'limit' ? 'Hoy ya no quedan búsquedas sin clave. Con tu clave gratuita de Freesound no hay ese límite.' : error.message ?? 'Este banco no responde.'), h('button', { type: 'button', class: 'chip', onclick: keyed ? () => app.settingsSheet('freesound') : load }, keyed ? 'Poner la clave' : 'Reintentar')); settled(0, true);
      }
    }
    if (part.auto) load(); else foot.replaceChildren(h('p', { class: 'hint' }, 'El banco más grande. Sin clave deja hacer 10 búsquedas al día; con la tuya, que es gratis, se busca solo.'), h('div', { class: 'wrap' }, h('button', { type: 'button', class: 'chip', onclick: load }, 'Buscar aquí'), h('button', { type: 'button', class: 'chip', onclick: () => app.settingsSheet('freesound') }, 'Poner mi clave')));
    return el;
  }

  function search() {
    clearTimeout(timer); preview.stop(); const words = input.value.trim(); last[kind] = words; if (words.length < 2) { finder.cancel(); home(); return; }
    list?.leave(); list = null; if (!app.external) { results.replaceChildren(h('div', { class: 'notice' }, h('p', null, 'En esta vista previa no se puede salir a los bancos de sonidos. En la app se busca en Freesound y en Wikimedia.'))); return; }
    const { sections } = finder.search(words, { loop: !pad }), nothing = h('div', { class: 'notice', hidden: true }, h('p', null, `No encuentro nada para «${words}». Prueba con otra palabra, o pídeselo a la IA.`)); let left = sections.filter((s) => s.auto).length, total = 0;
    const settled = (count, failed) => { total += count + (failed ? 1 : 0); if (--left <= 0) nothing.hidden = total > 0; };
    results.replaceChildren(...sections.map((s) => section(s, settled)), nothing, h('p', { class: 'hint' }, `${pad ? '' : 'Al ponerlo se ajusta solo al tempo y al tono del tema. '}Cada sonido guarda su autor y su licencia.`));
  }

  function home() {
    if (pad) { results.replaceChildren(h('div', { class: 'wrap' }, IDEAS.sample.map((idea) => h('button', { type: 'button', class: 'chip', onclick: () => { input.value = idea; search(); } }, idea))), h('p', { class: 'hint' }, 'Escribe en español: la app traduce y busca en Freesound y en Wikimedia.')); return; }
    if (list) list.setRow(row); else list = loopList(app, { row, skip: [], onpick: (loop) => { app.putLoop(loop, { column }); sheet.close(); } });
    results.replaceChildren(h('section', { class: 'field' }, h('h3', null, 'Los que trae la app'), list.el), h('p', { class: 'hint' }, 'Pulsa ▸ y lo oyes con lo que esté sonando. Todos encajan, sean del estilo que sean.'));
  }

  sheet.foot.replaceChildren(); if (last[kind]) search(); else home();
  return { el: h('div', { class: 'field', style: 'gap:16px' }, form, picker, results), leave: () => { clearTimeout(timer); preview.stop(); finder.cancel(); list?.leave(); } };
}
