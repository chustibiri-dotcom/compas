import test from 'node:test';
import assert from 'node:assert/strict';
import { openSettings, openStore } from '../js/store.js';
import { packBackup, readBackup } from '../js/backup.js';
import { newSong, addLoop } from '../js/songs.js';
import { cleanSound } from '../js/samples.js';

const defaults = { volume: 90, size: 'm' };
test('los ajustes se guardan y se recuperan, con su propio nombre', () => {
  const saved = new Map(), storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  assert.equal(openSettings(defaults, storage).set('volume', 40), true); assert.deepEqual([...saved.keys()], ['compas.volume']);
  const again = openSettings(defaults, storage); assert.equal(again.get('volume'), 40); assert.equal(again.get('size'), 'm');
});
test('un ajuste estropeado no impide arrancar', () => { assert.equal(openSettings(defaults, { getItem: () => '{roto', setItem() {} }).get('volume'), 90); });
test('si la base de datos no contesta, no se espera para siempre y se sabe que faltan cosas', async (t) => {
  t.after(() => { delete globalThis.indexedDB; }); globalThis.indexedDB = { open: () => ({}) };
  const store = await openStore({ patience: 20 }); assert.equal(store.persistent, false); assert.equal(store.lost, true); await store.putAudio('a', { bytes: 1 }); assert.deepEqual(await store.getAudio('a'), { bytes: 1 });
});

const bytes = (...n) => new Uint8Array(n).buffer, base = newSong('funk', { id: 's1' }), { song } = addLoop(base, { kind: 'voice', row: 'voz', name: 'Mi voz 1', audio: 'a1', effect: 'robot', bars: 2 });
const sounds = [cleanSound({ id: 'mio-1', name: 'Perro', icon: 'dog-face', color: 'r', audio: 'a2', seconds: 1.5, loop: true, credit: { title: 'Dog', author: 'Ana', bank: 'Freesound', page: 'https://freesound.org/s/1/', license: { label: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' } } })], audio = new Map([['a1', { bytes: bytes(1, 2, 3), mime: 'audio/wav' }], ['a2', { bytes: bytes(9, 8), mime: 'audio/mpeg' }]]);
const file = (extra) => new Blob(packBackup({ songs: [song], sounds, audio, ...extra })).arrayBuffer();

test('la copia devuelve los mismos temas, samples y grabaciones', async () => {
  const copy = readBackup(await file()); assert.deepEqual(copy.songs, [song]); assert.deepEqual(copy.sounds, sounds); assert.equal(copy.sounds[0].icon, 'dog-face'); assert.equal(copy.sounds[0].credit.author, 'Ana');
  assert.deepEqual([...new Uint8Array(copy.audio.get('a1').bytes)], [1, 2, 3]); assert.equal(copy.audio.get('a2').mime, 'audio/mpeg');
});
test('un archivo que no es una copia, o que está cortado, se rechaza con un aviso claro', async () => {
  const good = await file(), version = good.slice(0); new Uint8Array(version)[8] = 99;
  for (const bad of [new ArrayBuffer(0), bytes(1, 2, 3), new TextEncoder().encode('{"hola":1}'.repeat(20)).buffer, good.slice(0, good.byteLength - 2), good.slice(0, 30)]) assert.throws(() => readBackup(bad), /copia de Compás|incompleta/);
  assert.throws(() => readBackup(version), /versión/);
});
test('lo que llega en una copia se revisa', async () => { const copy = readBackup(await file({ songs: [{ ...song, bpm: 9999, name: 5 }], sounds: [{ id: 'x', name: 3, audio: 'a2', icon: '"><img>', credit: { page: 'javascript:alert(1)' } }] })); assert.equal(copy.songs[0].bpm, 180); assert.equal(typeof copy.sounds[0].name, 'string'); assert.doesNotMatch(copy.sounds[0].icon, /</); assert.ok(!copy.sounds[0].credit?.page); });

test('un sample hecho con IA recuerda con qué se pidió, y nada que no se entienda', () => {
  const made = { kind: 'frase', text: 'Hola', language: 'en', how: 'Gritando', accent: 'jamaica', voice: 'Puck' }; assert.deepEqual(cleanSound({ name: 'Hola', audio: 'a', made }).made, made); assert.deepEqual(cleanSound({ name: 'Bocina', audio: 'a', made: { kind: 'sample', text: 'bocina', seconds: 2 } }).made, { kind: 'sample', text: 'bocina', seconds: 2 });
  for (const bad of [undefined, 'x', { kind: 'otra', text: 'Hola' }, { kind: 'frase' }, { kind: 'frase', text: '   ' }]) assert.equal(cleanSound({ name: 'x', audio: 'a', made: bad }).made, undefined); assert.deepEqual(cleanSound({ name: 'x', audio: 'a', made: { kind: 'frase', text: 'y'.repeat(900), language: 7, voice: { a: 1 }, seconds: 'dos', sobra: 1 } }).made, { kind: 'frase', text: 'y'.repeat(400) });
});
