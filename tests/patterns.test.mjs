import test from 'node:test';
import assert from 'node:assert/strict';
import { readDrums, readLine, writeDrums, writeLine, barsOf, stepSeconds, toggleDrum, putNote } from '../js/patterns.js';

test('una fila de batería se lee por casillas y niveles', () => {
  assert.deepEqual(readDrums({ bombo: 'X..o', caja: '..x.' }, 1).slice(0, 3), [
    { step: 0, part: 'bombo', level: 1, hits: 1 }, { step: 2, part: 'caja', level: 0.75, hits: 1 }, { step: 3, part: 'bombo', level: 0.45, hits: 1 }]);
});

test('los espacios y las barras solo ayudan a leer', () => {
  assert.deepEqual(readDrums({ caja: '.... x... | .... x...' }, 1), readDrums({ caja: '....x.......x...' }, 1));
});

test('lo que dura menos se repite hasta llenar los compases', () => {
  const steps = readDrums({ caja: '....x.......x...', bombo: 'x...............................' }, 2);
  assert.deepEqual(steps.filter((e) => e.part === 'caja').map((e) => e.step), [4, 12, 20, 28]);
  assert.deepEqual(steps.filter((e) => e.part === 'bombo').map((e) => e.step), [0]);
});

test('los redobles meten dos o tres golpes en una casilla', () => {
  assert.deepEqual(readDrums({ charles: 'rR..' }, 1).slice(0, 2).map((e) => e.hits), [2, 3]);
});

test('una línea de notas entiende notas largas y silencios', () => {
  assert.deepEqual(readLine('1--.5...8.-.....', 1), [
    { step: 0, token: '1', length: 3 }, { step: 4, token: '5', length: 1 }, { step: 8, token: '8', length: 1 }]);
});

test('una nota puede durar hasta el compás siguiente, pero no más que el loop', () => {
  const [note, last] = readLine('x--------------- --------........ ................ ............x---', 4);
  assert.equal(note.length, 24);
  assert.deepEqual([last.step, last.length], [60, 4]);
});

test('si la línea se repite, la nota que cruza el final también', () => {
  assert.deepEqual(readLine('1...', 1).map((n) => n.step), [0, 4, 8, 12]);
});

test('escribir y volver a leer da lo mismo', () => {
  const parts = { bombo: 'X...o...x..x....', charles: 'xrxoxxxRx.x.xoxo' };
  assert.deepEqual(writeDrums(readDrums(parts, 1), 1), parts);
  const line = '1--.5...8.......................';
  assert.equal(writeLine(readLine(line, 2), 2), line);
});

test('los compases de una partitura salen de la fila más larga', () => {
  assert.equal(barsOf({ a: 'x...............', b: 'x...............................' }), 2);
  assert.equal(barsOf('1...'), 1);
});

test('el balanceo retrasa las casillas impares y nada más', () => {
  assert.equal(stepSeconds(0, 120, 0.3), 0);
  assert.equal(stepSeconds(2, 120, 0.3), 0.25);
  assert.ok(Math.abs(stepSeconds(1, 120, 0.3) - 0.125 * 1.3) < 1e-9);
  assert.equal(stepSeconds(1, 120, 0), 0.125);
});

test('tocar una casilla la enciende con la fuerza elegida y al repetir la apaga', () => {
  const on = toggleDrum({ caja: '....x...........' }, 'caja', 6, 'o', 1);
  assert.equal(on.caja, '....x.o.........');
  assert.equal(toggleDrum(on, 'caja', 6, 'o', 1).caja, '....x...........');
  assert.equal(toggleDrum(on, 'caja', 6, 'X', 1).caja, '....x.X.........');
  assert.equal(toggleDrum({}, 'palmas', 4, 'x', 1).palmas, '....x...........');
  assert.equal('caja' in toggleDrum({ caja: '....x...........' }, 'caja', 4, 'x', 1), false);
});

test('poner una nota recorta la que hubiera debajo y respeta la siguiente', () => {
  assert.equal(putNote('1-------........', 4, '5', 2, 1), '1---5-..........');
  assert.equal(putNote('....5...........', 2, '1', 4, 1), '..1-5...........');
  assert.equal(putNote('..1-5...........', 2, '1', 4, 1), '....5...........');
});

test('un tresillo reparte tres golpes en dos casillas', () => {
  assert.deepEqual(readDrums({ charles: 't.......' }, 1)[0], { step: 0, part: 'charles', level: 0.7, hits: 3, span: 2 });
  const parts = { charles: 'x.t.R.r.x.t.x.xo' }; assert.deepEqual(writeDrums(readDrums(parts, 1), 1), parts);
});

test('una barra inclinada resbala hasta la nota siguiente, y se conserva al volver a escribirla', () => {
  const line = '1--/5---8-//3---';
  assert.deepEqual(readLine(line, 1), [{ step: 0, token: '1', length: 4, slide: 1 }, { step: 4, token: '5', length: 4 }, { step: 8, token: '8', length: 4, slide: 2 }, { step: 12, token: '3', length: 4 }]);
  assert.equal(writeLine(readLine(line, 1), 1), line);
  assert.deepEqual(readLine('1-/-5---........', 1)[0], { step: 0, token: '1', length: 4 }, 'solo resbala justo antes de la siguiente');
});

test('una nota cortada por otra nueva deja de resbalar', () => {
  assert.equal(putNote('1-----//5-------', 4, '3', 2, 1), '1---3-..5-------');
  assert.equal(putNote('1-----//5-------', 12, '3', 2, 1), '1-----//5---3-..');
});
