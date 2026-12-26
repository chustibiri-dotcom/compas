import test from 'node:test';
import assert from 'node:assert/strict';
import { modelsFor, chooseModel, secondsFor, estimate } from '../js/models.js';
import { voicesFor, waysFor } from '../js/voices.js';
import { realModels as real } from './helpers.mjs';

const ids = (kind, list = real, language) => modelsFor(kind, list, language).map((m) => m.id), named = (id) => real.find((m) => m.id === id);

test('de lo que Venice ofrece salen los que sirven para cada cosa, con el recomendado el primero', () => {
  assert.deepEqual(ids('loop'), ['elevenlabs-sound-effects-v2', 'sonilo-v1-1-music', 'stable-audio-25', 'elevenlabs-music-v2-5', 'elevenlabs-music-v2', 'elevenlabs-music']);
  assert.deepEqual(ids('sample'), ['elevenlabs-sound-effects-v2', 'sonilo-v1-1-sound-effects', 'mmaudio-v2-text-to-audio', 'stable-audio-25']);
  assert.deepEqual(ids('frase'), ['tts-gemini-3-8-flash', 'elevenlabs-tts-v4-turbo', 'elevenlabs-tts-v4', 'tts-minimax-speech-02-hd', 'tts-xai-v1', 'tts-gradium-v1', 'tts-elevenlabs-turbo-v2-5', 'elevenlabs-tts-multilingual-v2', 'tts-kokoro', 'elevenlabs-tts-v3']);
  assert.deepEqual(ids('base'), ['ace-step-15', 'lyria-3-pro', 'sonilo-v1-1-music', 'minimax-music-v26', 'stable-audio-25', 'elevenlabs-music-v2-5', 'minimax-music-v25', 'elevenlabs-music-v2', 'elevenlabs-music']);
});

test('en inglés salen además los que solo saben inglés, y nunca los que no contestan o hablan mal', () => {
  const extra = ids('frase', real, 'en').filter((id) => !ids('frase').includes(id)); assert.deepEqual(extra, ['tts-qwen3-1-7b', 'tts-inworld-1-5-max', 'tts-chatterbox-hd']); assert.equal(ids('frase', real, 'en')[0], 'tts-gemini-3-8-flash');
  for (const language of ['es', 'en']) for (const id of ids('frase', real, language)) assert.ok(!/orpheus|0-6b/.test(id), id);
});

test('no sale nada que no sirva: ni los que necesitan letra, ni los que cambian la voz', () => { const all = ['loop', 'sample', 'frase', 'base'].flatMap((kind) => ids(kind)); for (const id of ['minimax-music-v2', 'elevenlabs-voice-changer', 'seed-audio-1-0']) assert.ok(!all.includes(id), id); });

test('cada modelo conocido explica en pocas palabras para qué viene bien, y las versiones viejas se dicen', () => {
  for (const [kind, language] of [['loop'], ['sample'], ['frase'], ['frase', 'en'], ['base']]) { const list = modelsFor(kind, real, language); assert.deepEqual(list.map((m) => m.best), list.map((_, i) => i === 0)); for (const m of list) assert.ok(m.note.length > 5 && m.note.length <= 52, `${kind} ${m.id}: «${m.note}»`); }
  assert.deepEqual(modelsFor('base', real).filter((m) => /Versión anterior/.test(m.note)).map((m) => m.id), ['minimax-music-v25', 'elevenlabs-music-v2', 'elevenlabs-music']); assert.match(modelsFor('frase', real).at(-1).note, /Versión anterior/);
});

test('un modelo nuevo sale solo donde encaja, aunque la app no lo conozca', () => {
  const fresh = [{ id: 'nuevo-1', created: 9e9, name: 'Nuevo', description: 'Next generation music and songs.', pricing: { per_second: { usd: 0.001 } }, min_duration: 5, max_duration: 240 }, { id: 'habla-2', created: 9e9, name: 'Habla', description: 'Natural voices.', pricing: { per_thousand_characters: { usd: 0.01 } }, voices: ['Ana'] }, { id: 'ruido-1', created: 9e9, name: 'Ruido', description: 'Sound effects from text.', pricing: { generation: { usd: 0.02 } }, min_duration: 1, max_duration: 10 }];
  const list = [...real, ...fresh]; assert.ok(ids('loop', list).includes('nuevo-1') && ids('base', list).includes('nuevo-1') && !ids('sample', list).includes('nuevo-1')); assert.ok(ids('frase', list).includes('habla-2')); assert.ok(ids('sample', list).includes('ruido-1') && !ids('loop', list).includes('ruido-1')); assert.equal(ids('base', list)[0], 'ace-step-15');
  assert.equal(modelsFor('frase', list).find((m) => m.id === 'habla-2').note, '');
});

test('se usa el elegido; si Venice lo retira, el recomendado; y sin lista, el de siempre', () => {
  assert.equal(chooseModel('loop', real, 'stable-audio-25').id, 'stable-audio-25'); assert.equal(chooseModel('loop', real).id, 'elevenlabs-sound-effects-v2'); assert.equal(chooseModel('loop', real, 'ya-no-existe').id, 'elevenlabs-sound-effects-v2'); assert.equal(chooseModel('loop', real, 'ace-step-15').id, 'elevenlabs-sound-effects-v2', 'no hace loops');
  assert.equal(chooseModel('base', real.filter((m) => !/^ace/.test(m.id))).id, 'lyria-3-pro');
  assert.equal(chooseModel('frase', real, 'tts-minimax-speech-02-hd-studio').id, 'tts-minimax-speech-02-hd', 'elegido cuando solo estaba por encargo'); assert.equal(chooseModel('frase', real, 'tts-inworld-1-5-max', 'es').id, 'tts-gemini-3-8-flash', 'no sabe español'); assert.equal(chooseModel('frase', real, 'tts-inworld-1-5-max', 'en').id, 'tts-inworld-1-5-max');
  for (const [kind, id] of [['loop', 'elevenlabs-sound-effects-v2'], ['sample', 'elevenlabs-sound-effects-v2'], ['frase', 'tts-gemini-3-8-flash'], ['base', 'ace-step-15']]) {
    const usual = chooseModel(kind, null), now = chooseModel(kind, real); assert.equal(usual.id, id); assert.equal(now.id, id);
    for (const key of ['supports_loop', 'min_duration', 'max_duration', 'duration_options', 'prompt_character_limit', 'now', 'pricing']) if (key !== 'pricing' || kind === 'frase') assert.deepEqual(usual[key], now[key], `${id}: ${key}`); assert.equal(usual.best, true); assert.deepEqual(voicesFor(usual), voicesFor(now)); assert.deepEqual(waysFor(usual), waysFor(now));
  }
});

test('cuánto se pide a cada uno: el loop justo a quien lo cierra solo, y de sobra a quien hay que cortarle', () => {
  assert.equal(secondsFor('loop', named('elevenlabs-sound-effects-v2'), { bpm: 90 }), 11); assert.equal(secondsFor('loop', named('sonilo-v1-1-music'), { bpm: 90 }), 16); assert.equal(secondsFor('loop', named('stable-audio-25'), { bpm: 60 }), 21);
  assert.equal(secondsFor('sample', named('elevenlabs-sound-effects-v2'), {}), 3); assert.equal(secondsFor('sample', named('elevenlabs-sound-effects-v2'), { asked: 40 }), 8); assert.equal(secondsFor('sample', named('stable-audio-25'), { asked: 1 }), 5, 'no baja de cinco');
  assert.equal(secondsFor('base', named('ace-step-15'), { asked: 95 }), 90); assert.equal(secondsFor('base', named('sonilo-v1-1-music'), { asked: 120 }), 120); assert.equal(secondsFor('base', named('sonilo-v1-1-music'), {}), 60); assert.equal(secondsFor('base', named('lyria-3-pro'), { asked: 60 }), null, 'decide él'); assert.equal(secondsFor('frase', named('elevenlabs-tts-v4'), { asked: 3 }), null);
});

test('el precio sale de la lista y se redondea al céntimo, como hace Venice', () => {
  const cost = (id, size) => estimate(named(id), size); // comprobado con sus precios oficiales
  assert.equal(cost('elevenlabs-sound-effects-v2', { seconds: 11 }), 0.03); assert.equal(cost('sonilo-v1-1-music', { seconds: 16 }), 0.05); assert.equal(cost('stable-audio-25', { seconds: 16 }), 0.19); assert.equal(cost('lyria-3-pro', { seconds: null }), 0.1);
  assert.equal(cost('ace-step-15', { seconds: 90 }), 0.04); assert.equal(cost('elevenlabs-music-v2-5', { seconds: 16 }), 0.69); assert.equal(cost('elevenlabs-music-v2-5', { seconds: 90 }), 1.38); assert.equal(cost('elevenlabs-tts-v4-turbo', { characters: 40 }), 0.01); assert.equal(cost('elevenlabs-tts-v4', { characters: 300 }), 0.03);
  assert.equal(estimate({ id: 'x' }, { seconds: 3 }), null);
});

test('los que hablan al momento cobran por letra y sin redondear', () => {
  const near = (id, characters, dollars) => assert.ok(Math.abs(estimate(named(id), { characters }) - dollars) < 1e-9, id); near('tts-gemini-3-8-flash', 93, 0.00523125); near('tts-kokoro', 1000, 0.0035); near('tts-minimax-speech-02-hd', 24, 0.003); // la indicación no se cobra: medido con el saldo
});
