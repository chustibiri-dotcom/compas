import test from 'node:test';
import assert from 'node:assert/strict';
import { loopSize, loopPrompt, createAi, IDEAS, VOICES } from '../js/ai.js';
import { ROWS } from '../js/loops/index.js';
import { newSong } from '../js/songs.js';

const song = { ...newSong('hiphop'), bpm: 90, key: 0, mood: 'oscuro' };

test('un loop se pide en segundos justos, con un tempo entero muy cercano al del tema', () => {
  for (let bpm = 60; bpm <= 180; bpm++) { const s = loopSize(bpm); assert.ok(Number.isInteger(s.seconds) && s.seconds >= 1 && s.seconds <= 22); assert.equal(s.bars, 4); assert.ok(Math.abs(s.bars * 240 / s.seconds / bpm - 1) < 0.1, `${bpm}: ${s.seconds} s`); assert.equal(s.bpm, Math.round(s.bars * 240 / s.seconds)); }
  assert.deepEqual(loopSize(90), { seconds: 11, bars: 4, bpm: 87 });
});

test('la petición dice el tempo, el tono y que no toque nadie más', () => {
  const drums = loopPrompt({ prompt: 'dusty boom bap drums', row: 'bateria' }, song), piano = loopPrompt({ prompt: 'dark piano', row: 'acordes' }, song);
  assert.match(drums, /87 BPM/); assert.doesNotMatch(drums, /key of/); assert.match(drums, /drums only/); assert.match(piano, /key of C minor/); assert.match(piano, /no drums/); assert.match(piano, /4 bars/);
  for (const row of ROWS) assert.ok(loopPrompt({ prompt: 'x'.repeat(900), row }, song).length <= 450, row);
});

const json = (body) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
/** Venice de mentira: apunta lo que se pide. */
function fake(plan, { fail } = {}) {
  const orders = [], venice = {
    ask: async () => { if (fail) throw Object.assign(new Error('x'), { kind: fail }); return plan; },
    quote: async (body) => (body.character_count ? 0.01 : body.duration_seconds * 0.0023), models: async () => null,
    queue: async (body) => { orders.push(body); return { model: body.model, queue_id: `q${orders.length}` }; },
  };
  return { ai: createAi({ venice }), orders };
}

test('un loop de IA llega a su fila, con su tono y listo para estirarse', async () => {
  const { ai, orders } = fake({ prompt: 'mysterious flute melody', row: 'melodia', name: 'Flauta rara' }), made = await ai.order({ kind: 'loop', text: 'una flauta misteriosa', song });
  assert.equal(orders.length, 1); assert.equal(orders[0].loop, true); assert.equal(orders[0].duration_seconds, 11); assert.match(orders[0].prompt, /flute/);
  assert.deepEqual(made.loop, { kind: 'audio', row: 'melodia', name: 'Flauta rara', bars: 4, from: 0, seconds: 11, root: 0, source: 'ia', prompt: 'una flauta misteriosa' }); assert.deepEqual(made.job, { model: orders[0].model, queue_id: 'q1' });
});

test('si se elige la fila a mano, manda la fila elegida; la batería no lleva tono', async () => {
  const { ai } = fake({ prompt: 'x drums', row: 'melodia', name: 'Tambores' }), made = await ai.order({ kind: 'loop', text: 'tambores', row: 'percusion', song });
  assert.equal(made.loop.row, 'percusion'); assert.equal(made.loop.root, null);
});

test('un sample dura lo que toca y una frase se dice tal cual', async () => {
  const { ai, orders } = fake({ prompt: 'airhorn blast', name: 'Bocinazo', icon: 'megaphone', seconds: 40 }), sample = await ai.order({ kind: 'sample', text: 'bocina', song }), phrase = await ai.order({ kind: 'frase', text: '¡Que no pare la fiesta!', voice: 'Laura', tone: 'grito', song });
  assert.ok(orders[0].duration_seconds <= 8); assert.ok(!orders[0].loop); assert.equal(sample.sound.name, 'Bocinazo'); assert.match(orders[1].prompt, /¡Que no pare la fiesta!$/); assert.equal(orders[1].voice, 'Laura'); assert.ok(!('duration_seconds' in orders[1])); assert.equal(phrase.sound.name, 'Que no pare la fiesta');
});

test('una base dura lo pedido y lleva tempo y tono', async () => {
  const { ai, orders } = fake({ prompt: 'dark piano beat', name: 'Base oscura' }), made = await ai.order({ kind: 'base', text: 'algo oscuro', seconds: 120, song });
  assert.equal(orders[0].duration_seconds, 120); assert.match(orders[0].prompt, /90 BPM/); assert.match(orders[0].prompt, /C minor/); assert.ok(orders[0].prompt.length <= 512); assert.equal(made.loop.bars, 45); assert.equal(made.loop.long, true);
});

test('sin ayuda para redactar, el loop se pide igual; sin clave o sin saldo, no', async () => {
  const { ai, orders } = fake(null, { fail: 'busy' }); const made = await ai.order({ kind: 'loop', text: 'guitarra flamenca', row: 'acordes', song }); assert.match(orders[0].prompt, /flamenc/i); assert.equal(made.loop.name, 'Guitarra flamenca');
  for (const kind of ['key', 'balance']) { const bad = fake(null, { fail: kind }); await assert.rejects(bad.ai.order({ kind: 'loop', text: 'guitarra', song }), { kind }); assert.equal(bad.orders.length, 0); }
});

test('el precio se sabe antes, y hay ideas y voces para elegir', async () => {
  const { ai } = fake({}); assert.ok(Math.abs(await ai.price({ kind: 'loop', song }) - 0.0253) < 1e-9); assert.equal(await ai.price({ kind: 'frase', text: 'hola', song }), 0.01);
  for (const kind of ['loop', 'sample', 'frase', 'base']) assert.ok(IDEAS[kind].length >= 4); assert.ok(VOICES.length >= 6);
});
