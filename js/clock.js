// El reloj del tema. Un compás son siempre muestras enteras, así que los loops no se separan nunca por mucho que suenen.
import { barFrames } from './render.js';
import { STEPS } from './patterns.js';

const TINY = 1e-7;

/** `at`: el momento (reloj de audio) en el que empieza el compás número `bar`. */
export function createClock({ sr, bpm, at, bar: first = 0 }) {
  const frames = barFrames(bpm, sr), length = frames / sr;
  const bars = (t) => (t - at) / length + first;
  return {
    bpm, frames, length,
    timeOf: (bar) => at + (bar - first) * length,
    /** Compás, tiempo (0–3), casilla (0–15) y trozo de compás recorrido (0–1). */
    position(t) { const b = bars(t) + TINY, bar = Math.floor(b), part = Math.max(0, b - bar - TINY); return { bar, beat: Math.floor((part + TINY) * 4), step: Math.floor((part + TINY) * STEPS), part }; },
    /** Primer compás al que se llega a tiempo. `every`: solo compases múltiplos de ese número. */
    nextBar: (t, margin = 0, every = 1) => Math.ceil((bars(t + margin) - TINY) / every) * every + 0, // + 0: nunca «−0»
    /** Momento de la próxima casilla (semicorchea). */
    nextStep: (t, margin = 0) => at + (Math.ceil(bars(t + margin) * STEPS - TINY) / STEPS - first) * length,
    /** Por dónde va, en segundos, un loop de `size` compases si se cuenta desde el principio del tema. */
    offsetAt(t, size) { const total = size * frames, now = Math.round((t - at) * sr) + first * frames; return (((now % total) + total) % total) / sr; },
    retime: (next, bar) => createClock({ sr, bpm: next, at: at + (bar - first) * length, bar }),
  };
}
