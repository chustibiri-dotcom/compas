import test from 'node:test';
import assert from 'node:assert/strict';
import { createVenice, lineName } from '../js/venice.js';
import { veniceList, voiceList, realModels } from './helpers.mjs';

const json = (body, status = 200) => Response.json(body, { status }), wav = () => new Response(Uint8Array.from([82, 73, 70, 70]), { headers: { 'content-type': 'audio/wav; charset=binary' } });
/** Venice de mentira: contesta por orden lo que se le diga a cada dirección y apunta lo que se le pide. */
function setup(answers = {}) {
  const calls = [], waits = [], venice = createVenice({ getKey: () => 'clave', wait: async (ms) => { waits.push(ms); }, fetch: async (url, { body, headers, signal } = {}) => {
    const path = url.replace('https://api.venice.ai/api/v1', ''), list = answers[path]; calls.push({ path, headers, signal, body: body && JSON.parse(body) });
    const next = Array.isArray(list) ? (list.length > 1 ? list.shift() : list[0]) : list; if (!next) return json({}, 404); const answer = next(); if (answer instanceof Error) throw answer; return answer;
  } });
  return { venice, calls, waits };
}

test('la lista junta los modelos de sonido y los que hablan al momento, sin repetir ninguno', async () => {
  const ids = realModels.map((m) => m.id); assert.equal(new Set(ids).size, ids.length);
  for (const id of ['elevenlabs-sound-effects-v2', 'elevenlabs-tts-v4-turbo', 'tts-gemini-3-8-flash', 'tts-kokoro']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.some((id) => id.endsWith('-studio')), 'los «studio» son los mismos, pero por encargo'); assert.ok(!ids.includes('elevenlabs-voice-changer'));
  assert.ok(realModels.filter((m) => m.now).every((m) => m.id.startsWith('tts-')) && realModels.filter((m) => m.now).length === voiceList.data.length);
  const alone = { ...veniceList.data.find((m) => m.id === 'tts-xai-v1-studio') }, { venice } = setup({ '/models?type=music': () => json({ data: [alone] }), '/models?type=tts': () => json({ data: [] }) }); assert.deepEqual((await venice.models()).map((m) => m.id), ['tts-xai-v1-studio'], 'si solo está por encargo, se queda');
});

test('hablar manda la petición tal cual y devuelve el audio', async () => {
  const { venice, calls } = setup({ '/audio/speech': wav }), order = { model: 'tts-gemini-3-8-flash', voice: 'Kore', input: 'Hola', language: 'Spanish (Spain)' }, sound = await venice.speak(order);
  assert.equal(sound.mime, 'audio/wav'); assert.equal(sound.bytes.byteLength, 4); assert.deepEqual(calls[0].body, order); assert.equal(calls[0].headers.Authorization, 'Bearer clave');
});

test('si Venice está lleno se espera y se vuelve a pedir, porque no lo ha cobrado; pero no se insiste sin fin', async () => {
  const full = () => json({ error: 'Rate limit exceeded' }, 429), { venice, calls, waits } = setup({ '/audio/speech': [full, () => json({}, 503), wav] }); assert.equal((await venice.speak({})).bytes.byteLength, 4); assert.equal(calls.length, 3); assert.ok(waits.length === 2 && waits.every((ms) => ms >= 1500));
  const never = setup({ '/audio/speech': full }); await assert.rejects(never.venice.speak({}), { kind: 'limit' }); assert.equal(never.calls.length, 3);
});

test('lo que no va a cambiar por insistir se dice a la primera', async () => {
  for (const [status, kind] of [[401, 'key'], [402, 'balance'], [400, 'request'], [422, 'content'], [500, 'server']]) { const { venice, calls } = setup({ '/audio/speech': () => json({ error: 'x' }, status) }); await assert.rejects(venice.speak({}), { kind }); assert.equal(calls.length, 1, kind); }
  const off = setup({ '/audio/speech': () => new TypeError('Failed to fetch') }); await assert.rejects(off.venice.speak({}), { kind: 'network' }); assert.equal(off.calls.length, 1, 'puede que lo haya cobrado');
});

test('a un modelo que no contesta no se le espera para siempre', async () => {
  const late = () => Object.assign(new Error('signal timed out'), { name: 'TimeoutError' }), { venice, calls } = setup({ '/audio/speech': late }); await assert.rejects(venice.speak({}), (e) => e.kind === 'silent' && /otro modelo/.test(e.message)); assert.ok(calls[0].signal, 'lleva un límite de tiempo');
});

test('una respuesta que no es audio no se da por buena', async () => { const { venice } = setup({ '/audio/speech': () => json({ message: 'hola' }) }); await assert.rejects(venice.speak({}), { kind: 'server' }); });

test('una frase se llama como lo que dice: entera, o hasta la última pausa que quepa, sin palabras sueltas al final', () => {
  const cases = {
    '¡Que pase el siguiente!': 'Que pase el siguiente', 'Se acabó la fiesta, cada uno a su casa': 'Se acabó la fiesta', '¡Que pase el siguiente, por favor!': 'Que pase el siguiente', 'Gracias, Zaragoza, os quiero mucho': 'Gracias Zaragoza',
    'Esta noche la ciudad es nuestra': 'Esta noche la ciudad', 'Hola, me llamo Juan y soy el presentador': 'Hola me llamo Juan', "don't let the party stop!": "Don't let the party stop", 'And the winner is... you!': 'And the winner is you', 'Ladies and gentlemen, welcome to the show': 'Ladies and gentlemen',
    'Supercalifragilisticoespialidoso total': 'Supercalifragilisticoesp', '¡¡!!': 'Frase', '': 'Frase',
  };
  for (const [say, name] of Object.entries(cases)) assert.equal(lineName(say), name);
});
