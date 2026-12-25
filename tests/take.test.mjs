import test from 'node:test';
import assert from 'node:assert/strict';
import { gather, cutTake, findDelay, clickTrain, nudge } from '../js/take.js';
import { rms, SR } from './helpers.mjs';

/** Trozos como los que manda el micrófono: cada uno dice en qué muestra empieza. */
const pieces = (x, first = 0, size = 1000) => Array.from({ length: Math.ceil(x.length / size) }, (_, i) => ({ frame: first + i * size, data: x.slice(i * size, (i + 1) * size) }));

test('junta los trozos en su sitio, aunque falte alguno o se pida desde antes', () => {
  const x = Float32Array.from({ length: 5000 }, (_, i) => i + 1), all = pieces(x, 200); assert.deepEqual([...gather(all, 200, 5)], [1, 2, 3, 4, 5]); assert.deepEqual([...gather(all, 198, 4)], [0, 0, 1, 2]);
  assert.equal(gather(all.filter((_, i) => i !== 1), 1300, 10)[0], 0); assert.equal(gather(all, 2200, 1)[0], 2001); assert.equal(gather(all, 5199, 3)[0], 5000); assert.equal(gather(all, 5199, 3)[2], 0);
});

test('la toma dura los compases justos; lo que empieza antes o acaba después se pliega al otro lado', () => {
  const frames = SR, x = new Float32Array(3 * SR); x.fill(0.5, SR, 2 * SR); x[SR - 480] = 1; x[2 * SR + 480] = 1; // una entrada adelantada y una cola
  const out = cutTake(pieces(x), { from: SR, frames, sr: SR }); assert.equal(out.length, frames); assert.ok(Math.abs(out[SR >> 1] - 0.5) < 1e-6); assert.ok(out[frames - 480] > 1.1, 'la entrada adelantada queda al final'); assert.ok(out[480] > 1.1, 'la cola queda al principio');
});

test('se corrige el retraso del micrófono', () => {
  const x = new Float32Array(3 * SR), late = 0.06; for (let i = 0; i < 200; i++) x[Math.round((1 + late) * SR) + i] = 0.8; const out = cutTake(pieces(x), { from: SR, frames: SR, sr: SR, delay: late }); assert.ok(rms(out, 0, 200) > 0.7);
});

test('mide el retraso con unos toques, aunque haya ruido y los toques lleguen flojos', () => {
  const times = [0.5, 0.9, 1.3, 1.7, 2.1], click = clickTrain(SR), noise = (i) => 0.004 * Math.sin(i * 12.9898) * Math.cos(i * 78.233);
  for (const delay of [0.012, 0.085, 0.24]) for (const level of [0.5, 0.03]) { const x = Float32Array.from({ length: 3 * SR }, (_, i) => noise(i)); for (const t of times) for (let i = 0; i < click.length; i++) { const j = Math.round((t + delay) * SR) + i; if (j < x.length) x[j] += click[i] * level; } const found = findDelay(x, times, SR); assert.ok(found && Math.abs(found.seconds - delay) < 0.002, `${delay} a ${level}: ${found?.seconds}`); }
  assert.equal(findDelay(Float32Array.from({ length: 3 * SR }, (_, i) => noise(i)), times, SR), null, 'si no se oyen los toques, lo dice');
});

test('una toma ya grabada se puede adelantar o atrasar dando la vuelta', () => { assert.deepEqual([...nudge(Float32Array.of(1, 2, 3, 4), 1)], [4, 1, 2, 3]); assert.deepEqual([...nudge(Float32Array.of(1, 2, 3, 4), -1)], [2, 3, 4, 1]); });
