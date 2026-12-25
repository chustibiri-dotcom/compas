import test from 'node:test';
import assert from 'node:assert/strict';
import { createKitchen, createDesk } from '../js/kitchen.js';
import { LOOPS } from '../js/loops/index.js';
import { newSong } from '../js/songs.js';
import { toyBank, SR } from './helpers.mjs';

const song = newSong('hiphop'), tick = () => new Promise((r) => setTimeout(r, 0));
/** Un cocinero de mentira que apunta los encargos y los sirve cuando se le dice. */
function slow() {
  const orders = [], desk = { orders, cook: (loop, s) => new Promise((resolve, reject) => orders.push({ id: loop.id, bpm: s.bpm, resolve: () => resolve({ channels: [new Float32Array(1000), new Float32Array(1000)], bars: 4, sr: SR }), reject })), setAudio() {}, setSample() {}, forget() {} };
  return desk;
}
const kitchen = (desk, extra) => createKitchen({ desk, makeBuffer: (channels, sr) => ({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: sr, duration: channels[0].length / sr }), loadParts: async () => {}, loadAudio: async () => {}, loadSample: async () => {}, ...extra });

test('un loop pedido dos veces se prepara una sola, y luego está listo al momento', async () => {
  const desk = slow(), k = kitchen(desk), a = k.get(LOOPS['hiphop-bajo-1'], song), b = k.get(LOOPS['hiphop-bajo-1'], song); await tick(); assert.equal(desk.orders.length, 1); assert.equal(k.peek(LOOPS['hiphop-bajo-1'], song), null);
  desk.orders[0].resolve(); assert.equal(await a, await b); assert.equal(k.peek(LOOPS['hiphop-bajo-1'], song).bars, 4); assert.equal(k.peek(LOOPS['hiphop-bajo-1'], { ...song, bpm: 91 }), null);
});

test('lo urgente pasa delante de lo que se va preparando por si acaso', async () => {
  const desk = slow(), k = kitchen(desk); k.prepare(['hiphop-bateria-1', 'hiphop-bajo-1', 'hiphop-acordes-1'].map((id) => LOOPS[id]), song); await tick(); const now = k.get(LOOPS['hiphop-voz-1'], song); await tick();
  assert.equal(desk.orders.length, 1, 'de uno en uno'); desk.orders[0].resolve(); await tick(); await tick(); assert.equal(desk.orders[1].id, 'hiphop-voz-1'); desk.orders[1].resolve(); await now; await tick(); assert.equal(desk.orders[2].id, 'hiphop-bajo-1');
});

test('al cambiar de tempo se olvida lo que ya no hace falta', async () => {
  const desk = slow(), k = kitchen(desk), ids = ['hiphop-bateria-1', 'hiphop-bajo-1', 'hiphop-acordes-1'].map((id) => LOOPS[id]); k.prepare(ids, song); await tick(); k.prepare(ids, { ...song, bpm: 80 }); desk.orders[0].resolve(); await tick(); await tick();
  assert.equal(desk.orders[1].bpm, 80); assert.equal(desk.orders[1].id, 'hiphop-bateria-1');
});

test('la memoria tiene un tope: se va lo que hace más que no se usa', async () => {
  const desk = slow(), k = kitchen(desk, { budget: 20000 }); // caben dos
  for (const id of ['hiphop-bajo-1', 'hiphop-bajo-2']) { const p = k.get(LOOPS[id], song); await tick(); desk.orders.at(-1).resolve(); await p; }
  k.peek(LOOPS['hiphop-bajo-1'], song); const p = k.get(LOOPS['hiphop-bajo-3'], song); await tick(); desk.orders.at(-1).resolve(); await p;
  assert.ok(k.peek(LOOPS['hiphop-bajo-1'], song)); assert.equal(k.peek(LOOPS['hiphop-bajo-2'], song), null);
});

test('un loop que no se puede preparar avisa y no atasca a los demás', async () => {
  const desk = slow(), k = kitchen(desk), bad = k.get(LOOPS['hiphop-bajo-1'], song), good = k.get(LOOPS['hiphop-bajo-2'], song); await tick(); desk.orders[0].reject(new Error('no')); await assert.rejects(bad, /no/); await tick(); desk.orders[1].resolve(); assert.ok(await good);
  const again = k.get(LOOPS['hiphop-bajo-1'], song); await tick(); desk.orders[2].resolve(); assert.ok(await again, 'se puede volver a intentar');
});

test('antes de cocinar se traen los instrumentos y las grabaciones que hacen falta, una sola vez', async () => {
  const seen = [], desk = createDesk({ bank: () => toyBank(), sr: SR }), k = kitchen(desk, { loadParts: async (names) => { seen.push(...names); }, loadAudio: async (id) => { seen.push(id); desk.setAudio(id, { channels: [new Float32Array(SR).fill(0.2)], sr: SR }); }, loadSample: async (id) => { seen.push(id); } });
  await k.get(LOOPS['hiphop-bateria-1'], song); assert.deepEqual(seen, ['calle']);
  const own = { id: 'x', kind: 'audio', row: 'melodia', audio: 'rec', bars: 1, from: 0, seconds: 1, root: null }; assert.equal((await k.get(own, song)).bars, 1); assert.ok(seen.includes('rec'));
  await k.get({ id: 'y', kind: 'taps', row: 'percusion', bars: 1, hits: [{ step: 0, sample: 'laser' }] }, song); assert.ok(seen.includes('laser'));
});

test('por si acaso solo se prepara lo que cabe en la memoria: si no, unos echarían a otros', async () => {
  const seconds = 4 * 240 / song.bpm, one = seconds * SR * 2 * 4, desk = slow(), k = kitchen(desk, { budget: one * 2.5, sr: SR }); k.prepare(['hiphop-bajo-1', 'hiphop-bajo-2', 'hiphop-bajo-3', 'hiphop-bajo-4'].map((id) => LOOPS[id]), song);
  for (let i = 0; i < 4; i++) { await tick(); desk.orders[i]?.resolve(); await tick(); } assert.deepEqual(desk.orders.map((o) => o.id), ['hiphop-bajo-1', 'hiphop-bajo-2']);
});
