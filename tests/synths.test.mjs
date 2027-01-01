import test from 'node:test';
import assert from 'node:assert/strict';
import { SYNTHS, playSynth } from '../js/synths.js';
import { filterLoop } from '../js/dsp.js';
import { SR, hz, pitch, cents, peak, rms } from './helpers.mjs';

const AT = { sub: 33, bajo808: 33, bajosinte: 36, acido: 40, bajolargo: 33, bajoroto: 33, bajogordo: 36 };

for (const name of Object.keys(SYNTHS)) test(`${name}: afinado, sano y sin cortes`, () => {
  const midi = AT[name] ?? 60, [left, right] = playSynth(name, { freq: hz(midi), seconds: 0.9, level: 0.8, sr: SR, seed: 3 });
  assert.equal(left.length, right.length);
  assert.ok(left.length >= 0.9 * SR, 'dura menos de lo pedido');
  assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite), 'hay valores imposibles');
  const top = peak(left); assert.ok(top > 0.15 && top < 1.5, `pico ${top.toFixed(2)}`);
  assert.ok(Math.abs(left[0]) < 0.12, 'empieza con un clic');
  assert.ok(Math.abs(left.at(-1)) < 0.004, 'acaba cortado');
  assert.ok(rms(left) > 0.01);
  const from = Math.round(0.35 * SR), got = pitch(left.subarray(from, from + 8192));
  const off = cents(got, hz(midi)); assert.ok(Math.abs(off - 1200 * Math.round(off / 1200)) < 14, `desafina ${off.toFixed(0)} cents`);
});

test('tocar más fuerte suena más fuerte', () => {
  for (const name of Object.keys(SYNTHS)) {
    const loud = playSynth(name, { freq: 220, seconds: 0.4, level: 1, sr: SR, seed: 1 }), soft = playSynth(name, { freq: 220, seconds: 0.4, level: 0.4, sr: SR, seed: 1 });
    assert.ok(rms(loud[0]) > rms(soft[0]) * 1.4, name);
  }
});

test('el cencerro afinado es un golpe de metal, no un pitido: brilla muy por encima de su nota y se apaga enseguida', () => {
  const f = hz(72), [x] = playSynth('cencerro', { freq: f, seconds: 0.6, level: 0.9, sr: SR, seed: 2 }), shine = x.slice(); filterLoop([shine], 'highpass', 3 * f, 0.7, SR);
  assert.ok(rms(shine.subarray(0, 2400)) > 0.6 * rms(x.subarray(0, 2400)), 'demasiado grave'); assert.ok(rms(x.subarray(0.17 * SR, 0.2 * SR)) < 0.15 * rms(x.subarray(0, 0.03 * SR)), 'se queda sonando');
});

test('la misma semilla da exactamente el mismo sonido', () => {
  const go = () => playSynth('coroa', { freq: 220, seconds: 0.3, level: 0.8, sr: SR, seed: 9 })[0];
  assert.deepEqual(go(), go());
});

test('los que resbalan llegan afinados a la nota siguiente', () => {
  const can = Object.keys(SYNTHS).filter((name) => SYNTHS[name].slides); assert.ok(can.includes('bajolargo') && can.includes('bajoroto') && can.includes('bajogordo') && can.includes('gusano'));
  for (const name of can) {
    const from = AT[name] ?? 60, [x] = playSynth(name, { freq: hz(from), seconds: 1.2, level: 0.8, sr: SR, seed: 3, path: [[0.5, hz(from + 7), 0.1]] }), heard = (at) => pitch(x.subarray(Math.round(at * SR), Math.round(at * SR) + 8192));
    for (const [at, midi] of [[0.28, from], [0.85, from + 7]]) { const off = cents(heard(at), hz(midi)); assert.ok(Math.abs(off - 1200 * Math.round(off / 1200)) < 20, `${name} en ${at}: ${off.toFixed(0)} cents`); }
  }
});
