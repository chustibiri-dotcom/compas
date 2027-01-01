import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { bankFrom, neededBy } from '../js/instruments.js';
import { SOUNDS, KITS, PIECES, STAND_IN, piecesOf, isSynth } from '../js/sounds.js';

const index = JSON.parse(await readFile(new URL('../instrumentos/indice.json', import.meta.url)));

test('todo sonido de la lista existe: o es de sinte o tiene su archivo', async () => {
  for (const id of Object.keys(SOUNDS)) if (!isSynth(id)) { assert.ok(index.notas[id], `falta ${id}`); await access(new URL(`../instrumentos/${id}.flac`, import.meta.url)); }
  for (const id of Object.keys(KITS)) { assert.ok(index.baterias[id], `falta ${id}`); await access(new URL(`../instrumentos/${id}.flac`, import.meta.url)); }
});

test('cada golpe del índice tiene nombre y sitio', () => {
  for (const kit of Object.values(index.baterias)) for (const piece of Object.keys(kit.piezas)) assert.ok(PIECES[piece], piece);
});

test('cada batería ofrece justo las piezas que tiene grabadas, y las que le faltan tienen quien las sustituya', () => {
  for (const id of Object.keys(KITS)) { const own = index.baterias[id].piezas; for (const piece of piecesOf(id)) assert.ok(own[piece], `${id} ofrece ${piece} y no la tiene`); }
  for (const piece of Object.keys(index.baterias.flamenco.piezas).filter((p) => p !== 'cajasuave')) assert.ok(piecesOf('flamenco').includes(piece), `flamenco tiene ${piece} y no la ofrece`);
  for (const id of Object.keys(KITS).filter((id) => id !== 'percu')) for (const piece of piecesOf(id)) for (const other of Object.keys(KITS).filter((k) => k !== 'percu')) assert.ok(index.baterias[other].piezas[piece] || index.baterias[other].piezas[STAND_IN[piece]], `al pasar de ${id} a ${other} se calla ${piece}`);
});

test('el banco corta cada nota y cada golpe donde dice el índice', () => {
  const toy = { notas: { piano: { sr: 32000, notas: [[60, 2, 3], [66, 7, 2]] } }, baterias: { club: { sr: 44100, piezas: { bombo: [1, 4] } } } };
  const bank = bankFrom(toy, { piano: Float32Array.from([0, 0, 1, 2, 3, 0, 0, 8, 9, 0]), club: Float32Array.from([0, 5, 6, 7, 8, 0]) });
  assert.deepEqual(bank.notes('piano').notes.map(([n, d]) => [n, ...d]), [[60, 1, 2, 3], [66, 8, 9]]);
  assert.equal(bank.notes('piano').sr, 32000);
  assert.deepEqual([...bank.kit('club').pieces.bombo], [5, 6, 7, 8]);
});

test('pedir algo que no está cargado no rompe nada', () => {
  const bank = bankFrom({ notas: {}, baterias: {} }, {});
  assert.deepEqual(bank.notes('piano').notes, []); assert.deepEqual(bank.kit('club').pieces, {}); assert.equal(bank.sample('x'), undefined);
});

test('se sabe qué archivos necesita un loop antes de tocarlo', () => {
  assert.deepEqual(neededBy({ kind: 'drums', kit: 'club' }), ['club']);
  assert.deepEqual(neededBy({ kind: 'bass', sound: 'sub' }), []);
  assert.deepEqual(neededBy({ kind: 'chords', sound: 'guitarra', line: 'x.k.' }), ['guitarra', 'chasquido']);
  assert.deepEqual(neededBy({ kind: 'melody', sound: 'flauta', line: '0' }), ['flauta']);
  assert.deepEqual(neededBy({ kind: 'audio' }), []);
});
