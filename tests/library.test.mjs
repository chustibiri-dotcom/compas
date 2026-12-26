import test from 'node:test';
import assert from 'node:assert/strict';
import { createLibrary } from '../js/library.js';
import { addLoop, setPad } from '../js/songs.js';

const catalog = { sounds: [{ id: 'laser', name: 'Láser', icon: 'high-voltage', color: 'v', group: 'efectos', file: 'laser.flac', seconds: 1 }] };
function box(saved = {}) {
  const log = [], audio = new Map(), store = { saved: { songs: [], sounds: [], state: undefined, ...saved }, putSong: async (s) => { log.push(`tema ${s.name}`); }, deleteSong: async (id) => { log.push(`borra ${id}`); }, putSound: async (s) => { log.push(`sample ${s.name}`); }, deleteSound: async (id) => { log.push(`quita ${id}`); }, saveState: async (s) => { log.push('estado'); store.state = s; }, putAudio: async (id, a) => { audio.set(id, a); }, getAudio: async (id) => audio.get(id), sweep: async (keep) => { log.push(`limpia ${[...keep].sort().join()}`); } };
  return { store, log, audio, make: () => createLibrary({ store, catalog, wait: 0, clock: () => 1000 }) };
}
const later = () => new Promise((r) => setTimeout(r, 5));

test('la primera vez hay un tema de cada estilo para empezar', async () => { const lib = box().make(); assert.equal(lib.songs().length, 6); assert.equal(lib.current().style, 'lofi'); assert.equal(new Set(lib.songs().map((s) => s.name)).size, 6); });

test('un cambio se guarda solo, y se puede deshacer y rehacer', async () => {
  const b = box(), lib = b.make(), first = lib.current(); lib.change({ ...first, bpm: 99 }, 'Tempo'); assert.equal(lib.current().bpm, 99); await later(); assert.ok(b.log.includes(`tema ${first.name}`));
  assert.equal(lib.canUndo(), true); assert.equal(lib.undo(), 'Tempo'); assert.equal(lib.current().bpm, first.bpm); assert.equal(lib.canUndo(), false); lib.change({ ...first, bpm: 70 }); lib.open(lib.songs()[1].id); assert.equal(lib.canUndo(), false, 'cada tema tiene lo suyo');
});

test('crear, copiar, cambiar de nombre y borrar temas; siempre queda uno', async () => {
  const b = box(), lib = b.make(), made = lib.create('funk'); assert.equal(lib.current().id, made.id); assert.equal(made.name, 'Sótano 2'); const copy = lib.duplicate(made.id); assert.equal(copy.name, 'Sótano 3'); assert.notEqual(copy.id, made.id); lib.rename(copy.id, '  Mi temazo '); assert.equal(lib.current().name, 'Mi temazo');
  const undo = lib.remove(copy.id); assert.ok(!lib.songs().some((s) => s.id === copy.id)); undo(); assert.ok(lib.songs().some((s) => s.id === copy.id)); for (const s of lib.songs()) lib.remove(s.id); assert.equal(lib.songs().length, 1);
});

test('los samples propios se añaden, se cambian y se quitan; los de la casa están siempre', async () => {
  const b = box(), lib = b.make(), sound = await lib.addSound({ name: 'Perro', icon: 'dog-face', bytes: new ArrayBuffer(4), mime: 'audio/wav', seconds: 1 }); assert.equal(lib.sound(sound.id).name, 'Perro'); assert.equal(b.audio.size, 1); assert.equal(lib.sound('laser').name, 'Láser'); assert.equal(lib.sounds().length, 2);
  lib.editSound(sound.id, { name: 'Gato' }); assert.equal(lib.sound(sound.id).name, 'Gato'); const undo = lib.removeSound(sound.id); assert.equal(lib.sound(sound.id), null); undo(); assert.equal(lib.sound(sound.id).name, 'Gato');
});

test('al abrir se recupera lo guardado y se limpian las grabaciones que ya no usa nada', async () => {
  const a = box(), one = a.make(), rec = await one.addAudio({ bytes: new ArrayBuffer(2), mime: 'audio/wav' }), song = addLoop(one.current(), { kind: 'voice', row: 'voz', name: 'Mi voz 1', audio: rec, effect: 'normal', bars: 1 }).song; one.change(setPad(song, 0, 'laser')); await later();
  const b = box({ songs: [one.current()], sounds: [{ id: 'p', name: 'P', audio: 'x', seconds: 1 }], state: { current: one.current().id, takes: [{ id: 't', audio: 'toma', name: 'Toma', seconds: 3 }], jobs: [] } }), two = b.make(); assert.equal(two.songs().length, 1); assert.equal(two.current().id, one.current().id); await two.sweep(); assert.deepEqual(b.log, [`limpia ${[rec, 'toma', 'x'].sort().join()}`]);
});

test('si el tema abierto ya no existe, se abre otro', () => { const b = box({ songs: [], state: { current: 'nada' } }); assert.ok(b.make().current()); });

test('las copias traen lo que falta sin pisar lo que hay', async () => {
  const b = box(), lib = b.make(), mine = lib.current(), other = { ...mine, name: 'De la copia' }; const added = await lib.merge({ songs: [other, { ...mine, id: 'nuevo', name: 'Nuevo' }], sounds: [{ id: 'p', name: 'P', icon: 'bell', audio: 'x', seconds: 1 }], audio: new Map([['x', { bytes: new ArrayBuffer(1), mime: 'audio/wav' }]]) });
  assert.deepEqual(added, { songs: 2, sounds: 1 }); assert.equal(lib.songs().find((s) => s.id === mine.id).name, mine.name); assert.ok(lib.songs().some((s) => s.name === 'De la copia')); assert.ok(b.audio.has('x')); assert.equal((await lib.merge({ songs: [mine], sounds: [], audio: new Map() })).songs, 0, 'lo que es igual no se repite');
});

test('subir volúmenes o silenciar filas se guarda, pero no ensucia el historial ni se deshace', async () => {
  const b = box(), lib = b.make(), first = lib.current(); lib.change({ ...first, bpm: 99 }, 'Tempo'); lib.touch({ ...lib.current(), rows: first.rows.map((r) => ({ ...r, mute: true })) }); await later(); assert.equal(lib.current().rows[0].mute, true); assert.ok(b.log.filter((l) => l.startsWith('tema')).length > 0);
  assert.equal(lib.undo(), 'Tempo'); assert.equal(lib.current().bpm, first.bpm); assert.equal(lib.current().rows[0].mute, true, 'lo silenciado sigue silenciado'); assert.equal(lib.canUndo(), false);
});
test('el nombre del tema tampoco cambia al deshacer', () => { const lib = box().make(), song = lib.current(); lib.change({ ...song, bpm: 99 }, 'Tempo'); lib.rename(song.id, 'Otro'); lib.undo(); assert.equal(lib.current().name, 'Otro'); assert.equal(lib.current().bpm, song.bpm); });

test('al volver a abrir, el orden de los temas y el que estaba abierto son los mismos; los nuevos van arriba', async () => {
  const saved = new Map(), a = box(); a.store.putSong = async (s) => { saved.set(s.id, s); }; const one = a.make(); await later(); const names = one.songs().map((s) => s.name); assert.equal(names[0], 'Noche lenta');
  const b = box({ songs: [...saved.values()].sort((x, y) => (x.id < y.id ? -1 : 1)).reverse(), state: a.store.state }), two = b.make(); assert.deepEqual(two.songs().map((s) => s.name), names); assert.equal(two.current().id, one.current().id);
  const made = two.create('funk'); assert.equal(two.songs()[0].id, made.id); const copy = two.duplicate(made.id); assert.equal(two.songs()[0].id, copy.id);
});

test('de lo que está en camino solo se guarda lo que tiene recibo: lo demás no se podría recoger', async () => {
  const states = [], store = { saved: { songs: [], sounds: [], state: undefined }, putSong: async () => {}, saveState: async (state) => { states.push(structuredClone(state)); } }, library = createLibrary({ store, catalog: { sounds: [] } });
  await library.addJob({ id: 'a', venice: { queue_id: 'q' } }); await library.addJob({ id: 'b', said: 'Hola' }); assert.deepEqual(library.jobs().map((j) => j.id), ['a', 'b']); assert.deepEqual(states.at(-1).jobs.map((j) => j.id), ['a']); await library.dropJob('b'); assert.deepEqual(library.jobs().map((j) => j.id), ['a']);
});
