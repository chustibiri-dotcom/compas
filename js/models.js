// Qué modelos de Venice sirven para cada cosa, qué admite cada uno y cuánto cuesta.
// Todo sale de la lista que Venice ofrece en ese momento: aquí solo se dice cuál va delante y para qué viene bien.

export const BARS = 4; // compases de un loop
const TAIL = 5; // segundos que se piden de más a quien termina el loop apagándolo
const SONG = 60, LONGEST = 180; // segundos: lo mínimo para servir de base y lo más que se pide

/** Lo que se sabe de cada familia, en el orden en que se enseñan. El primero que haya es el recomendado. */
const KNOWN = [
  [/^elevenlabs-sound-effects/, { loop: 'Hace el loop ya cerrado', sample: 'Efectos, golpes y ambientes de todo tipo' }],
  [/^ace-step/, { base: 'Barato; tarda de 3 a 5 minutos' }],
  [/^lyria/, { base: 'De Google. Llega pronto y decide él la duración' }],
  [/^sonilo.*music/, { loop: 'Música con licencia de uso comercial', base: 'Música con licencia de uso comercial' }],
  [/^sonilo.*effects/, { sample: 'Efectos con licencia de uso comercial' }],
  [/^mmaudio/, { sample: 'Sencillo y barato' }],
  [/^minimax-music/, { base: 'Un tema entero; decide él la duración' }],
  [/^stable-audio/, { loop: 'Ambientes, texturas y música corta', sample: 'Ambientes y texturas; mínimo 5 segundos', base: 'Ambientes, texturas y música' }],
  [/^elevenlabs-music/, { loop: 'Música muy cuidada, pero cara', base: 'Música muy cuidada, pero cara' }],
  [/^elevenlabs-tts-v[\d-]+-turbo/, { frase: 'Grita, susurra y se ríe' }],
  [/^elevenlabs-tts-v/, { frase: 'Como Turbo, con más calidad' }],
  [/minimax-speech/, { frase: 'Voces con mucho carácter' }],
  [/gradium/, { frase: 'Valentina y Sergio son las voces en español' }],
  [/-xai-/, { frase: 'Muchas voces, de tono tranquilo' }],
  [/^elevenlabs-tts-multilingual/, { frase: 'Lectura tranquila, en 29 idiomas' }],
  [/inworld/, { frase: 'Habla español con acento inglés' }],
  [/orpheus/, { frase: 'Solo para frases en inglés, y tarda más' }],
];
const OLDER = 'Versión anterior';

/** Los de siempre, por si la lista de Venice no llega. */
const USUAL = {
  effects: { id: 'elevenlabs-sound-effects-v2', name: 'ElevenLabs Sound Effects', supports_loop: true, min_duration: 1, max_duration: 22, prompt_character_limit: 450 },
  frase: { id: 'elevenlabs-tts-v4-turbo', name: 'ElevenLabs TTS v4 Turbo', prompt_character_limit: 5000, voices: ['Laura', 'Sarah', 'Charlotte', 'Lily', 'Roger', 'Liam', 'Will', 'Brian'] },
  base: { id: 'ace-step-15', name: 'ACE-Step 1.5', duration_options: [60, 90, 120, 150, 180, 210], min_duration: 60, max_duration: 210, prompt_character_limit: 512 },
};

const about = (m, what) => what.test(`${m.id} ${m.name ?? ''} ${m.description ?? ''}`), speaks = (m) => Boolean(m.pricing?.per_thousand_characters), plays = (m) => !speaks(m) && about(m, /\bmusic|\bsong/i);
/** Si se le puede decir cuánto tiene que durar. */
const timed = (m) => Boolean(m.duration_options?.length || m.max_duration);
const SERVES = {
  loop: (m) => Boolean(m.supports_loop) || (plays(m) && timed(m) && m.min_duration <= 10 && m.max_duration >= 25),
  sample: (m) => !speaks(m) && timed(m) && about(m, /sound.?effects/i),
  frase: speaks,
  base: (m) => plays(m) && (!timed(m) || m.max_duration >= SONG),
};
/** «elevenlabs-music-v2-5» y «elevenlabs-music» son el mismo modelo en dos versiones. La nueva es la última en llegar; si llegaron a la vez, la de número más alto. */
const VERSION = /-v?\d+(-\d+)*(?=-|$)/, family = (id) => id.replace(VERSION, '');
const age = (a, b) => b.created - a.created || (VERSION.exec(b.id)?.[0] ?? '').localeCompare(VERSION.exec(a.id)?.[0] ?? '', 'en', { numeric: true });

/** Los que sirven para algo, cada uno con su nota: primero el recomendado y al final las versiones viejas. */
export function modelsFor(kind, list) {
  const useful = list.filter((m) => !m.lyrics_required && SERVES[kind](m)), old = (m) => useful.some((n) => family(n.id) === family(m.id) && age(n, m) < 0);
  const found = useful.map((m) => { const at = KNOWN.findIndex(([id, notes]) => id.test(m.id) && notes[kind]); return { ...m, old: old(m), rank: at < 0 ? KNOWN.length : at, note: old(m) ? OLDER : KNOWN[at]?.[1][kind] ?? '' }; });
  return found.sort((a, b) => a.old - b.old || a.rank - b.rank || age(a, b)).map(({ old: _, rank, ...m }, i) => ({ ...m, best: i === 0 }));
}

/** El elegido, si Venice lo sigue ofreciendo; si no, el recomendado. */
export function chooseModel(kind, list, id) {
  const all = list ? modelsFor(kind, list) : [];
  return all.find((m) => m.id === id) ?? all[0] ?? { ...USUAL[kind] ?? USUAL.effects, note: '', best: true };
}

/** Venice solo acepta segundos enteros: se busca el tempo entero que hace que cuatro compases los llenen justos. Luego se estira lo que falte. */
export function loopSize(bpm) { const seconds = Math.min(22, Math.max(1, Math.round(BARS * 240 / bpm))); return { seconds, bars: BARS, bpm: Math.round(BARS * 240 / seconds) }; }

/** Segundos que se le piden, o null si no se le puede decir. */
export function secondsFor(kind, m, { asked, bpm }) {
  if (kind === 'frase' || !timed(m)) return null;
  const allowed = (s) => (m.duration_options?.length ? m.duration_options.map(Number).filter((o) => o <= LONGEST).reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a)) : Math.min(m.max_duration, Math.max(m.min_duration ?? 1, s)));
  if (kind === 'loop') return allowed(m.supports_loop ? loopSize(bpm).seconds : Math.ceil(BARS * 240 / bpm) + TAIL);
  return allowed(kind === 'base' ? asked ?? SONG : Math.min(8, Math.max(1, Math.round(asked ?? 3))));
}

/** Dólares, redondeados al céntimo de arriba como hace Venice, o null si no se sabe. */
export function estimate({ pricing: p }, { seconds, characters }) {
  const tier = Object.values(p?.durations ?? {}).find((d) => seconds >= d.min_seconds && seconds <= d.max_seconds);
  const dollars = p?.generation?.usd ?? tier?.usd ?? (characters ? p?.per_thousand_characters?.usd * characters / 1000 : p?.per_second?.usd * seconds);
  return dollars > 0 ? Math.max(1, Math.ceil(dollars * 100 - 1e-6)) / 100 : null;
}

const FIRST = [[/^elevenlabs/, USUAL.frase.voices], [/gradium/, ['Valentina', 'Sergio']]];
const IN_SPANISH = { WiseWoman: 'Mujer sabia', FriendlyPerson: 'Amable', InspirationalGirl: 'Chica inspirada', CalmWoman: 'Mujer tranquila', LivelyGirl: 'Chica animada', LovelyGirl: 'Chica encantadora', SweetGirl: 'Chica dulce', ExuberantGirl: 'Chica eufórica', DeepVoiceMan: 'Hombre de voz grave', CasualGuy: 'Chico informal', PatientMan: 'Hombre paciente', YoungKnight: 'Joven caballero', DeterminedMan: 'Hombre decidido', ImposingManner: 'Imponente', ElegantMan: 'Hombre elegante' };
/** Sus voces: [id, nombre], con las que mejor hablan español delante. */
export function voicesOf(m) {
  const first = FIRST.find(([id]) => id.test(m.id))?.[1] ?? [], voices = m.voices ?? [];
  return [...first.filter((v) => voices.includes(v)), ...voices.filter((v) => !first.includes(v))].map((id) => [id, IN_SPANISH[id] ?? id.charAt(0).toUpperCase() + id.slice(1)]);
}
/** Si entiende las etiquetas de gritar, susurrar o reírse; los demás las leerían en voz alta. */
export const toned = (m) => /^elevenlabs-tts-v[3-9]/.test(m.id);

const ENGLISH = new Set("the you your we us they let's lets go going hands up down everybody everyone party are is this that with come on make some noise yeah love night drop beat one two three ready put get got it my i i'm and to of for all more time dance music back feel right now what who here have want need can".split(' '));
/** El idioma de una frase para los modelos que lo piden («es» o «en»), o null si no hace falta. Sin él, una frase corta sale con acento inglés. */
export function languageFor(m, text) {
  if (!m.supports_language_code) return null;
  const words = text.toLowerCase().match(/[\p{L}'’]+/gu)?.map((w) => w.replace('’', "'")) ?? [];
  return !/[áéíóúüñ¡¿]/i.test(text) && words.filter((w) => ENGLISH.has(w)).length * 2 > words.length ? 'en' : 'es';
}
