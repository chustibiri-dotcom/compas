// Cambiar un loop que ya está en la rejilla.
import { ROWS, ROW_NAMES, LOOPS } from '../loops/index.js';
import { VOICE_EFFECTS } from '../voice.js';
import { openLoop as readLoop, isEmpty } from '../editor.js';
import { addLoop, editLoop, loopOf, move, COLUMNS } from '../songs.js';
import { h, glyph, press, pick, slider } from './dom.js';
import { openSheet } from './sheet.js';
import { stepsEditor } from './casillas.js';
import { loopList } from './lista.js';

const NUDGE = 10; // milésimas de segundo
const GAIN = [-14, 8];

export function openLoop(app, row, column) {
  const at = () => app.song().grid[row][column], loop = () => loopOf(app.song(), at()); if (!loop()) return;
  let editor = null, list = null; const sheet = openSheet({ title: loop().name, tall: true, done: 'Listo', onclose: () => { list?.leave(); saveName(); app.library.settle(); app.frames.delete(tick); } }), tick = () => editor?.frame();
  const main = h('div', { class: 'field', style: 'gap:18px' }); let input = null;

  /** Los loops de la casa no se tocan: el primer cambio hace una copia, que ocupa su casilla. */
  function edit(patch, label) {
    const song = app.song(), id = at();
    if (LOOPS[id]) { const { style: _style, ...own } = loop(), made = addLoop(song, { ...own, ...patch }, column); app.change(made.song, label, { join: true }); draw({ keep: true }); } else app.change(editLoop(song, id, patch), label, { join: true });
  }
  function saveName() { if (input && input.isConnected && input.value.trim() && loop() && input.value.trim() !== loop().name) edit({ name: input.value.trim().slice(0, 24) }, 'Nombre'); }

  function stepper(label, value, onstep, names = ['Menos', 'Más']) {
    const text = h('span', { role: 'status' }, value()), step = (by) => h('button', { type: 'button', class: 'key', 'aria-label': `${label}: ${names[by < 0 ? 0 : 1].toLowerCase()}`, onclick: () => { onstep(by); text.textContent = value(); } }, glyph(by < 0 ? 'minus' : 'plus'));
    return h('div', { class: 'field' }, h('span', null, label), h('div', { class: 'stepper' }, step(-1), text, step(1)));
  }

  function draw({ keep = false } = {}) {
    const l = loop(), id = at(); if (!l) { sheet.close(); return; }
    if (keep && editor) { header(l, id); return; } // se está pintando: el editor sigue como está
    const parts = [], opened = readLoop(l); header(l, id); editor = null;
    if (opened && l.kind !== 'taps') { editor = stepsEditor(app, { loop: opened, onchange: ({ id: _id, name: _name, row: _row, ...rest }) => { if (!isEmpty(rest)) edit(rest, 'Notas'); }, onlane: (lane) => app.hearLane(editor?.loop ?? opened, lane) }); parts.push(editor.el); }
    if (l.kind === 'voice') {
      const chips = VOICE_EFFECTS.map((e) => h('button', { type: 'button', class: 'chip', 'data-effect': e.id, 'aria-pressed': String(e.id === l.effect), onclick: () => { edit({ effect: e.id }, 'Efecto de voz'); chips.forEach((c) => press(c, c.dataset.effect === e.id)); } }, e.name));
      parts.push(h('div', { class: 'field' }, h('span', null, 'Efecto de voz'), h('div', { class: 'wrap' }, chips)), stepper('¿Entra tarde o pronto?', () => { const n = loop().late ?? 0; return n ? `${Math.abs(n)} milésimas ${n < 0 ? 'antes' : 'después'}` : 'Tal como se grabó'; }, (by) => { edit({ late: Math.max(-400, Math.min(400, (loop().late ?? 0) + by * NUDGE)) }, 'Momento'); app.learnDelay(-by * NUDGE); }, ['Antes', 'Después']));
    }
    if (l.kind === 'audio') {
      if (!l.long) parts.push(h('div', { class: 'field' }, h('span', null, 'Compases que ocupa'), pick([1, 2, 4, 8].map((n) => [String(n), String(n)]), String(l.bars), (v) => edit({ bars: Number(v) }, 'Compases'), { 'aria-label': 'Compases' }), h('small', null, 'Si suena acelerado, súbelos. Si suena lento, bájalos.')));
      parts.push(stepper('Tono', () => { const n = loop().shift ?? 0; return n ? `${n > 0 ? '+' : '−'}${Math.abs(n)} ${Math.abs(n) === 1 ? 'semitono' : 'semitonos'}` : loop().root === null ? 'Sin cambiar' : 'El del tema'; }, (by) => edit({ shift: Math.max(-12, Math.min(12, (loop().shift ?? 0) + by)) }, 'Tono'), ['Bajar', 'Subir']),
        stepper('¿Entra tarde o pronto?', () => `Empieza en ${(loop().from ?? 0).toFixed(2).replace('.', ',')} s`, (by) => edit({ from: Math.max(0, Math.round(((loop().from ?? 0) - by * 0.01) * 1000) / 1000) }, 'Momento'), ['Antes', 'Después']));
    }
    parts.push(h('div', { class: 'field' }, h('span', null, 'Volumen de este loop'), slider({ min: GAIN[0], max: GAIN[1], step: 1, value: l.gain ?? 0, label: 'Volumen de este loop', onchange: (v) => edit({ gain: v }, 'Volumen') })));
    input = h('input', { type: 'text', id: 'loop-name', maxlength: 24, autocomplete: 'off', enterkeyhint: 'done', value: l.name, onchange: saveName, onkeydown: (e) => { if (e.key === 'Enter') input.blur(); } }); parts.push(h('label', { class: 'field' }, h('span', null, 'Nombre'), input));
    parts.push(h('div', { class: 'wrap' }, h('button', { type: 'button', class: 'chip', onclick: swap }, 'Cambiar por otro'), h('button', { type: 'button', class: 'chip', disabled: column === 0, 'aria-label': 'Mover a la izquierda', onclick: () => shift(-1) }, '◂ Mover'), h('button', { type: 'button', class: 'chip', disabled: column === COLUMNS - 1, 'aria-label': 'Mover a la derecha', onclick: () => shift(1) }, 'Mover ▸')));
    const made = l.made ?? (l.source === 'ia' && l.prompt ? { kind: l.long ? 'base' : 'loop', text: l.prompt } : null);
    if (made && app.external) parts.at(-1).append(h('button', { type: 'button', class: 'chip', onclick: () => { sheet.close(); app.newLoop({ tab: 'ia', row, ...(made.kind === 'frase' && { column }), again: made }); } }, 'Otra versión con IA'));
    if (l.credit) parts.push(h('p', { class: 'hint' }, `«${l.credit.title}», de ${l.credit.author} (${l.credit.bank}, ${l.credit.license?.label}).`));
    main.replaceChildren(...parts);
  }

  function header(l, id) { sheet.title(l.name); play.dataset.id = id; paintPlay(); }
  const play = h('button', { type: 'button', class: 'key', onclick: () => { app.engine.unlock(); if (app.live.wanted()[row] === at()) app.live.stopRow(row); else app.live.play(row, at()); paintPlay(); } });
  const paintPlay = () => { const on = app.live.wanted()[row] === at(); play.replaceChildren(glyph(on ? 'stop' : 'play'), on ? 'Parar' : 'Oír'); };
  const remove = h('button', { type: 'button', class: 'key', onclick: () => { app.removeLoop(row, column); sheet.close(); } }, glyph('trash'), 'Quitar');
  function shift(by) { app.change(move(app.song(), row, column, column + by), 'Mover'); column += by; draw(); }
  function swap() {
    list?.leave(); editor = null; list = loopList(app, { row: ROWS[row], skip: app.song().grid[row].filter(Boolean), label: 'Cambiar', onpick: (l) => { const was = app.live.wanted()[row] === at(); app.replaceLoop(row, column, l, was || Boolean(app.live.trial)); list = null; draw(); } });
    main.replaceChildren(h('button', { type: 'button', class: 'chip', style: 'justify-self:start', onclick: () => { list?.leave(); list = null; draw(); } }, '◂ Volver'), h('h3', null, `Otro loop de ${ROW_NAMES[ROWS[row]]}`), list.el);
  }

  sheet.body.append(main); sheet.foot.replaceChildren(play, remove); draw(); app.frames.add(tick); app.wake();
}
