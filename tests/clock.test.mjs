import test from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../js/clock.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('dice en qué compás, tiempo y casilla va', () => {
  const clock = createClock({ sr: 48000, bpm: 120, at: 10 }); // un compás = 2 s
  assert.deepEqual(clock.position(10), { bar: 0, beat: 0, step: 0, part: 0 }); const p = clock.position(15.26); assert.equal(p.bar, 2); assert.equal(p.beat, 2); assert.equal(p.step, 10); near(p.part, 0.63); assert.equal(clock.position(9.5).bar, -1);
});

test('el próximo compás deja un margen para llegar a tiempo', () => {
  const clock = createClock({ sr: 48000, bpm: 120, at: 0 }); assert.equal(clock.nextBar(3.2, 0.05), 2); assert.equal(clock.nextBar(3.98, 0.05), 3); near(clock.timeOf(3), 6); assert.equal(clock.nextBar(0, 0), 0);
  assert.equal(clock.nextBar(3.2, 0.05, 4), 4, 'de cuatro en cuatro'); near(clock.nextStep(3.2, 0.01), 3.25);
});

test('un loop entra por el trozo que le toca del ciclo de cuatro compases', () => {
  const clock = createClock({ sr: 48000, bpm: 120, at: 0 }); near(clock.offsetAt(6, 4), 6); near(clock.offsetAt(6, 2), 2); near(clock.offsetAt(6, 1), 0); near(clock.offsetAt(8, 4), 0); near(clock.offsetAt(7.25, 1), 1.25);
});

test('un compás son muestras enteras: con los años, los loops no se separan', () => {
  const clock = createClock({ sr: 44100, bpm: 97, at: 0 }); assert.ok(Number.isInteger(clock.frames)); near(clock.timeOf(100000), 100000 * clock.frames / 44100, 1e-6);
});

test('al cambiar de tempo sigue por el mismo compás', () => {
  const clock = createClock({ sr: 48000, bpm: 120, at: 0 }), next = clock.retime(90, 5); near(next.timeOf(5), 10); assert.equal(next.position(10.01).bar, 5); near(next.timeOf(6) - next.timeOf(5), 240 / 90, 1e-4);
});
