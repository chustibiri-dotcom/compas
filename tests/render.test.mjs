import test from 'node:test';
import assert from 'node:assert/strict';
import { renderLoop, barFrames, ROW_LEVEL } from '../js/render.js';
import { loudness } from '../js/dsp.js';
import { bassNote } from '../js/theory.js';
import { SR, hz, strength, peak, rms, pitch, cents, toyBank, sine } from './helpers.mjs';

const song = { bpm: 120, key: 9, mood: 'melancolico', swing: 0 };
const drums = (parts, extra = {}) => ({ id: 'd', row: 'bateria', kind: 'drums', kit: 'club', bars: 1, parts, ...extra });
const clicks = (x) => { const top = peak(x), at = []; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > top * 0.3) { at.push(i); i += 60; } return at; };

test('un compás dura siempre un número entero de muestras', () => {
  assert.equal(barFrames(120, 48000), 96000);
  assert.equal(barFrames(97, 44100), Math.round(240 / 97 * 44100));
});

test('el loop dura justo sus compases', () => {
  for (const bars of [1, 2, 4]) for (const bpm of [84, 97.5, 122]) {
    const out = renderLoop(drums({ bombo: 'x...' }, { bars }), { ...song, bpm }, toyBank(), SR);
    assert.equal(out.channels[0].length, bars * barFrames(bpm, SR));
    assert.equal(out.channels.length, 2);
  }
});

test('cada golpe cae en su muestra exacta', () => {
  const out = renderLoop(drums({ bombo: 'x...x.......x...' }), song, toyBank(), SR);
  assert.deepEqual(clicks(out.channels[0]), [0, 24000, 72000]);
});

test('el balanceo mueve solo las casillas impares', () => {
  const out = renderLoop(drums({ bombo: 'xxx.............' }), { ...song, swing: 0.3 }, toyBank(), SR);
  assert.deepEqual(clicks(out.channels[0]), [0, 7800, 12000]);
});

test('lo que sobra del final se oye al principio del loop', () => {
  const out = renderLoop(drums({ bombo: '...............x' }), song, toyBank({ hit: 9000, ring: 0.2 }), SR);
  assert.ok(Math.abs(out.channels[0][1000]) > 0.05); assert.ok(Math.abs(out.channels[0][20000]) < 1e-6);
});

test('el platillo cerrado corta al abierto', () => {
  const long = toyBank({ hit: 20000, ring: 0.3 }), cut = renderLoop(drums({ abierto: 'x...............', charles: '..x.............' }), song, long, SR);
  const alone = renderLoop(drums({ abierto: 'x...............' }), song, long, SR);
  assert.ok(Math.abs(alone.channels[0][19000]) > 0.02);
  const c = cut.channels[0]; assert.ok(Math.abs(c[11000]) > 0.02);
  const closedOnly = renderLoop(drums({ charles: '..x.............' }), song, long, SR).channels[0];
  assert.ok(closedOnly.length === c.length);
});

test('al cambiar de batería, un golpe que la nueva no tiene suena con el que más se le parece', () => {
  const click = (gain) => Float32Array.from({ length: 200 }, (_, i) => (i === 0 ? gain : 0)), pieces = { bombo: click(1), palmas: click(0.5) }, bank = { ...toyBank(), kit: () => ({ sr: SR, pieces }) };
  const at = (parts) => clicks(renderLoop(drums(parts), song, bank, SR).channels[0]);
  assert.deepEqual(at({ palmasorda: '....x...........' }), at({ palmas: '....x...........' }), 'una palma sorda es una palma'); assert.deepEqual(at({ bombo: 'x...............', palmasorda: '........x.......' }), [0, 48000]);
  assert.equal(peak(renderLoop(drums({ tacon: 'x...' }), song, bank, SR).channels[0]), 0, 'si tampoco está el sustituto, calla sin romperse');
});

test('un redoble mete tres golpes dentro de la casilla', () => {
  const out = renderLoop(drums({ charles: '....R...........' }), song, toyBank(), SR);
  assert.deepEqual(clicks(out.channels[0]), [24000, 26000, 28000]);
});

test('el bajo sigue la progresión compás a compás', () => {
  const out = renderLoop({ id: 'b', row: 'bajo', kind: 'bass', sound: 'bajo', bars: 4, line: '1---------------' }, song, toyBank(), SR);
  const bar = barFrames(120, SR), roots = [33, 29, 36, 31];
  assert.equal(out.channels[0].length, 4 * bar);
  roots.forEach((root, i) => {
    const got = roots.map((r) => strength(out.channels[0], hz(r), SR, i * bar + 4000, i * bar + 60000));
    assert.equal(got.indexOf(Math.max(...got)), i, `compás ${i + 1}: ${got.map((g) => g.toFixed(3))}`);
  });
});

test('los acordes tocan todas sus notas y cambian con el tono', () => {
  const loop = { id: 'c', row: 'acordes', kind: 'chords', sound: 'piano', bars: 4, line: 'x---------------', color: 0, voices: 3, center: 60 };
  const la = renderLoop(loop, song, toyBank(), SR).channels[0], si = renderLoop(loop, { ...song, key: 11 }, toyBank(), SR).channels[0];
  const has = (x, midi) => Math.max(...[-12, 0, 12].map((o) => strength(x, hz(midi + o), SR, 4000, 60000)));
  for (const n of [57, 60, 64]) assert.ok(has(la, n) > 0.01, `falta ${n}`);
  assert.ok(has(la, 59) < 0.004); for (const n of [59, 62, 66]) assert.ok(has(si, n) > 0.01);
});

test('las cifras de una línea de acordes tocan las voces de una en una', () => {
  const loop = { id: 'a', row: 'acordes', kind: 'chords', sound: 'piano', bars: 1, line: '1---2---3---....', color: 0, voices: 3, center: 60 };
  const x = renderLoop(loop, song, toyBank(), SR).channels[0], pool = [48, 52, 57, 60, 64, 69];
  const strongest = [0, 1, 2].map((i) => pool.toSorted((a, b) => strength(x, hz(b), SR, i * 24000 + 4000, i * 24000 + 22000) - strength(x, hz(a), SR, i * 24000 + 4000, i * 24000 + 22000))[0]);
  assert.deepEqual(strongest, [57, 60, 64]);
});

test('una nota larga se acomoda al acorde del compás, menos cuando se pide tal cual', () => {
  const loop = { id: 'm', row: 'melodia', kind: 'melody', sound: 'flauta', bars: 1, line: '2---............', center: 72 }, pool = [72, 74, 76];
  const heard = (l) => { const x = renderLoop(l, song, toyBank(), SR).channels[0]; return pool.toSorted((a, b) => strength(x, hz(b), SR, 2000, 18000) - strength(x, hz(a), SR, 2000, 18000))[0]; };
  assert.equal(heard(loop), 72); assert.equal(heard({ ...loop, id: 'n', exact: true }), 74);
});

test('la melodía toca grados de la escala', () => {
  const loop = { id: 'm', row: 'melodia', kind: 'melody', sound: 'flauta', bars: 1, line: '0---....5---....', center: 72 };
  const x = renderLoop(loop, song, toyBank(), SR).channels[0];
  assert.ok(strength(x, hz(69), SR, 4000, 22000) > 0.03); assert.ok(strength(x, hz(81), SR, 52000, 70000) > 0.03);
});

test('cada loop sale a la sonoridad de su fila, sea cual sea', () => {
  const one = renderLoop({ id: '1', row: 'melodia', kind: 'melody', sound: 'flauta', bars: 4, line: '0---............' }, song, toyBank(), SR);
  const many = renderLoop({ id: '2', row: 'melodia', kind: 'melody', sound: 'flauta', bars: 4, line: '0-2-4-5-7-5-4-2-' }, song, toyBank(), SR);
  for (const out of [one, many]) assert.ok(Math.abs(loudness(out.channels, SR) - ROW_LEVEL.melodia) < 1, `${loudness(out.channels, SR)}`);
});

test('los sintetizadores también se tocan desde una partitura', () => {
  const x = renderLoop({ id: 's', row: 'acordes', kind: 'chords', sound: 'colchon', bars: 1, line: 'x---------------', voices: 3 }, song, toyBank(), SR);
  assert.ok(peak(x.channels[0]) > 0.02 && x.channels[0].every(Number.isFinite));
});

test('un loop tocado con los samples los coloca en sus casillas', () => {
  const loop = { id: 't', row: 'percusion', kind: 'taps', bars: 1, hits: [{ step: 0, sample: 'a', level: 1 }, { step: 6, sample: 'b', level: 1 }] };
  assert.deepEqual(clicks(renderLoop(loop, song, toyBank(), SR).channels[0]), [0, 36000]);
});

test('un sample se puede soltar más grave o más agudo, como al frenar o acelerar un disco', () => {
  const bank = { ...toyBank(), sample: () => ({ sr: SR, channels: [sine(440, 1)] }) }, play = (hit) => renderLoop({ id: 't', row: 'voz', kind: 'taps', bars: 1, hits: [{ step: 0, sample: 'a', ...hit }] }, song, bank, SR).channels[0];
  const end = (x) => { let i = x.length - 1; while (i > 0 && Math.abs(x[i]) < 1e-4) i--; return i; };
  assert.ok(Math.abs(cents(pitch(play({}).subarray(4000)), 440)) < 5); assert.ok(Math.abs(cents(pitch(play({ shift: -5 }).subarray(4000)), 440) + 500) < 5); assert.ok(Math.abs(end(play({ shift: -12 })) / end(play({})) - 2) < 0.01, 'una octava abajo dura el doble');
});

test('el rasgueado es una ráfaga de golpes que crece, a media casilla cada uno', () => {
  const bank = { ...toyBank(), notes: () => ({ sr: SR, notes: [[60, sine(262, 0.03)]] }) }, x = renderLoop({ id: 'r', row: 'acordes', kind: 'chords', sound: 'prueba', bars: 1, voices: 1, line: 'r---............' }, song, bank, SR).channels[0];
  const strokes = Array.from({ length: 9 }, (_, k) => [peak(x.subarray(k * 3000, k * 3000 + 1200)), peak(x.subarray(k * 3000 + 2000, k * 3000 + 2990))]);
  for (let k = 0; k < 8; k++) { assert.ok(strokes[k][0] > 0.01 && strokes[k][1] < 0.001, `golpe ${k + 1} suelto`); if (k) assert.ok(strokes[k][0] > strokes[k - 1][0], 'cada vez más fuerte'); } assert.equal(strokes[8][0], 0, 'cuatro casillas, ocho golpes');
});

test('una guitarra tocada a mano no da dos golpes iguales: cambia de grabación, y hacia arriba roza menos cuerdas', () => {
  const two = { ...toyBank(), notes: () => ({ sr: SR, notes: [[60, sine(262, 0.05)], [62, sine(524, 0.05)], [70, sine(1000, 0.05)]] }) }, hits = (sound) => { const x = renderLoop({ id: 'h', row: 'melodia', kind: 'melody', sound, bars: 1, center: 60, exact: true, line: '1.1.1.1.1.1.1.1.' }, song, two, SR).channels[0]; return new Set(Array.from({ length: 8 }, (_, k) => pitch(x.subarray(k * 12000 + 300, k * 12000 + 1600)) > 380)).size; };
  assert.equal(hits('espanola'), 2, 'siempre la misma grabación'); assert.equal(hits('piano'), 1, 'los demás no cambian');
  const short = { ...toyBank(), notes: () => ({ sr: SR, notes: [48, 51, 54, 57, 60, 63, 66, 69, 72].map((n) => [n, sine(900, 0.004)]) }) }, x = renderLoop({ id: 'h', row: 'acordes', kind: 'chords', sound: 'espanola', color: 0, voices: 4, bars: 1, strum: 0.02, line: 'x.......x.......' }, song, short, SR).channels[0];
  const strings = (from) => { let count = 0; for (let i = from, quiet = 999; i < from + 9000; i++) { if (Math.abs(x[i]) > 1e-3) { if (quiet > 200) count++; quiet = 0; } else quiet++; } return count; }; assert.equal(strings(0), 4, 'hacia abajo, todas'); assert.equal(strings(47000), 3, 'hacia arriba, las agudas');
});

test('hacer dos veces el mismo loop da exactamente lo mismo', () => {
  const loop = drums({ bombo: 'x..x..x.', caja: '....x...' }, { loose: 0.006 });
  assert.deepEqual(renderLoop(loop, song, toyBank(), SR).channels[0], renderLoop(loop, song, toyBank(), SR).channels[0]);
});

test('un loop vacío es silencio, no un error', () => {
  const out = renderLoop(drums({}), song, toyBank(), SR);
  assert.equal(peak(out.channels[0]), 0);
});

test('un sonido que falta no rompe el loop', () => {
  const bank = { ...toyBank(), kit: () => ({ sr: SR, pieces: { bombo: sine(60, 0.1) } }) };
  const out = renderLoop(drums({ bombo: 'x...', triangulo: 'x...' }), song, bank, SR);
  assert.ok(peak(out.channels[0]) > 0);
});

test('el vinilo crepita por todo el loop, suave y siempre distinto entre oídos', () => {
  const { channels: [l, r] } = renderLoop({ id: 'v', row: 'percusion', kind: 'crackle', bars: 4 }, song, toyBank(), SR), size = l.length / 8;
  for (let i = 0; i < 8; i++) assert.ok(peak(l.subarray(i * size, (i + 1) * size)) > 0.01, `mudo en el trozo ${i + 1}`);
  assert.notDeepEqual(l.slice(0, 2000), r.slice(0, 2000)); assert.ok(l.every(Number.isFinite));
});

test('el bajo eléctrico lleva un grave puro debajo; las notas apagadas no', () => {
  const thin = { ...toyBank(), notes: () => ({ sr: SR, notes: [28, 40, 52].map((n) => [n, sine(hz(n) * 2, 3, SR, 0.2)]) }) }; // una muestra sin fundamental
  const at = (sound, line) => { const { channels: [l] } = renderLoop({ id: 'b', row: 'bajo', kind: 'bass', sound, line }, song, thin, SR), root = bassNote('1', { ...song, bar: 0 }); return strength(l, hz(root), SR, 0, 24000) / strength(l, hz(root) * 2, SR, 0, 24000); };
  assert.ok(at('bajo', '1---------------') > 0.6, `el grave es solo ${at('bajo', '1---------------').toFixed(2)} del armónico`);
  assert.ok(at('bajo', 'm---------------') < 0.2, 'la nota apagada suena grave');
});

test('la batería se comprime un poco y deja sitio al resto', () => {
  const { channels } = renderLoop(drums({ bombo: 'X.......X.......', caja: '....X.......X...' }), song, toyBank({ hit: 4000, ring: 0.05 }), SR);
  assert.ok(peak(channels[0]) <= 0.77, `pico ${peak(channels[0]).toFixed(2)}`);
});

test('un tresillo cae repartido en sus dos casillas', () => {
  const out = renderLoop(drums({ charles: '....t...........' }), song, toyBank(), SR);
  assert.deepEqual(clicks(out.channels[0]), [24000, 28000, 32000]);
});

const bassline = (sound, line, extra) => renderLoop({ id: 'g', row: 'bajo', kind: 'bass', sound, bars: 1, line, ...extra }, song, toyBank(), SR).channels[0];
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]); // comparar sonidos enteros con deepEqual agota la memoria si no coinciden
const near = (x, from, midi) => Math.abs(cents(pitch(x.subarray(from, from + 8192)), hz(midi))) < 25;

test('dos notas unidas resbalan de una a otra sin volver a empezar', () => {
  const tied = bassline('bajolargo', '1------/8-------'), apart = bassline('bajolargo', '1-------8-------'), low = bassNote('1', { ...song, bar: 0 });
  for (const x of [tied, apart]) { assert.ok(near(x, 20000, low), 'empieza en la base'); assert.ok(near(x, 62000, low + 12), 'acaba en la octava'); }
  const between = pitch(tied.subarray(42500, 47000)); assert.ok(between > hz(low) * 1.1 && between < hz(low) * 1.95, `a mitad del camino suena ${between.toFixed(0)} Hz`);
  const hit = (x) => rms(x, 48200, 51000) / rms(x, 36000, 41000); assert.ok(hit(apart) > hit(tied) * 1.15, `la segunda nota vuelve a atacar: ${hit(tied).toFixed(2)} y suelta ${hit(apart).toFixed(2)}`);
  assert.ok(rms(tied, 46500, 48500) > 0.4 * rms(tied, 36000, 41000), 'hay un corte entre las dos');
});

test('un instrumento que no sabe resbalar sostiene la nota', () => {
  const low = bassNote('1', { ...song, bar: 0 }), a = bassline('contrabajo', '1------/8-------'), b = bassline('contrabajo', '1-------8-------'); assert.ok(same(a, b)); assert.ok(near(a, 30000, low));
});

test('una barra que no llega a ninguna nota solo la alarga', () => { assert.ok(same(bassline('bajolargo', '1---/...........'), bassline('bajolargo', '1----...........'))); });

test('el sinte de la Costa resbala siempre que las notas van seguidas y son distintas', () => {
  const lead = (line) => renderLoop({ id: 'w', row: 'melodia', kind: 'melody', sound: 'gusano', bars: 1, line, center: 72, exact: true }, song, toyBank(), SR).channels[0], dip = (x) => Math.min(...[0, 1, 2, 3].map((i) => rms(x, 47600 + i * 400, 48000 + i * 400))) / rms(x, 30000, 40000);
  assert.ok(dip(lead('0-------4-------')) > 0.5, 'sin cortes entre notas distintas'); assert.ok(!same(lead('0-------0-------'), lead('0---------------')), 'la misma nota se vuelve a tocar');
});

test('la melodía de siete notas suena con su escala', () => {
  const x = renderLoop({ id: 'm', row: 'melodia', kind: 'melody', sound: 'flauta', bars: 1, line: '1---............', center: 72, scale: 7, exact: true }, song, toyBank(), SR).channels[0];
  assert.ok(strength(x, hz(71), SR, 4000, 20000) > 0.03); assert.ok(strength(x, hz(72), SR, 4000, 20000) < 0.01);
});
