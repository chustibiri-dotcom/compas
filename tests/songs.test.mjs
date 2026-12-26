import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { newSong, loopOf, place, clear, move, addLoop, editLoop, cleanSong, freeCell, nextName, ownLoops, audioOf, setRow, setPad, rowGain, sceneOf, rootOf, tuneShift, COLUMNS, PADS } from '../js/songs.js';
import { STYLES, ROWS } from '../js/loops/index.js';
import { STYLE_PADS } from '../js/pads.js';

const sounds = new Set(JSON.parse(await readFile(new URL('../sonidos/indice.json', import.meta.url))).sounds.map((s) => s.id));

test('un tema nuevo trae cuatro columnas listas para sonar y cuatro libres', () => {
  for (const { id } of STYLES) {
    const song = newSong(id);
    assert.equal(song.grid.length, ROWS.length);
    for (const row of song.grid) { assert.equal(row.length, COLUMNS); assert.deepEqual(row.slice(4), [null, null, null, null]); for (const loop of row.filter(Boolean)) assert.ok(loopOf(song, loop)); }
    for (const row of song.grid.slice(0, 5)) assert.ok(row.slice(0, 4).every(Boolean), id);
    assert.equal(song.pads.length, PADS); for (const pad of song.pads) assert.ok(sounds.has(pad), `${id}: ${pad}`);
  }
});

test('cada estilo tiene sus 16 pads, sin repetir', () => { for (const { id } of STYLES) assert.equal(new Set(STYLE_PADS[id]).size, PADS, id); });

test('poner, quitar y mover no tocan el tema de antes (así se puede deshacer)', () => {
  const before = newSong('house'), copy = structuredClone(before), put = place(before, 2, 5, 'lofi-bajo-1');
  assert.equal(put.grid[2][5], 'lofi-bajo-1'); assert.equal(clear(put, 2, 5).grid[2][5], null);
  const moved = move(put, 2, 5, 0); assert.equal(moved.grid[2][0], 'lofi-bajo-1'); assert.equal(moved.grid[2][5], before.grid[2][0]);
  assert.deepEqual(before, copy);
});

test('un loop propio se guarda en el tema y ocupa el primer hueco de su fila', () => {
  const song = newSong('funk'), { song: next, id, column } = addLoop(song, { kind: 'voice', audio: 'a1', row: 'voz', name: 'Mi voz 1', effect: 'normal' });
  assert.equal(column, freeCell(song, 5)); assert.equal(next.grid[5][column], id); assert.equal(loopOf(next, id).name, 'Mi voz 1'); assert.ok(!(id in song.loops));
  assert.equal(nextName(next, 'Mi voz'), 'Mi voz 2'); assert.deepEqual([...audioOf(next)], ['a1']);
  assert.equal(loopOf(editLoop(next, id, { effect: 'robot' }), id).effect, 'robot');
});

test('si la fila está llena, avisa en vez de pisar algo', () => {
  let song = newSong('funk'); while (freeCell(song, 0) !== -1) song = place(song, 0, freeCell(song, 0), 'lofi-bateria-1');
  assert.equal(addLoop(song, { kind: 'drums', kit: 'funk', row: 'bateria', name: 'X', parts: {} }).column, -1);
});

test('los loops propios que ya no están en ninguna casilla se pueden encontrar', () => {
  const { song, id, column } = addLoop(newSong('funk'), { kind: 'audio', audio: 'a2', row: 'bajo', name: 'Y' });
  assert.deepEqual(ownLoops(song).map((l) => l.id), [id]); assert.deepEqual(ownLoops(clear(song, 2, column)).map((l) => l.id), []);
});

test('un tema estropeado se arregla en vez de romper la app', () => {
  const broken = { id: 'x', name: 7, bpm: 9000, key: -3, mood: 'inventado', swing: 'mucho', grid: [['no-existe', 'lofi-bajo-1'], null, null, null, null, ['bien', 'raro']], rows: null, pads: ['nada'], loops: { raro: { kind: 'magia' }, bien: { kind: 'audio', audio: 'a', row: 'voz', name: 'Z' } } };
  const song = cleanSong(broken);
  assert.equal(song.grid.length, 6); assert.ok(song.grid.every((r) => r.length === COLUMNS)); assert.equal(song.grid[0][0], null); assert.equal(song.grid[0][1], null, 'un bajo no puede estar en la fila de batería');
  assert.ok(song.bpm <= 180 && song.key >= 0 && song.key < 12 && song.swing <= 0.4); assert.equal(typeof song.name, 'string'); assert.ok(!song.loops.raro && song.loops.bien); assert.equal(song.pads.length, PADS);
  assert.deepEqual(cleanSong(newSong('lofi', { id: 'i' })), newSong('lofi', { id: 'i' }));
});

test('volumen y silencio de cada fila', () => {
  const song = newSong('lofi'); assert.equal(rowGain(song.rows[0]), 1); assert.equal(rowGain(setRow(song, 0, { mute: true }).rows[0]), 0); assert.ok(rowGain(setRow(song, 0, { vol: 1 }).rows[0]) > 1.2);
  assert.equal(setPad(song, 3, 'gong').pads[3], 'gong');
});

test('una columna entera es una escena', () => { const song = newSong('lofi'); assert.deepEqual(sceneOf(song, 1), song.grid.map((r) => r[1])); });

test('un sonido en Mi menor se sube o se baja lo mínimo para sonar en el tono del tema', () => {
  const song = { ...newSong('lofi'), key: 9, mood: 'melancolico' }; // La menor
  assert.equal(rootOf(song), 9); assert.equal(rootOf({ ...song, key: 0, mood: 'alegre' }), 9, 'Do mayor comparte notas con La menor');
  assert.equal(tuneShift(4, song), 5); assert.equal(tuneShift(11, song), -2); assert.equal(tuneShift(9, song), 0); assert.equal(tuneShift(null, song), 0);
});

test('al abrir la app, los loops propios que ya no están en ninguna casilla se olvidan', () => {
  const one = addLoop(newSong('lofi'), { kind: 'voice', row: 'voz', name: 'Mi voz 1', audio: 'a', effect: 'normal', bars: 1 }), kept = cleanSong(one.song), gone = cleanSong(clear(one.song, 5, one.column)); assert.ok(kept.loops[one.id]); assert.deepEqual(gone.loops, {});
});

test('hay samples de voz en español y en inglés, y los dos se estrenan en algún estilo', () => {
  const voices = JSON.parse(readFileSync(new URL('../sonidos/indice.json', import.meta.url), 'utf8')).sounds.filter((s) => s.group === 'voces'), used = new Set(Object.values(STYLE_PADS).flat());
  for (const name of ['¡Vamos!', '¡Dale!', "Let's go!", 'Hands up!', 'Noise!', 'One more!', 'Drop it!', 'Come on!', 'Oh yeah!', 'Check it!']) { const sound = voices.find((s) => s.name === name); assert.ok(sound, name); assert.equal(sound.credit[1], 'Apache 2.0'); if (sound.id !== 'letsgo') assert.ok(used.has(sound.id), `${name} no está en ningún estilo`); }
});
