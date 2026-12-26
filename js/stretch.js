// Cambiar la duración de un sonido sin cambiar su tono, y al revés, para que cualquier loop encaje en el tema.
// Todo trabaja en círculo: después del final viene otra vez el principio.
import { onsetsOf, toMono } from './analyze.js';

const GRAIN = 0.021, SEARCH = 0.012, SHARP = 0.055, LEAD = 0.004;
/** Casi siempre se cae dentro: solo se divide cuando hace falta, que en el iPhone es lo que más cuesta. */
const wrap = (i, n) => (i >= 0 && i < n ? i : ((i % n) + n) % n);

/** Lee `frames` muestras avanzando de `ratio` en `ratio` (curva suave entre muestras). */
export function resample(x, ratio, frames = Math.round(x.length / ratio)) {
  const n = x.length, out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const pos = i * ratio, k = Math.floor(pos), f = pos - k, a = x[wrap(k - 1, n)], b = x[wrap(k, n)], c = x[wrap(k + 1, n)], d = x[wrap(k + 2, n)];
    out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }
  return out;
}

/**
 * Qué instante del original toca en cada instante del resultado. Alrededor de cada golpe se va a velocidad normal
 * para que no se emborrone; la diferencia se reparte en lo que hay entre golpes.
 */
function timeMap(onsets, size, frames, sr) {
  const factor = frames / size, points = [[0, 0]];
  onsets.forEach((at, i) => {
    const next = onsets[i + 1] ?? size, start = Math.max(0, at - LEAD * sr), room = (next - at) * Math.min(1, factor), keep = Math.min(SHARP * sr, room * 0.6);
    const outAt = Math.max(points.at(-1)[0] + 1, at * factor - (at - start));
    if (start > points.at(-1)[1] || !start) points.push([outAt, start]);
    if (at + keep > start) points.push([outAt + (at + keep - start), at + keep]);
  });
  points.push([frames, size]);
  let k = 0;
  return (out) => { while (k < points.length - 2 && points[k + 1][0] <= out) k++; const [a, p] = points[k], [b, q] = points[k + 1]; return b > a ? p + (out - a) * (q - p) / (b - a) : p; };
}

// Las dos cuentas que más se repiten van en funciones aparte y cortas: el motor del iPhone solo acelera del todo las que son así.
/** Cuánto se parecen los trozos de `x` que empiezan en `a` y en `b`, mirando una muestra de cada `jump`. */
function likeness(x, a, b, length, jump) {
  const n = x.length; let s = 0, e = 1e-9;
  if (a >= 0 && b >= 0 && a + length <= n && b + length <= n) for (let k = 0; k < length; k += jump) { const p = x[a + k], q = x[b + k]; s += p * q; e += q * q; }
  else for (let k = 0; k < length; k += jump) { const p = x[wrap(a + k, n)], q = x[wrap(b + k, n)]; s += p * q; e += q * q; }
  return s / Math.sqrt(e);
}
/** Suma en `y` un trozo de `x`, que entra y sale poco a poco. */
function lay(y, at, x, centre, rise, fall) {
  const frames = y.length, size = x.length;
  for (let k = 1 - rise.length; k < 0; k++) y[wrap(at + k, frames)] += x[wrap(centre + k, size)] * rise[-k];
  for (let k = 0; k < fall.length - 1; k++) y[wrap(at + k, frames)] += x[wrap(centre + k, size)] * fall[k];
}

export function stretch(channels, sr, frames) {
  const size = channels[0].length;
  if (size === frames) return channels.map((x) => x.slice());
  const mono = toMono(channels), step = 4, small = new Float32Array(Math.floor(size / step));
  for (let i = 0; i < small.length; i++) small[i] = (mono[i * step] + mono[i * step + 1] + mono[i * step + 2] + mono[i * step + 3]) / 4;
  const count = Math.max(2, Math.round(frames / (GRAIN * sr))), edge = (m) => Math.round(m * frames / count), ideal = timeMap(onsetsOf(channels, sr), size, frames, sr);
  const out = channels.map(() => new Float32Array(frames)), reach = Math.round(SEARCH * sr / step), fades = new Map();
  const fade = (n) => { if (!fades.has(n)) fades.set(n, Float64Array.from({ length: n + 1 }, (_, k) => 0.5 + 0.5 * Math.cos(Math.PI * k / n))); return fades.get(n); };
  let from = 0;
  for (let m = 0; m < count; m++) {
    const at = edge(m), before = m ? at - edge(m - 1) : frames - edge(count - 1), after = edge(m + 1) - at;
    let centre = 0;
    if (m) {
      const natural = from + before, wanted = ideal(at);
      if (Math.abs(natural - wanted) < 2) centre = natural; // aquí no hay nada que estirar: se sigue leyendo
      else {
        const base = Math.round(wanted / step), goal = Math.round((natural - before) / step), length = Math.round(before / step); let best = -Infinity, pick = 0;
        for (let d = -reach; d <= reach; d++) { const score = likeness(small, goal, base + d - length, length, 2) * (1 - 0.15 * Math.abs(d) / reach); if (score > best) { best = score; pick = d; } }
        let fine = -Infinity; const rough = (base + pick) * step, begin = Math.round(natural - before);
        for (let d = -step; d <= step; d++) { const score = likeness(mono, begin, rough + d - before, before, 3); if (score > fine) { fine = score; centre = rough + d; } }
      }
    }
    from = centre = Math.round(centre);
    for (const [c, x] of channels.entries()) lay(out[c], at, x, centre, fade(before), fade(after));
  }
  return out;
}

/** Deja un sonido con la duración y el tono que hacen falta. */
export function fit(channels, sr, { frames, semitones = 0 }) {
  const ratio = 2 ** (semitones / 12), wanted = Math.round(frames * ratio), size = channels[0].length;
  const long = Math.abs(wanted / size - 1) < 0.0004 ? channels : stretch(channels, sr, wanted);
  return long[0].length === frames && Math.abs(ratio - 1) < 1e-6 ? long.map((x) => x.slice()) : long.map((x) => resample(x, x.length / frames, frames));
}
