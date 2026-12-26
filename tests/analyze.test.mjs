import test from 'node:test';
import assert from 'node:assert/strict';
import { guessLoop, guessTempo, guessPulse, guessKey, readTitle } from '../js/analyze.js';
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

test('si lo que suena cabe en el tono que se pidió, se da por bueno; si no cabe, se corrige', () => {
  // Lo que se oye, nota a nota, en un piano de verdad pedido en Do menor: por parecido saldría Fa menor.
  const mix = (levels) => { const x = new Float32Array(22050 * 4); levels.forEach((level, note) => { const s = sine(hz(60 + note), 4, 22050, level * 0.2); for (let i = 0; i < x.length; i++) x[i] += s[i]; }); return x; }, piano = mix([0.81, 0.19, 0.29, 0.17, 0.09, 1, 0.07, 0.6, 0.26, 0.02, 0.34, 0.11]), root = ({ key, minor }) => (key + (minor ? 0 : 9)) % 12;
  assert.equal(root(guessKey([piano], 22050)), 5, 'sin saber lo que se pidió'); assert.equal(root(guessKey([piano], 22050, 0)), 0);
  assert.equal(root(guessKey([mix([1, 0, 0, 0, 0.9, 0.6, 0, 0.8, 0, 0.6, 0, 0])], 22050, 0)), 9, 'Do mayor no cabe en Do menor');
});

test('a una música pedida a un tempo se le cree, salvo que suene claramente a otro', () => {
  const sr = 22050, near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.6, `${m}: dice ${a.toFixed(1)}`);
  near(guessPulse([beat(90.4, 6)], sr, 90).bpm, 90.4, 'casi lo pedido'); near(guessPulse([beat(62, 5)], sr, 62).bpm, 62, 'un tema lento no es el doble de rápido'); near(guessPulse([beat(100, 6)], sr, 136).bpm, 100, 'por libre');
  const late = new Float32Array(sr * 14); late.set(beat(90, 4), Math.round(0.3 * sr)); assert.ok(Math.abs(guessPulse([late], sr, 90).from - 0.3) < 0.02);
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
