// Qué se le pide a Venice para que lo que llegue encaje en el tema: tempo, tono, duración justa y un solo instrumento.
// A cada modelo se le pide solo lo que admite (js/models.js): Venice rechaza la petición si sobra un campo.
import { toEnglish } from './translate.js';
import { suggestIcon, isIcon, ICONS } from './icons.js';
import { ROWS } from './loops/index.js';
import { MOODS } from './theory.js';
import { rootOf } from './songs.js';
import { lineName } from './venice.js';
import { BARS, modelsFor, chooseModel, loopSize, secondsFor, estimate } from './models.js';
import { delivery, isEnglish, readHow, tells, voiceIn, waysFor } from './voices.js';

const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const ONLY = {
  bateria: 'drums only, no melody, no bass, no vocals', percusion: 'percussion only, no kick drum, no melody, no vocals', bajo: 'bass only, no drums, no other instruments',
  acordes: 'one instrument playing chords, no drums, no bass, no vocals', melodia: 'one instrument playing the melody, no drums, no bass, no vocals', voz: 'vocals only, a cappella, no instruments, no drums',
};
const TONELESS = ['bateria', 'percusion'], LIMIT = 450, KINDS = ['loop', 'sample', 'frase', 'base'], TRIES = 3; // veces que se pide la lista de modelos si llega incompleta

const IDEAS = {
  loop: ['Piano triste', 'Batería seca y lenta', 'Guitarra flamenca', 'Flauta misteriosa', 'Bajo funky', 'Congas y bongós', 'Trompeta de jazz', 'Coro de iglesia'],
  sample: ['Bocina de discoteca', 'Platillo al revés', 'Público enloquecido', 'Rayo láser', 'Golpe de cine', 'Disco que frena'],
  frase: { es: ['¡Que no pare la fiesta!', '¿Estáis listos?', 'Compás en directo', '¡Manos arriba!', 'Una más y nos vamos', 'Dale al play'], en: ["Let's go!", 'Put your hands up', 'Make some noise!', 'Are you ready?', 'Turn it up', 'One more time', "Don't stop the music", 'This is my house'] },
  base: ['Alegre, para bailar', 'Oscura, para rapear', 'Tranquila, para estudiar', 'Con trompetas, de verano'],
};
/** Con qué empezar si no se te ocurre nada. */
export const ideasFor = (kind, language = 'es') => IDEAS[kind][language] ?? IDEAS[kind];

const keyName = (song) => { const { minor } = MOODS[song.mood]; return `${NOTES[song.key]} ${minor ? 'minor' : 'major'}`; };

/** `closed`: el modelo entrega el loop ya cerrado; a los demás se les pide que no paren, porque luego se corta. */
export function loopPrompt({ prompt, row }, song, { closed = true, limit = LIMIT } = {}) {
  const shape = closed ? `exactly ${BARS} bars, continuous seamless loop, starts on the first beat` : `steady ${BARS}-bar loop repeating from the first second to the last, constant level, no intro, no ending, no fade out`;
  const end = `, ${closed ? loopSize(song.bpm).bpm : song.bpm} BPM${TONELESS.includes(row) ? '' : `, key of ${keyName(song)}`}, ${shape}, ${ONLY[row]}`;
  return prompt.replace(/[.\s]+$/, '').slice(0, Math.min(LIMIT, limit) - end.length) + end;
}

const string = { type: 'string' }, shape = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const NAME = '"name": a label in natural Spanish, 1 to 3 words, at most 20 characters, only the first letter uppercase, such as "Flauta rara" or "Bajo funky".';
const JOBS = {
  loop: { system: `You turn a short request, usually in Spanish, into settings for a music loop generator. Reply with one JSON object and nothing else:
- "prompt": in English, 6 to 25 words: the ONE instrument or drum kit, how it is played, the genre, the sound texture and the recording style. Never mention tempo, key, bars or loops. If the request names several instruments keep only the main one.
- "row": what it is: ${ROWS.join(', ')} (bateria = drum kit, percusion = shakers, congas or claps, bajo = bass, acordes = chords or harmony, melodia = melody or riff, voz = voices).
- ${NAME}`, schema: shape({ prompt: string, row: { type: 'string', enum: ROWS }, name: string }) },
  sample: { system: `You turn a short request, usually in Spanish, into settings for a sound-effect generator. The sound will be triggered from a pad while music plays. Reply with one JSON object and nothing else:
- "prompt": in English, 6 to 30 words: what makes the sound, how it evolves and the recording style. It must start immediately. If they want someone to say words, quote them in their original language.
- ${NAME}
- "icon": the one from this list that best shows it: ${ICONS.map((i) => i.id).join(', ')}.
- "seconds": natural length, a whole number from 1 to 8. A hit is 1 or 2.`, schema: shape({ prompt: string, name: string, icon: string, seconds: { type: 'number' } }) },
  base: { system: `You turn a short request, usually in Spanish, into settings for an instrumental backing track generator. Reply with one JSON object and nothing else:
- "prompt": in English, 10 to 35 words: genre, mood, instruments and production style. Never mention tempo or key. No vocals.
- ${NAME}`, schema: shape({ prompt: string, name: string }) },
};

/** Lo que se le pregunta al modelo de texto antes de decir una frase: la traducción, cómo decirla, o las dos cosas de una vez. */
const SAY = '- "say": the line, translated into the short, natural English a native would shout, sing or say on a stage. Same meaning, similar length, same energy and punctuation. If it is already in English, copy it exactly.';
const HOW = `- "how": 6 to 30 words in English, telling the actor how to say it, from the "how" they give you, usually in Spanish: kind of voice, emotion, pace and volume. Say only what they ask for and what clearly goes with it. Never quote the line. If they want an accent, write "The speaker was born and raised in <place> and talks exactly like the locals". If they want it sung or rapped, add "Never spoken".
- "tag": the same in 1 to 5 plain English words, such as "drunk pirate, slurred".
- "accent": true if they ask for an accent, a nationality or a place of origin.`;
const actor = ({ translate, direct }) => ({ system: `You prepare a line for a voice actor. Reply with one JSON object and nothing else:\n${[translate && SAY, direct && HOW].filter(Boolean).join('\n')}`, schema: shape({ ...(translate && { say: string }), ...(direct && { how: string, tag: string, accent: { type: 'boolean' } }) }) });
const written = (x) => (typeof x === 'string' && x.trim() ? x.trim() : null);

const tidy = (name, fallback) => { const words = String(name || fallback).replace(/["«»“”¡!¿?.,;:]+/g, ' ').trim().split(/\s+/); let out = ''; for (const w of words) { const next = out ? `${out} ${w}` : w; if (next.length > 24) break; out = next; } out ||= words[0].slice(0, 24) || 'Sonido'; return out.charAt(0).toUpperCase() + out.slice(1); };

export function createAi({ venice, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  let list;
  /** La lista de Venice. Alguna vez llega a medias: se pregunta otra vez, y solo se recuerda si está completa. */
  function load() {
    const ask = async () => { for (let attempt = 1; ; attempt++) { const all = await venice.models() ?? []; if (KINDS.every((kind) => modelsFor(kind, all).length)) return all; if (attempt === TRIES) throw new Error('Venice no ha dado su lista de modelos. Prueba otra vez.'); await wait(800); } };
    list ??= ask().catch((error) => { list = undefined; throw error; }); return list;
  }
  /** El modelo que se va a usar. Sin lista vale el de siempre, salvo que se haya elegido otro: entonces se dice, y no se gasta en uno que no se ha pedido. */
  async function find(kind, id, language) {
    try { return chooseModel(kind, await load(), id, language); } catch (error) { const usual = chooseModel(kind, null); if (id && id !== usual.id) throw error; return usual; }
  }

  /** Pide ayuda para redactar; si no llega, se usa lo que ha escrito la persona. Sin clave o sin saldo no se sigue. */
  async function plan(kind, text) {
    const local = { prompt: `${toEnglish(text).text}. ${text}`, name: tidy(text), icon: suggestIcon(text), seconds: 3 };
    try {
      const found = await venice.ask(JOBS[kind].system, JOBS[kind].schema, text);
      return { ...local, ...found, prompt: typeof found?.prompt === 'string' && found.prompt.trim().length > 2 ? found.prompt.trim() : local.prompt, name: tidy(found?.name, text), icon: isIcon(found?.icon) ? found.icon : local.icon };
    } catch (error) { if (error.kind === 'key' || error.kind === 'balance') throw error; return local; }
  }

  /** Lo que hay que saber antes de decir una frase: { say, told }. Solo se pregunta si hace falta traducir o si se ha escrito una manera propia. */
  async function rehearse(m, { text, language, how }) {
    const { own } = readHow(how), translate = language === 'en' && !isEnglish(text), direct = Boolean(own && tells(m)); if (!translate && !direct) return { say: text, told: null };
    const cannot = () => new Error('No he podido traducirla. Prueba otra vez, o escríbela en inglés.'); let found = null;
    try { const { system, schema } = actor({ translate, direct }); found = await venice.ask(system, schema, JSON.stringify({ line: text, ...(direct && { how }) })); } catch (error) { if (error.kind === 'key' || error.kind === 'balance') throw error; }
    if (translate && !written(found?.say)) throw cannot(); // ni se cobra ni se dice en el idioma que no es
    const told = !direct ? null : written(found?.how) ? { how: written(found.how), tag: written(found.tag), accent: found.accent === true } : { how: tells(m) === 'prompt' ? how : '', tag: toEnglish(own).text, accent: /acento|accent/i.test(own) };
    return { say: translate ? written(found.say) : text, told };
  }

  const timed = (length) => length !== null && { duration_seconds: length };
  /** Venice no admite descripciones muy cortas en algunos modelos, ni demasiado largas en otros. */
  const fitted = (text, m) => (text.length < (m.min_prompt_length ?? 1) ? `${text}, clean isolated sound` : text).slice(0, m.prompt_character_limit ?? LIMIT);

  /** Precio en dólares: el oficial o, si no llega, el de la lista. Null si no se sabe. */
  async function price({ kind, text = '', seconds: asked, song, how, language, accent, model }) {
    const m = await find(kind, model, language), length = secondsFor(kind, m, { asked, bpm: song.bpm }), { way } = readHow(how), characters = kind !== 'frase' ? null : Math.max(1, m.now ? text.trim().length : delivery(m, { say: text.trim(), language, way, accent }).prompt.length);
    if (m.now) return estimate(m, { characters });
    return await venice.quote({ model: m.id, ...(characters && { character_count: characters }), ...timed(length) }) ?? estimate(m, { seconds: length, characters });
  }

  /**
   * Una frase. Lo que contesta al momento se devuelve sin pedir, en `speech`; lo demás se encarga aquí. `row: 'voz'` la convierte en un loop de voz.
   * `said`: lo que va a decir, que puede ser una traducción. `made`: con qué se ha hecho, para poder pedir otra.
   */
  async function phrase({ text: typed, language = 'es', how = '', accent = null, voice: wanted, row, model }) {
    const m = await find('frase', model, language), text = typed.trim(), voice = voiceIn(m, language, wanted), { way } = readHow(how), { say, told } = await rehearse(m, { text, language, how });
    const body = { model: m.id, ...(voice && { voice }), ...delivery(m, { say, language, way, accent, told }) }, made = { kind: 'frase', text, language, how, accent, voice }, sung = way === 'canto' && waysFor(m).some(([id]) => id === way), name = lineName(say);
    const thing = row === 'voz' ? { loop: { kind: 'voice', row, name, effect: sung ? 'afinada' : 'normal', source: 'ia', made } } : { sound: { name, icon: 'speaking-head', color: 'p', source: 'ia', made } };
    return { ...(m.now ? { speech: body } : { job: await venice.queue(body) }), said: say, ...thing };
  }

  /** Encarga el sonido (aquí se cobra) y dice qué será cuando llegue: { job, loop } o { job, sound }. Con `loop.asked`, hay que cortarlo o medirlo al llegar. */
  async function order({ kind, text, row, seconds: asked, song, model, ...rest }) {
    if (kind === 'frase') return phrase({ text, row, model, ...rest });
    const m = await find(kind, model);
    const idea = await plan(kind, text), length = secondsFor(kind, m, { asked: kind === 'sample' ? asked ?? idea.seconds : asked, bpm: song.bpm });
    if (kind === 'sample') {
      const job = await venice.queue({ model: m.id, prompt: fitted(idea.prompt, m), ...timed(length) });
      return { job, sound: { name: idea.name, icon: idea.icon, source: 'ia', made: { kind, text, ...(asked && { seconds: asked }) } } };
    }
    const mute = m.supports_force_instrumental && { force_instrumental: true };
    if (kind === 'base') {
      const end = `, instrumental, ${song.bpm} BPM, key of ${keyName(song)}, no vocals`, seconds = length ?? 120;
      const job = await venice.queue({ model: m.id, prompt: idea.prompt.slice(0, Math.min(512, m.prompt_character_limit ?? 512) - end.length) + end, ...timed(length), ...mute });
      return { job, loop: { kind: 'audio', row: 'acordes', name: idea.name, bars: Math.max(1, Math.floor(seconds * song.bpm / 240)), from: 0, seconds, root: rootOf(song), long: true, gain: 6, source: 'ia', prompt: text, asked: { bpm: song.bpm } } };
    }
    const place = ROWS.includes(row) ? row : ROWS.includes(idea.row) ? idea.row : 'melodia', closed = Boolean(m.supports_loop);
    const job = await venice.queue({ model: m.id, prompt: loopPrompt({ prompt: idea.prompt, row: place }, song, { closed, limit: m.prompt_character_limit }), ...timed(length), ...(closed && { loop: true }), ...(place !== 'voz' && mute) });
    return { job, loop: { kind: 'audio', row: place, name: idea.name, bars: BARS, from: 0, seconds: length, root: TONELESS.includes(place) ? null : rootOf(song), source: 'ia', prompt: text, ...(!closed && { asked: { bpm: song.bpm, bars: BARS } }) } };
  }

  /** Los modelos que sirven para algo, con el recomendado el primero. Falla si Venice no contesta. */
  const models = async (kind, language) => modelsFor(kind, await load(), language);

  return { models, price, order };
}
