import test from 'node:test';
import assert from 'node:assert/strict';
import { guessLoop, guessTempo, guessKey, readTitle } from '../js/analyze.js';
import { voicings } from '../js/theory.js';
import { SR, hz, sine } from './helpers.mjs';

/** Un ritmo sencillo: bombo grave en 1 y 3, caja en 2 y 4, y platillos en las corcheas. */
function beat(bpm, bars, sr = 22050) {
  const x = new Float32Array(Math.round(bars * 240 / bpm * sr)), slot = 60 / bpm / 2 * sr; let seed = 1; const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < bars * 8; i++) for (let k = 0; k < 0.12 * sr; k++) { const j = Math.round(i * slot) + k, e = Math.exp(-k / sr / 0.03); if (j >= x.length) break; x[j] += noise() * 0.12 * Math.exp(-k / sr / 0.01); if (i % 4 === 0) x[j] += Math.sin(2 * Math.PI * 60 * k / sr) * e; if (i % 4 === 2) x[j] += noise() * 0.6 * e; }
  return x;
}

test('adivina cuántos compases tiene un loop y a qué tempo va', () => {
  for (const [bpm, bars] of [[90, 2], [122, 4], [74, 2], [140, 4], [100, 1]]) {
    const found = guessLoop([beat(bpm, bars)], 22050);
    assert.ok(Math.abs(found.bpm - bpm) < 1, `${bpm}: dice ${found.bpm.toFixed(1)}`); assert.equal(found.bars, bars, `${bpm}: dice ${found.bars} compases`);
  }
});

test('adivina el tempo aunque el corte no sea exacto', () => {
  for (const bpm of [88, 110, 128]) { const x = beat(bpm, 5), found = guessTempo([x.subarray(3000, x.length - 7000)], 22050); assert.ok(Math.abs(found.bpm - bpm) < 1.5 || Math.abs(found.bpm * 2 - bpm) < 1.5, `${bpm}: dice ${found.bpm.toFixed(1)}`); }
});

test('adivina el tono', () => {
  for (const [key, mood] of [[9, 'melancolico'], [0, 'alegre'], [4, 'melancolico'], [7, 'playa']]) {
    const sr = 22050, x = new Float32Array(sr * 4); voicings(key, mood, { color: 0, voices: 4, center: 60 }).forEach((chord, bar) => chord.forEach((n) => { const s = sine(hz(n), 1, sr, 0.2); for (let i = 0; i < s.length; i++) x[bar * sr + i] += s[i] + 0.4 * Math.sin(2 * Math.PI * 2 * hz(n) * i / sr) * 0.2; }));
    const found = guessKey([x], sr), relative = found.minor ? found.key : (found.key + 9) % 12, wanted = mood === 'melancolico' ? key : (key + 9) % 12;
    assert.equal(relative, wanted, `${key} ${mood}: dice ${found.key} ${found.minor ? 'menor' : 'mayor'}`); assert.ok(found.sure > 0.1);
  }
});

test('una batería no tiene tono', () => { assert.ok(guessKey([beat(100, 2)], 22050).sure < 0.1); });

test('lee el tempo y el tono en el nombre del archivo', () => {
  assert.deepEqual(readTitle('Funky guitar loop 104 bpm Em.wav'), { bpm: 104, key: 4, minor: true });
  assert.deepEqual(readTitle('house_piano_122BPM_C#maj'), { bpm: 122, key: 1, minor: false });
  assert.deepEqual(readTitle('Pad in A minor'), { bpm: null, key: 9, minor: true });
  assert.deepEqual(readTitle('Bb Major strings'), { bpm: null, key: 10, minor: false });
  assert.deepEqual(readTitle('A dog barking'), { bpm: null, key: null, minor: null });
  assert.deepEqual(readTitle('Loop 1234 take 5'), { bpm: null, key: null, minor: null });
});
