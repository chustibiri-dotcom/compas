// Qué se le pide a Venice para que lo que llegue encaje en el tema: tempo, tono, duración justa y un solo instrumento.
import { toEnglish } from './translate.js';
import { suggestIcon, isIcon, ICONS } from './icons.js';
import { ROWS } from './loops/index.js';
import { MOODS } from './theory.js';
import { rootOf } from './songs.js';

const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const ONLY = {
  bateria: 'drums only, no melody, no bass, no vocals', percusion: 'percussion only, no kick drum, no melody, no vocals', bajo: 'bass only, no drums, no other instruments',
  acordes: 'one instrument playing chords, no drums, no bass, no vocals', melodia: 'one instrument playing the melody, no drums, no bass, no vocals', voz: 'vocals only, a cappella, no instruments, no drums',
};
const TONELESS = ['bateria', 'percusion'], BARS = 4, LIMIT = 450;

export const VOICES = [['Laura', 'Laura'], ['Sarah', 'Sarah'], ['Charlotte', 'Charlotte'], ['Lily', 'Lily'], ['Roger', 'Roger'], ['Liam', 'Liam'], ['Will', 'Will'], ['Brian', 'Brian']];
export const TONES = [['normal', 'Normal', ''], ['grito', 'Gritando', '[shouting] '], ['susurro', 'Susurrando', '[whispers] '], ['risa', 'Riéndose', '[laughing] ']];
export const IDEAS = {
  loop: ['Piano triste', 'Batería seca y lenta', 'Guitarra flamenca', 'Flauta misteriosa', 'Bajo funky', 'Congas y bongós', 'Trompeta de jazz', 'Coro de iglesia'],
  sample: ['Bocina de discoteca', 'Platillo al revés', 'Público enloquecido', 'Rayo láser', 'Golpe de cine', 'Disco que frena'],
  frase: ['¡Que no pare la fiesta!', '¿Estáis listos?', 'Compás en directo', '¡Manos arriba!', 'Una más y nos vamos', 'Dale al play'],
  base: ['Alegre, para bailar', 'Oscura, para rapear', 'Tranquila, para estudiar', 'Con trompetas, de verano'],
};

const keyName = (song) => { const { minor } = MOODS[song.mood]; return `${NOTES[song.key]} ${minor ? 'minor' : 'major'}`; };

/** Venice solo acepta segundos enteros: se busca el tempo entero que hace que cuatro compases los llenen justos. Luego se estira lo que falte. */
export function loopSize(bpm) { const seconds = Math.min(22, Math.max(1, Math.round(BARS * 240 / bpm))); return { seconds, bars: BARS, bpm: Math.round(BARS * 240 / seconds) }; }

export function loopPrompt({ prompt, row }, song) {
  const end = `, ${loopSize(song.bpm).bpm} BPM${TONELESS.includes(row) ? '' : `, key of ${keyName(song)}`}, exactly ${BARS} bars, continuous seamless loop, starts on the first beat, ${ONLY[row]}`;
  return prompt.replace(/[.\s]+$/, '').slice(0, LIMIT - end.length) + end;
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

/** Lo que se busca en la lista de modelos de Venice, por orden de preferencia, y lo que se usa si la lista no llega. */
const MODELS = {
  effects: [[/elevenlabs-sound-effects/, /sound-?effects/, /mmaudio/], 'elevenlabs-sound-effects-v2'],
  speech: [[/elevenlabs-tts-v4-turbo/, /elevenlabs-tts-v4/, /elevenlabs-tts/], 'elevenlabs-tts-v4-turbo'],
  music: [[/ace-step/, /sonilo.*music/, /stable-audio/], 'ace-step-15'],
};

const tidy = (name, fallback) => { const words = String(name || fallback).replace(/["«»“”¡!¿?.,;:]+/g, ' ').trim().split(/\s+/); let out = ''; for (const w of words) { const next = out ? `${out} ${w}` : w; if (next.length > 24) break; out = next; } out ||= words[0].slice(0, 24) || 'Sonido'; return out.charAt(0).toUpperCase() + out.slice(1); };

export function createAi({ venice }) {
  let list;
  async function model(kind) {
    list ??= venice.models().catch(() => null);
    const all = await list, [wanted, usual] = MODELS[kind]; if (!all?.length) { list = undefined; return { id: usual }; }
    for (const pattern of wanted) { const found = all.find((m) => pattern.test(m.id)); if (found) return found; }
    return { id: usual };
  }

  /** Pide ayuda para redactar; si no llega, se usa lo que ha escrito la persona. Sin clave o sin saldo no se sigue. */
  async function plan(kind, text) {
    const local = { prompt: `${toEnglish(text).text}. ${text}`, name: tidy(text), icon: suggestIcon(text), seconds: 3 };
    try {
      const found = await venice.ask(JOBS[kind].system, JOBS[kind].schema, text);
      return { ...local, ...found, prompt: typeof found?.prompt === 'string' && found.prompt.trim().length > 2 ? found.prompt.trim() : local.prompt, name: tidy(found?.name, text), icon: isIcon(found?.icon) ? found.icon : local.icon };
    } catch (error) { if (error.kind === 'key' || error.kind === 'balance') throw error; return local; }
  }

  const lengths = (m) => (m.duration_options ?? [60, 90, 120, 150, 180]).map(Number).filter((s) => s <= 180);
  const seconds = (kind, asked, song, m) => (kind === 'loop' ? loopSize(song.bpm).seconds : kind === 'base' ? lengths(m).reduce((a, b) => (Math.abs(b - (asked ?? 60)) < Math.abs(a - (asked ?? 60)) ? b : a)) : Math.min(8, Math.max(1, Math.round(asked ?? 3))));
  const modelFor = (kind) => model(kind === 'frase' ? 'speech' : kind === 'base' ? 'music' : 'effects');
  const spoken = (text, tone) => `${TONES.find(([id]) => id === tone)?.[2] ?? ''}${text.trim()}`.slice(0, 300);

  /** Precio en dólares, o null si Venice no lo dice. */
  async function price({ kind, text = '', seconds: asked, song, tone }) {
    const m = await modelFor(kind);
    return venice.quote(kind === 'frase' ? { model: m.id, character_count: Math.max(1, spoken(text, tone).length) } : { model: m.id, duration_seconds: seconds(kind, asked, song, m) });
  }

  /** Encarga el sonido (aquí se cobra) y dice qué será cuando llegue: { job, loop } o { job, sound }. */
  async function order({ kind, text, row, seconds: asked, voice, tone, song }) {
    const m = await modelFor(kind);
    if (kind === 'frase') {
      const job = await venice.queue({ model: m.id, prompt: spoken(text, tone), voice: voice ?? VOICES[0][0] });
      return { job, sound: { name: tidy(text), icon: 'speaking-head', color: 'p', source: 'ia' } };
    }
    const idea = await plan(kind, text), length = seconds(kind, kind === 'sample' ? asked ?? idea.seconds : asked, song, m);
    if (kind === 'sample') {
      const job = await venice.queue({ model: m.id, prompt: idea.prompt.slice(0, m.prompt_character_limit ?? LIMIT), duration_seconds: length });
      return { job, sound: { name: idea.name, icon: idea.icon, source: 'ia' } };
    }
    if (kind === 'base') {
      const end = `, instrumental, ${song.bpm} BPM, key of ${keyName(song)}, no vocals`, job = await venice.queue({ model: m.id, prompt: idea.prompt.slice(0, Math.min(512, m.prompt_character_limit ?? 512) - end.length) + end, duration_seconds: length });
      return { job, loop: { kind: 'audio', row: 'acordes', name: idea.name, bars: Math.max(1, Math.floor(length * song.bpm / 240)), from: 0, seconds: length, root: rootOf(song), long: true, gain: 6, source: 'ia', prompt: text } };
    }
    const place = ROWS.includes(row) ? row : ROWS.includes(idea.row) ? idea.row : 'melodia';
    const job = await venice.queue({ model: m.id, prompt: loopPrompt({ prompt: idea.prompt, row: place }, song), duration_seconds: length, ...(m.supports_loop !== false && { loop: true }) });
    return { job, loop: { kind: 'audio', row: place, name: idea.name, bars: BARS, from: 0, seconds: length, root: TONELESS.includes(place) ? null : rootOf(song), source: 'ia', prompt: text } };
  }

  return { price, order };
}
