// La voz grabada: se limpia, se ajusta al tema y se le pone el efecto elegido. La toma original no se toca nunca.
import { scaleAt, voicings } from './theory.js';
import { barFrames, effects, finish } from './render.js';
import { fit } from './stretch.js';
import { filterLoop, loudness, peakOf, gainLoop, dbToGain, driveLoop, crushLoop, random } from './dsp.js';

export const VOICE_EFFECTS = [
  { id: 'normal', name: 'Normal' }, { id: 'afinada', name: 'Afinada' }, { id: 'robot', name: 'Robot' }, { id: 'grave', name: 'Grave' },
  { id: 'aguda', name: 'Aguda' }, { id: 'coro', name: 'Coro' }, { id: 'eco', name: 'Eco' }, { id: 'radio', name: 'Radio' },
];
const SILENCE = -56; // LUFS: por debajo no hay voz, solo ruido de la habitación
const TAU = 2 * Math.PI, hz = (midi) => 440 * 2 ** ((midi - 69) / 12), midiOf = (f) => 69 + 12 * Math.log2(f / 440);

/** Tono de la voz cada 10 ms (YIN). 0 donde no hay nota: consonantes, respiraciones, silencios. */
export function trackPitch(x, sr) {
  const step = Math.max(1, Math.floor(sr / 15000)), rate = sr / step, n = Math.floor(x.length / step), y = new Float32Array(n), hop = 0.01;
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < step; k++) s += x[i * step + k]; y[i] = s / step; }
  let top = 0; for (const v of y) top = Math.max(top, Math.abs(v));
  const max = Math.floor(rate / 65), min = Math.floor(rate / 800), window = Math.floor(rate * 0.024), count = Math.max(1, Math.floor(x.length / sr / hop)), at = new Float32Array(count), faint = new Uint8Array(count), d = new Float32Array(max + 2);
  for (let f = 0; f < count; f++) {
    const start = Math.round(f * hop * rate) - ((window + max) >> 1); let energy = 0;
    if (start < 0 || start + window + max + 1 >= n) continue;
    for (let i = 0; i < window; i++) energy += y[start + i] ** 2;
    if (Math.sqrt(energy / window) < top * 0.015) continue;
    let sum = 0, found = 0, least = min; d[0] = 1;
    for (let lag = 1; lag <= max + 1; lag++) { let s = 0; for (let i = 0; i < window; i++) { const v = y[start + i] - y[start + i + lag]; s += v * v; } sum += s; d[lag] = sum > 0 ? s * lag / sum : 1; }
    for (let lag = min; lag <= max; lag++) if (d[lag] < 0.16) { while (lag < max && d[lag + 1] < d[lag]) lag++; found = lag; break; }
    if (!found) { for (let lag = min; lag <= max; lag++) if (d[lag] < d[least]) least = lag; if (d[least] > 0.42) continue; found = min; while (d[found] > d[least] + 0.07 || d[found + 1] < d[found]) found++; faint[f] = 1; } // la primera vibración, no la segunda
    const a = d[found - 1], b = d[found], c = d[found + 1], bend = a - 2 * b + c; at[f] = rate / (found + (bend > 0 ? 0.5 * (a - c) / bend : 0));
  }
  // Lo dudoso solo vale si continúa una nota segura, por delante o por detrás.
  const follows = (f, g) => { if (faint[f] && at[f] && at[g] && !faint[g] && Math.abs(Math.log2(at[f] / at[g])) < 0.12) faint[f] = 0; };
  for (let f = 1; f < count; f++) follows(f, f - 1);
  for (let f = count - 2; f >= 0; f--) follows(f, f + 1);
  for (let f = 0; f < count; f++) if (faint[f]) at[f] = 0;
  // Se quitan los saltos de una sola medida.
  for (let f = 1; f < count - 1; f++) { const a = at[f - 1], c = at[f + 1]; if (a && c && Math.abs(Math.log2(a / c)) < 0.1 && (!at[f] || Math.abs(Math.log2(at[f] / a)) > 0.3)) at[f] = Math.sqrt(a * c); else if (at[f] && !a && !c) at[f] = 0; }
  return { hop, at };
}

/** Un pulso de la voz por cada vibración de las cuerdas vocales; donde no hay nota, uno cada 8 ms. */
function pulsesOf(x, sr, track) {
  const n = x.length, low = new Float32Array(n), k = 1 - Math.exp(-TAU * 900 / sr); let a = 0, b = 0, up = 0, down = 0;
  for (let i = 0; i < n; i++) { a += k * (x[i] - a); b += k * (a - b); low[i] = b; up = Math.max(up, b); down = Math.max(down, -b); }
  const sign = up >= down ? 1 : -1, marks = [];
  for (let pos = 0; pos < n;) {
    const f = track.at[Math.min(track.at.length - 1, Math.round(pos / sr / track.hop))];
    if (!f) { marks.push({ pos: Math.round(pos), size: 0.008 * sr, voiced: false }); pos += 0.008 * sr; continue; }
    const size = sr / f, last = marks.at(-1); let from = pos, to = pos + size;
    if (last?.voiced) { from = last.pos + 0.8 * size; to = last.pos + 1.2 * size; }
    let best = Math.round(from); for (let i = Math.round(from); i < Math.min(n, to); i++) if (low[i] * sign > low[best] * sign) best = i;
    marks.push({ pos: best, size, voiced: true }); pos = best + 0.8 * size;
  }
  return marks;
}

/** Cambia el tono sin cambiar la duración. `target(segundo, tono)` da el tono deseado; `body` agranda (<1) o achica (>1) la garganta. */
function bend(x, sr, track, marks, target, body = 1) {
  const n = x.length, out = new Float32Array(n), weight = new Float32Array(n);
  for (let t = marks[0].pos, i = 0; t < n;) {
    while (i < marks.length - 1 && Math.abs(marks[i + 1].pos - t) <= Math.abs(marks[i].pos - t)) i++;
    const mark = marks[i], shape = mark.voiced ? body : 1, half = mark.size / shape, centre = Math.round(t);
    for (let k = -Math.floor(half); k <= half; k++) {
      const to = centre + k, from = mark.pos + k * shape, j = Math.floor(from); if (to < 0 || to >= n || j < 0 || j >= n - 1) continue;
      const w = 0.5 + 0.5 * Math.cos(Math.PI * k / half); out[to] += w * (x[j] + (from - j) * (x[j + 1] - x[j])); weight[to] += w;
    }
    t += mark.voiced ? Math.max(20, sr / target(t / sr, sr / mark.size)) : mark.size;
  }
  for (let i = 0; i < n; i++) if (weight[i] > 0.25) out[i] /= weight[i];
  return out;
}

/** La nota de la escala más cercana, sin ir saltando entre dos cuando la voz se queda en medio. */
function snapper(song, bar, sr, { shift = 0, steps = 0, glide = 0.02 } = {}) {
  let held = null, now = null, last = 0;
  return (second, freq) => {
    const scale = scaleAt(song.key, song.mood, Math.floor(second * sr / bar)), sung = midiOf(freq) + shift, inScale = (m) => scale.includes(((m % 12) + 12) % 12);
    let near = Math.round(sung); for (let d = 0; d < 4; d++) { const a = Math.round(sung) - d, b = Math.round(sung) + d, okA = inScale(a), okB = inScale(b); if (okA && okB) { near = Math.abs(a - sung) <= Math.abs(b - sung) ? a : b; break; } if (okA || okB) { near = okA ? a : b; break; } }
    if (held === null || !inScale(held) || Math.abs(sung - near) + 0.2 < Math.abs(sung - held)) held = near;
    let note = held; for (let left = Math.abs(steps); left > 0;) { note += Math.sign(steps); if (inScale(note)) left--; }
    if (now === null || second - last > 0.12) now = note; else now += (note - now) * (1 - Math.exp(-(second - last) / glide));
    last = second; return hz(now);
  };
}

/** Quita el retumbe y el ruido entre frases, y acerca lo flojo a lo fuerte. */
function clean(x, sr) {
  const y = [x.slice()]; filterLoop(y, 'highpass', 90, 0.7, sr); gainLoop(y, dbToGain(-18 - loudness(y, sr)));
  const v = y[0], floor = peakOf(y) * 0.02, rise = 1 - Math.exp(-1 / (0.002 * sr)), fall = 1 - Math.exp(-1 / (0.09 * sr)), grab = 1 - Math.exp(-1 / (0.006 * sr)), free = 1 - Math.exp(-1 / (0.14 * sr)); let env = 0, held = 0, gate = 0;
  for (let i = 0; i < v.length; i++) {
    const a = Math.abs(v[i]); env += (a > env ? rise : fall) * (a - env); const open = Math.min(1, (env / floor) ** 1.6); gate += (open > gate ? 0.004 : 0.0006) * (open - gate);
    held += (a > held ? grab : free) * (a - held); v[i] *= gate * (held > 0.1 ? (held / 0.1) ** -0.62 : 1);
  }
  // Un poco de brillo para que se entienda por encima de la música.
  const air = [v.slice()]; filterLoop(air, 'highpass', 3800, 0.7, sr); for (let i = 0; i < v.length; i++) v[i] += 0.4 * air[0][i];
  gainLoop(y, dbToGain(-18 - loudness(y, sr))); return y[0];
}

const delayed = (x, frames) => { const n = x.length, d = Math.round(frames), y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[(i - d + n) % n]; return y; };
const blend = (n, ...parts) => { const out = [new Float32Array(n), new Float32Array(n)]; for (const [x, gain, pan = 0] of parts) { const l = gain * Math.min(1, 1 - pan), r = gain * Math.min(1, 1 + pan); for (let i = 0; i < n; i++) { out[0][i] += x[i] * l; out[1][i] += x[i] * r; } } return out; };

/** Vocoder: la voz da la forma y los acordes del tema ponen el sonido. */
function vocoder(x, sr, song, bar) {
  const n = x.length, wheel = voicings(song.key, song.mood, { color: 0, voices: 4, center: 55 }), carrier = new Float32Array(n), rnd = random(5), phases = new Float64Array(8);
  for (let i = 0; i < n; i++) { const notes = wheel[Math.floor(i / bar) % 4]; let s = 0; notes.forEach((m, k) => { for (const [j, f] of [[k, hz(m)], [k + 4, hz(m) * 1.006]]) { phases[j] += f / sr; phases[j] -= Math.floor(phases[j]); s += (phases[j] * 2 - 1) * 0.12; } }); carrier[i] = s + (rnd() - 0.5) * 0.14; }
  const out = new Float32Array(n), BANDS = 20, smooth = 1 - Math.exp(-1 / (0.007 * sr));
  for (let b = 0; b < BANDS; b++) {
    const f = 120 * (7600 / 120) ** (b / (BANDS - 1)), voice = [x.slice()], tone = [carrier.slice()];
    for (const set of [voice, tone]) for (let k = 0; k < 2; k++) filterLoop(set, 'bandpass', f, 4.2, sr);
    let env = 0; const v = voice[0], t = tone[0], lift = 1 + 1.6 * b / BANDS; for (let i = 0; i < n; i++) { env += smooth * (Math.abs(v[i]) - env); out[i] += t[i] * env * lift; }
  }
  const level = peakOf([out]) || 1; for (let i = 0; i < n; i++) out[i] *= 0.5 / level;
  return out;
}

const EFFECTS = {
  normal: ({ x, n }) => ({ out: blend(n, [x, 1]), room: 0.12 }),
  afinada: ({ x, n, sr, bar, song, track, marks }) => ({ out: blend(n, [bend(x, sr, track, marks, snapper(song, bar, sr, { glide: 0.012 })), 1]), room: 0.18, echo: { steps: 3, feedback: 0.25, mix: 0.12 } }),
  robot: ({ x, n, sr, bar, song }) => { const y = vocoder(x, sr, song, bar); return { out: blend(n, [y, 1], [delayed(y, 0.011 * sr), 0.5, -0.8], [delayed(y, 0.017 * sr), 0.5, 0.8]), room: 0.15 }; },
  grave: ({ x, n, sr, bar, song, track, marks }) => ({ out: blend(n, [bend(x, sr, track, marks, snapper(song, bar, sr, { shift: -5, glide: 0.05 }), 0.85), 1]), room: 0.15 }),
  aguda: ({ x, n, sr, bar, song, track, marks }) => ({ out: blend(n, [bend(x, sr, track, marks, snapper(song, bar, sr, { shift: 7, glide: 0.03 }), 1.2), 1]), room: 0.18, echo: { steps: 3, feedback: 0.3, mix: 0.18 } }),
  coro: ({ x, n, sr, bar, song, track, marks }) => {
    const voice = (options, body) => bend(x, sr, track, marks, snapper(song, bar, sr, options), body), wide = (cents) => bend(x, sr, track, marks, (_, f) => f * 2 ** (cents / 1200), 1);
    return { out: blend(n, [x, 0.9], [delayed(wide(11), 0.019 * sr), 0.5, -0.8], [delayed(wide(-12), 0.027 * sr), 0.5, 0.8], [delayed(voice({ steps: 2, glide: 0.03 }, 1.04), 0.012 * sr), 0.45, -0.5], [delayed(voice({ steps: -3, glide: 0.03 }, 0.96), 0.016 * sr), 0.45, 0.5]), room: 0.3 };
  },
  eco: ({ x, n }) => ({ out: blend(n, [x, 1]), room: 0.2, echo: { steps: 3, feedback: 0.5, mix: 0.45, tone: 2600 } }),
  radio: ({ x, n, sr }) => { const y = [x.slice()]; filterLoop(y, 'highpass', 520, 0.9, sr); filterLoop(y, 'highpass', 420, 0.7, sr); filterLoop(y, 'lowpass', 2900, 0.9, sr); gainLoop(y, 0.6 / (peakOf(y) || 1)); driveLoop(y, 3); crushLoop(y, sr, { rate: 11000, bits: 9 }); filterLoop(y, 'lowpass', 3400, 0.7, sr); return { out: blend(n, [y[0], 1]), room: 0.06 }; },
};

/** Todos los compases del mismo tamaño que el tema, y en su tono. */
function adapt(dry, sr, recorded, song, bar, exact) {
  const bars = exact ?? Math.max(1, Math.round(dry.length / barFrames(recorded.bpm, sr))), up = ((song.key - recorded.key) % 12 + 12) % 12;
  return { bars, semitones: up > 6 ? up - 12 : up, x: fit([dry], sr, { frames: bars * bar })[0] };
}

/** La toma seca convertida en loop: { channels, bars, sr }. */
export function sing(dry, sr, loop, song) {
  const bar = barFrames(song.bpm, sr), { x: fitted, bars, semitones } = adapt(dry, sr, { bpm: song.bpm, key: song.key, ...loop.recorded }, song, bar, loop.bars), n = fitted.length;
  if (loudness([fitted], sr) < SILENCE) return { channels: [fitted, fitted.slice()], bars, sr };
  let x = clean(fitted, sr), track, marks; const needs = semitones || !['normal', 'eco', 'radio', 'robot'].includes(loop.effect);
  if (needs) { track = trackPitch(x, sr); marks = pulsesOf(x, sr, track); }
  if (semitones) { x = bend(x, sr, track, marks, (_, f) => f * 2 ** (semitones / 12), 2 ** (semitones / 48)); track = trackPitch(x, sr); marks = pulsesOf(x, sr, track); }
  const { out, room, echo } = (EFFECTS[loop.effect] ?? EFFECTS.normal)({ x, n, sr, bar, song, track, marks });
  effects(out, { echo, room }, song, sr, bar);
  return finish(out, { ...loop, row: 'voz', fx: undefined }, song, sr, bar);
}
