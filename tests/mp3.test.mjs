import test from 'node:test';
import assert from 'node:assert/strict';
import { createMp3, encodeMp3 } from '../js/mp3.js';
import { sine, SR } from './helpers.mjs';

/** Cuenta los bloques de un MP3 siguiendo sus cabeceras. */
function frames(buffer) { const b = new Uint8Array(buffer), rates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]; let at = 0, count = 0; while (at + 4 < b.length) { if (b[at] !== 0xff || (b[at + 1] & 0xe0) !== 0xe0) return { count, broken: at }; const kbps = rates[b[at + 2] >> 4], sr = [44100, 48000, 32000][(b[at + 2] >> 2) & 3]; at += Math.floor(144000 * kbps / sr) + ((b[at + 2] >> 1) & 1); count++; } return { count }; }

test('el MP3 sale entero aunque el audio llegue en trozos de cualquier tamaño', () => {
  const x = sine(440, 3), mp3 = createMp3(SR); for (let at = 0, size = 100; at < x.length; at += size, size = (size * 7) % 5000 + 50) mp3.add([x.subarray(at, at + size), x.subarray(at, at + size)]);
  const { count, broken } = frames(mp3.finish()); assert.equal(broken, undefined); assert.ok(Math.abs(count * 1152 / SR - 3) < 0.1, `${count * 1152 / SR} s`);
});
test('de una vez da lo mismo', async () => { const x = sine(300, 1); const { count, broken } = frames(await encodeMp3([[x, x], [x, x]], SR)); assert.equal(broken, undefined); assert.ok(Math.abs(count * 1152 / SR - 2) < 0.1); });
