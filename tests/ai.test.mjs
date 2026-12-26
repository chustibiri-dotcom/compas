import test from 'node:test';
import assert from 'node:assert/strict';
import { loopPrompt, createAi, IDEAS } from '../js/ai.js';
import { loopSize, modelsFor } from '../js/models.js';
import { realModels, complaints } from './helpers.mjs';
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
/** Venice de mentira, con su lista de modelos de verdad: apunta lo que se pide. */
function fake(plan, { fail, models = async () => realModels } = {}) {
  const orders = [], quotes = [], venice = {
    ask: async () => { if (fail) throw Object.assign(new Error('x'), { kind: fail }); return plan; },
    quote: async (body) => { quotes.push(body); return body.character_count ? 0.01 : body.duration_seconds ? body.duration_seconds * 0.0023 : 0.1; }, models,
    queue: async (body) => { orders.push(body); return { model: body.model, queue_id: `q${orders.length}` }; },
  };
  return { ai: createAi({ venice }), orders, quotes };
}
const KINDS = ['loop', 'sample', 'frase', 'base'], idea = { prompt: 'felt piano', row: 'acordes', name: 'Piano', icon: 'piano', seconds: 2 };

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

test('a cada modelo se le pide solo lo que admite, y lo mismo al preguntar el precio', async () => {
  for (const kind of KINDS) for (const { id } of modelsFor(kind, realModels)) for (const row of kind === 'loop' ? ROWS : [undefined]) for (const plan of [idea, { ...idea, prompt: 'x'.repeat(900) }, { ...idea, prompt: 'gong' }]) for (const bpm of [60, 90, 180]) {
    const { ai, orders, quotes } = fake(plan), order = { kind, text: 'un piano', row, model: id, song: { ...song, bpm }, ...(kind === 'sample' && { seconds: 2 }) }, what = `${kind} · ${id} · ${bpm}`; await ai.order(order); await ai.price(order);
    assert.equal(orders[0].model, id, what); assert.deepEqual(complaints(orders[0]), [], what); assert.equal(quotes[0].model, id); assert.deepEqual(complaints(quotes[0], { quote: true }), [], `precio: ${what}`); assert.equal(quotes[0].duration_seconds, orders[0].duration_seconds, 'el precio es de lo mismo que se pide');
  }
});

test('a un modelo que no cierra el loop se le pide música de sobra al tempo del tema, y se dice cómo cortarla', async () => {
  const { ai, orders } = fake(idea), { loop } = await ai.order({ kind: 'loop', text: 'piano triste', model: 'sonilo-v1-1-music', song }); assert.equal(orders[0].duration_seconds, 16); assert.ok(!('loop' in orders[0])); assert.match(orders[0].prompt, /90 BPM, key of C minor/); assert.match(orders[0].prompt, /no fade out/); assert.deepEqual(loop.asked, { bpm: 90, bars: 4 }); assert.equal(loop.bars, 4);
  const music = fake(idea); await music.ai.order({ kind: 'loop', text: 'piano', row: 'acordes', model: 'elevenlabs-music-v2-5', song }); assert.equal(music.orders[0].force_instrumental, true); const choir = fake(idea); await choir.ai.order({ kind: 'loop', text: 'coro', row: 'voz', model: 'elevenlabs-music-v2-5', song }); assert.ok(!choir.orders[0].force_instrumental, 'un loop de voz tiene que cantar');
});

test('una base sin duración que elegir se pide sin ella, y todas dicen su tempo para poder medirlas', async () => {
  const lyria = fake(idea), made = await lyria.ai.order({ kind: 'base', text: 'funk', seconds: 120, model: 'lyria-3-pro', song }); assert.deepEqual(Object.keys(lyria.orders[0]), ['model', 'prompt']); assert.match(lyria.orders[0].prompt, /instrumental, 90 BPM.*no vocals$/); assert.deepEqual(made.loop.asked, { bpm: 90 }); assert.ok(made.loop.bars > 0 && made.loop.long);
  const mini = fake({ ...idea, prompt: 'warm funk '.repeat(40) }); await mini.ai.order({ kind: 'base', text: 'funk', model: 'minimax-music-v26', song }); assert.equal(mini.orders[0].force_instrumental, true); assert.ok(mini.orders[0].prompt.length <= 300); assert.match(mini.orders[0].prompt, /no vocals$/, 'lo que se recorta es la descripción');
});

test('una frase lleva una voz del modelo, el idioma si lo pide, y la forma de decirla solo si la entiende', async () => {
  const say = async (order) => { const { ai, orders } = fake(idea); await ai.order({ kind: 'frase', text: '¡Dale!', tone: 'grito', song, ...order }); return orders[0]; };
  assert.deepEqual(await say({}), { model: 'elevenlabs-tts-v4-turbo', prompt: '[shouting] ¡Dale!', voice: 'Laura' }); assert.deepEqual(await say({ model: 'tts-gradium-v1-studio' }), { model: 'tts-gradium-v1-studio', prompt: '¡Dale!', voice: 'Valentina' });
  assert.deepEqual(await say({ model: 'tts-xai-v1-studio', voice: 'rex' }), { model: 'tts-xai-v1-studio', prompt: '¡Dale!', voice: 'rex', language_code: 'es' }); assert.equal((await say({ model: 'tts-xai-v1-studio', voice: 'Laura' })).voice, 'eve', 'una voz de otro modelo no vale');
});

test('si Venice no da su lista se usa el modelo de siempre, pero nunca se cambia el elegido por otro sin decirlo', async () => {
  const down = async () => { throw Object.assign(new Error('No hay conexión con Venice.'), { kind: 'network' }); };
  for (const models of [down, async () => [], async () => null]) { const { ai, orders } = fake(idea, { models }); await ai.order({ kind: 'loop', text: 'piano', song }); assert.equal(orders[0].model, 'elevenlabs-sound-effects-v2'); assert.equal(orders[0].loop, true); await ai.order({ kind: 'loop', text: 'piano', model: 'elevenlabs-sound-effects-v2', song }); assert.equal(orders.length, 2); await assert.rejects(ai.order({ kind: 'loop', text: 'piano', model: 'stable-audio-25', song })); assert.equal(orders.length, 2, 'no se cobra nada'); await assert.rejects(ai.models('loop')); }
  let calls = 0; const { ai } = fake(idea, { models: async () => { if (!calls++) throw new Error('x'); return realModels; } }); await assert.rejects(ai.models('loop')); assert.equal((await ai.models('loop'))[1].id, 'sonilo-v1-1-music'); await ai.models('base'); assert.equal(calls, 2, 'cuando llega, se guarda');
});

test('el precio se sabe antes, y hay ideas para empezar', async () => {
  const { ai } = fake({}); assert.ok(Math.abs(await ai.price({ kind: 'loop', song }) - 0.0253) < 1e-9); assert.equal(await ai.price({ kind: 'base', model: 'lyria-3-pro', song }), 0.1); assert.equal(await ai.price({ kind: 'frase', text: 'hola', song }), 0.01);
  for (const kind of KINDS) assert.ok(IDEAS[kind].length >= 4);
});
