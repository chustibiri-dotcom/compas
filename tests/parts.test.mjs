import test from 'node:test';
import assert from 'node:assert/strict';
import { createParts } from '../js/parts.js';
import { createShelf } from '../js/shelf.js';
import { startsAt } from '../js/session.js';

const index = { notas: { piano: { sr: 32000, notas: [[60, 0, 10]] } }, baterias: { club: { sr: 44100, piezas: { bombo: [0, 4410], caja: [4410, 8820] } } } };

test('los instrumentos se bajan una vez y se abren a su frecuencia para el cocinero', async () => {
  const got = [], asked = [], parts = createParts({ index, desk: { setPart: (name, data) => got.push([name, data.length]) }, download: async (path) => { got.push(path); return new ArrayBuffer(8); }, decode: async (_, sr) => { asked.push(sr); return { channels: [new Float32Array(5)], sr }; }, makeBuffer: (channels) => ({ channels }), sr: 48000 });
  await parts.load(['piano', 'club']); assert.deepEqual(asked, [32000, 44100]); assert.deepEqual(got.filter((g) => typeof g === 'string'), ['instrumentos/piano.flac', 'instrumentos/club.flac']); assert.deepEqual(got.filter(Array.isArray), [['piano', 5], ['club', 5]]);
  const piece = await parts.piece('club', 'caja'); assert.ok(Math.abs(piece.from - 0.1) < 1e-9); assert.ok(Math.abs(piece.seconds - 0.2) < 1e-9); assert.equal((await parts.piece('club', 'bombo')).buffer, piece.buffer, 'se abre una sola vez'); assert.equal(asked.at(-1), 48000); assert.equal(await parts.piece('club', 'nada'), null);
});

test('un sample se abre una vez, y lo que falla se puede volver a intentar', async () => {
  let count = 0, broken = true; const shelf = createShelf({ library: { sound: (id) => (id === 'laser' ? { id, name: 'Láser', file: 'sonidos/laser.flac' } : id === 'mio' ? { id, name: 'Mío', audio: 'a1' } : null) }, store: { getAudio: async (id) => (id === 'a1' ? { bytes: new ArrayBuffer(4) } : undefined) }, download: async (path) => { assert.equal(path, 'sonidos/laser.flac'); return new ArrayBuffer(8); }, decode: async (_, sr) => { count++; if (broken) { broken = false; throw new Error('mal'); } return { channels: [new Float32Array(9)], sr }; }, makeBuffer: () => ({}), sr: 48000 });
  await assert.rejects(shelf.get('laser')); const [a, b] = await Promise.all([shelf.get('laser'), shelf.get('laser')]); assert.equal(a, b); assert.equal(count, 2); assert.equal(shelf.peek('laser'), a); assert.equal(shelf.peek('mio'), null); assert.equal((await shelf.get('mio')).channels.length, 1); await assert.rejects(shelf.get('nada'), /ya no existe/);
});

test('una grabación empieza cuando empieza a sonar algo', () => { const x = new Float32Array(1000); assert.equal(startsAt([x, x]), -1); const y = x.slice(); y[640] = 0.01; assert.equal(startsAt([x, y]), 640); });
