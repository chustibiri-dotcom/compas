import test from 'node:test';
import assert from 'node:assert/strict';
import { modelsFor, chooseModel, secondsFor, voicesOf, toned, languageFor, estimate } from '../js/models.js';
import { realModels as real } from './helpers.mjs';

const ids = (kind, list = real) => modelsFor(kind, list).map((m) => m.id), named = (id) => real.find((m) => m.id === id);

test('de lo que Venice ofrece salen los que sirven para cada cosa, con el recomendado el primero', () => {
  assert.deepEqual(ids('loop'), ['elevenlabs-sound-effects-v2', 'sonilo-v1-1-music', 'stable-audio-25', 'elevenlabs-music-v2-5', 'elevenlabs-music-v2', 'elevenlabs-music']);
  assert.deepEqual(ids('sample'), ['elevenlabs-sound-effects-v2', 'sonilo-v1-1-sound-effects', 'mmaudio-v2-text-to-audio', 'stable-audio-25']);
  assert.deepEqual(ids('frase'), ['elevenlabs-tts-v4-turbo', 'elevenlabs-tts-v4', 'tts-minimax-speech-02-hd-studio', 'tts-gradium-v1-studio', 'tts-xai-v1-studio', 'elevenlabs-tts-multilingual-v2', 'tts-inworld-1-5-max-studio', 'tts-orpheus-studio', 'elevenlabs-tts-v3']);
  assert.deepEqual(ids('base'), ['ace-step-15', 'lyria-3-pro', 'sonilo-v1-1-music', 'minimax-music-v26', 'stable-audio-25', 'elevenlabs-music-v2-5', 'minimax-music-v25', 'elevenlabs-music-v2', 'elevenlabs-music']);
});

test('no sale nada que no sirva: ni los que necesitan letra, ni los que cambian la voz', () => { const all = ['loop', 'sample', 'frase', 'base'].flatMap((kind) => ids(kind)); for (const id of ['minimax-music-v2', 'elevenlabs-voice-changer', 'seed-audio-1-0']) assert.ok(!all.includes(id), id); });

test('cada modelo conocido explica en pocas palabras para qué viene bien, y las versiones viejas se dicen', () => {
  for (const kind of ['loop', 'sample', 'frase', 'base']) { const list = modelsFor(kind, real); assert.deepEqual(list.map((m) => m.best), list.map((_, i) => i === 0)); for (const m of list) assert.ok(m.note.length > 5 && m.note.length <= 52, `${kind} ${m.id}: «${m.note}»`); }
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
  for (const [kind, id] of [['loop', 'elevenlabs-sound-effects-v2'], ['sample', 'elevenlabs-sound-effects-v2'], ['frase', 'elevenlabs-tts-v4-turbo'], ['base', 'ace-step-15']]) {
    const usual = chooseModel(kind, null), now = chooseModel(kind, real); assert.equal(usual.id, id); assert.equal(now.id, id);
    for (const key of ['supports_loop', 'min_duration', 'max_duration', 'duration_options', 'prompt_character_limit']) assert.deepEqual(usual[key], now[key], `${id}: ${key}`); assert.equal(usual.best, true); assert.deepEqual(voicesOf(usual).slice(0, 8), voicesOf(now).slice(0, 8)); assert.equal(toned(usual), toned(now));
  }
});

test('cuánto se pide a cada uno: el loop justo a quien lo cierra solo, y de sobra a quien hay que cortarle', () => {
  assert.equal(secondsFor('loop', named('elevenlabs-sound-effects-v2'), { bpm: 90 }), 11); assert.equal(secondsFor('loop', named('sonilo-v1-1-music'), { bpm: 90 }), 16); assert.equal(secondsFor('loop', named('stable-audio-25'), { bpm: 60 }), 21);
  assert.equal(secondsFor('sample', named('elevenlabs-sound-effects-v2'), {}), 3); assert.equal(secondsFor('sample', named('elevenlabs-sound-effects-v2'), { asked: 40 }), 8); assert.equal(secondsFor('sample', named('stable-audio-25'), { asked: 1 }), 5, 'no baja de cinco');
  assert.equal(secondsFor('base', named('ace-step-15'), { asked: 95 }), 90); assert.equal(secondsFor('base', named('sonilo-v1-1-music'), { asked: 120 }), 120); assert.equal(secondsFor('base', named('sonilo-v1-1-music'), {}), 60); assert.equal(secondsFor('base', named('lyria-3-pro'), { asked: 60 }), null, 'decide él'); assert.equal(secondsFor('frase', named('elevenlabs-tts-v4'), { asked: 3 }), null);
});

test('las voces son las del modelo, con las que mejor hablan español delante, y solo entienden de gritos las que saben', () => {
  assert.deepEqual(voicesOf(named('elevenlabs-tts-v4-turbo')).slice(0, 3), [['Laura', 'Laura'], ['Sarah', 'Sarah'], ['Charlotte', 'Charlotte']]); assert.equal(voicesOf(named('elevenlabs-tts-v4-turbo')).length, 20);
  assert.deepEqual(voicesOf(named('tts-gradium-v1-studio')).slice(0, 2).map(([id]) => id), ['Valentina', 'Sergio']); assert.deepEqual(voicesOf(named('tts-xai-v1-studio'))[0], ['eve', 'Eve']);
  for (const [id, name] of voicesOf(named('tts-minimax-speech-02-hd-studio'))) assert.ok(name !== id && !/[a-z][A-Z]/.test(name), `${id} → ${name}`);
  assert.deepEqual(real.filter(toned).map((m) => m.id), ['elevenlabs-tts-v3', 'elevenlabs-tts-v4', 'elevenlabs-tts-v4-turbo']);
});

test('a quien lo admite se le dice el idioma: sin él, una frase corta sale con acento inglés', () => {
  const xai = named('tts-xai-v1-studio'); for (const text of ['Dale al play', '¡Fuego!', 'Compás en directo', 'Una más y nos vamos']) assert.equal(languageFor(xai, text), 'es', text); for (const text of ["Let's go!", 'Put your hands up', 'Make some noise']) assert.equal(languageFor(xai, text), 'en', text);
  assert.equal(languageFor(named('elevenlabs-tts-v4-turbo'), 'Dale al play'), null);
});

test('el precio sale de la lista y se redondea al céntimo, como hace Venice', () => {
  const cost = (id, size) => estimate(named(id), size); // comprobado con sus precios oficiales
  assert.equal(cost('elevenlabs-sound-effects-v2', { seconds: 11 }), 0.03); assert.equal(cost('sonilo-v1-1-music', { seconds: 16 }), 0.05); assert.equal(cost('stable-audio-25', { seconds: 16 }), 0.19); assert.equal(cost('lyria-3-pro', { seconds: null }), 0.1);
  assert.equal(cost('ace-step-15', { seconds: 90 }), 0.04); assert.equal(cost('elevenlabs-music-v2-5', { seconds: 16 }), 0.69); assert.equal(cost('elevenlabs-music-v2-5', { seconds: 90 }), 1.38); assert.equal(cost('elevenlabs-tts-v4-turbo', { characters: 40 }), 0.01); assert.equal(cost('elevenlabs-tts-v4', { characters: 300 }), 0.03);
  assert.equal(estimate({ id: 'x' }, { seconds: 3 }), null);
});
