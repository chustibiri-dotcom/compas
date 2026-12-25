// De lo que manda el micrófono a una toma que dura los compases justos y no tiene costura.

/** Junta trozos { frame, data } en un tramo seguido. Donde falta algo queda silencio. */
export function gather(pieces, from, frames) {
  const out = new Float32Array(frames);
  for (const { frame, data } of pieces) {
    const start = Math.max(frame, from), end = Math.min(frame + data.length, from + frames);
    if (end > start) out.set(data.subarray(start - frame, end - frame), start - from);
  }
  return out;
}

/**
 * Corta la toma. Casi nadie entra en el sitio exacto: lo que suena un poco antes del primer compás se pliega
 * al final del loop, y la cola de la última nota, al principio. Así no se come ninguna sílaba.
 */
export function cutTake(pieces, { from, frames, sr, delay = 0, before = 0.12, after = 0.4 }) {
  const start = from + Math.round(delay * sr), out = gather(pieces, start, frames), early = Math.min(Math.round(before * sr), frames >> 1), late = Math.min(Math.round(after * sr), frames >> 1);
  const head = gather(pieces, start - early, early), tail = gather(pieces, start + frames, late);
  for (let i = 0; i < early; i++) out[frames - early + i] += head[i] * i / early;
  for (let i = 0; i < late; i++) out[i] += tail[i] * (1 - i / late);
  return out;
}

/** Mueve un loop dando la vuelta: positivo, más tarde. */
export function nudge(x, frames) {
  const n = x.length, by = ((Math.round(frames) % n) + n) % n; if (!by) return x;
  const out = new Float32Array(n); out.set(x.subarray(n - by)); out.set(x.subarray(0, n - by), by); return out;
}

/** El toque con el que se mide el retraso: un barrido cortísimo, fácil de reconocer hasta en un altavoz pequeño. */
export function clickTrain(sr) {
  const n = Math.round(0.016 * sr), out = new Float32Array(n); let phase = 0;
  for (let i = 0; i < n; i++) { const p = i / n; phase += 2 * Math.PI * (1200 + 3600 * p) / sr; out[i] = Math.sin(phase) * Math.sin(Math.PI * p) ** 2; }
  return out;
}

/** Retraso con el que llegan los toques lanzados en `times` (segundos), o null si no se oyen. */
export function findDelay(x, times, sr, longest = 0.45) {
  const click = clickTrain(sr), last = Math.round(longest * sr), scores = new Float32Array(last);
  for (let d = 0; d < last; d++) {
    let sum = 0;
    for (const time of times) { const at = Math.round(time * sr) + d; if (at + click.length > x.length) continue; let c = 0; for (let i = 0; i < click.length; i++) c += click[i] * x[at + i]; sum += c; }
    scores[d] = Math.abs(sum);
  }
  let best = 0; for (let d = 1; d < last; d++) if (scores[d] > scores[best]) best = d;
  const usual = scores.toSorted()[last >> 1], sure = scores[best] / (usual + 1e-9);
  return sure > 12 && scores[best] > 1e-3 ? { seconds: best / sr, sure } : null;
}
