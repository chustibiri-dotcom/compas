// De la descripción de un loop a su sonido, sea cual sea su clase. Lo usan igual el ayudante en segundo plano y la propia página.
import { renderLoop, barFrames, finish, TONAL } from './render.js';
import { fit } from './stretch.js';
import { sing } from './voice.js';
import { tuneShift, rootOf } from './songs.js';
import { nudge } from './take.js';

/** `audio.get(id)` devuelve { channels, sr } de las grabaciones y archivos ya abiertos. */
export function cook(loop, song, { bank, audio, sr }) {
  if (loop.kind !== 'audio' && loop.kind !== 'voice') return renderLoop(loop, song, bank, sr);
  const source = audio.get(loop.audio);
  if (!source) throw new Error(`Falta el audio de «${loop.name ?? loop.id}».`);
  if (loop.kind === 'voice') {
    // La diferencia de tono se mide por el menor de cada uno, para que pasar de menor a mayor no mueva la voz.
    const recorded = { bpm: song.bpm, root: rootOf(song), ...loop.recorded };
    return sing(nudge(source.channels[0], (loop.late ?? 0) / 1000 * source.sr), source.sr, { ...loop, recorded: { bpm: recorded.bpm, key: song.key - tuneShift(recorded.root, song) } }, song);
  }
  const bars = loop.bars ?? 1, bar = barFrames(song.bpm, sr), size = Math.max(1, Math.round((loop.seconds ?? source.channels[0].length / source.sr) * source.sr)), from = Math.round((loop.from ?? 0) * source.sr);
  const cut = source.channels.slice(0, 2).map((x) => { const y = new Float32Array(size); y.set(x.subarray(from, from + size)); soften(y, source.sr); return y; });
  const channels = fit(cut, source.sr, { frames: bars * bar, semitones: tuneShift(loop.root, song) + (loop.shift ?? 0) });
  return finish(channels.length === 1 ? [channels[0], channels[0].slice()] : channels, loop, song, sr, bar);
}

/** Dos milésimas en cada punta, para que un corte cualquiera no haga clic. */
function soften(x, sr) { const n = Math.min(Math.round(0.002 * sr), x.length >> 2); for (let i = 0; i < n; i++) { x[i] *= i / n; x[x.length - 1 - i] *= i / n; } }

const SILENT = new Set(['name', 'style', 'source', 'credit', 'prompt', 'made']);
/** Dos loops con la misma clave suenan igual: sirve para no preparar dos veces lo mismo. */
export function cookKey(loop, song) {
  const own = Object.fromEntries(Object.entries(loop).filter(([k]) => !SILENT.has(k)).sort(([a], [b]) => (a < b ? -1 : 1)));
  const tuned = loop.kind === 'audio' ? tuneShift(loop.root, song) : loop.kind === 'voice' || TONAL.includes(loop.kind) ? [song.key, song.mood] : 0;
  return JSON.stringify([own, song.bpm, loop.swing ?? song.swing, tuned]);
}
