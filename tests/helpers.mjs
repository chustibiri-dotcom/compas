// Medidas de sonido para las pruebas.
export const SR = 48000;
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const sine = (freq, seconds, sr = SR, gain = 0.5) => Float32Array.from({ length: Math.round(seconds * sr) }, (_, i) => gain * Math.sin(2 * Math.PI * freq * i / sr));
export const rms = (x, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, to - from)); };
export const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** Fuerza de una frecuencia en un trozo (Goertzel, con ventana). */
export function strength(x, freq, sr = SR, from = 0, to = x.length) {
  const n = to - from; let re = 0, im = 0;
  for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * freq * i / sr; re += w * x[from + i] * Math.cos(a); im += w * x[from + i] * Math.sin(a); }
  return 2 * Math.hypot(re, im) / n * 2;
}
/** Frecuencia fundamental por autocorrelación, para sonidos de una sola nota. */
export function pitch(x, sr = SR, low = 25, high = 1600) {
  const n = Math.min(x.length, 8192), max = Math.min(n >> 1, Math.floor(sr / low)), min = Math.floor(sr / high), r = new Float64Array(max + 2);
  for (let lag = 0; lag <= max + 1; lag++) { let s = 0, a = 0, b = 0; for (let i = 0; i + lag < n; i++) { s += x[i] * x[i + lag]; a += x[i] ** 2; b += x[i + lag] ** 2; } r[lag] = s / Math.sqrt(a * b || 1); }
  let top = 0; for (let lag = min; lag <= max; lag++) if (r[lag] > top && r[lag] > r[lag - 1] && r[lag] >= r[lag + 1]) top = r[lag];
  for (let lag = min; lag <= max; lag++) if (r[lag] > top * 0.95 && r[lag] > r[lag - 1] && r[lag] >= r[lag + 1]) { const d = 0.5 * (r[lag - 1] - r[lag + 1]) / (r[lag - 1] - 2 * r[lag] + r[lag + 1]); return sr / (lag + d); }
  return 0;
}
export const cents = (a, b) => 1200 * Math.log2(a / b);
/** Un surtido de sonidos inventados: golpes que son un clic y notas que son un tono puro. */
export function toyBank({ hit = 200, ring = 0 } = {}) {
  const click = Float32Array.from({ length: hit }, (_, i) => (i === 0 ? 1 : ring));
  return {
    kit: () => ({ sr: SR, pieces: new Proxy({}, { get: () => click, has: () => true }) }),
    notes: () => ({ sr: SR, notes: [36, 48, 60, 72, 84].map((n) => [n, sine(hz(n), 3)]) }),
    sample: () => ({ sr: SR, channels: [click] }),
  };
}
