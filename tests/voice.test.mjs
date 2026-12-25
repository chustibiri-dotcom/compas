import test from 'node:test';
import assert from 'node:assert/strict';
import { sing, trackPitch, VOICE_EFFECTS } from '../js/voice.js';
import { barFrames } from '../js/render.js';
import { scaleAt } from '../js/theory.js';
import { SR, hz, rms, peak, pitch, cents, strength } from './helpers.mjs';

const song = { bpm: 100, key: 9, mood: 'melancolico', swing: 0 }, BAR = barFrames(100, SR);
/** Una «voz»: pulsos por un filtro de vocal, con el tono que se le pida. */
function hum(midiAt, seconds, sr = SR) {
  const n = Math.round(seconds * sr), x = new Float32Array(n); let phase = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const f = hz(midiAt(i / sr)); phase += f / sr; let e = 0; if (phase >= 1) { phase -= 1; e = 1; }
    const p = e + (a1 * 2 * 0.985 * Math.cos(2 * Math.PI * 650 / sr) - 0.97 * a2); a2 = a1; a1 = p; const q = p + (b1 * 2 * 0.98 * Math.cos(2 * Math.PI * 1150 / sr) - 0.96 * b2); b2 = b1; b1 = q; x[i] = q;
  }
  const top = peak(x); for (let i = 0; i < n; i++) x[i] *= 0.4 / top * Math.min(1, i / 800, (n - i) / 800);
  return x;
}
const take = (midiAt) => hum(midiAt, 2 * BAR / SR);
const middle = (x) => x.subarray(BAR * 0.5 | 0, BAR * 0.5 + 9000 | 0);

test('sigue el tono de una voz', () => {
  const track = trackPitch(take(() => 57.4), SR), mid = track.at[track.at.length >> 1];
  assert.ok(Math.abs(cents(mid, hz(57.4))) < 10, `${cents(mid, hz(57.4)).toFixed(1)} cents`);
});

test('todas las voces duran lo mismo que la toma, sin errores de cálculo y al volumen de su fila', () => {
  const dry = take(() => 57);
  for (const { id } of VOICE_EFFECTS) { const { channels, bars } = sing(dry, SR, { id: 'v', row: 'voz', effect: id }, song); assert.equal(bars, 2); for (const x of channels) { assert.equal(x.length, 2 * BAR, id); assert.ok(x.every(Number.isFinite), id); assert.ok(rms(x) > 0.02 && peak(x) <= 1, `${id}: ${rms(x)}`); } }
});

test('Afinada lleva una nota desafinada a la escala', () => {
  const { channels: [l] } = sing(take(() => 57.4), SR, { row: 'voz', effect: 'afinada' }, song), midi = 69 + 12 * Math.log2(pitch(middle(l), SR, 60, 600) / 440);
  assert.ok(Math.abs(midi - Math.round(midi)) < 0.12, `queda en ${midi.toFixed(2)}`); assert.ok(scaleAt(9, 'melancolico', 0).includes(((Math.round(midi) % 12) + 12) % 12));
});

test('Grave baja y Aguda sube', () => {
  const f = (effect) => pitch(middle(sing(take(() => 57), SR, { row: 'voz', effect }, song).channels[0]), SR, 50, 900);
  assert.ok(f('grave') < hz(57) * 0.8, `grave ${f('grave').toFixed(0)}`); assert.ok(f('aguda') > hz(57) * 1.25, `aguda ${f('aguda').toFixed(0)}`);
});

test('Radio quita los graves', () => {
  const low = (effect) => { const x = middle(sing(take(() => 45), SR, { row: 'voz', effect }, song).channels[0]); return (strength(x, hz(45)) + strength(x, 2 * hz(45))) / rms(x); };
  assert.ok(low('radio') < 0.25 * low('normal'), `quedan ${(low('radio') / low('normal')).toFixed(2)}`);
});

test('un silencio se queda en silencio: no se sube el ruido de fondo', () => {
  const quiet = Float32Array.from({ length: 2 * BAR }, (_, i) => 0.0002 * Math.sin(i * 1.7)), { channels: [l] } = sing(quiet, SR, { row: 'voz', effect: 'normal' }, song);
  assert.ok(peak(l) < 0.02, `${peak(l)}`);
});

test('grabada a otro tempo o en otro tono, se adapta al tema', () => {
  const recorded = { bpm: 80, key: 9 }, dry = hum(() => 57, 2 * 240 / 80), { channels: [l], bars } = sing(dry, SR, { row: 'voz', effect: 'normal', recorded }, { ...song, key: 11 });
  assert.equal(bars, 2); assert.equal(l.length, 2 * BAR); assert.ok(Math.abs(cents(pitch(middle(l), SR, 60, 600), hz(59))) < 20, `${cents(pitch(middle(l), SR, 60, 600), hz(59)).toFixed(0)} cents`);
});

test('sigue también una voz ronca, con cada vibración algo distinta', () => {
  let seed = 7, phase = 0, length = 1, force = 1, a1 = 0, a2 = 0; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5, f0 = hz(57);
  const x = Float32Array.from({ length: 2 * SR }, () => { phase += f0 * length / SR; let e = 0; if (phase >= 1) { phase -= 1; e = force; length = 1 + random() * 0.08; force = 1 + random() * 1.2; } const p = e + a1 * 2 * 0.985 * Math.cos(2 * Math.PI * 650 / SR) - 0.97 * a2; a2 = a1; a1 = p; return p * 0.05; });
  const { at } = trackPitch(x, SR), good = at.filter((f) => f && Math.abs(cents(f, f0)) < 110).length / at.length;
  assert.ok(good > 0.7, `solo el ${(good * 100).toFixed(0)} %`);
});

test('en un ruido sin nota no se inventa ninguna', () => {
  let seed = 9; const x = Float32Array.from({ length: SR }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5), { at } = trackPitch(x, SR);
  assert.ok(at.filter(Boolean).length / at.length < 0.05);
});
