// Los temas guardados, las grabaciones y la entrada a los ajustes.
import { STYLES, FAMILIES } from '../loops/index.js';
import { keyLabel } from '../theory.js';
import { h, glyph, clock } from './dom.js';
import { openSheet } from './sheet.js';
import { toast } from './toast.js';

const styleName = (id) => STYLES.find((s) => s.id === id)?.name ?? '';

/** Un estilo con varios tipos: el botón los despliega debajo, y cada uno empieza su tema con un toque. */
function withTypes(id, name, types, start) {
  const list = h('div', { class: 'types', id: `tipos-${id}`, hidden: true }, types.map((t) => h('button', { type: 'button', onclick: () => start(t.id) }, h('strong', null, t.type), h('small', null, t.about), h('b', { 'aria-label': `tempo ${t.song.bpm}` }, String(t.song.bpm)))));
  const key = h('button', { type: 'button', class: 'key', 'aria-expanded': 'false', 'aria-controls': list.id, onclick: () => { list.hidden = !list.hidden; key.setAttribute('aria-expanded', String(!list.hidden)); if (!list.hidden) key.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, h('span', null, name, h('small', null, `${types.length} tipos`)));
  return [key, list];
}

export function openSongs(app) {
  const gear = h('button', { type: 'button', 'aria-label': 'Ajustes', onclick: () => { sheet.close(); app.settingsSheet(); } }, glyph('gear'));
  const { library, preview } = app, sheet = openSheet({ title: 'Temas', tall: true, extra: gear, onclose: () => { preview.stop(); saveName(); } });
  const input = h('input', { type: 'text', id: 'song-name', maxlength: 40, 'aria-label': 'Nombre del tema', autocomplete: 'off', enterkeyhint: 'done', onchange: () => saveName(), onkeydown: (e) => { if (e.key === 'Enter') input.blur(); } });
  const list = h('div', { class: 'list' }), takes = h('div', { class: 'list' }), takesGroup = h('section', { class: 'group' }, h('h3', null, 'Grabaciones'), takes);
  function saveName() { const song = library.current(); if (input.value.trim() && input.value.trim() !== song.name && input.dataset.id === song.id) { library.rename(song.id, input.value); app.refresh(); draw(); } }

  function pick(id) { saveName(); if (id !== library.current().id) app.openSong(id); sheet.close(); }
  function row(song) {
    const now = song.id === library.current().id;
    return h('div', { class: `item ${now ? 'current' : ''}` }, h('span', { class: 'try', 'aria-hidden': 'true' }, glyph(now ? 'check' : 'right')),
      h('button', { type: 'button', class: 'go', 'aria-label': `Abrir ${song.name}`, onclick: () => pick(song.id) }, h('strong', null, song.name), h('small', null, `${styleName(song.style)} · ${song.bpm} · ${keyLabel(song.key, song.mood)}`)),
      h('div', { class: 'icons-end' }, h('button', { type: 'button', class: 'square', 'aria-label': `Hacer una copia de ${song.name}`, onclick: () => { saveName(); library.duplicate(song.id); app.songChanged(); draw(); toast('Copia hecha: es la que tienes abierta'); } }, glyph('copy')),
        h('button', { type: 'button', class: 'square', 'aria-label': `Borrar ${song.name}`, onclick: () => { const undo = library.remove(song.id); app.songChanged(); draw(); toast(`«${song.name}» borrado`, { action: 'Deshacer', onaction: () => { undo(); app.songChanged(); if (sheet.dialog.open) draw(); } }); } }, glyph('trash'))));
  }

  function take(t) {
    const play = h('button', { type: 'button', class: 'try', 'aria-label': `Escuchar ${t.name}`, onclick: async () => {
      if (play.classList.contains('on')) { preview.stop(); return; }
      app.stopMusic(); const audio = await app.store.getAudio(t.audio); if (!audio) { toast('Esta grabación ya no está en el dispositivo.'); return; }
      const url = URL.createObjectURL(new Blob([audio.bytes], { type: audio.mime }));
      preview.toggle(t.id, url, (state) => { play.className = `try ${state}`; play.replaceChildren(glyph(state === 'on' ? 'stop' : 'play')); if (!state) URL.revokeObjectURL(url); });
    } }, glyph('play'));
    return h('div', { class: 'item' }, play, h('button', { type: 'button', class: 'go', 'aria-label': `Compartir ${t.name}`, onclick: () => app.shareTake(t) }, h('strong', null, t.name), h('small', null, `${clock(t.seconds)} · ${new Date(t.created).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`)),
      h('div', { class: 'icons-end' }, h('button', { type: 'button', class: 'square', 'aria-label': `Compartir o guardar ${t.name}`, onclick: () => app.shareTake(t) }, glyph('share')),
        h('button', { type: 'button', class: 'square', 'aria-label': `Borrar ${t.name}`, onclick: () => { preview.stop(); const undo = library.removeTake(t.id); draw(); toast(`«${t.name}» borrada`, { action: 'Deshacer', onaction: () => { undo(); if (sheet.dialog.open) draw(); } }); } }, glyph('trash'))));
  }

  function draw() {
    const song = library.current(); input.value = song.name; input.dataset.id = song.id; undoing.disabled = !library.canUndo();
    list.replaceChildren(...library.songs().map(row)); const all = library.takes(); takesGroup.hidden = !all.length; takes.replaceChildren(...all.map(take));
  }
  const undoing = h('button', { type: 'button', class: 'key flat', onclick: () => { app.undo(); draw(); } }, glyph('undo'), 'Deshacer el último cambio');
  const start = (style) => { saveName(); library.create(style); app.songChanged(); sheet.close(); };
  const fresh = h('div', { class: 'styles' }, FAMILIES.flatMap(({ id, name, types }) => (types.length > 1 ? withTypes(id, name, types, start) : [h('button', { type: 'button', class: 'key', onclick: () => start(id) }, name)])));
  sheet.body.append(h('div', { class: 'field' }, h('span', null, 'Nombre de este tema'), input, undoing),
    h('section', { class: 'group' }, h('h3', null, 'Empezar uno nuevo'), fresh, h('p', { class: 'hint' }, 'Cada estilo trae sus loops, su tempo y sus samples. Luego se puede mezclar todo.')),
    h('section', { class: 'group' }, h('h3', null, 'Mis temas'), list), takesGroup);
  draw();
}
