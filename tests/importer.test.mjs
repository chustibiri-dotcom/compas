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

test('de una música pedida a un tempo se quedan sus primeros compases, sin el final que se apaga', () => {
  const four = 960 / 90.4, x = beat(90.4, 16, { from: 0.06 }); for (let i = Math.round((0.06 + four) * SR); i < x.length; i++) x[i] *= Math.exp(-(i / SR - 0.06 - four) * 3);
  const l = describeLoop([x], SR, { row: 'bateria', song, asked: { bpm: 90, bars: 4 } }); assert.equal(l.bars, 4); near(l.from, 0.06, 0.02); near(l.seconds, four, 0.04); assert.equal(l.long, undefined);
  const short = new Float32Array(16 * SR); short.set(beat(90, 6)); const s = describeLoop([short], SR, { row: 'bateria', song, asked: { bpm: 90, bars: 4 } }); assert.equal(s.bars, 2, 'solo hay música para dos'); near(s.seconds, 480 / 90, 0.04);
});

test('una base pedida a un tempo lento no se toma por una del doble de rápida', () => { const l = describeLoop([beat(62, 61, { from: 0.1 })], SR, { row: 'acordes', song, asked: { bpm: 62 } }); assert.equal(l.long, true); assert.equal(l.bars, 12); near(l.seconds, 12 * 240 / 62, 0.2); const brief = describeLoop([beat(120, 30)], SR, { row: 'acordes', song, asked: { bpm: 120 } }); assert.equal(brief.long, true, 'una base es una base aunque llegue corta'); assert.equal(brief.bars, 12); });

test('el tono: del título, o adivinado; lo creado para este tema se da por bueno si encaja', () => {
  const chord = (notes, s = 4) => { const all = notes.map((n) => sine(hz(n), s, SR, 0.2)); return all[0].map((_, i) => all.reduce((a, x) => a + x[i], 0)); };
  assert.equal(describeLoop([chord([57, 60, 64])], SR, { title: 'Piano Em 120 bpm', row: 'acordes', song }).root, 4); assert.equal(describeLoop([chord([57, 60, 64])], SR, { title: 'Piano C major', row: 'acordes', song }).root, 9, 'Do mayor es La menor');
  const la = Float32Array.from([...chord([57, 60, 64], 2), ...chord([53, 57, 60], 2), ...chord([52, 56, 59], 2), ...chord([57, 60, 64], 2)]); assert.equal(describeLoop([la], SR, { title: '', row: 'acordes', song, hint: 9 }).root, 9);
});

test('al traer un sonido se guarda su audio y queda listo para un cuadro o para un pad', async () => {
  const audio = new Map(), library = { addAudio: async (a) => { audio.set('a1', a); return 'a1'; }, addSound: async (s) => ({ ...s, id: 'mio-1', audio: 'a2' }) }, bytes = new ArrayBuffer(8), importer = createImporter({ library, decode: async () => ({ channels: [beat(120, 4)], sr: SR }), getSong: () => song });
  const loop = await importer.toLoop({ bytes, mime: 'audio/wav' }, { row: 'percusion', title: 'Congas', name: 'Congas', source: 'archivo' }); assert.equal(loop.kind, 'audio'); assert.equal(loop.audio, 'a1'); assert.equal(loop.bars, 2); assert.equal(loop.name, 'Congas'); assert.equal(audio.get('a1').bytes, bytes);
  const whole = await importer.toLoop({ bytes }, { row: 'percusion', name: 'IA', whole: 4 }); assert.equal(whole.bars, 4); assert.equal(whole.seconds, 4);
  const cut = await importer.toLoop({ bytes }, { row: 'percusion', name: 'IA', asked: { bpm: 118, bars: 1 } }); assert.equal(cut.bars, 1); near(cut.seconds, 2, 0.03); assert.equal(cut.asked, undefined);
  const sound = await importer.toSound({ bytes, mime: 'audio/wav' }, { name: 'Golpe', icon: 'drum' }); assert.equal(sound.name, 'Golpe'); assert.ok(sound.seconds > 3 && sound.gain > 0);
  const deaf = createImporter({ library, decode: async () => ({ channels: [new Float32Array(SR)], sr: SR }), getSong: () => song }); await assert.rejects(deaf.toSound({ bytes }, { name: 'x' }), /no se oye nada/); const broken = createImporter({ library, decode: async () => { throw new Error('x'); }, getSong: () => song }); await assert.rejects(broken.toLoop({ bytes }, { row: 'voz' }), /no puede abrir/);
});

test('lo que llega de la IA se compara con el tono en que se pidió, aunque mientras tanto se haya cambiado de tema', async () => {
  const notes = [48, 51, 55, 60], chord = Float32Array.from({ length: 4 * SR }, (_, i) => 0.15 * notes.reduce((sum, n) => sum + Math.sin(2 * Math.PI * hz(n) * i / SR), 0)); // Do menor, sin más notas
  for (const [root, key] of [[0, 5], [0, 7], [5, 0]]) { const importer = createImporter({ library: { addAudio: async () => 'a1' }, decode: async () => ({ channels: [chord], sr: SR }), getSong: () => ({ ...song, key }) }); assert.equal((await importer.toLoop({ bytes: new ArrayBuffer(8) }, { row: 'acordes', name: 'IA', whole: 4, root })).root, root, `pedido en ${root}, ahora en ${key}`); }
});

test('una frase para la fila de Voz empieza en el primer tiempo y deja hueco hasta completar los compases', async () => {
  const say = (seconds, silence = 0.3) => { const x = new Float32Array(Math.round((silence + seconds + 0.5) * SR)), from = Math.round(silence * SR); x.set(sine(hz(57), seconds), from); return x; }, saved = [], library = { addAudio: async (a) => { saved.push(a); return `a${saved.length}`; } };
  const into = (x, tema = song) => createImporter({ library, decode: async () => ({ channels: [x, x], sr: SR }), getSong: () => tema }).toVoice({ bytes: new ArrayBuffer(8) }, { kind: 'voice', row: 'voz', name: 'Hola', effect: 'eco', source: 'ia', made: { text: 'Hola' } });
  const short = await into(say(1.2)); assert.equal(short.bars, 2, 'a 120, un compás son dos segundos: con uno solo no respira'); assert.equal(short.audio, 'a1'); assert.equal(short.effect, 'eco'); assert.equal(short.name, 'Hola'); assert.deepEqual(short.recorded, { bpm: 120, root: 9 }); assert.equal(short.long, true, 'al tocarla suena desde el principio, sea el compás que sea'); assert.deepEqual(short.made, { text: 'Hola' });
  const wav = new DataView(saved[0].bytes), frames = (saved[0].bytes.byteLength - 44) / (wav.getUint16(22, true) * wav.getUint16(34, true) / 8); assert.equal(saved[0].mime, 'audio/wav'); assert.equal(wav.getUint16(22, true), 1, 'en mono'); assert.equal(frames, 4 * SR, 'dos compases justos'); assert.ok(Math.abs(wav.getInt16(44 + 2 * Math.round(0.05 * SR), true)) + Math.abs(wav.getInt16(44 + 2 * Math.round(0.052 * SR), true)) > 500, 'el silencio de delante se ha quitado');
  assert.equal((await into(say(5))).bars, 4); assert.equal((await into(say(9))).bars, 8); assert.equal((await into(say(20))).bars, 16); assert.equal((await into(say(50))).bars, 16, 'lo más que dura'); assert.equal((await into(say(1.2), { ...song, bpm: 60 })).bars, 2);
});
