// Grabar un sonido con el micrófono para un pad.
import { openMic } from '../mic.js';
import { gather } from '../take.js';
import { encodeWav } from '../pcm.js';
import { h, glyph } from './dom.js';
import { drawWave } from './voz.js';

const LIMIT = 20; // segundos

export function recordView(app, { slot, sheet }) {
  let mic = null, busy = false, left = false, levels = [], began = 0;
  const canvas = h('canvas', { 'aria-hidden': 'true' }), say = h('div', { class: 'say text', role: 'status' }, 'Graba lo que quieras: una palmada, una palabra, una puerta…'), wave = h('div', { class: 'wave' }, canvas, say), button = h('button', { type: 'button', class: 'key red', onclick: () => (mic ? finish() : begin()) });
  const label = () => { button.disabled = busy; button.replaceChildren(glyph(mic ? 'stop' : 'record'), busy ? 'Un momento…' : mic ? 'Parar y guardar' : 'Grabar'); };

  async function begin() {
    if (busy) return; busy = true; label(); app.stopMusic(); levels = [];
    try {
      const opened = await openMic(app.engine, { onLevel: (v) => { levels.push(v); if (mic) { drawWave(canvas, levels.slice(-58)); if (performance.now() - began > LIMIT * 1000) finish(); } } });
      busy = false; if (left) { await opened.close(); return; } mic = opened; began = performance.now(); mic.pieces.length = 0; levels = []; say.hidden = true; label();
    } catch (error) { busy = false; mic = null; say.hidden = false; say.textContent = error.message; label(); }
  }

  async function finish() {
    if (busy || !mic) return; busy = true; label(); const current = mic; mic = null;
    try {
      await current.close(); const first = current.pieces[0]?.frame ?? 0, lastPiece = current.pieces.at(-1), frames = lastPiece ? lastPiece.frame + lastPiece.data.length - first : 1;
      const data = gather(current.pieces, first, frames), count = app.library.ownSounds().filter((s) => s.source === 'grabado').length + 1;
      const sound = await app.importer.toSound({ bytes: encodeWav([data], current.sr), mime: 'audio/wav' }, { name: `Grabación ${count}`, icon: 'studio-microphone', source: 'grabado' });
      busy = false; label(); app.putPad(slot, sound.id); app.saved(); sheet.close();
    } catch (error) { busy = false; say.hidden = false; say.textContent = error.message; label(); }
  }

  if (!app.external) { sheet.foot.replaceChildren(); return { el: h('div', { class: 'notice' }, h('p', null, 'En esta vista previa no se puede usar el micrófono. En la app grabas un sonido y se queda en este pad.')) }; }
  label(); sheet.foot.replaceChildren(button);
  return { el: h('div', { class: 'field' }, wave, h('p', { class: 'hint' }, `Hasta ${LIMIT} segundos. El silencio del principio y del final se quita solo.`)), leave() { left = true; if (mic) { mic.close(); mic = null; } } };
}
