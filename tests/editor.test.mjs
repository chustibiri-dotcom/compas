import test from 'node:test';
import assert from 'node:assert/strict';
import { alone, blank, lanesOf, cellAt, paint, resize, unitOf, openLoop, BRUSHES, isEmpty, addTap } from '../js/editor.js';
import { LOOPS, ROWS } from '../js/loops/index.js';
import { newSong } from '../js/songs.js';
import { renderLoop, loopBars } from '../js/render.js';
import { toyBank, SR, peak } from './helpers.mjs';

const song = newSong('funk');

test('cada fila empieza con un loop vacío a su medida', () => {
  for (const row of ROWS) { const loop = blank(row, song); assert.equal(loop.row, row); assert.ok(isEmpty(loop), row); assert.ok(lanesOf(loop).length >= 5, row); }
  assert.equal(blank('bateria', song).kit, 'funk'); assert.equal(blank('percusion', song).kit, 'percu'); assert.equal(blank('bajo', song).sound, 'bajo', 'con el bajo del estilo');
});

test('en la batería se marcan golpes, con su fuerza, y se quitan tocando otra vez', () => {
  let loop = blank('bateria', song); const [bombo, caja] = lanesOf(loop); assert.equal(bombo.name, 'Bombo'); loop = paint(loop, bombo.id, 0, 'X'); loop = paint(loop, caja.id, 4, 'o'); assert.deepEqual(cellAt(loop, bombo.id, 0), { on: true, level: 1, hits: 1, start: true }); assert.equal(cellAt(loop, caja.id, 4).level, 0.45); assert.equal(cellAt(loop, bombo.id, 1), null); assert.equal(isEmpty(loop), false);
  assert.equal(cellAt(paint(loop, bombo.id, 0, 'r'), bombo.id, 0).hits, 2, 'cambia de fuerza'); assert.ok(isEmpty(paint(paint(loop, bombo.id, 0, 'X'), caja.id, 4, 'o')));
});

test('en las notas, cada casilla pinta desde donde se toca hasta donde llega', () => {
  let loop = blank('melodia', song); const lanes = lanesOf(loop), lane = lanes[2].id; loop = paint(loop, lane, 4, 4); assert.deepEqual([3, 4, 5, 7, 8].map((s) => cellAt(loop, lane, s) && (cellAt(loop, lane, s).start ? 'nota' : 'sigue')), [null, 'nota', 'sigue', 'sigue', null]); assert.equal(cellAt(loop, lanes[3].id, 4), null);
  loop = paint(loop, lanes[3].id, 6, 2); assert.equal(cellAt(loop, lane, 6), null, 'una nota nueva corta la anterior'); assert.equal(cellAt(loop, lane, 5).on, true); assert.ok(isEmpty(paint(paint(loop, lanes[3].id, 6, 2), lane, 4, 4)));
  assert.equal(cellAt(paint(loop, lane, 5, 4), lane, 5), null, 'tocar una nota larga por la mitad la acorta');
});

test('las filas van de lo agudo a lo grave y marcan la nota del tono', () => { const lanes = lanesOf(blank('melodia', song), song); assert.ok(lanes.some((l) => l.home && l.name === 'La' || l.home)); assert.deepEqual(lanes.map((l) => l.id), lanes.map((l) => l.id).toSorted((a, b) => Number(b) - Number(a))); });

test('cada fila de una melodía lleva el nombre de su nota, en el tono del tema', () => {
  const names = (key, mood) => lanesOf(blank('melodia', song), { ...song, key, mood }).map((l) => l.name);
  assert.deepEqual(names(9, 'melancolico'), ['Re', 'Do', 'La', 'Sol', 'Mi', 'Re', 'Do', 'La']);
  assert.deepEqual(names(0, 'alegre'), ['Mi', 'Re', 'Do', 'La', 'Sol', 'Mi', 'Re', 'Do']);
});

test('una melodía de siete notas enseña las siete, y marca la del tono cada siete', () => {
  const tune = { ...blank('melodia', song), scale: 7 }, lanes = lanesOf(tune, { ...song, key: 9, mood: 'melancolico' });
  assert.deepEqual(lanes.map((l) => l.name), ['La', 'Sol', 'Fa', 'Mi', 'Re', 'Do', 'Si', 'La']); assert.deepEqual(lanes.filter((l) => l.home).map((l) => l.id), ['7', '0']);
  assert.equal(alone(tune, '3').scale, 7, 'y al tocar una fila suena justo esa'); assert.equal('scale' in alone(blank('melodia', song), '3'), false);
});

test('en una guitarra española se puede pintar un rasgueado', () => {
  const strum = { ...blank('acordes', song), sound: 'espanola' }, lane = lanesOf(strum).find((l) => l.name === 'Rasgueado'); assert.equal(lane.id, 'r'); assert.equal(cellAt(paint(strum, 'r', 4, 2), 'r', 5).on, true);
  assert.ok(!lanesOf({ ...strum, sound: 'piano' }).some((l) => l.id === 'r')); assert.equal(lanesOf({ ...strum, sound: 'piano', line: 'r-'.padEnd(16, '.') }).find((l) => l.id === 'r').name, 'Rasgueado', 'si ya está puesto, se ve');
});

test('cada batería enseña sus propias piezas', () => {
  const names = (kit) => lanesOf({ ...blank('bateria', song), kit }, song, { all: true }).map((l) => l.id);
  for (const piece of ['palmasorda', 'tacon', 'castanuela', 'castanuelas']) { assert.ok(names('flamenco').includes(piece), piece); assert.ok(!names('funk').includes(piece)); assert.ok(!names('percu').includes(piece)); }
  assert.ok(names('percu').includes('conga')); assert.ok(!names('flamenco').includes('conga'));
  assert.ok(lanesOf({ ...blank('bateria', song), kit: 'funk', parts: { tacon: 'x'.padEnd(16, '.') } }).some((l) => l.id === 'tacon'), 'una pieza puesta se sigue viendo al cambiar de batería');
});

test('para oír una fila sola se toca justo la nota que pone', () => {
  const loop = alone({ ...blank('melodia', song), harmony: [2, 4] }, '2'); assert.equal(loop.bars, 1); assert.match(loop.line, /^2-/); assert.equal(loop.exact, true); assert.equal(loop.harmony, undefined);
  assert.equal(alone(blank('bajo', song), 'l').line[0], 'l');
});

test('cualquier loop de la casa se puede abrir, y lo que se ve es lo que hay', () => {
  for (const loop of Object.values(LOOPS)) {
    if (loop.kind === 'crackle') { assert.equal(openLoop(loop), null); continue; }
    if (loop.kind === 'taps') { assert.equal(openLoop(loop).hits.length, loop.hits.length); continue; } // los toques no van por casillas
    const open = openLoop(loop), lanes = lanesOf(open), bars = unitOf(open); assert.equal(open.bars, loopBars(loop), loop.id); assert.ok([1, 2, 4].includes(bars), loop.id); let count = 0; for (const lane of lanes) for (let s = 0; s < bars * 16; s++) if (cellAt(open, lane.id, s)?.start) count++;
    const expected = loop.parts ? Object.values(loop.parts).reduce((n, line) => { const l = line.replace(/[\s|]/g, ''); return n + [...l.repeat(Math.ceil(bars * 16 / l.length)).slice(0, bars * 16)].filter((c) => c !== '.').length; }, 0) : (() => { const l = loop.line.replace(/[\s|]/g, ''); return [...l.repeat(Math.ceil(bars * 16 / l.length)).slice(0, bars * 16)].filter((c) => c !== '.' && c !== '-' && c !== '/').length; })();
    assert.equal(count, expected, loop.id);
  }
});

test('un loop abierto y sin tocar suena igual que antes', () => { for (const id of ['funk-bateria-1', 'funk-bajo-1', 'lofi-acordes-1', 'house-melodia-1']) { const a = renderLoop(LOOPS[id], song, toyBank(), SR), b = renderLoop({ ...openLoop(LOOPS[id]), id }, song, toyBank(), SR); assert.equal(a.bars, b.bars); let worst = 0; a.channels[0].forEach((v, i) => { worst = Math.max(worst, Math.abs(v - b.channels[0][i])); }); assert.ok(worst < 1e-6, `${id}: ${worst}`); } });

test('al alargar se repite lo que hay y al acortar se queda el principio', () => {
  let loop = resize(paint(blank('bateria', song), 'bombo', 0, 'X'), 1); loop = resize(loop, 2); assert.equal(cellAt(loop, 'bombo', 16).on, true); loop = paint(loop, 'bombo', 16, 'X'); assert.equal(cellAt(loop, 'bombo', 16), null); assert.equal(cellAt(loop, 'bombo', 0).on, true); assert.equal(resize(loop, 1).bars, 1); assert.equal(cellAt(resize(resize(loop, 1), 2), 'bombo', 16).on, true);
});

test('hay pinceles para golpes y para notas', () => { assert.deepEqual(BRUSHES.drums.map(([id]) => id), ['X', 'x', 'o', 'r', 't']); assert.ok(BRUSHES.notes.every(([id]) => id > 0)); });

test('lo que se toca en los samples cae en la casilla más cercana', () => {
  let loop = { ...blank('percusion', song), kind: 'taps', hits: [], bars: 2 }; delete loop.parts; delete loop.kit;
  loop = addTap(loop, { bar: 5, part: 0.26 }, 'laser', 0.8); assert.deepEqual(loop.hits, [{ step: 16 + 4, sample: 'laser', level: 0.8, pan: 0 }]); loop = addTap(loop, { bar: 5, part: 0.98 }, 'laser', 1); assert.equal(loop.hits[0].step, 0, 'casi al final cae en el principio del siguiente'); loop = addTap(loop, { bar: 4, part: 0 }, 'laser', 1); assert.equal(loop.hits.length, 2, 'no se repite el mismo golpe'); loop = addTap(loop, { bar: 4, part: 0 }, 'risa', 1); assert.equal(loop.hits.length, 3); assert.equal(isEmpty(loop), false);
});

test('un bajo de un compás se repite en los cuatro y sigue los acordes; en el editor solo se ve ese compás', () => {
  const loop = paint(blank('bajo', song), '1', 0, 4); assert.equal(unitOf(loop), 1); assert.equal(loop.bars, 4); const { channels, bars } = renderLoop({ ...loop, id: 'x' }, { ...song, mood: 'melancolico' }, toyBank(), SR); assert.equal(bars, 4); const size = channels[0].length / 4; for (let b = 0; b < 4; b++) assert.ok(peak(channels[0].subarray(b * size, b * size + 4000)) > 0.02, `compás ${b + 1}`);
  const two = resize(loop, 2); assert.equal(unitOf(two), 2); assert.equal(two.bars, 4); assert.equal(cellAt(two, '1', 16).start, true);
});
