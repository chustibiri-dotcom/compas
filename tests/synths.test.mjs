import test from 'node:test';
import assert from 'node:assert/strict';
import { SYNTHS, playSynth } from '../js/synths.js';
import { SR, hz, pitch, cents, peak, rms } from './helpers.mjs';

const AT = { sub: 33, bajo808: 33, bajosinte: 36, acido: 40 };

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

test('la misma semilla da exactamente el mismo sonido', () => {
  const go = () => playSynth('coroa', { freq: 220, seconds: 0.3, level: 0.8, sr: SR, seed: 9 })[0];
  assert.deepEqual(go(), go());
});
