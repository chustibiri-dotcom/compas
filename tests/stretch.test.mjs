import test from 'node:test';
import assert from 'node:assert/strict';
import { fit, stretch, resample } from '../js/stretch.js';
import { SR, sine, pitch, cents, rms, peak } from './helpers.mjs';

const clicks = (every, count, sr = SR) => { const x = new Float32Array(Math.round(every * count * sr)); for (let i = 0; i < count; i++) for (let k = 0; k < 300; k++) x[Math.round(i * every * sr) + 400 + k] = (k % 2 ? -1 : 1) * Math.exp(-k / 60); return x; };
const hits = (x) => { const top = peak(x), at = []; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > top * 0.4) { at.push(i); i += 0.05 * SR; } return at; };

test('estirar deja la duración exacta y no cambia el tono', () => {
  for (const factor of [0.7, 0.93, 1.21, 1.6]) {
    const x = sine(330, 2), size = Math.round(x.length * factor), [y] = stretch([x], SR, size);
    assert.equal(y.length, size); assert.ok(Math.abs(cents(pitch(y.subarray(size >> 2)), 330)) < 6, `×${factor}: ${cents(pitch(y.subarray(size >> 2)), 330).toFixed(1)} cents`);
    assert.ok(Math.abs(rms(y) / rms(x) - 1) < 0.15, `×${factor}: volumen ${(rms(y) / rms(x)).toFixed(2)}`);
  }
});

test('los golpes siguen siendo los mismos y caen en su sitio', () => {
  for (const factor of [0.8, 1.25]) {
    const x = clicks(0.5, 8), [y] = stretch([x], SR, Math.round(x.length * factor)), at = hits(y);
    assert.equal(at.length, 8, `×${factor}: ${at.length} golpes`);
    at.forEach((t, i) => assert.ok(Math.abs(t / SR - (i * 0.5 + 400 / SR) * factor) < 0.02, `×${factor} golpe ${i + 1}`));
  }
});

test('un loop estirado no hace clic al dar la vuelta', () => {
  const x = sine(200, 2), [y] = stretch([x], SR, Math.round(1.7 * SR));
  let normal = 0; for (let i = 1; i < y.length; i++) normal = Math.max(normal, Math.abs(y[i] - y[i - 1]));
  assert.ok(Math.abs(y[0] - y.at(-1)) < normal * 2.5, `salto ${Math.abs(y[0] - y.at(-1)).toFixed(3)} frente a ${normal.toFixed(3)}`);
});

test('los dos canales se estiran juntos', () => {
  const l = sine(300, 1), r = l.map((v) => -v), [a, b] = stretch([l, r], SR, 40000);
  assert.ok(a.every((v, i) => Math.abs(v + b[i]) < 1e-6));
});

test('cambiar de tono mantiene la duración', () => {
  for (const semitones of [-7, -2, 3, 5]) {
    const [y] = fit([sine(330, 2)], SR, { frames: 2 * SR, semitones });
    assert.equal(y.length, 2 * SR); assert.ok(Math.abs(cents(pitch(y.subarray(SR / 2)), 330) - semitones * 100) < 8, `${semitones}: ${cents(pitch(y.subarray(SR / 2)), 330).toFixed(0)}`);
  }
});

test('si no hay nada que cambiar, no toca el sonido', () => {
  const x = sine(330, 1); assert.deepEqual(fit([x], SR, { frames: x.length })[0], x);
});

test('cambiar de frecuencia de muestreo conserva el tono', () => {
  const y = resample(sine(500, 1, 44100), 44100 / SR, SR); assert.equal(y.length, SR); assert.ok(Math.abs(cents(pitch(y), 500)) < 3);
});
