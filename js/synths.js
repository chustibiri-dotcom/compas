// Instrumentos hechos con matemáticas: no ocupan nada y están siempre afinados.
import { random } from './dsp.js';

const TAU = 2 * Math.PI;
const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };

/** Suma un oscilador. `bend`: multiplicador de frecuencia muestra a muestra. Un bucle por forma: se llama miles de veces. */
function osc(out, kind, freq, gain, sr, { phase = 0, bend = null, width = 0.5 } = {}) {
  let p = phase - Math.floor(phase);
  const base = freq / sr, n = out.length;
  if (kind === 'sine' && !bend) { // un giro fijo por muestra: no hace falta calcular el seno cada vez
    const cos = Math.cos(TAU * base), sin = Math.sin(TAU * base); let x = Math.cos(TAU * p), y = Math.sin(TAU * p);
    for (let i = 0; i < n; i++) { out[i] += gain * y; const next = x * cos - y * sin; y = x * sin + y * cos; x = next; }
  } else if (kind === 'sine') for (let i = 0; i < n; i++) { out[i] += gain * Math.sin(TAU * p); p += base * bend[i]; if (p >= 1) p -= 1; }
  else if (kind === 'saw') for (let i = 0; i < n; i++) { const dt = bend ? base * bend[i] : base; out[i] += gain * (2 * p - 1 - (p < dt || p > 1 - dt ? blep(p, dt) : 0)); p += dt; if (p >= 1) p -= 1; }
  else for (let i = 0; i < n; i++) { const dt = bend ? base * bend[i] : base, q = p + 1 - width - Math.floor(p + 1 - width); out[i] += gain * ((p < width ? 1 : -1) + blep(p, dt) - blep(q, dt) - (2 * width - 1)); p += dt; if (p >= 1) p -= 1; }
}

/** Filtro que se abre de golpe y se va cerrando. */
function sweep(x, sr, { base, amount = 0, decay = 0.1, resonance = 0.2, rise = 0 }) {
  let a = 0, b = 0, g = 0, k = 2 - 1.9 * resonance, d = 1;
  for (let i = 0; i < x.length; i++) {
    if (i % 16 === 0) { const t = i / sr, cut = Math.min(sr * 0.45, base + amount * Math.exp(-t / decay) * (rise ? Math.min(1, t / rise) : 1)); g = Math.tan(Math.PI * cut / sr); d = 1 / (1 + g * (g + k)); }
    const high = (x[i] - (g + k) * a - b) * d, band = g * high + a, low = g * band + b;
    a = g * high + band; b = g * band + low; x[i] = low;
  }
}

function resonator(x, out, freq, width, gain, sr) {
  const r = Math.exp(-Math.PI * width / sr), a1 = -2 * r * Math.cos(TAU * freq / sr), a2 = r * r, b = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * TAU * freq / sr) + r * r) * gain;
  let y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const y = b * x[i] - a1 * y1 - a2 * y2; y2 = y1; y1 = y; out[i] += y; }
}

/** Solo lo que suena cerca de esa frecuencia. */
function slit(x, freq, q, sr) {
  const w = TAU * Math.min(freq, sr * 0.42) / sr, al = Math.sin(w) / 2 / q, a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, out = new Float32Array(x.length);
  for (let i = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0; i < x.length; i++) { const y = b * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; out[i] = y; }
  return out;
}

/** Forma del volumen: sube, cae hasta donde se sostiene y se apaga al soltar. */
function shape(channels, sr, { attack = 0.004, decay = 1, sustain = 0, release = 0.05, hold, gain }) {
  const n = channels[0].length, up = Math.max(1, attack * sr), off = Math.round(hold * sr), last = Math.round(0.004 * sr), fall = Math.exp(-1 / (decay * sr)), drop = Math.exp(-1 / (release * sr));
  let body = 1, end = 1;
  for (let i = 0; i < n; i++) {
    const v = gain * Math.min(1, i / up) * (sustain + (1 - sustain) * body) * end * Math.min(1, (n - 1 - i) / last);
    for (const x of channels) x[i] *= v;
    body *= fall; if (i >= off) end *= drop;
  }
}

/** Vibrato y entrada desde abajo. Cambia despacio: se calcula cada 32 muestras y se une con rectas. */
const vibrato = (n, sr, { rate = 5.4, cents = 14, wait = 0.18, scoop = 0, phase = 0 }) => {
  const bend = new Float32Array(n), deep = 2 ** (cents / 1200) - 1, from = 2 ** (scoop / 1200) - 1;
  const at = (i) => { const t = i / sr; return 1 + deep * Math.min(1, Math.max(0, (t - wait) / 0.25)) * Math.sin(TAU * rate * t + phase) + from * Math.exp(-t / 0.035); };
  for (let i = 0, a = at(0); i < n; i += 32) { const b = at(i + 32), step = (b - a) / 32; for (let k = 0; k < 32 && i + k < n; k++) bend[i + k] = a + step * k; a = b; }
  return bend;
};

/** Curva de una frase: el tono va de una nota a la siguiente sin parar. `path`: [[segundo en que empieza a moverse, frecuencia a la que llega, lo que tarda]…]. */
function glide(freq, path, n, sr) {
  const bend = new Float32Array(n); let i = 0, now = 1;
  for (const [at, to, time] of path) {
    const from = Math.min(n, Math.round(at * sr)), size = Math.max(1, Math.round(time * sr)), step = (to / freq / now) ** (1 / size);
    while (i < from) bend[i++] = now;
    for (let k = 0; k < size && i < n; k++) bend[i++] = now *= step;
    now = to / freq;
  }
  return bend.fill(now, i);
}
/** Dos curvas a la vez (resbalar y vibrar). */
const both = (a, b) => (b ? a.map((v, i) => v * b[i]) : a);

const VOWELS = {
  a: [[800, 90, 1], [1150, 100, 0.6], [2800, 140, 0.18], [3500, 180, 0.09]],
  o: [[450, 70, 1], [800, 90, 0.5], [2700, 130, 0.08], [3300, 160, 0.05]],
  u: [[340, 60, 1], [720, 80, 0.3], [2500, 120, 0.05], [3200, 160, 0.03]],
};
const choir = (vowel) => ({ release: 0.28, make(f, n, { sr, level, rnd, hold }) {
  const out = [new Float32Array(n), new Float32Array(n)];
  for (const [side, x] of out.entries()) {
    const source = new Float32Array(n);
    for (const cents of [-9, 4, 12]) osc(source, 'saw', f * 2 ** ((cents + side * 5) / 1200), 0.33, sr, { phase: rnd(), bend: vibrato(n, sr, { rate: 4.8 + rnd() * 0.9, cents: 16, wait: 0.1, scoop: -60, phase: rnd() * 6 }) });
    for (const [freq, width, gain] of VOWELS[vowel]) resonator(source, x, freq * (1 + side * 0.012), width, gain * 5, sr);
    osc(x, 'sine', f, 0.16, sr);
  }
  shape(out, sr, { attack: Math.min(0.09, hold * 0.3), decay: 4, sustain: 0.8, release: 0.28, hold, gain: 0.8 * level });
  return out;
} });

const ORGAN = (() => { const table = new Float32Array(2049); for (const [k, g] of [[1, 0.32], [2, 1], [3, 0.2], [4, 0.62], [6, 0.3], [8, 0.24], [12, 0.07], [16, 0.06]]) for (let i = 0; i <= 2048; i++) table[i] += g * Math.sin(TAU * k * i / 2048); return table; })();

/** Un 808: un tono grave que cae de golpe y se queda. `grit`: lo que se satura; de ahí salen los armónicos que se oyen en un altavoz pequeño. */
const eight = ({ drop, grit, bite = 0, tone = 0, decay, sustain, gain }) => ({ release: 0.08, slides: true, make(f, n, { sr, level, hold, bend }) {
  const x = new Float32Array(n), soft = tone ? 1 - Math.exp(-TAU * tone / sr) : 1; let p = 0, a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr; p += f * (bend ? bend[i] : 1) * (1 + drop * Math.exp(-t / 0.011) + 0.22 * Math.exp(-t / 0.05)) / sr; if (p >= 1) p -= 1;
    const s = Math.sin(TAU * p), v = Math.tanh(grit * (0.72 + 0.28 * Math.exp(-t / 0.35)) * s + bite * (s * s - 0.5));
    a += soft * (v - a); b += soft * (a - b); x[i] = gain * (tone ? b : v);
  }
  shape([x], sr, { attack: 0.0015, decay, sustain, release: 0.08, hold, gain: level }); return [x, x];
} });

/** Cada instrumento: cuánto tarda en apagarse (release) y cómo se fabrica. `slides`: sabe ir de una nota a otra sin cortarse; `glide`: lo hace siempre que van seguidas, en esos segundos. */
export const SYNTHS = {
  sub: { release: 0.05, make(f, n, { sr, level, hold }) {
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) { const p = TAU * f * i / sr; x[i] = 0.72 * Math.tanh(1.5 * (Math.sin(p) + 0.24 * Math.sin(2 * p) + 0.12 * Math.sin(3 * p))); }
    shape([x], sr, { attack: 0.006, decay: 1.4, sustain: 0.6, release: 0.05, hold, gain: level }); return [x, x];
  } },
  bajo808: { release: 0.07, make(f, n, { sr, level, hold }) {
    const x = new Float32Array(n); let p = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; p += f * (1 + 1.6 * Math.exp(-t / 0.014)) / sr; const s = Math.sin(TAU * p); x[i] = 0.7 * Math.tanh(2.6 * s + 0.35 * s * s); }
    shape([x], sr, { attack: 0.002, decay: 0.75, sustain: 0.08, release: 0.07, hold, gain: level }); return [x, x];
  } },
  bajolargo: eight({ drop: 2.4, grit: 2.1, bite: 0.5, decay: 1.5, sustain: 0.25, gain: 0.72 }),
  bajoroto: eight({ drop: 2.8, grit: 7.5, bite: 2.2, tone: 2600, decay: 1.1, sustain: 0.35, gain: 0.66 }),
  bajogordo: { release: 0.05, slides: true, make(f, n, { sr, level, rnd, hold, bend }) {
    const x = new Float32Array(n), phase = rnd();
    osc(x, 'saw', f * 1.0025, 0.3, sr, { phase, bend }); osc(x, 'saw', f * 0.9975, 0.3, sr, { phase: phase + 0.4, bend }); osc(x, 'pulse', f, 0.24, sr, { phase, width: 0.42, bend }); osc(x, 'sine', f, 0.42, sr, { bend });
    sweep(x, sr, { base: 110 + f * 1.5, amount: 1500 * level, decay: 0.16, resonance: 0.5 });
    for (let i = 0; i < n; i++) x[i] = 0.8 * Math.tanh(1.5 * x[i]);
    shape([x], sr, { attack: 0.003, decay: 0.6, sustain: 0.55, release: 0.05, hold, gain: 0.95 * level }); return [x, x];
  } },
  bajosinte: { release: 0.045, make(f, n, { sr, level, rnd, hold }) {
    const x = new Float32Array(n), phase = rnd();
    osc(x, 'saw', f * 1.003, 0.34, sr, { phase }); osc(x, 'saw', f * 0.997, 0.34, sr, { phase: phase + 0.3 }); osc(x, 'pulse', f, 0.22, sr, { phase }); osc(x, 'sine', f, 0.3, sr);
    sweep(x, sr, { base: 140 + f * 2.2, amount: 2600 * level * level, decay: 0.09, resonance: 0.45 });
    shape([x], sr, { attack: 0.003, decay: 0.35, sustain: 0.4, release: 0.045, hold, gain: 0.95 * level }); return [x, x];
  } },
  acido: { release: 0.03, make(f, n, { sr, level, rnd, hold }) {
    const x = new Float32Array(n); osc(x, 'saw', f, 0.5, sr, { phase: rnd() });
    sweep(x, sr, { base: 220 + f, amount: 3400 * level * level, decay: 0.08 + 0.07 * level, resonance: 0.9 });
    for (let i = 0; i < n; i++) x[i] = Math.tanh(1.8 * x[i]);
    shape([x], sr, { attack: 0.002, decay: 0.3, sustain: 0.35, release: 0.03, hold, gain: 0.7 * level }); return [x, x];
  } },
  organo: { release: 0.03, make(f, n, { sr, level, rnd, hold }) {
    const L = new Float32Array(n), R = new Float32Array(n), turn = TAU * 6.4 / sr, from = rnd() * TAU; let p = rnd();
    for (let i = 0; i < n; i++) {
      const t = i / sr, s = Math.sin(turn * i + from), at = p * 2048, k = at | 0, tone = ORGAN[k] + (ORGAN[k + 1] - ORGAN[k]) * (at - k) + 0.7 * Math.sin(TAU * 3 * f * t) * Math.exp(-t / 0.09) + (t < 0.006 ? (rnd() - 0.5) * 0.7 * (1 - t / 0.006) : 0);
      const warm = 0.42 * Math.tanh(0.75 * tone); L[i] = warm * (1 + 0.13 * s); R[i] = warm * (1 + 0.13 * Math.sin(turn * i + from + 2));
      p += 0.5 * f * (1 + 0.0016 * s) / sr; if (p >= 1) p -= 1;
    }
    shape([L, R], sr, { attack: 0.004, decay: 1, sustain: 1, release: 0.03, hold, gain: 0.95 * level }); return [L, R];
  } },
  organohouse: { release: 0.05, make(f, n, { sr, level, rnd, hold }) {
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / sr, p = TAU * f * t; x[i] = 0.5 * Math.tanh(1.1 * (Math.sin(p) + 0.75 * Math.sin(2 * p) * Math.exp(-t / 0.5) + 0.6 * Math.sin(3 * p) * Math.exp(-t / 0.13) + 0.3 * Math.sin(4 * p) * Math.exp(-t / 0.3) + 0.25 * Math.sin(6 * p) * Math.exp(-t / 0.05)) + (t < 0.004 ? (rnd() - 0.5) * 0.4 : 0)); }
    shape([x], sr, { attack: 0.002, decay: 0.5, sustain: 0.45, release: 0.05, hold, gain: level }); return [x, x];
  } },
  colchon: { release: 0.5, make(f, n, { sr, level, rnd, hold }) {
    const out = [new Float32Array(n), new Float32Array(n)];
    for (const [cents, l, r] of [[-12, 1, 0.25], [-5, 0.45, 0.8], [0, 0.7, 0.7], [6, 0.8, 0.45], [13, 0.25, 1]]) { const x = new Float32Array(n); osc(x, 'saw', f * 2 ** (cents / 1200), 0.2, sr, { phase: rnd() }); for (let i = 0; i < n; i++) { out[0][i] += x[i] * l; out[1][i] += x[i] * r; } }
    for (const x of out) { osc(x, 'sine', f, 0.12, sr); sweep(x, sr, { base: 520 + 700 * level + f * 0.8, amount: 700, decay: 1.6, rise: 0.5, resonance: 0.1 }); }
    shape(out, sr, { attack: Math.min(0.28, hold * 0.35), decay: 5, sustain: 0.85, release: 0.5, hold, gain: 1.1 * level }); return out;
  } },
  coroa: choir('a'), coroo: choir('o'), corou: choir('u'),
  stab: { release: 0.06, make(f, n, { sr, level, rnd, hold }) {
    const out = [new Float32Array(n), new Float32Array(n)];
    for (const [side, x] of out.entries()) { for (const cents of [-10, 1, 11]) osc(x, 'saw', f * 2 ** ((cents + side * 4) / 1200), 0.26, sr, { phase: rnd() }); osc(x, 'pulse', f, 0.12, sr, { phase: rnd(), width: 0.35 }); sweep(x, sr, { base: 380 + f * 0.7, amount: 5200 * level, decay: 0.1, resonance: 0.35 }); }
    shape(out, sr, { attack: 0.002, decay: 0.2, sustain: 0.18, release: 0.06, hold, gain: 0.95 * level }); return out;
  } },
  pluck: { release: 0.12, make(f, n, { sr, level, rnd, hold }) {
    const x = new Float32Array(n); osc(x, 'saw', f, 0.32, sr, { phase: rnd() }); osc(x, 'pulse', f * 1.002, 0.2, sr, { phase: rnd(), width: 0.4 }); osc(x, 'sine', f, 0.3, sr);
    sweep(x, sr, { base: 300 + f * 1.1, amount: 6500 * level * level, decay: 0.055, resonance: 0.3 });
    shape([x], sr, { attack: 0.0015, decay: 0.24, sustain: 0.05, release: 0.12, hold, gain: 1.15 * level }); return [x, x];
  } },
  campana: { release: 0.5, make(f, n, { sr, level, hold }) {
    const L = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / sr, p = TAU * f * t, m = (1.3 + 1.4 * level) * Math.exp(-t / 0.22) * Math.sin(3.5 * p), body = Math.sin(p + m), top = 0.28 * Math.sin(2.003 * p + 0.8 * Math.exp(-t / 0.08) * Math.sin(7 * p)) * Math.exp(-t / 0.5); L[i] = 0.55 * (body + top); R[i] = 0.55 * (body + 0.8 * top * Math.cos(TAU * 0.7 * t)); }
    shape([L, R], sr, { attack: 0.0015, decay: 0.75, sustain: 0.02, release: 0.5, hold, gain: level }); return [L, R];
  } },
  solista: { release: 0.07, make(f, n, { sr, level, rnd, hold }) {
    const x = new Float32Array(n), bend = vibrato(n, sr, { cents: 16, wait: 0.22, scoop: -70 });
    osc(x, 'saw', f, 0.4, sr, { phase: rnd(), bend }); osc(x, 'pulse', f * 1.004, 0.24, sr, { phase: rnd(), bend }); sweep(x, sr, { base: 700 + f * 2, amount: 2600 * level, decay: 0.2, resonance: 0.4 });
    shape([x], sr, { attack: 0.006, decay: 0.8, sustain: 0.65, release: 0.07, hold, gain: 0.9 * level }); return [x, x];
  } },
  gusano: { release: 0.09, slides: true, glide: 0.075, make(f, n, { sr, level, rnd, hold, bend: path }) {
    const x = new Float32Array(n), bend = both(vibrato(n, sr, { rate: 5.2, cents: 13, wait: 0.3, scoop: -120 }), path);
    osc(x, 'saw', f, 0.3, sr, { phase: rnd(), bend }); osc(x, 'pulse', f * 1.003, 0.12, sr, { phase: rnd(), bend }); sweep(x, sr, { base: 900 + f * 1.3, amount: 900 * level, decay: 0.25, resonance: 0.3 }); osc(x, 'sine', f, 0.42, sr, { phase: rnd(), bend });
    shape([x], sr, { attack: 0.008, decay: 2, sustain: 0.8, release: 0.09, hold, gain: 0.95 * level }); return [x, x];
  } },
  cencerro: { release: 0.03, make(f, n, { sr, level, rnd }) {
    const x = new Float32Array(n), out = new Float32Array(n); // dos ondas que no encajan del todo, oídas por una rendija muy aguda: de ahí el sonido a metal
    osc(x, 'pulse', f, 0.5, sr, { phase: rnd() }); osc(x, 'pulse', f * 1.4815, 0.5, sr, { phase: rnd() }); const shine = slit(x, f * 4.9, 1, sr);
    for (let i = 0; i < n; i++) { const t = i / sr; out[i] = level * (1.25 * Math.tanh(3 * shine[i] + 0.18 * x[i]) * (0.6 * Math.exp(-t / 0.012) + 0.4 * Math.exp(-t / 0.1)) + 0.25 * (rnd() - 0.5) * Math.exp(-t / 0.002)) * Math.min(1, i / 12, (n - 1 - i) / 200); }
    return [out, out];
  } },
  robot: { release: 0.06, make(f, n, { sr, level, rnd, hold }) {
    const source = new Float32Array(n), out = [new Float32Array(n), new Float32Array(n)], phase = rnd(); // una onda plana que pasa por la boca: «uo-a»
    osc(source, 'saw', f, 0.5, sr, { phase }); osc(source, 'pulse', f * 1.0015, 0.3, sr, { phase: phase + 0.2, width: 0.3 });
    const from = new Float32Array(n), to = new Float32Array(n); for (const [freq, width, gain] of VOWELS.o) resonator(source, from, freq, width * 1.3, gain * 5, sr); for (const [freq, width, gain] of VOWELS.a) resonator(source, to, freq, width * 1.3, gain * 5.5, sr);
    for (let i = 0; i < n; i++) { const open = Math.min(1, i / sr / 0.11), v = Math.tanh(1.3 * (from[i] * (1 - open) + to[i] * open)) + (i < 0.03 * sr ? (rnd() - 0.5) * 0.25 * (1 - i / (0.03 * sr)) : 0); out[0][i] = v; out[1][i] = v; }
    shape(out, sr, { attack: 0.012, decay: 3, sustain: 0.75, release: 0.06, hold, gain: 0.72 * level }); return out;
  } },
  silbido: { release: 0.07, make(f, n, { sr, level, rnd, hold }) {
    const x = new Float32Array(n), air = new Float32Array(n), breath = new Float32Array(n), bend = vibrato(n, sr, { rate: 5.6, cents: 18, wait: 0.2, scoop: -110 });
    osc(x, 'sine', f, 0.6, sr, { bend }); osc(x, 'sine', 2 * f, 0.05, sr, { bend });
    for (let i = 0; i < n; i++) air[i] = rnd() - 0.5; resonator(air, breath, f, 260, 1.6, sr); for (let i = 0; i < n; i++) x[i] += breath[i];
    shape([x], sr, { attack: 0.03, decay: 3, sustain: 0.8, release: 0.07, hold, gain: level }); return [x, x];
  } },
  clavi: { release: 0.02, make(f, n, { sr, level, rnd, hold }) {
    const x = new Float32Array(n), phase = rnd(); osc(x, 'pulse', f, 0.42, sr, { phase, width: 0.14 }); osc(x, 'pulse', f * 1.001, 0.26, sr, { phase: phase + 0.37, width: 0.3 });
    sweep(x, sr, { base: 900 + f * 2.5, amount: 6000 * level * level, decay: 0.09, resonance: 0.35 });
    shape([x], sr, { attack: 0.001, decay: 0.32, sustain: 0.04, release: 0.02, hold, gain: 1.1 * level }); return [x, x];
  } },
  nylon: { release: 0.16, make(f, n, { sr, level, rnd, hold }) {
    const x = new Float32Array(n), period = sr / f - 0.5, size = Math.max(2, Math.floor(period - 0.3)), part = period - size, tune = (1 - part) / (1 + part), line = new Float32Array(size), keep = 10 ** (-3 / (f * (1.2 + 180 / f)));
    let low = 0; const soft = 0.25 + 0.55 * level, pick = Math.max(1, Math.round(size * 0.18));
    for (let i = 0; i < size; i++) { low += soft * ((rnd() * 2 - 1) - low); line[i] = low; }
    const raw = line.slice(); for (let i = 0; i < size; i++) line[i] = raw[i] - raw[(i + size - pick) % size];
    let mean = 0; for (const v of line) mean += v / size; let top = 0; for (let i = 0; i < size; i++) { line[i] -= mean; top = Math.max(top, Math.abs(line[i])); }
    let p = 0, before = 0, ax = 0, ay = 0;
    for (let i = 0; i < n; i++) { const v = line[p], mid = keep * 0.5 * (v + before); before = v; const y = tune * mid + ax - tune * ay; ax = mid; ay = y; line[p] = y; x[i] = 0.75 * v / (top || 1); if (++p === size) p = 0; }
    const body = new Float32Array(n); resonator(x, body, 118, 60, 1.6, sr); resonator(x, body, 225, 90, 1.1, sr); for (let i = 0; i < n; i++) x[i] = 0.85 * x[i] + body[i] * 0.35;
    shape([x], sr, { attack: 0.0008, decay: 6, sustain: 0.6, release: 0.16, hold, gain: level }); return [x, x];
  } },
};

/** Una nota suelta, o una frase si trae `path` (ver `glide`). Devuelve izquierda y derecha, con su cola incluida. */
export function playSynth(name, { freq, seconds, level, sr, seed = 1, path }) {
  const synth = SYNTHS[name], hold = Math.max(0.02, seconds), n = Math.ceil((hold + synth.release * 6) * sr);
  return synth.make(freq, n, { sr, level: level ** 1.25, rnd: random(seed), hold, bend: path?.length ? glide(freq, path, n, sr) : null });
}
