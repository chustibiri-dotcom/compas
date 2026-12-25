import test from 'node:test';
import assert from 'node:assert/strict';
import { spareCell, spareSlot, reserve } from '../js/places.js';
import { newSong, place } from '../js/songs.js';

const full = () => { let song = newSong('lofi'); for (let c = 0; c < 8; c++) song = place(song, 0, c, song.grid[0][c] ?? 'house-bateria-1'); return song; };

test('un loop nuevo va al primer hueco de su fila que no espere otra cosa', () => { const song = newSong('lofi'); assert.deepEqual(spareCell(song, 0), { column: 4, replaces: null }); assert.deepEqual(spareCell(song, 0, { taken: [4, 5] }), { column: 6, replaces: null }); });
test('si la fila está llena, ocupa la última casilla que no esté sonando', () => { const song = full(); assert.deepEqual(spareCell(song, 0), { column: 7, replaces: song.grid[0][7] }); assert.equal(spareCell(song, 0, { taken: [7] }).column, 6); const own = place(song, 0, 7, 'mio-1'); assert.equal(spareCell(own, 0, { playing: 'mio-1' }).column, 6); });
test('en una fila llena, lo propio se respeta mientras quede algo de la casa', () => { const song = place(place(full(), 0, 7, 'mio-1'), 0, 6, 'mio-2'); assert.equal(spareCell(song, 0).column, 5); const mine = song.grid[0].reduce((s, _, c) => place(s, 0, c, `mio-${c}`), song); assert.equal(spareCell(mine, 0).column, 7); });
test('un sample nuevo ocupa el último pad de la primera página que tenga un sonido de la casa', () => { const { pads } = newSong('funk'), own = new Set(); const isOwn = (id) => own.has(id); assert.equal(spareSlot(pads, isOwn), 7); own.add(pads[7]); assert.equal(spareSlot(pads, isOwn), 6); assert.equal(spareSlot(pads, isOwn, [6]), 5); pads.slice(0, 8).forEach((id) => own.add(id)); assert.equal(spareSlot(pads, isOwn), 15); pads.forEach((id) => own.add(id)); assert.equal(spareSlot(pads, isOwn), 7); });
test('lo que se está creando tiene su sitio apartado, y si alguien lo ocupa se aparta otro', () => {
  const song = newSong('lofi'), loop = (id, column = null, row = 'bajo') => ({ id, loop: { row, name: id }, target: { song: song.id, row: 2, column } }), sound = { id: 's', sound: { name: 'Perro' }, target: { song: song.id, slot: 7 } }, other = { ...loop('otro'), target: { song: 'x', row: 2, column: null } };
  const jobs = [loop('a'), loop('b', 4), loop('c'), sound, other], all = reserve(jobs, song); assert.equal(all.cell(2, 4).id, 'b', 'la casilla elegida es para quien la eligió'); assert.equal(all.cell(2, 5).id, 'a'); assert.equal(all.cell(2, 6).id, 'c'); assert.equal(all.slot(7).id, 's'); assert.equal(all.cell(2, 7), null); assert.equal(all.columnOf('a'), 5); assert.deepEqual(all.taken(2), [4, 5, 6]); assert.deepEqual(all.slots, [7]);
  const busy = reserve(jobs, place(song, 2, 4, 'lofi-bajo-1')); assert.equal(busy.cell(2, 4), null); assert.equal(busy.columnOf('a'), 5); assert.equal(busy.columnOf('b'), 6); assert.equal(busy.columnOf('otro'), null, 'es de otro tema');
});
test('sin huecos libres no se aparta nada: ya se verá al llegar', () => { const song = full(), all = reserve([{ id: 'a', loop: { row: 'bateria' }, target: { song: song.id, row: null, column: null } }], song); assert.equal(all.columnOf('a'), null); });
