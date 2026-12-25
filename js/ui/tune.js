// Tempo y tono: todo lo que suena los sigue.
import { KEYS, MOODS, keyLabel } from '../theory.js';
import { MIN_BPM, MAX_BPM } from '../songs.js';
import { h, glyph, press, slider } from './dom.js';
import { openSheet } from './sheet.js';

const clamp = (n) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(n)));

export function openTempo(app) {
  const sheet = openSheet({ title: 'Tempo', done: 'Listo', onclose: () => { clearTimeout(timer); commit(); app.library.settle(); } });
  let bpm = app.song().bpm, timer = 0, taps = [];
  const big = h('p', { class: 'big', role: 'status' }, String(bpm)), place = h('div');
  const commit = () => { if (bpm !== app.song().bpm) app.change({ ...app.song(), bpm }, 'Tempo', { join: true }); };
  /** Cada tempo nuevo hay que prepararlo: se espera a que el dedo se decida. */
  function set(value, wait = 250) { bpm = clamp(value); big.textContent = bpm; clearTimeout(timer); timer = setTimeout(commit, wait); }
  const drawSlider = () => place.replaceChildren(slider({ min: MIN_BPM, max: MAX_BPM, step: 1, value: bpm, label: 'Tempo', oninput: (v) => set(v, 400), onchange: (v) => set(v, 0) }));
  const step = (by) => h('button', { type: 'button', class: 'key', 'aria-label': by < 0 ? 'Más lento' : 'Más rápido', onclick: () => { set(bpm + by); drawSlider(); } }, glyph(by < 0 ? 'minus' : 'plus'));
  const tap = h('button', { type: 'button', class: 'key full', onpointerdown: () => {
    const now = performance.now(); if (now - (taps.at(-1) ?? 0) > 2200) taps = [];
    taps = [...taps.slice(-7), now]; if (taps.length > 2) { set(60000 / ((taps.at(-1) - taps[0]) / (taps.length - 1)), 700); drawSlider(); }
  } }, 'Toca aquí al ritmo que quieras');
  const swing = slider({ min: 0, max: 0.36, step: 0.02, value: app.song().swing, label: 'Balanceo', onchange: (v) => app.change({ ...app.song(), swing: v }, 'Balanceo', { join: true }) });
  sheet.body.append(h('div', { class: 'stepper' }, step(-1), big, step(1)), place, tap, h('div', { class: 'field' }, h('span', null, 'Balanceo'), swing, h('p', { class: 'hint' }, 'A la izquierda, recto como una máquina. A la derecha, más relajado.')));
  drawSlider();
}

export function openTone(app) {
  const sheet = openSheet({ title: 'Tono y aire', done: 'Listo', onclose: () => app.library.settle() });
  const notes = KEYS.map((name, key) => h('button', { type: 'button', class: 'key', onclick: () => set({ key }) }, name));
  const moods = Object.entries(MOODS).map(([mood, { name, minor }]) => h('button', { type: 'button', class: 'key', onclick: () => set({ mood }) }, name, h('small', null, minor ? 'menor' : 'mayor')));
  const paint = () => { const song = app.song(); notes.forEach((el, key) => press(el, key === song.key)); moods.forEach((el, i) => press(el, Object.keys(MOODS)[i] === song.mood)); sheet.title(`Tono: ${keyLabel(song.key, song.mood)}`); };
  function set(patch) { app.change({ ...app.song(), ...patch }, 'Tono', { join: true }); paint(); }
  sheet.body.append(h('p', { class: 'hint' }, 'Todos los loops con notas cambian a la vez, así que nada desafina. Si cantas, elige el tono que te quede cómodo.'),
    h('div', { class: 'notes' }, notes), h('div', { class: 'field' }, h('span', null, 'Aire'), h('div', { class: 'moods' }, moods)));
  paint();
}
