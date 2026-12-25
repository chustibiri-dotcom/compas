// Herramientas de audio. Los efectos trabajan sobre un loop en estéreo y dan la vuelta: el final alimenta al principio.
const TAU = 2 * Math.PI;
export const dbToGain = (db) => 10 ** (db / 20);

/** Números al azar que siempre salen iguales con la misma semilla. */
export function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const seedOf = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };

function biquad(kind, freq, q, sr) {
  const w = TAU * Math.min(freq, sr * 0.48) / sr, cos = Math.cos(w), alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  const b = kind === 'lowpass' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : kind === 'highpass' ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2] : [alpha, 0, -alpha];
  return [b[0] / a0, b[1] / a0, b[2] / a0, -2 * cos / a0, (1 - alpha) / a0];
}

/** Pasa un filtro empezando un poco antes del principio (por el final del loop) para que no haya costura. */
function runBiquad(x, [b0, b1, b2, a1, a2], warm) {
  const n = x.length, y = new Float32Array(n);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = -Math.min(warm, n); i < n; i++) {
    const v = x[i < 0 ? i + n : i], out = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = out;
    if (i >= 0) y[i] = out;
  }
  x.set(y);
}

export function filterLoop(channels, kind, freq, q, sr) {
  const c = biquad(kind, freq, q, sr);
  for (const x of channels) runBiquad(x, c, Math.round(sr * 0.25));
}

function kWeights(sr) {
  const shelf = (() => { const K = Math.tan(Math.PI * 1681.974450955533 / sr), Q = 0.7071752369554196, V = 10 ** (3.999843853973347 / 20), B = V ** 0.4996667741545416, a = 1 + K / Q + K * K; return [(V + B * K / Q + K * K) / a, 2 * (K * K - V) / a, (V - B * K / Q + K * K) / a, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a]; })();
  const high = (() => { const K = Math.tan(Math.PI * 38.13547087602444 / sr), Q = 0.5003270373238773, a = 1 + K / Q + K * K; return [1, -2, 1, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a]; })();
  return [shelf, high];
}

/** Sonoridad (LUFS) de lo que suena, sin contar los silencios: así un loop con pocas notas no sale más fuerte. */
export function loudness(channels, sr) {
  const n = channels[0].length, size = Math.min(n, Math.round(0.4 * sr)), hop = Math.max(1, Math.round(0.1 * sr)), weights = kWeights(sr);
  const count = Math.floor((n - size) / hop) + 1, blocks = new Float64Array(Math.max(1, count));
  for (const x of channels) {
    const y = Float32Array.from(x);
    for (const w of weights) runBiquad(y, w, Math.round(sr * 0.1));
    let sum = 0; const total = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) { sum += y[i] * y[i]; total[i + 1] = sum; }
    for (let b = 0; b < blocks.length; b++) blocks[b] += (total[Math.min(n, b * hop + size)] - total[b * hop]) / size;
  }
  const top = Math.max(...blocks), loud = blocks.filter((v) => v >= top * 0.063);
  return -0.691 + 10 * Math.log10(loud.reduce((s, v) => s + v, 0) / loud.length + 1e-12);
}

export const peakOf = (channels) => { let top = 0; for (const x of channels) for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > top) top = v; } return top; };

export function gainLoop(channels, gain) { for (const x of channels) for (let i = 0; i < x.length; i++) x[i] *= gain; }

/** Redondea solo los picos que pasan del umbral. */
export function softLimit(channels, knee = 0.8, top = 0.985) {
  for (const x of channels) for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > knee) x[i] = Math.sign(x[i]) * (knee + (top - knee) * Math.tanh((v - knee) / (top - knee))); }
}

export function driveLoop(channels, amount) { const k = 1 / Math.tanh(amount); for (const x of channels) for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * amount) * k; }

export function crushLoop(channels, sr, { rate = 24000, bits = 12 } = {}) {
  const steps = 2 ** (bits - 1), hold = sr / rate;
  for (const x of channels) { let at = 0, held = 0; for (let i = 0; i < x.length; i++) { if (i >= at) { held = Math.round(x[i] * steps) / steps; at += hold; } x[i] = held; } }
}

/** Lectura circular entre muestras. */
function readLoop(x, pos) { const n = x.length; pos = ((pos % n) + n) % n; const i = Math.floor(pos), f = pos - i, a = x[i], b = x[i + 1 < n ? i + 1 : 0]; return a + (b - a) * f; }

export function chorusLoop(channels, sr, { depth = 0.0022, delay = 0.013, rate = 0.55, mix = 0.45 } = {}) {
  const n = channels[0].length, cycles = Math.max(1, Math.round(rate * n / sr));
  channels.forEach((x, c) => {
    const dry = x.slice(), turn = TAU * cycles / n, from = c * Math.PI / 2;
    for (let i = 0; i < n; i++) x[i] = (dry[i] + mix * readLoop(dry, i - (delay + depth * Math.sin(turn * i + from)) * sr)) / (1 + mix * 0.6);
  });
}

/** Cinta vieja: el tono sube y baja un poquito. */
export function wobbleLoop(channels, sr, { cents = 8, cycles = 2 } = {}) {
  const n = channels[0].length, ratio = 2 ** (cents / 1200) - 1, slow = ratio * n / (TAU * cycles), fast = ratio * 0.35 * n / (TAU * cycles * 9);
  for (const x of channels) { const dry = x.slice(); for (let i = 0; i < n; i++) { const t = TAU * cycles * i / n; x[i] = readLoop(dry, i - slow * (1 + Math.sin(t)) - fast * (1 + Math.sin(9 * t + 1))); } }
}

export function echoLoop(channels, sr, { seconds = 0.375, feedback = 0.4, mix = 0.3, tone = 3200, spread = 0.7 } = {}) {
  const [L, R] = channels, n = L.length, size = Math.max(1, Math.round(seconds * sr)), left = new Float32Array(size), right = new Float32Array(size);
  const outL = new Float32Array(n), outR = new Float32Array(n), a = 1 - Math.exp(-TAU * tone / sr), low = 1 - Math.exp(-TAU * 160 / sr);
  let p = 0, l1 = 0, r1 = 0, l2 = 0, r2 = 0;
  const repeats = Math.ceil(Math.log(0.001) / Math.log(Math.max(0.05, feedback))) + 1;
  for (let i = -Math.min(n * 3, repeats * size); i < n; i++) {
    const j = ((i % n) + n) % n, dl = left[p], dr = right[p], mono = (L[j] + R[j]) * 0.5;
    l1 += a * (dl - l1); r1 += a * (dr - r1); l2 += low * (l1 - l2); r2 += low * (r1 - r2);
    const wl = l1 - l2, wr = r1 - r2;
    left[p] = L[j] * (1 - spread) + mono * spread + feedback * (wl * (1 - spread) + wr * spread);
    right[p] = R[j] * (1 - spread) + feedback * (wr * (1 - spread) + wl * spread);
    if (++p === size) p = 0;
    if (i >= 0) { outL[i] = L[i] + mix * wl; outR[i] = R[i] + mix * wr; }
  }
  L.set(outL); R.set(outR);
}

const LINES = [0.0297, 0.0371, 0.0411, 0.0437, 0.0499, 0.0563];

/** Una sala pequeña, para que un loop no suene pegado a la oreja. */
export function roomLoop(channels, sr, { seconds = 0.6, mix = 0.15, tone = 5200 } = {}) {
  const [L, R] = channels, n = L.length, outL = new Float32Array(n), outR = new Float32Array(n);
  const lines = LINES.map((s) => new Float32Array(Math.round(s * sr))), at = LINES.map(() => 0), low = LINES.map(() => 0);
  const keep = lines.map((l) => 10 ** (-3 * l.length / (sr * seconds))), a = 1 - Math.exp(-TAU * tone / sr), k = LINES.length, tap = new Float64Array(k);
  for (let i = -Math.min(n * 4, Math.round(seconds * 1.3 * sr)); i < n; i++) {
    const j = ((i % n) + n) % n; let sum = 0;
    for (let d = 0; d < k; d++) { low[d] += a * (lines[d][at[d]] - low[d]); tap[d] = low[d]; sum += tap[d]; }
    const cross = sum * 2 / k;
    for (let d = 0; d < k; d++) { lines[d][at[d]] = (d % 2 ? R[j] : L[j]) * 0.5 + (cross - tap[d]) * keep[d]; if (++at[d] === lines[d].length) at[d] = 0; }
    if (i >= 0) { outL[i] = L[i] + mix * (tap[0] + tap[2] - tap[4]); outR[i] = R[i] + mix * (tap[1] + tap[3] - tap[5]); }
  }
  L.set(outL); R.set(outR);
}

/** Hace sitio al bombo en cada tiempo, como en la música de baile. */
export function pumpLoop(channels, beat, depth) {
  const down = 96;
  for (const x of channels) for (let i = 0; i < x.length; i++) {
    const t = i % beat, rise = Math.min(1, t / (beat * 0.72)), left = beat - t;
    x[i] *= left <= down ? 1 - depth * (1 - left / down) : 1 - depth * (1 - rise) ** 1.6;
  }
}

/** El sonido pasea despacio de un lado a otro. */
export function panLoop([L, R], cycles, depth) {
  const n = L.length;
  for (let i = 0; i < n; i++) { const s = depth * Math.sin(TAU * cycles * i / n); L[i] *= 1 - Math.max(0, s); R[i] *= 1 + Math.min(0, s); }
}
