import test from 'node:test';
import assert from 'node:assert/strict';
import { cook, cookKey } from '../js/cook.js';
import { barFrames } from '../js/render.js';
import { SR, hz, sine, pitch, cents, toyBank, rms, peak } from './helpers.mjs';

const song = { bpm: 120, key: 9, mood: 'melancolico', swing: 0 }, BAR = barFrames(120, SR);
const audio = (channels) => ({ get: () => ({ channels, sr: SR }) });

test('un audio se corta, se estira a sus compases y se pasa al tono del tema', () => {
  const loop = { id: 'a', kind: 'audio', row: 'melodia', audio: 'x', from: 0.5, seconds: 3, bars: 1, root: 7 }, { channels, bars } = cook(loop, song, { bank: toyBank(), audio: audio([sine(hz(67), 5)]), sr: SR });
  assert.equal(bars, 1); assert.equal(channels.length, 2); assert.equal(channels[0].length, BAR);
  assert.ok(Math.abs(cents(pitch(channels[0].subarray(20000)), hz(69))) < 12);
});

test('un audio sin tono (batería) no se sube ni se baja, y el ajuste a mano se respeta', () => {
  const at = (extra) => pitch(cook({ id: 'a', kind: 'audio', row: 'percusion', audio: 'x', bars: 1, seconds: 2, ...extra }, { ...song, key: 2 }, { bank: toyBank(), audio: audio([sine(hz(67), 2)]), sr: SR }).channels[0].subarray(20000));
  assert.ok(Math.abs(cents(at({ root: null }), hz(67))) < 8); assert.ok(Math.abs(cents(at({ root: null, shift: 2 }), hz(69))) < 12);
});

test('si el audio es más corto que el trozo pedido, lo que falta queda en silencio', () => {
  const { channels: [l] } = cook({ id: 'a', kind: 'audio', row: 'percusion', audio: 'x', bars: 1, seconds: 2, root: null }, song, { bank: toyBank(), audio: audio([sine(300, 1)]), sr: SR });
  assert.ok(rms(l, 0, BAR * 0.45) > 0.02); assert.ok(peak(l.subarray(BAR * 0.55, BAR * 0.95)) < 0.01);
});

test('un audio que aún no está abierto da un error que se entiende', () => { assert.throws(() => cook({ id: 'a', kind: 'audio', row: 'voz', audio: 'x', bars: 1, seconds: 1 }, song, { bank: toyBank(), audio: { get: () => undefined }, sr: SR }), /audio/); });

test('la clave cambia solo con lo que cambia el sonido', () => {
  const loop = { id: 'a', kind: 'drums', row: 'bateria', kit: 'club', parts: { bombo: 'X' } }, key = cookKey(loop, song);
  assert.equal(cookKey(loop, { ...song, key: 3 }), key, 'la batería no depende del tono'); assert.notEqual(cookKey(loop, { ...song, bpm: 121 }), key); assert.notEqual(cookKey({ ...loop, parts: { bombo: 'x' } }, song), key);
  assert.notEqual(cookKey({ id: 'b', kind: 'bass', row: 'bajo', sound: 'sub', line: '1---' }, song), cookKey({ id: 'b', kind: 'bass', row: 'bajo', sound: 'sub', line: '1---' }, { ...song, key: 3 }));
  assert.equal(cookKey({ ...loop, name: 'Otro' }, song), key, 'el nombre no suena');
});

test('una voz se puede atrasar unas milésimas sin volver a grabarla', () => {
  const x = new Float32Array(BAR); for (let i = 0; i < 6000; i++) x[20000 + i] = 0.5 * Math.sin(i * 0.05); const at = (late) => { const [l] = cook({ id: 'v', kind: 'voice', row: 'voz', audio: 'x', effect: 'normal', bars: 1, late, recorded: { bpm: 120, root: 9 } }, song, { bank: toyBank(), audio: audio([x]), sr: SR }).channels, top = peak(l) * 0.5; return l.findIndex((v) => Math.abs(v) > top); };
  assert.ok(Math.abs(at(100) - at(0) - 4800) < 300);
});
