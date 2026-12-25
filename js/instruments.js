// Los instrumentos muestreados: un archivo por instrumento con todas sus notas seguidas, y un índice que dice dónde está cada una.
import { isSynth } from './sounds.js';

const cut = (data, [from, size]) => data.subarray(from, from + size);

/** `audio`: lo que ya se ha abierto (nombre → muestras). `samples`: los samples del usuario. */
export function bankFrom(index, audio, samples = {}) {
  const made = new Map();
  const once = (id, make) => { if (!made.has(id)) made.set(id, make()); return made.get(id); };
  return {
    notes: (name) => (audio[name] ? once(`n:${name}`, () => ({ sr: index.notas[name].sr, notes: index.notas[name].notas.map(([midi, ...at]) => [midi, cut(audio[name], at)]) })) : { sr: 44100, notes: [] }),
    kit: (name) => (audio[name] ? once(`k:${name}`, () => ({ sr: index.baterias[name].sr, pieces: Object.fromEntries(Object.entries(index.baterias[name].piezas).map(([piece, at]) => [piece, cut(audio[name], at)])) })) : { sr: 44100, pieces: {} }),
    sample: (id) => samples[id],
  };
}

/** Archivos que hay que tener abiertos para tocar un loop. */
export function neededBy(loop) {
  if (loop.kind === 'drums') return [loop.kit];
  if (!loop.sound) return [];
  const files = isSynth(loop.sound) ? [] : [loop.sound];
  if (loop.kind === 'chords' && loop.line?.includes('k')) files.push('chasquido');
  return files;
}
