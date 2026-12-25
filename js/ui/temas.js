// Los temas guardados, las grabaciones y la entrada a los ajustes.
import { STYLES } from '../loops/index.js';
import { keyLabel } from '../theory.js';
import { h, glyph, clock } from './dom.js';
import { openSheet } from './sheet.js';
import { toast } from './toast.js';

const styleName = (id) => STYLES.find((s) => s.id === id)?.name ?? '';

export function openSongs(app) {
  const { library, preview } = app, sheet = openSheet({ title: 'Temas', tall: true, onclose: () => { preview.stop(); saveName(); } });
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
  const fresh = h('div', { class: 'styles' }, STYLES.map((s) => h('button', { type: 'button', class: 'key', onclick: () => { saveName(); library.create(s.id); app.songChanged(); sheet.close(); } }, s.name)));
  sheet.body.append(h('div', { class: 'field' }, h('span', null, 'Nombre de este tema'), input, undoing),
    h('section', { class: 'group' }, h('h3', null, 'Empezar uno nuevo'), fresh, h('p', { class: 'hint' }, 'Cada estilo trae sus loops, su tempo y sus samples. Luego se puede mezclar todo.')),
    h('section', { class: 'group' }, h('h3', null, 'Mis temas'), list), takesGroup,
    h('section', { class: 'group' }, h('button', { type: 'button', class: 'key', onclick: () => { sheet.close(); app.settingsSheet(); } }, glyph('gear'), 'Ajustes')));
  draw();
}
