import test from 'node:test';
import assert from 'node:assert/strict';
import { loudness, filterLoop, echoLoop, chorusLoop, wobbleLoop, roomLoop, pumpLoop, driveLoop, crushLoop } from '../js/dsp.js';
import { SR, sine, rms, peak, strength } from './helpers.mjs';

const noise = (n, seed = 1) => { let s = seed; return Float32Array.from({ length: n }, () => ((s = (s * 48271) % 2147483647) / 2147483647 - 0.5) * 0.4); };
const roll = (x, by) => { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[(i + by) % x.length] = x[i]; return y; };
const pair = (x) => [x.slice(), x.slice()];

test('la sonoridad mide lo que manda la norma', () => {
  const tone = sine(997, 2, SR, 1);
  assert.ok(Math.abs(loudness([tone, new Float32Array(tone.length)], SR) + 3.01) < 0.15);
  assert.ok(Math.abs(loudness([tone, tone], SR)) < 0.15);
  assert.ok(loudness([new Float32Array(SR), new Float32Array(SR)], SR) < -90);
});

test('la sonoridad no baja porque haya silencios entre golpes', () => {
  const hits = new Float32Array(4 * SR), tone = sine(500, 0.5, SR, 0.5);
  hits.set(tone, 0);
  assert.ok(Math.abs(loudness([hits, hits], SR) - loudness([tone, tone], SR)) < 2.5);
});

test('los efectos dan la vuelta al loop sin costura', () => {
  const x = noise(24000), by = 7000;
  const effects = {
    filtro: (c) => filterLoop(c, 'lowpass', 900, 0.8, SR),
    eco: (c) => echoLoop(c, SR, { seconds: 0.09, feedback: 0.4, mix: 0.4 }),
    sala: (c) => roomLoop(c, SR, { seconds: 0.25, mix: 0.4 }),
  };
  for (const [name, fx] of Object.entries(effects)) {
    const a = pair(x), b = pair(roll(x, by)); fx(a); fx(b);
    const shifted = roll(a[0], by); let worst = 0;
    for (let i = 0; i < x.length; i++) worst = Math.max(worst, Math.abs(shifted[i] - b[0][i]));
    assert.ok(worst < 0.004, `${name}: costura de ${worst.toFixed(4)}`);
  }
});

test('el filtro quita lo que tiene que quitar', () => {
  const x = [sine(200, 1), sine(200, 1)], high = sine(6000, 1);
  for (const c of x) for (let i = 0; i < c.length; i++) c[i] += high[i];
  filterLoop(x, 'lowpass', 800, 0.7, SR);
  assert.ok(strength(x[0], 200) > 0.45); assert.ok(strength(x[0], 6000) < 0.02);
});

test('el eco repite a la distancia pedida', () => {
  const x = [new Float32Array(SR), new Float32Array(SR)]; x[0][0] = x[1][0] = 1;
  echoLoop(x, SR, { seconds: 0.25, feedback: 0.5, mix: 0.5, tone: 20000, spread: 0 });
  assert.ok(peak(x[0].subarray(11990, 12010)) > 0.2); assert.ok(peak(x[0].subarray(5000, 11000)) < 0.01);
});

test('chorus, cinta y bombeo no cambian la longitud ni se disparan', () => {
  for (const fx of [(c) => chorusLoop(c, SR, {}), (c) => wobbleLoop(c, SR, { cents: 12, cycles: 3 }), (c) => pumpLoop(c, 6000, 0.7), (c) => driveLoop(c, 3), (c) => crushLoop(c, SR, { rate: 16000, bits: 10 })]) {
    const x = pair(sine(440, 0.5)); fx(x);
    assert.equal(x[0].length, 24000); assert.ok(peak(x[0]) < 1.01); assert.ok(rms(x[0]) > 0.1); assert.ok(x[0].every(Number.isFinite));
  }
});

test('el bombeo baja justo en el golpe y se recupera antes del siguiente', () => {
  const x = pair(new Float32Array(24000).fill(1)); pumpLoop(x, 6000, 0.8);
  assert.ok(x[0][10] < 0.3); assert.ok(x[0][5900] > 0.95); assert.ok(x[0][6010] < 0.3);
});
