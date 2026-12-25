import test from 'node:test';
import assert from 'node:assert/strict';
import { guessGrid } from '../js/analyze.js';
import { describeLoop, createImporter } from '../js/importer.js';
import { newSong } from '../js/songs.js';
import { SR, sine, hz } from './helpers.mjs';

const song = { ...newSong('house'), bpm: 120, key: 9, mood: 'melancolico' }, near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} ≠ ${b}`);
/** Batería sencilla: bombo en 1 y 3, caja en 2 y 4 y platillo en las corcheas. */
function beat(bpm, seconds, { from = 0, sr = SR } = {}) {
  const x = new Float32Array(Math.round(seconds * sr)), hit = (t, f, decay, level) => { const at = Math.round(t * sr); for (let i = 0; i < decay * 6 * sr; i++) { const j = at + i; if (j >= 0 && j < x.length) x[j] += level * Math.exp(-i / (decay * sr)) * (f ? Math.sin(2 * Math.PI * f * i / sr) : Math.sin(i * i * 12.9898) ); } };
  for (let n = 0, t = from; t < seconds; n++, t = from + n * 30 / bpm) { hit(t, 0, 0.012, 0.2); if (n % 8 === 0 || n % 8 === 5) hit(t, 55, 0.09, 0.9); if (n % 4 === 2) hit(t, 0, 0.05, 0.6); }
  return x;
}

test('saca el tempo exacto y dónde empieza una canción larga', () => { const { bpm, from } = guessGrid([beat(88.3, 40, { from: 0.21 })], SR); near(bpm, 88.3, 0.06, 'tempo'); near(from, 0.21, 0.02, 'principio'); });

test('si el título dice el tempo, los compases salen de ahí aunque sobre un poco al final', () => {
  const l = describeLoop([beat(100, 4 * 2.4 / 2 + 0.05)], SR, { title: 'Drum break 100 bpm', row: 'bateria', song }); assert.equal(l.bars, 2); near(l.seconds, 4.8, 1e-6); assert.equal(l.root, null); assert.equal(l.long, undefined);
});

test('sin tempo en el título, se adivina por el ritmo', () => { const l = describeLoop([beat(96, 5)], SR, { title: 'cool drums', row: 'bateria', song }); assert.equal(l.bars, 2); near(l.seconds, 5, 0.01); });

test('un golpe suelto no se estira: cae al principio del compás', () => { const x = new Float32Array(SR * 0.6).fill(0); for (let i = 0; i < x.length; i++) x[i] = Math.exp(-i / 4000) * Math.sin(i * 0.05); const l = describeLoop([x], SR, { title: 'hit', row: 'percusion', song }); assert.equal(l.bars, 1); near(l.seconds, 2, 1e-6); });

test('un sonido sin ritmo ocupa los compases que más se le parecen, sin cambiar de velocidad', () => { const x = sine(hz(57), 7.6), l = describeLoop([x], SR, { title: 'pad', row: 'acordes', song }); assert.equal(l.bars, 4); near(l.seconds, 8, 1e-6); });

test('una canción larga entra como base, desde su primer golpe y por bloques de cuatro compases', () => { const l = describeLoop([beat(88, 61, { from: 0.15 })], SR, { title: 'x', row: 'acordes', song }); assert.equal(l.long, true); assert.equal(l.bars, 20); near(l.from, 0.15, 0.02); near(l.seconds, 20 * 240 / 88, 0.05); });

test('el tono: del título, o adivinado; lo creado para este tema se da por bueno si encaja', () => {
  const chord = (notes, s = 4) => { const all = notes.map((n) => sine(hz(n), s, SR, 0.2)); return all[0].map((_, i) => all.reduce((a, x) => a + x[i], 0)); };
  assert.equal(describeLoop([chord([57, 60, 64])], SR, { title: 'Piano Em 120 bpm', row: 'acordes', song }).root, 4); assert.equal(describeLoop([chord([57, 60, 64])], SR, { title: 'Piano C major', row: 'acordes', song }).root, 9, 'Do mayor es La menor');
  const la = Float32Array.from([...chord([57, 60, 64], 2), ...chord([53, 57, 60], 2), ...chord([52, 56, 59], 2), ...chord([57, 60, 64], 2)]); assert.equal(describeLoop([la], SR, { title: '', row: 'acordes', song, hint: 9 }).root, 9);
});

test('al traer un sonido se guarda su audio y queda listo para un cuadro o para un pad', async () => {
  const audio = new Map(), library = { addAudio: async (a) => { audio.set('a1', a); return 'a1'; }, addSound: async (s) => ({ ...s, id: 'mio-1', audio: 'a2' }) }, bytes = new ArrayBuffer(8), importer = createImporter({ library, decode: async () => ({ channels: [beat(120, 4)], sr: SR }), getSong: () => song });
  const loop = await importer.toLoop({ bytes, mime: 'audio/wav' }, { row: 'percusion', title: 'Congas', name: 'Congas', source: 'archivo' }); assert.equal(loop.kind, 'audio'); assert.equal(loop.audio, 'a1'); assert.equal(loop.bars, 2); assert.equal(loop.name, 'Congas'); assert.equal(audio.get('a1').bytes, bytes);
  const whole = await importer.toLoop({ bytes }, { row: 'percusion', name: 'IA', whole: 4, tuned: true }); assert.equal(whole.bars, 4); assert.equal(whole.seconds, 4);
  const sound = await importer.toSound({ bytes, mime: 'audio/wav' }, { name: 'Golpe', icon: 'drum' }); assert.equal(sound.name, 'Golpe'); assert.ok(sound.seconds > 3 && sound.gain > 0);
  const deaf = createImporter({ library, decode: async () => ({ channels: [new Float32Array(SR)], sr: SR }), getSong: () => song }); await assert.rejects(deaf.toSound({ bytes }, { name: 'x' }), /no se oye nada/); const broken = createImporter({ library, decode: async () => { throw new Error('x'); }, getSong: () => song }); await assert.rejects(broken.toLoop({ bytes }, { row: 'voz' }), /no puede abrir/);
});
