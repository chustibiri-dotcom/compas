import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable } from '../js/table.js';
import { createLibrary } from '../js/library.js';
import { LOOPS } from '../js/loops/index.js';
import { place } from '../js/songs.js';

/** Una biblioteca de verdad con un «live» que solo apunta lo que se le pide. */
function table({ wanted = [null, null, null, null, null, null], trial = null } = {}) {
  const audio = new Map(), store = { saved: { songs: [], sounds: [] }, putSong: async () => {}, deleteSong: async () => {}, putSound: async () => {}, deleteSound: async () => {}, saveState: async () => {}, putAudio: async (id, a) => { audio.set(id, a); }, getAudio: async (id) => audio.get(id), sweep: async () => {} };
  const catalog = { sounds: ['risa', 'laser'].map((id) => ({ id, name: id === 'risa' ? 'Risa' : 'Láser', icon: 'bell', color: 'v', group: 'efectos', file: `sonidos/${id}.flac`, seconds: 1 })) }, library = createLibrary({ store, catalog, wait: 0 });
  const log = [], says = [], shown = [], live = { trial, wanted: () => [...wanted], update: () => log.push('pone al día'), play: (row, id) => { wanted[row] = id; log.push(`suena ${row}`); }, stopRow: (row) => { wanted[row] = null; log.push(`calla ${row}`); }, adopt: (id) => { live.trial = null; log.push('se queda'); wanted[0] = id; }, audition: () => { live.trial = null; log.push('deja de probar'); } };
  const t = createTable({ library, live, say: (text, options = {}) => says.push({ text, ...options }), show: (row, column) => shown.push([row, column]), showPad: (slot) => shown.push([slot]) });
  return { t, library, live, log, says, shown, wanted, grid: () => library.current().grid, pads: () => library.current().pads };
}
const mine = (row = 'bajo', name = 'Mi bajo 1') => ({ kind: 'bass', row, name, sound: 'bajo', line: '1---............', bars: 4 });

test('poner un loop: ocupa su hueco, suena y se enseña', () => {
  const s = table(), put = s.t.putLoop(mine(), { column: 6 }); assert.deepEqual([put.row, put.column], [2, 6]); assert.equal(s.grid()[2][6], put.id); assert.equal(s.library.current().loops[put.id].name, 'Mi bajo 1'); assert.deepEqual(s.shown, [[2, 6]]); assert.equal(s.wanted[2], put.id); assert.equal(s.says.length, 0);
  const next = s.t.putLoop(LOOPS['funk-bajo-1']); assert.equal(next.column, 4); assert.equal(next.id, 'funk-bajo-1'); assert.equal(s.grid()[2][4], 'funk-bajo-1');
});

test('si se estaba probando, se queda sonando sin cortes', () => { const s = table({ trial: { row: 'bateria', id: 'prueba' } }); s.t.putLoop({ ...mine('bateria', 'Mi ritmo 1'), kind: 'drums', kit: 'polvo', parts: { bombo: 'x...' } }); assert.ok(s.log.includes('se queda')); assert.ok(!s.log.includes('suena 0')); });

test('en una fila llena se cambia uno que no suene, se dice cuál y se puede deshacer', () => {
  const s = table(); for (let c = 0; c < 8; c++) s.library.change(place(s.library.current(), 2, c, `lofi-bajo-${(c % 4) + 1}`)); s.wanted[2] = 'lofi-bajo-4';
  const put = s.t.putLoop(mine(), { quiet: true }); assert.equal(put.column, 6); assert.match(s.says[0].text, /Mi bajo 1.*sitio de/); s.says[0].onaction(); assert.equal(s.grid()[2][6], 'lofi-bajo-3'); assert.equal(s.grid()[2][7], 'lofi-bajo-4');
});

test('quitar se deshace aunque después se haya tocado otra cosa', () => {
  const s = table({ wanted: ['lofi-bateria-1', null, null, null, null, null] }), id = s.grid()[0][0]; s.t.removeLoop(0, 0); assert.equal(s.grid()[0][0], null); assert.equal(s.says[0].action, 'Deshacer'); s.t.change({ ...s.t.song(), bpm: 99 }, 'Tempo'); s.says[0].onaction(); assert.equal(s.grid()[0][0], id); assert.equal(s.t.song().bpm, 99); assert.equal(s.wanted[0], id, 'si sonaba, vuelve a sonar');
  s.t.removeLoop(0, 1); s.t.putLoop(LOOPS['funk-bateria-1'], { column: 1 }); s.says.at(-1).onaction(); assert.equal(s.grid()[0][1], 'funk-bateria-1'); assert.ok(s.grid()[0].includes('lofi-bateria-2'), 'si han ocupado su sitio, va a otro');
});

test('quitar sin ruido no avisa', () => { const s = table(); s.t.removeLoop(0, 0, { quiet: true }); assert.equal(s.says.length, 0); });

test('cambiar un loop por otro', () => { const s = table(); s.t.replaceLoop(0, 0, LOOPS['funk-bateria-1'], true); assert.equal(s.grid()[0][0], 'funk-bateria-1'); assert.equal(s.wanted[0], 'funk-bateria-1'); s.t.replaceLoop(0, 1, LOOPS['funk-bateria-2'], false); assert.equal(s.wanted[0], 'funk-bateria-1'); });

test('un sample va a su pad y dice cuál había', async () => {
  const s = table(), sound = await s.library.addSound({ name: 'Claxon', audio: 'a', seconds: 1 }), before = s.pads()[7]; s.library.change({ ...s.library.current(), pads: s.pads().map((p, i) => (i === 7 ? 'risa' : p)) }); s.t.putPad(7, sound.id); assert.equal(s.pads()[7], sound.id); assert.equal(s.says[0].text, '«Claxon» está en el pad 8, donde estaba «Risa»'); assert.deepEqual(s.shown, [[7]]);
  s.says[0].onaction(); assert.equal(s.pads()[7], 'risa'); assert.notEqual(before, undefined); assert.equal(s.t.slotForNew(), 7); s.t.putPad(7, sound.id); assert.equal(s.t.slotForNew(), 6);
});

test('lo que crea la IA llega a su sitio y no se pone a sonar solo', async () => {
  const s = table(), song = s.t.song(), job = { id: 'j', created: 5, loop: { row: 'melodia', name: 'Flauta' }, target: { song: song.id, row: 4, column: 6 } }; await s.library.addJob(job); assert.equal(s.t.places().cell(4, 6).id, 'j'); await s.library.dropJob('j');
  s.t.arrive({ loop: { kind: 'audio', row: 'melodia', name: 'Flauta', audio: 'a', bars: 4, from: 0, seconds: 10, root: 0 }, target: job.target, job }); assert.ok(s.grid()[4][6]); assert.equal(s.wanted[4], null); assert.equal(s.says[0].text, '«Flauta» ya está en Melodía'); assert.equal(s.says[0].action, 'Tocar'); s.says[0].onaction(); assert.equal(s.wanted[4], s.grid()[4][6]);
});

test('si mientras tanto se ha abierto otro tema, va al suyo y se avisa', async () => {
  const s = table(), first = s.t.song(), job = { id: 'j', created: 5, loop: { row: 'bajo', name: 'Bajo gordo' }, target: { song: first.id, row: null, column: null } }; s.library.open(s.library.songs()[1].id); s.log.length = 0; s.t.arrive({ loop: { kind: 'audio', row: 'bajo', name: 'Bajo gordo', audio: 'a', bars: 4, from: 0, seconds: 10, root: 0 }, target: job.target, job });
  assert.ok(s.library.songs()[0].grid[2][4]); assert.equal(s.grid()[2][4], null); assert.equal(s.says[0].text, `«Bajo gordo» ya está en el tema «${first.name}»`); assert.deepEqual(s.log, []); assert.deepEqual(s.shown, []);
  s.library.remove(first.id); s.t.arrive({ loop: { kind: 'audio', row: 'bajo', name: 'Otro', audio: 'b', bars: 4, from: 0, seconds: 10, root: 0 }, target: job.target, job }); assert.ok(s.grid()[2][4], 'si su tema ya no existe, al que está abierto: está pagado');
});

test('un sample de la IA también encuentra su pad', async () => { const s = table(), sound = await s.library.addSound({ name: 'Rana', audio: 'a', seconds: 1 }), job = { id: 'j', created: 1, sound: { name: 'Rana' }, target: { song: s.t.song().id, slot: 3 } }; s.t.arrive({ sound, target: job.target, job }); assert.equal(s.pads()[3], sound.id); assert.match(s.says[0].text, /pad 4/); });

test('en un pad se van probando versiones: se queda la última, se vuelve a lo de antes y todo se deshace de una vez', async () => {
  const s = table(), a = await s.library.addSound({ name: 'Uno', audio: 'a', seconds: 1 }), b = await s.library.addSound({ name: 'Dos', audio: 'b', seconds: 1 }); s.library.change({ ...s.library.current(), pads: s.pads().map((p, i) => (i === 5 ? 'risa' : p)) }, 'x'); s.library.settle();
  const spot = s.t.tryAt({ slot: 5 }); assert.equal(spot.had, true); spot.put(a); assert.equal(s.pads()[5], a.id); spot.put(b); assert.equal(s.pads()[5], b.id); spot.back(); assert.equal(s.pads()[5], 'risa'); spot.put(b); s.t.undo(); assert.equal(s.pads()[5], 'risa', 'de una vez'); assert.equal(s.says.length, 1, 'mientras se prueba no se avisa');
  assert.equal(s.t.tryAt({}).slot, s.t.slotForNew(), 'sin pad elegido, el que toque');
});

test('en la fila de Voz, igual: cada versión suena en el mismo cuadro, y al volver suena lo que sonaba', () => {
  const voice = (name) => ({ kind: 'voice', row: 'voz', name, audio: name, effect: 'normal', bars: 2, long: true }), s = table({ wanted: [null, null, null, null, null, 'x'] }), spot = s.t.tryAt({ row: 5 }), at = spot.column; assert.equal(spot.had, false); assert.equal(s.grid()[5][at], null);
  spot.put(voice('Uno')); const one = s.grid()[5][at]; assert.equal(s.library.current().loops[one].name, 'Uno'); assert.equal(s.wanted[5], one); spot.put(voice('Dos'), { play: false }); assert.notEqual(s.wanted[5], s.grid()[5][at]); assert.equal(s.library.current().loops[s.grid()[5][at]].name, 'Dos'); spot.back(); assert.equal(s.grid()[5][at], null); assert.equal(s.wanted[5], 'x');
  const over = s.t.tryAt({ row: 0, column: 0 }), was = s.grid()[0][0]; assert.equal(over.had, true); over.put({ ...voice('Tres'), row: 'bateria' }); assert.notEqual(s.grid()[0][0], was); over.back(); assert.equal(s.grid()[0][0], was); assert.equal(s.wanted[0], null, 'no sonaba nada'); assert.ok(s.log.includes('calla 0'));
});

test('deshacer dice qué ha deshecho', () => { const s = table(); s.t.change({ ...s.t.song(), bpm: 99 }, 'Tempo'); s.t.undo(); assert.equal(s.says[0].text, 'Deshecho: tempo'); assert.notEqual(s.t.song().bpm, 99); s.t.undo(); assert.equal(s.says.length, 1); });
