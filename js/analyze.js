// Escuchar un sonido y sacar en claro cosas útiles: dónde están los golpes, a qué tempo va y en qué tono está.
const RATE = 200; // medidas por segundo

export function toMono(channels) {
  if (channels.length === 1) return channels[0];
  const [l, r] = channels, out = new Float32Array(l.length);
  for (let i = 0; i < l.length; i++) out[i] = (l[i] + r[i]) / 2;
  return out;
}

/** Cuánto «arranca» el sonido en cada instante, sumando graves, medios y agudos por separado. */
function onsetCurve(channels, sr) {
  const x = toMono(channels), hop = sr / RATE, count = Math.max(1, Math.floor(x.length / hop)), curve = new Float32Array(count);
  const slow = 1 - Math.exp(-2 * Math.PI * 180 / sr), fast = 1 - Math.exp(-2 * Math.PI * 2400 / sr);
  let a = 0, b = 0, before = [0, 0, 0], top = 0;
  for (const v of x) top = Math.max(top, Math.abs(v));
  if (top < 1e-5) return curve;
  for (let f = 0, i = 0; f < count; f++) {
    const end = Math.min(x.length, Math.round((f + 1) * hop)); let low = 0, mid = 0, high = 0; const size = Math.max(1, end - i);
    for (; i < end; i++) { const v = x[i] / top; a += slow * (v - a); b += fast * (v - b); low += a * a; mid += (b - a) ** 2; high += (v - b) ** 2; }
    const now = [low, mid, high].map((e) => Math.log1p(2000 * e / size));
    if (f) curve[f] = now.reduce((s, e, k) => s + Math.max(0, e - before[k]), 0); else curve[f] = now.reduce((s, e) => s + e, 0) * 0.6;
    before = now.map((e, k) => (e > before[k] ? e : before[k] + 0.35 * (e - before[k])));
  }
  return curve;
}

/** Instantes (en muestras) donde empieza un golpe. */
export function onsetsOf(channels, sr) {
  const curve = onsetCurve(channels, sr), hop = sr / RATE, out = [];
  let mean = 0; for (const v of curve) mean += v / curve.length;
  for (let i = 0; i < curve.length; i++) {
    let around = 0; const from = Math.max(0, i - 30), to = Math.min(curve.length, i + 30); for (let k = from; k < to; k++) around += curve[k] / (to - from);
    if (curve[i] < 0.9 || curve[i] < 2.2 * around + 0.3 * mean) continue;
    let best = true; for (let k = Math.max(0, i - 8); k < Math.min(curve.length, i + 8); k++) if (curve[k] > curve[i] || (curve[k] === curve[i] && k < i)) { best = false; break; }
    if (best) out.push(Math.round(i * hop));
  }
  return out;
}

/** Parecido de la curva consigo misma un rato después (de 0 a 1). */
function selfSimilarity(curve, lag, circular) {
  let mean = 0; for (const v of curve) mean += v / curve.length;
  const n = curve.length, whole = Math.floor(lag), part = lag - whole, end = circular ? n : n - whole - 1; let s = 0, e = 0;
  if (end < 20) return 0;
  for (let i = 0; i < end; i++) { const a = curve[i] - mean, j = i + whole, b = curve[j % n] * (1 - part) + curve[(j + 1) % n] * part - mean; s += a * b; e += a * a; }
  return e > 0 ? s / e : 0;
}

/** Cuánto se repite el ritmo en cada tiempo, cada dos y cada compás de un tempo. */
function pulse(curve, bpm, circular) {
  const beat = 60 / bpm * RATE, max = circular ? Infinity : curve.length * 0.7; let score = 0, weight = 0;
  for (const [beats, w] of [[1, 1], [2, 0.8], [4, 0.7]]) if (beats * beat < max) { score += w * selfSimilarity(curve, beats * beat, circular); weight += w; }
  return weight ? score / weight : null;
}

/** Lo creíble que es un tempo: que el ritmo se repita con él y que no sea raro. */
function beatScore(curve, bpm, circular) {
  const found = pulse(curve, bpm, circular);
  return found === null ? 0 : (found + 0.15) * Math.exp(-0.5 * (Math.log2(bpm / 104) / 0.62) ** 2);
}

/** Para un loop cortado justo: compases que tiene y su tempo. */
export function guessLoop(channels, sr) {
  const seconds = channels[0].length / sr, curve = onsetCurve(channels, sr); let best = null;
  for (const bars of [1, 2, 4, 8, 16]) {
    const bpm = bars * 240 / seconds; if (bpm < 58 || bpm > 190) continue;
    const score = beatScore(curve, bpm, true); if (!best || score > best.score) best = { bars, bpm, score };
  }
  return best ?? { bars: seconds < 4 ? 1 : 4, bpm: null, score: 0 };
}

/** Para un trozo cualquiera de música. `sure`: de 0 (ni idea) a 1. */
export function guessTempo(channels, sr) {
  const curve = onsetCurve(channels, sr); let best = { bpm: 100, sure: 0 };
  for (let bpm = 60; bpm <= 180; bpm += 0.5) { const sure = beatScore(curve, bpm, false); if (sure > best.sure) best = { bpm, sure }; }
  // Se afina midiendo la repetición más larga que quepa.
  const beat = 60 / best.bpm * RATE, beats = [16, 8, 4, 2, 1].find((b) => b * beat < curve.length * 0.6) ?? 1; let fine = best.bpm, top = -1;
  for (let k = -40; k <= 40; k++) { const bpm = best.bpm * (1 + k * 0.0005), s = selfSimilarity(curve, beats * 60 / bpm * RATE, false); if (s > top) { top = s; fine = bpm; } }
  return { bpm: fine, sure: Math.min(1, best.sure) };
}

/** Transformada rápida, en el sitio. */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) for (let k = 0, cr = 1, ci = 0; k < len / 2; k++) {
      const p = i + k, q = p + len / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr;
      re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
    }
  }
}

// Cuánto suele sonar cada nota en la música mayor y menor (Albrecht y Shanahan, 2013).
const MAJOR = [0.238, 0.006, 0.111, 0.006, 0.137, 0.094, 0.016, 0.214, 0.009, 0.08, 0.008, 0.081], MINOR = [0.22, 0.006, 0.104, 0.123, 0.019, 0.103, 0.012, 0.214, 0.062, 0.022, 0.061, 0.052];
const NATURAL = [0, 2, 3, 5, 7, 8, 10]; // las siete notas de un tono menor, que son las mismas que las de su mayor
const HARMONICS = [[12, 0.55], [19, 0.45], [24, 0.3], [28, 0.25], [31, 0.2]]; // lo que cada nota deja sonando más arriba
function likeness(a, b, shift) {
  const n = 12, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n; let s = 0, x = 0, y = 0;
  for (let i = 0; i < n; i++) { const u = a[(i + shift) % 12] - ma, v = b[i] - mb; s += u * v; x += u * u; y += v * v; }
  return s / Math.sqrt(x * y || 1);
}

/** Tono en el que está. `sure` cerca de 0 = no tiene tono claro (una batería, un ruido). `hint`: el tono menor que se espera; si lo que suena cabe en él, o en la duda, gana. */
export function guessKey(channels, sr, hint = null) {
  const mono = toMono(channels), step = Math.max(1, Math.floor(sr / 11025)), rate = sr / step, size = 8192, n = Math.floor(mono.length / step), sum = new Float64Array(size / 2);
  const x = new Float32Array(Math.max(n, size)); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < step; k++) s += mono[i * step + k]; x[i] = s / step; }
  const hop = Math.max(size / 2, Math.ceil((x.length - size) / 40)); let frames = 0;
  for (let at = 0; at + size <= x.length; at += hop) {
    const re = new Float64Array(size), im = new Float64Array(size); for (let i = 0; i < size; i++) re[i] = x[at + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size));
    fft(re, im); frames++; for (let i = 0; i < size / 2; i++) sum[i] += re[i] ** 2 + im[i] ** 2;
  }
  const from = Math.ceil(65 / rate * size), to = Math.floor(2000 / rate * size), heard = new Float64Array(128), chroma = new Float64Array(12); let logs = 0, total = 0;
  for (let i = from; i < to; i++) {
    const e = sum[i] / frames + 1e-12, midi = 69 + 12 * Math.log2(i * rate / size / 440), note = Math.round(midi); logs += Math.log(e); total += e;
    if (sum[i] >= sum[i - 1] && sum[i] >= sum[i + 1]) heard[note] = Math.max(heard[note], Math.sqrt(e));
  }
  // De abajo arriba: a cada nota se le quita lo que son armónicos de las que suenan debajo.
  for (let m = 0; m < 128; m++) { for (const [up, part] of HARMONICS) if (m >= up) heard[m] = Math.max(0, heard[m] - part * heard[m - up]); chroma[m % 12] += heard[m]; }
  const peaky = 1 - Math.exp(logs / (to - from)) / (total / (to - from)), ranked = [];
  for (let key = 0; key < 12; key++) { ranked.push({ key, minor: false, score: likeness(chroma, MAJOR, key) }); ranked.push({ key, minor: true, score: likeness(chroma, MINOR, key) }); }
  const inside = Array.from(chroma, (_, root) => NATURAL.reduce((sum, up) => sum + chroma[(root + up) % 12], 0) / (chroma.reduce((a, b) => a + b, 0) || 1));
  const trust = hint === null ? 0 : inside[hint] >= 0.8 && inside[hint] >= Math.max(...inside) - 0.03 ? 1 : 0.15, wished = ({ key, minor, score }) => score + ((key + (minor ? 0 : 9)) % 12 === hint ? trust : 0);
  ranked.sort((a, b) => wished(b) - wished(a));
  const tonal = Math.max(0, (peaky - 0.9) / 0.1);
  return { key: ranked[0].key, minor: ranked[0].minor, sure: Math.max(0, ranked[0].score) * tonal ** 2 };
}

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Muchos archivos dicen su tempo y su tono en el nombre: «Funky loop 104 bpm Em». */
export function readTitle(title) {
  const text = String(title ?? '').replace(/_/g, ' '), tempo = /(?:^|[^\d.])(\d{2,3})(?:[.,]\d+)?\s*-?\s*bpm/i.exec(text) ?? /\bbpm\s*[:=-]?\s*(\d{2,3})\b/i.exec(text);
  const bpm = tempo && Number(tempo[1]) >= 50 && Number(tempo[1]) <= 220 ? Number(tempo[1]) : null;
  const tone = /(?:^|[^A-Za-z#])([A-G])\s?(#|b|♯|♭|sharp|flat)?\s*-?\s*(major|minor|maj|min|mayor|menor|m)(?![a-z])/.exec(text.replace(/Major|MAJOR/g, 'major').replace(/Minor|MINOR/g, 'minor').replace(/\bMaj\b|\bMAJ\b/g, 'maj').replace(/\bMin\b|\bMIN\b/g, 'min'));
  if (!tone) return { bpm, key: null, minor: null };
  const shift = /^(#|♯|sharp)$/.test(tone[2] ?? '') ? 1 : tone[2] ? -1 : 0;
  return { bpm, key: (LETTER[tone[1]] + shift + 12) % 12, minor: /^(minor|min|menor|m)$/.test(tone[3]) };
}

/**
 * Tempo exacto y primer golpe de una canción larga. Medio por ciento de error son varios tiempos al cabo de un minuto,
 * así que se busca la rejilla de semicorcheas en la que caen mejor todos los golpes a la vez.
 */
export function guessGrid(channels, sr, { bpm = guessTempo(channels, sr).bpm } = {}) {
  const hits = onsetsOf(channels, sr).map((at) => at / sr); let best = { bpm, score: 0, phase: 0 };
  if (hits.length < 8) return { bpm, from: hits[0] ?? 0 };
  for (let k = -200; k <= 200; k++) {
    const tempo = bpm * (1 + k * 0.0002), slot = 15 / tempo; let re = 0, im = 0;
    for (const t of hits) { const a = 2 * Math.PI * t / slot; re += Math.cos(a); im += Math.sin(a); }
    const score = Math.hypot(re, im) / hits.length; if (score > best.score) best = { bpm: tempo, score, phase: Math.atan2(im, re) / (2 * Math.PI) * slot };
  }
  const slot = 15 / best.bpm, first = best.phase + Math.round((hits[0] - best.phase) / slot) * slot;
  return { bpm: best.bpm, from: Math.max(0, first) };
}

/** Lo mismo para una música que se pidió a `asked`: se le cree, salvo que suene claramente a otro tempo. */
export function guessPulse(channels, sr, asked) {
  const curve = onsetCurve(channels, sr), { bpm } = guessTempo(channels, sr), near = (tempo) => Math.max(...Array.from({ length: 31 }, (_, i) => pulse(curve, tempo * (1 + (i - 15) * 0.002), false) ?? 0));
  return guessGrid(channels, sr, { bpm: near(asked) >= 0.6 * near(bpm) ? asked : bpm });
}
