// Convierte cualquier sonido (de un banco, de un archivo o creado con IA) en un loop que encaja o en un sample listo para tocar.
import { encodeWav, findBounds, normalGain, loudness } from './pcm.js';
import { readTitle, guessLoop, guessKey, guessGrid, guessPulse } from './analyze.js';
import { barFrames } from './render.js';
import { rootOf } from './songs.js';

const LONGEST = 600, SONG = 40; // segundos: lo más que se admite, y a partir de cuándo es una canción y no un loop
const TONELESS = ['bateria', 'percusion'], SIZES = [1, 2, 4, 8], PHRASE = [2, 4, 8, 16]; // compases

const closest = (x, list) => list.reduce((a, b) => (Math.abs(Math.log(b / x)) < Math.abs(Math.log(a / x)) ? b : a));

/**
 * Averigua cuántos compases dura un sonido, desde dónde y en qué tono está.
 * `hint`: el tono que se había pedido; solo se corrige si el sonido está claramente en otro.
 * `asked`: { bpm, bars } si es música encargada a un tempo. Con `bars` se queda en esos primeros compases, sin el final que se apaga.
 */
export function describeLoop(channels, sr, { title = '', row, song, hint = null, asked }) {
  const total = channels[0].length / sr, said = readTitle(title), mine = 240 / song.bpm, key = (part) => tune(part, sr, { said, row, hint });
  if (asked || total >= SONG) {
    const { bpm, from } = asked ? guessPulse(channels, sr, asked.bpm) : guessGrid(channels, sr, said.bpm ? { bpm: said.bpm } : undefined), { end } = findBounds(channels, sr), bar = 240 / bpm, whole = Math.max(1, Math.floor((end - from) / bar + 0.05));
    if (asked?.bars) {
      const bars = SIZES.filter((n) => n <= Math.min(whole, asked.bars)).at(-1), seconds = bars * bar, part = channels.map((x) => x.subarray(Math.round(from * sr), Math.round((from + seconds) * sr)));
      return { from, seconds, bars, root: key(part) };
    }
    const bars = whole >= 8 ? whole - whole % 4 : whole;
    return { from, seconds: bars * bar, bars, root: key(channels), long: true };
  }
  const found = key(channels);
  const { start, end } = findBounds(channels, sr), from = start > 0.02 ? start : 0, length = end - from;
  if (said.bpm) {
    const bar = 240 / said.bpm, count = (total - from) / bar, bars = count < 1.06 ? 1 : SIZES.filter((n) => n <= count + 0.06).at(-1);
    return { from, seconds: bars * bar, bars, root: found };
  }
  const guess = guessLoop(channels, sr);
  if (length > 1.2 && guess.score >= 0.35 && SIZES.includes(guess.bars)) return { from: 0, seconds: total, bars: guess.bars, root: found };
  const bars = length <= mine ? 1 : closest(length / mine, SIZES);
  return { from, seconds: bars * mine, bars, root: found };
}

/** El tono, siempre como su menor (Do mayor es La menor), o null si no tiene. */
function tune(channels, sr, { said, row, hint }) {
  if (TONELESS.includes(row)) return null;
  if (said.key !== null) return (said.key + (said.minor ? 0 : 9)) % 12;
  const { key, minor, sure } = guessKey(channels, sr, hint);
  return sure > 0.3 ? (key + (minor ? 0 : 9)) % 12 : hint;
}

/** «risa_malvada-final.mp3» → «Risa malvada final» */
export function nameFromFile(file) {
  const name = file.replace(/\.[^.]*$/, '').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Mi sonido';
}

export function createImporter({ library, decode, getSong }) {
  /** Abre un audio y comprueba que sirve. No guarda nada. */
  async function open({ bytes }) {
    let opened;
    try { opened = await decode(bytes.slice(0)); } catch { throw new Error('El dispositivo no puede abrir este archivo de sonido.'); }
    if (opened.channels[0].length / opened.sr > LONGEST) throw new Error('Este sonido dura demasiado: el máximo son 10 minutos.');
    if (loudness(opened.channels, opened.sr) < -65) throw new Error('En este sonido no se oye nada.');
    return opened;
  }

  return {
    open,
    /**
     * Devuelve el loop, con su audio ya guardado. Falta ponerlo en un cuadro.
     * `root`: el tono en el que se pidió. `whole`: compases que dura entero, si ya se sabe. `asked`: lo que se encargó, si hay que cortarlo.
     */
    async toLoop({ bytes, mime = 'audio/mpeg', opened }, { row, title, name, source, credit, prompt, gain, root = null, whole, asked }) {
      const { channels, sr } = opened ?? await open({ bytes }), found = describeLoop(channels, sr, { title, row, song: getSong(), hint: root, asked });
      const place = whole ? { from: 0, seconds: channels[0].length / sr, bars: whole, root: found.root } : found, audio = await library.addAudio({ bytes, mime });
      return { kind: 'audio', row, name: (name ?? 'Loop').slice(0, 24), audio, ...place, source, ...(gain && { gain }), ...(credit && { credit }), ...(prompt && { prompt }) };
    },
    /** Una frase dicha por la IA, como loop de voz: empieza en el primer tiempo y ocupa compases justos. `long`: al tocarla suena siempre desde el principio. */
    async toVoice({ bytes }, loop) {
      const { channels, sr } = await open({ bytes }), song = getSong(), { start, end } = findBounds(channels, sr), said = channels[0].subarray(Math.round(start * sr), Math.round(end * sr)), bar = barFrames(song.bpm, sr);
      const bars = PHRASE.find((n) => n * bar >= said.length) ?? PHRASE.at(-1), x = new Float32Array(bars * bar); x.set(said.subarray(0, x.length));
      return { ...loop, audio: await library.addAudio({ bytes: encodeWav([x], sr), mime: 'audio/wav' }), bars, long: true, recorded: { bpm: song.bpm, root: rootOf(song) } };
    },
    async toSound({ bytes, mime = 'audio/mpeg', opened }, { name, icon, color, source, credit, loop, made }) {
      const { channels, sr } = opened ?? await open({ bytes }), { start, end } = findBounds(channels, sr);
      return library.addSound({ bytes, mime, name, icon, color, source, credit, loop, made, from: start, seconds: end - start, gain: normalGain(channels, sr) });
    },
  };
}
