import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../js/engine.js';
import { createLive } from '../js/live.js';
import { cookKey } from '../js/cook.js';
import { loopBars } from '../js/render.js';
import { newSong, place, clear, addLoop, editLoop, ROWS_COUNT } from '../js/songs.js';
import { world, buffer } from './fakeaudio.mjs';

const tick = () => new Promise((r) => setTimeout(r, 0));
/** Un tema con un motor de verdad (con audio de mentira) y una cocina que tarda lo que se le diga. */
async function stage({ slow = false } = {}) {
  const w = world(), errors = [], done = new Map(), flying = new Map(); let changes = 0;
  const engine = createEngine({ Context: w.Context, session: {}, later: w.later, rows: 6, onStuck: () => live.lost() }); await engine.unlock();
  const make = (loop, song) => { const key = cookKey(loop, song), bars = loopBars(loop); return { id: loop.id, key, bars, long: Boolean(loop.long), buffer: buffer(bars * 240 / song.bpm) }; };
  const kitchen = {
    peek: (loop, song) => done.get(cookKey(loop, song)) ?? null, prepare() {},
    get(loop, song) { const key = cookKey(loop, song); if (done.has(key)) return Promise.resolve(done.get(key)); if (!flying.has(key)) flying.set(key, new Promise((resolve, reject) => { const finish = () => { const item = make(loop, song); done.set(key, item); resolve(item); }; if (slow) orders.push({ id: loop.id, finish, fail: () => { flying.delete(key); reject(new Error('mal')); } }); else finish(); })); return flying.get(key); },
  }, orders = [];
  const live = createLive({ engine, kitchen, onChange: () => changes++, onError: (e, id) => errors.push(id) }), song = newSong('hiphop'); live.load(song);
  const go = async (seconds) => { for (let left = seconds; left > 0; left -= 0.05) { w.advance(Math.min(left, 0.05)); live.frame(); await tick(); } };
  return { w, engine, live, song, go, orders, errors, get changes() { return changes; }, on: () => Array.from({ length: 6 }, (_, i) => live.view(i).on) };
}
const BAR = 240 / 90;

test('al tocar un cuadro con todo parado, la música empieza enseguida', async () => {
  const s = await stage(); s.live.tap(0, 1); await tick(); assert.equal(s.live.view(0).next, 'hiphop-bateria-2'); await s.go(0.2); assert.deepEqual(s.live.view(0), { on: 'hiphop-bateria-2', next: undefined, cooking: false }); assert.equal(s.engine.position().bar, 0); assert.ok(s.changes > 0);
});

test('con música, los demás entran en el compás siguiente; tocar otra vez lo que espera lo cancela', async () => {
  const s = await stage(); s.live.tap(0, 0); await s.go(0.5); s.live.tap(2, 0); await tick(); assert.equal(s.live.view(2).next, 'hiphop-bajo-1'); assert.equal(s.live.view(2).on, null); await s.go(BAR); assert.equal(s.live.view(2).on, 'hiphop-bajo-1');
  s.live.tap(2, 1); await tick(); s.live.tap(2, 1); await s.go(BAR); assert.equal(s.live.view(2).on, 'hiphop-bajo-1'); assert.equal(s.live.view(2).next, undefined);
});

test('tocar lo que suena lo para en el compás siguiente, y si no queda nada la mesa se para', async () => {
  const s = await stage(); s.live.tap(0, 0); await s.go(0.5); s.live.tap(0, 0); assert.equal(s.live.view(0).next, null); assert.equal(s.live.view(0).on, 'hiphop-bateria-1'); s.live.tap(0, 0); assert.equal(s.live.view(0).next, undefined, 'se arrepiente');
  s.live.tap(0, 0); await s.go(BAR + 0.1); assert.equal(s.live.view(0).on, null); assert.equal(s.engine.running, false);
});

test('una escena lanza su columna entera a la vez y calla las filas vacías', async () => {
  const s = await stage(); s.live.tap(5, 1); await s.go(0.3); s.live.load(s.song); assert.equal(s.engine.running, false, 'cargar un tema lo para todo');
  s.live.scene(0); await s.go(0.3); assert.deepEqual(s.on(), s.song.grid.map((r) => r[0])); const starts = new Set(s.w.contexts[0].sources.filter((x) => x.loop && x.started).slice(-6).map((x) => x.started.at)); assert.equal(starts.size, 1);
  s.live.scene(3); await s.go(BAR); assert.deepEqual(s.on(), s.song.grid.map((r) => r[3])); assert.equal(s.on()[5], null, 'no hay cuarta voz');
});

test('desde parado, una escena espera a que estén todos sus loops', async () => {
  const s = await stage({ slow: true }); s.live.scene(0); await tick(); assert.equal(s.orders.length, 6); s.orders.slice(0, 5).forEach((o) => o.finish()); await s.go(0.3); assert.equal(s.engine.running, false); assert.equal(s.live.view(0).cooking, true); s.orders[5].finish(); await s.go(0.3); assert.equal(s.on().filter(Boolean).length, 6);
});

test('un loop que tarda no retrasa a los demás: entra cuando está', async () => {
  const s = await stage({ slow: true }); s.live.tap(0, 0); await tick(); s.orders[0].finish(); await s.go(0.3); s.live.tap(1, 0); s.live.tap(2, 0); await tick(); const [, slow, quick] = s.orders; quick.finish(); await s.go(BAR); assert.equal(s.live.view(2).on, 'hiphop-bajo-1'); assert.equal(s.live.view(1).cooking, true); slow.finish(); await s.go(BAR); assert.equal(s.live.view(1).on, 'hiphop-percusion-1');
});

test('al cambiar de tempo todo espera a estar listo y cambia de golpe', async () => {
  const s = await stage({ slow: true }); s.live.tap(0, 0); s.live.tap(2, 0); await tick(); s.orders.forEach((o) => o.finish()); await s.go(0.5); assert.equal(s.on().filter(Boolean).length, 2); const before = s.orders.length;
  s.live.update({ ...s.song, bpm: 100 }); await tick(); const fresh = s.orders.slice(before); assert.equal(fresh.length, 2); fresh[0].finish(); await s.go(BAR); assert.equal(s.engine.bpm, 90); fresh[1].finish(); await s.go(BAR); assert.equal(s.engine.bpm, 100); assert.equal(s.on().filter(Boolean).length, 2);
});

test('al cambiar de tono se cambian los que tienen notas y la batería ni se entera', async () => {
  const s = await stage(); s.live.scene(0); await s.go(0.3); const count = () => s.w.contexts[0].sources.filter((x) => x.loop && x.started).length, before = count(); s.live.update({ ...s.song, key: 5 }); await s.go(BAR); const tonal = s.song.grid.map((r) => r[0]).filter((id) => !/bateria|percusion/.test(id)).length; assert.equal(count() - before, tonal); assert.equal(s.on().filter(Boolean).length, 6);
});

test('quitar o cambiar un cuadro que está sonando se nota en el compás siguiente', async () => {
  const s = await stage(); s.live.tap(0, 0); s.live.tap(2, 0); await s.go(0.5); s.live.update(place(s.song, 0, 0, 'house-bateria-1')); await s.go(BAR); assert.equal(s.live.view(0).on, 'house-bateria-1'); s.live.update(clear(place(s.song, 0, 0, 'house-bateria-1'), 2, 0)); await s.go(BAR); assert.equal(s.live.view(2).on, null);
  const own = addLoop(s.live.song, { kind: 'drums', row: 'percusion', name: 'Mía', kit: 'percu', parts: { shaker: 'x...' }, bars: 1 }); s.live.update(own.song); s.live.tap(1, own.column); await s.go(BAR); assert.equal(s.live.view(1).on, own.id); const before = s.engine.itemOf(1).key; s.live.update(editLoop(own.song, own.id, { parts: { shaker: 'x.x.' } })); await s.go(BAR); assert.notEqual(s.engine.itemOf(1).key, before); assert.equal(s.live.view(1).on, own.id);
});

test('si un loop no se puede preparar se avisa y la fila se queda como estaba', async () => {
  const s = await stage({ slow: true }); s.live.tap(0, 0); await tick(); s.orders[0].finish(); await s.go(0.3); s.live.tap(0, 1); await tick(); s.orders[1].fail(); await s.go(BAR); assert.deepEqual(s.errors, ['hiphop-bateria-2']); assert.deepEqual(s.live.view(0), { on: 'hiphop-bateria-1', next: undefined, cooking: false });
});

test('parar, volver a empezar desde el principio con cuenta atrás y perder el audio', async () => {
  const s = await stage(); s.live.scene(1); await s.go(BAR * 1.5); await s.live.restart({ countIn: true }); assert.equal(s.engine.position().bar, -1); await s.go(BAR + 0.2); assert.equal(s.engine.position().bar, 0); assert.ok(s.on().filter(Boolean).length >= 5);
  s.live.stop(); assert.equal(s.engine.running, false); assert.deepEqual(s.on(), Array(ROWS_COUNT).fill(null)); s.live.tap(0, 0); await s.go(0.3); s.live.lost(); assert.equal(s.live.view(0).on, null);
});

const drums = (extra) => ({ kind: 'drums', row: 'bateria', kit: 'calle', parts: { bombo: 'X...' }, bars: 1, name: 'Prueba', ...extra });
test('un loop se puede probar en su fila con el resto de la música, y al dejarlo vuelve lo de antes', async () => {
  const s = await stage(); s.live.tap(0, 0); s.live.tap(2, 0); await s.go(0.3); s.live.audition(drums()); assert.equal(s.live.trial.name, 'Prueba'); await s.go(BAR); const on = s.on(); assert.equal(on[0], s.live.trial.id); assert.equal(on[2], 'hiphop-bajo-1');
  const first = s.engine.nowItem(0).key; s.live.audition(drums({ parts: { bombo: 'X.X.' } })); await s.go(BAR); assert.notEqual(s.engine.nowItem(0).key, first, 'los cambios se oyen'); s.live.audition(null); await s.go(BAR); assert.equal(s.on()[0], 'hiphop-bateria-1'); assert.equal(s.live.trial, null);
});

test('con todo parado, lo que se prueba suena solo y al dejarlo se para', async () => { const s = await stage(); s.live.audition(drums()); await s.go(0.3); assert.equal(s.engine.running, true); s.live.audition(null); await s.go(BAR + 0.1); assert.equal(s.engine.running, false); });

test('si lo que se prueba cambia de fila, la anterior recupera lo suyo', async () => { const s = await stage(); s.live.tap(0, 0); await s.go(0.3); s.live.audition(drums()); await s.go(BAR); s.live.audition(drums({ row: 'percusion' })); await s.go(BAR); assert.equal(s.on()[0], 'hiphop-bateria-1'); assert.equal(s.on()[1], s.live.trial.id); });

test('al quedarse con lo que se prueba sigue sonando sin cortes, ya en su casilla', async () => {
  const s = await stage(); s.live.tap(0, 0); await s.go(0.3); s.live.audition(drums()); await s.go(BAR); const { song, id, column } = addLoop(s.live.song, drums()); s.live.update(song); s.live.adopt(id); assert.equal(s.live.trial, null); await s.go(BAR); assert.equal(s.on()[0], id); assert.equal(column, 4);
  const other = await stage(); other.live.audition(drums()); await other.go(0.3); other.live.update({ ...other.song, bpm: 100 }); await other.go(BAR); assert.equal(other.on()[0], other.live.trial.id, 'cambiar el tema no corta la prueba');
});

test('probar un loop que ya está en la rejilla es ponerlo a sonar', async () => { const s = await stage(), { LOOPS } = await import('../js/loops/index.js'); s.live.tap(0, 0); await s.go(0.3); s.live.audition(LOOPS['hiphop-bateria-2']); await s.go(BAR); assert.equal(s.on()[0], 'hiphop-bateria-2'); s.live.audition(null); await s.go(BAR); assert.equal(s.on()[0], 'hiphop-bateria-1'); });

test('se puede pedir un loop concreto sin que tocarlo dos veces lo pare', async () => { const s = await stage(); s.live.play(0, 'hiphop-bateria-2'); await s.go(0.3); s.live.play(0, 'hiphop-bateria-2'); await s.go(BAR); assert.equal(s.on()[0], 'hiphop-bateria-2'); });
