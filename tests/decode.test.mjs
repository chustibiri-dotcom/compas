import test from 'node:test';
import assert from 'node:assert/strict';
import { bareFlac, decodeAt } from '../js/decode.js';

const ascii = (text) => [...text].map((c) => c.charCodeAt(0)), flac = [...ascii('fLaC'), 1, 2, 3, 4, 5, 6, 7, 8], tag = (size, flags = 0) => [...ascii('ID3'), 4, 0, flags, 0, 0, size >> 7, size & 127, ...new Array(size).fill(9)];
const buffer = (list) => new Uint8Array(list).buffer, list = (b) => [...new Uint8Array(b)];

test('a un FLAC se le quita la etiqueta ID3 de delante: con ella, los aparatos de Apple pueden no reconocerlo', () => { // así llegan las bases de Venice
  assert.deepEqual(list(bareFlac(buffer([...tag(300), ...flac]))), flac); assert.deepEqual(list(bareFlac(buffer([...tag(20, 16), ...new Array(10).fill(0), ...flac]))), flac);
  for (const other of [flac, [...tag(300), 255, 251, 144, 0, 1, 2], ascii('ID3'), [], tag(5)]) { const b = buffer(other); assert.equal(bareFlac(b), b); }
});

test('todo lo que se abre pasa por ahí: un aparato que solo admite el FLAC limpio lo abre', async (t) => {
  const was = globalThis.OfflineAudioContext; t.after(() => { globalThis.OfflineAudioContext = was; });
  globalThis.OfflineAudioContext = class { async decodeAudioData(bytes) { if (String.fromCharCode(...new Uint8Array(bytes, 0, 4)) !== 'fLaC') throw new Error('no se reconoce'); return { numberOfChannels: 1, sampleRate: 44100, getChannelData: () => new Float32Array([0, 0.5, 0]) }; } };
  const { channels, sr } = await decodeAt(buffer([...tag(40), ...flac]), 44100); assert.equal(sr, 44100); assert.deepEqual([...channels[0]], [0, 0.5, 0]);
});
