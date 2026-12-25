// Traer sonidos que ya están en el iPhone o el iPad.
import { nameFromFile } from '../importer.js';
import { suggestIcon } from '../icons.js';
import { ROW_NAMES } from '../loops/index.js';
import { h, glyph } from './dom.js';
import { rowPicker } from './filas.js';
import { toast } from './toast.js';

export function fileView(app, { row = 'bateria', column, slot, sheet }) {
  const pad = slot !== undefined, input = h('input', { type: 'file', id: 'files', accept: 'audio/*,.mp3,.m4a,.wav,.aac,.aif,.aiff,.flac,.caf,video/mp4,video/quicktime', class: 'hidden', onchange: () => load(input.files[0]) });
  const status = h('p', { class: 'hint', role: 'status' }, pad ? 'Vale cualquier audio de la app Archivos (MP3, M4A, WAV…) y también el sonido de un vídeo.' : 'Vale cualquier audio de la app Archivos (MP3, M4A, WAV…) y también el sonido de un vídeo. La app averigua su tempo y su tono y lo encaja en el tema.');
  async function load(file) {
    if (!file) return; status.className = 'hint'; status.textContent = 'Un momento…';
    try {
      const data = { bytes: await file.arrayBuffer(), mime: file.type || 'audio/mpeg' }, name = nameFromFile(file.name).slice(0, 24);
      if (pad) app.putPad(slot, (await app.importer.toSound(data, { name, icon: suggestIcon(name), source: 'archivo' })).id); else {
        const loop = await app.importer.toLoop(data, { row, title: file.name, name, source: 'archivo' }), at = app.putLoop(loop, { column, quiet: true });
        toast(`«${loop.name}» está en ${ROW_NAMES[row]}`, { action: 'Ajustar', onaction: () => app.openLoop(at.row, at.column) });
      }
      app.saved(); sheet.close();
    } catch (error) { status.className = 'error'; status.textContent = error.message; } finally { input.value = ''; }
  }
  sheet.foot.replaceChildren(h('label', { class: 'key cream', for: 'files' }, glyph('folder'), 'Elegir un archivo'));
  return { el: h('div', { class: 'field', style: 'gap:18px' }, !pad && h('div', { class: 'field' }, h('span', null, '¿En qué fila?'), rowPicker(row, (v) => { row = v; column = undefined; })), input, status) };
}
