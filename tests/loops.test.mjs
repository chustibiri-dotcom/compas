import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LOOPS, STYLES, ROWS, loopsOf } from '../js/loops/index.js';
import { SOUNDS } from '../js/sounds.js';
import { MOODS } from '../js/theory.js';
import { readDrums, readLine, barsOf } from '../js/patterns.js';
import { loopBars, degreeOf } from '../js/render.js';

const index = JSON.parse(await readFile(new URL('../instrumentos/indice.json', import.meta.url)));
const all = Object.values(LOOPS);

test('hay seis estilos, con loops en todas las filas', () => {
  assert.equal(STYLES.length, 6);
  for (const { id, song } of STYLES) {
    assert.ok(MOODS[song.mood], id); assert.ok(song.bpm >= 60 && song.bpm <= 180);
    for (const row of ROWS) assert.ok(loopsOf(row, id).length >= 3, `${id} ${row}`);
  }
});

test('dentro de una fila y un estilo no se repiten nombres, y caben en su cuadro', () => {
  for (const { id } of STYLES) for (const row of ROWS) { const names = loopsOf(row, id).map((l) => l.name); assert.equal(new Set(names).size, names.length, `${id} ${row}`); for (const n of names) assert.ok(n.length <= 13, n); }
});

for (const loop of all) test(`${loop.id} «${loop.name}» está bien escrito`, () => {
  assert.ok([1, 2, 4].includes(loopBars(loop)), 'dura 1, 2 o 4 compases');
  const lines = loop.parts ? Object.entries(loop.parts) : loop.line ? [['line', loop.line]] : [];
  for (const [part, text] of lines) {
    const size = text.replace(/[\s|]/g, '').length;
    assert.equal(size % 16, 0, `${part}: ${size} casillas`); assert.equal(4 % (size / 16), 0, `${part}: compases que no encajan`);
    if (loop.parts) { assert.match(text, /^[Xxor R.|]+$/, part); assert.ok(index.baterias[loop.kit].piezas[part], `${loop.kit} no tiene ${part}`); }
  }
  if (loop.kind === 'drums') { assert.ok(readDrums(loop.parts, loopBars(loop)).length > 0); assert.ok(barsOf(loop.parts) <= loopBars(loop)); }
  if (loop.sound) assert.ok(SOUNDS[loop.sound], loop.sound);
  if (loop.kind === 'bass') for (const n of readLine(loop.line, 4)) assert.match(n.token, /[1-9lamA]/);
  if (loop.kind === 'chords') for (const n of readLine(loop.line, 4)) assert.match(n.token, /[xXok1-8]/);
  if (loop.kind === 'melody') for (const n of readLine(loop.line, 4)) assert.notEqual(degreeOf(n.token), null, n.token);
});
