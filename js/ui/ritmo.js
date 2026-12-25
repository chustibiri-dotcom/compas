// Hacer un loop propio: marcando casillas o grabando lo que se toca en los samples.
import { blank, isEmpty, addTap, resize } from '../editor.js';
import { ROWS, ROW_NAMES } from '../loops/index.js';
import { nextName, PADS } from '../songs.js';
import { h, glyph, icon, pick } from './dom.js';
import { rowPicker } from './filas.js';
import { stepsEditor } from './casillas.js';
import { toast } from './toast.js';

const drafts = new Map(); // lo que se dejó a medias en cada fila, hasta cerrar la app
const CLICKS = 64; // compases que marca el metrónomo mientras se graban toques

export function rhythmView(app, { row = 'bateria', column, sheet }) {
  const { live, engine } = app; let mode = 'marcar', loop = null, editor = null, placed = false, capturing = false;
  const place = h('div', { class: 'field', style: 'gap:14px' }), modes = pick([['marcar', 'Marcar casillas'], ['tocar', 'Tocar los samples']], mode, (v) => { mode = v; open(); });
  const listen = h('button', { type: 'button', class: 'key', onclick: () => { engine.unlock(); if (live.trial) { stopTaps(); live.audition(null); } else if (!isEmpty(loop)) live.audition(loop); foot(); } }), clear = h('button', { type: 'button', class: 'key', onclick: () => { stopTaps(); live.audition(null); drafts.delete(key()); open(); } }, 'Borrar'), put = h('button', { type: 'button', class: 'key cream', onclick: finish });
  const key = () => `${mode}/${row}`;

  function change(next) { loop = next; if (isEmpty(loop)) { drafts.delete(key()); live.audition(null); } else { drafts.set(key(), loop); live.audition(loop); } foot(); }

  function foot() {
    const empty = isEmpty(loop); listen.disabled = empty && !live.trial; listen.replaceChildren(glyph(live.trial ? 'stop' : 'play'), live.trial ? 'Parar' : 'Oír'); clear.disabled = empty; put.disabled = empty; put.replaceChildren(`Poner en ${ROW_NAMES[row]}`);
    if (sheet.foot.firstChild !== listen) { sheet.foot.style.gridTemplateColumns = '1fr 1fr 2fr'; sheet.foot.replaceChildren(listen, clear, put); }
  }

  function open() {
    stopTaps(); live.audition(null); modes.hidden = !['bateria', 'percusion', 'voz'].includes(row); if (modes.hidden) { mode = 'marcar'; modes.set(mode); }
    if (mode === 'tocar') { loop = drafts.get(key()) ?? { kind: 'taps', row, name: '', hits: [], bars: 2 }; editor = null; place.replaceChildren(tapsView()); } else {
      loop = drafts.get(key()) ?? blank(row, app.song()); editor = stepsEditor(app, { loop, onchange: change, onlane: (lane) => app.hearLane(loop, lane) }); place.replaceChildren(editor.el);
    }
    foot();
  }

  // —— Tocar los samples ——
  let button, count;
  function tapsView() {
    const song = app.song(), pads = Array.from({ length: PADS }, (_, slot) => { const sound = app.soundOf(slot); return h('button', { type: 'button', class: 'pad', 'data-c': sound?.color ?? 'z', 'data-tap': slot, onpointerdown: () => tap(slot), onclick: (e) => { if (!e.detail) tap(slot); } }, icon(sound?.icon ?? 'musical-note'), h('b', null, sound?.name ?? '')); });
    app.shelf.warm(song.pads); button = h('button', { type: 'button', class: 'key red full', onclick: () => (capturing ? stopTaps() : startTaps()) }); count = h('p', { class: 'hint', role: 'status' }); drawTaps();
    return h('div', { class: 'field', style: 'gap:14px;--ph:52px' }, h('div', { class: 'pads' }, pads), button, count, h('h3', null, 'Dura'), pick([['1', '1 compás'], ['2', '2'], ['4', '4 compases']], String(loop.bars), (v) => { change(resize(loop, Number(v))); drawTaps(); }, { 'aria-label': 'Compases' }));
  }
  function drawTaps() { if (!button) return; button.replaceChildren(glyph(capturing ? 'stop' : 'record'), capturing ? 'Dejar de grabar' : 'Grabar lo que toque'); const n = loop.hits.length; count.textContent = capturing ? 'Toca los samples a ritmo. Lo que tocas se queda dando vueltas y puedes ir añadiendo más.' : n ? `${n} ${n === 1 ? 'golpe grabado' : 'golpes grabados'}. Se colocan solos en su casilla.` : 'Se graba encima de lo que esté sonando. Si no suena nada, un clic marca el ritmo.'; }
  async function startTaps() { await engine.unlock(); if (!engine.running) { engine.start(app.song().bpm, { countIn: true }); engine.count({ bars: CLICKS }); app.wake(); } capturing = true; drawTaps(); }
  function stopTaps() { if (!capturing) return; capturing = false; if (!live.wanted().some(Boolean)) engine.halt(); drawTaps(); }
  function tap(slot) {
    app.launchPad(slot); if (!capturing) return;
    const p = engine.position(), sound = app.soundOf(slot); if (!p || !sound || (p.bar < 0 && p.part < 0.9)) return;
    change(addTap(loop, p, sound.id, app.padGain(sound))); drawTaps();
  }

  function finish() {
    const wasTaps = loop.kind === 'taps'; stopTaps(); const made = { ...loop, name: nextName(app.song(), wasTaps ? 'Toques' : { bateria: 'Mi ritmo', percusion: 'Mi percusión', bajo: 'Mi bajo', acordes: 'Acordes', melodia: 'Mi melodía', voz: 'Mi coro' }[row]) };
    drafts.delete(key()); placed = true; app.putLoop(made, { column: ROWS[app.targetRow ?? -1] === row ? column : undefined }); sheet.close();
  }

  const el = h('div', { class: 'field', style: 'gap:16px' }, rowPicker(row, (v) => { row = v; column = undefined; open(); }), modes, place);
  open();
  return {
    el, frame: () => editor?.frame(),
    leave() {
      stopTaps(); sheet.foot.style.gridTemplateColumns = ''; if (placed) return;
      live.audition(null); if (!isEmpty(loop)) { const kept = loop; toast('No has puesto el loop que estabas haciendo.', { action: 'Ponerlo', onaction: () => { drafts.delete(`${mode}/${row}`); app.putLoop({ ...kept, name: nextName(app.song(), 'Mi loop') }); } }); }
    },
  };
}
