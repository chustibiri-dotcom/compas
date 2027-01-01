// Toca una partitura y devuelve el loop en audio, listo para repetirse sin costura.
import { STEPS, readDrums, readLine, barsOf } from './patterns.js';
import { voicings, melodyNote, bassNote, chordTones } from './theory.js';
import { SOUNDS, KITS, PIECES, STAND_IN, isSynth } from './sounds.js';
import { playSynth, SYNTHS } from './synths.js';
import { random, seedOf, loudness, gainLoop, softLimit, peakOf, dbToGain, filterLoop, driveLoop, crushLoop, chorusLoop, wobbleLoop, echoLoop, roomLoop, pumpLoop, panLoop } from './dsp.js';

/** Sonoridad de cada fila: la mezcla sale equilibrada se combinen los loops que se combinen. */
export const ROW_LEVEL = { bateria: -15, percusion: -22, bajo: -18, acordes: -21.5, melodia: -21.5, voz: -18 };

export const barFrames = (bpm, sr) => Math.round(240 / bpm * sr);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Suma un sonido en un punto del loop; lo que se sale por el final entra por el principio. */
function place([L, R], left, right, { at, gain = 1, pan = 0, ratio = 1, hold = Infinity, release = 400, attack = 0, bright = 1 }) {
  const n = L.length, size = left.length, stereo = right !== left, turn = (pan + 1) * Math.PI / 4;
  const gl = gain * (stereo ? Math.min(1, 1 - pan) : Math.SQRT2 * Math.cos(turn)), gr = gain * (stereo ? Math.min(1, 1 + pan) : Math.SQRT2 * Math.sin(turn));
  const start = Math.ceil(at - 1e-6), fall = Math.exp(-1 / Math.max(1, release));
  let pos = Math.max(0, start - at) * ratio, env = 1, a = 0, b = 0, j = ((start % n) + n) % n;
  if (pos < 1e-6) pos = 0;
  for (let i = 0; pos < size - 1; i++, pos += ratio) {
    if (i > hold) { env *= fall; if (env < 0.0004) break; }
    const k = pos | 0, f = pos - k, g = attack && i < attack ? env * i / attack : env;
    let l, r = 0;
    if (f === 0) { l = left[k]; if (stereo) r = right[k]; } else {
      const w0 = -0.5 * f + f * f - 0.5 * f * f * f, w1 = 1 - 2.5 * f * f + 1.5 * f * f * f, w2 = 0.5 * f + 2 * f * f - 1.5 * f * f * f, w3 = -0.5 * f * f + 0.5 * f * f * f;
      const p = k ? k - 1 : 0, q = k + 1 < size ? k + 1 : size - 1, s = k + 2 < size ? k + 2 : size - 1;
      l = left[p] * w0 * (k ? 1 : 0) + left[k] * w1 + left[q] * w2 + left[s] * w3;
      if (stereo) r = right[p] * w0 * (k ? 1 : 0) + right[k] * w1 + right[q] * w2 + right[s] * w3;
    }
    if (bright < 1) { a += bright * (l - a); l = a; if (stereo) { b += bright * (r - b); r = b; } }
    L[j] += l * g * gl; R[j] += (stereo ? r : l) * g * gr;
    if (++j === n) j = 0;
  }
}

const NOTE_LEVEL = 0.78, CUT = 0.004;

/** Todo lo que hace falta para tocar notas con un instrumento, sea muestreado o sintetizado. */
function player(out, sound, bank, sr, rnd) {
  const info = SOUNDS[sound] ?? {}, loose = info.loose ?? 0;
  const samples = isSynth(sound) ? null : bank.notes(sound);
  return ({ midi, at, frames, level, pan = 0, extra = 0, cut = false, path = [] }) => {
    const when = at + (loose ? (rnd() - 0.4) * loose * sr : 0) + extra, force = Math.min(1, level * (loose ? 0.94 + rnd() * 0.12 : 1));
    if (!samples) {
      const [left, right] = playSynth(sound, { freq: hz(midi), seconds: frames / sr, level: force, sr, seed: Math.floor(rnd() * 1e9), path: path.map(([from, note, time]) => [(from - at) / sr, hz(note), time / sr]) });
      place(out, left, right, { at: Math.round(when), pan });
      return;
    }
    if (!samples.notes.length) return;
    const nearest = (notes) => notes.reduce((best, note) => (Math.abs(note[0] - midi) < Math.abs(best[0] - midi) ? note : best));
    let [base, data] = nearest(samples.notes);
    if (info.hand) { // la misma nota, a veces desde la grabación de al lado: dos púas seguidas nunca suenan iguales
      const others = samples.notes.filter(([note]) => note !== base && Math.abs(note - midi) <= 4);
      if (others.length && rnd() < 0.45) [base, data] = nearest(others);
    }
    const width = info.pan ? Math.max(-1, Math.min(1, (midi - 60) / 24)) * info.pan : 0;
    place(out, data, data, {
      at: when, ratio: 2 ** ((midi - base) / 12) * samples.sr / sr, gain: force ** 1.25, pan: pan + width,
      hold: frames, release: (cut ? CUT : info.release ?? 0.08) * sr, attack: (info.attack ?? 0) * sr, bright: 1 - (info.dull ?? 0) * (1 - force),
    });
  };
}

/** Junta las notas que resbalan de una a otra: cada frase se toca de un tirón. Un instrumento que no sabe resbalar las toca sueltas. */
function phrases(notes, sound) {
  const { slides, glide } = SYNTHS[sound] ?? {}, out = [];
  notes.forEach((note, i) => {
    const before = notes[i - 1], follows = slides && before && before.step + before.length === note.step && note.token !== 'm' && before.token !== 'm';
    if (follows && (before.slide || (glide && before.token !== note.token))) out.at(-1).push(note); else out.push([note]);
  });
  return out;
}
/** El camino del tono en una frase. Con barra, resbala mientras dura la barra; sin ella, al llegar a la nota nueva. */
const pathOf = (phrase, midi, { when, sr, sound }) => phrase.slice(1).map((note, i) => { const { slide = 0 } = phrase[i], from = when(note.step - slide); return [from, midi(note), slide ? when(note.step) - from : SYNTHS[sound].glide * sr]; });

/** Fuerza natural de una nota según dónde cae: los tiempos pesan un poco más. */
const accent = (step) => NOTE_LEVEL + (step % 16 === 0 ? 0.14 : step % 4 === 0 ? 0.08 : step % 2 ? -0.06 : 0);

function drums(out, loop, ctx) {
  const { bank, sr, when, rnd, bars } = ctx, kit = bank.kit(loop.kit), loose = (loop.loose ?? KITS[loop.kit]?.loose ?? 0) * sr;
  const events = readDrums(loop.parts, bars), ratio = kit.sr / sr, total = out[0].length;
  const closing = events.filter((e) => e.part === 'charles' || e.part === 'charles2').map((e) => when(e.step)).sort((a, b) => a - b);
  for (const { step, part, level, hits, span = 1 } of events) {
    // Los golpes flojos tienen su propia grabación: un golpe suave no es uno fuerte más bajito.
    const soft = part === 'caja' && level < 0.6 && 'cajasuave' in kit.pieces ? 'cajasuave' : part === 'charles' && level < 0.6 && 'charles2' in kit.pieces ? 'charles2' : part === 'shaker' && level < 0.6 && 'shaker2' in kit.pieces ? 'shaker2' : part;
    const data = kit.pieces[soft] ?? kit.pieces[STAND_IN[part]];
    if (!data) continue;
    const force = soft !== part ? 0.95 : level, slot = span * total / bars / STEPS, late = (loop.late?.[part] ?? 0) / 1000 * sr;
    for (let h = 0; h < hits; h++) {
      const at = when(step) + h * slot / hits + late + (loose ? (rnd() - 0.4) * loose : 0);
      const next = part === 'abierto' ? closing.find((t) => t > at + 10) : undefined;
      place(out, data, data, {
        at: Math.max(0, at), ratio: ratio * (loose ? 0.99 + rnd() * 0.02 : 1), pan: PIECES[part]?.[1] ?? 0,
        gain: force ** 1.3 * (loose ? 0.93 + rnd() * 0.14 : 1) * (hits > 1 ? 0.72 + 0.28 * h / (hits - 1) : 1), hold: next === undefined ? Infinity : next - at, release: 0.012 * sr,
      });
    }
  }
}

function taps(out, loop, { bank, sr, when }) {
  for (const { step, sample, level = 1, pan = 0, shift = 0 } of loop.hits) {
    const sound = bank.sample(sample); if (!sound) continue;
    place(out, sound.channels[0], sound.channels[1] ?? sound.channels[0], { at: when(step), ratio: sound.sr / sr * 2 ** (shift / 12), gain: level, pan });
  }
}

function bass(out, loop, { song, sr, when, rnd, bank, bars }) {
  const play = player(out, loop.sound, bank, sr, rnd), notes = readLine(loop.line, bars);
  // Los bajos grabados apenas traen la nota fundamental: se dobla con un grave puro, como en un estudio.
  const weight = SOUNDS[loop.sound]?.weight ?? 0, under = weight && player(out, 'sub', bank, sr, rnd);
  const groups = phrases(notes, loop.sound), midi = ({ step, token }) => bassNote(token, { ...song, bar: Math.floor(step / STEPS) }) + 12 * (loop.octave ?? 0);
  groups.forEach((phrase, i) => {
    const [note] = phrase, last = phrase.at(-1), at = when(note.step), dead = note.token === 'm', end = when(last.step + last.length), next = groups[i + 1] ? when(groups[i + 1][0].step) : Infinity;
    const frames = dead ? 0.035 * sr : Math.max(0.03 * sr, (end - at) * (loop.gate ?? 0.94));
    const what = { midi: midi(dead ? { ...note, token: '1' } : note), at, frames: Math.min(frames, next - at - 0.002 * sr), level: accent(note.step) * (dead ? 0.6 : 1), cut: next - end < 4, path: pathOf(phrase, midi, { when, sr, sound: loop.sound }) };
    play(what);
    if (under && !dead) under({ ...what, level: what.level * weight });
  });
}

const CHORD_LEVEL = { X: 0.98, x: 0.78, o: 0.5 };

function chords(out, loop, { song, sr, when, rnd, bank, bars }) {
  const { color = 1, voices = 4, center = 60, low = false, pedal = false } = loop, play = player(out, loop.sound, bank, sr, rnd);
  const wheel = voicings(song.key, song.mood, { color, voices, center }), strum = (loop.strum ?? SOUNDS[loop.sound]?.strum ?? 0) * sr, slot = out[0].length / bars / STEPS;
  let up = false;
  for (const { step, token, length } of readLine(loop.line, bars)) {
    const bar = Math.floor(step / STEPS), notes = wheel[bar % 4], at = when(step), held = Math.max(0.03 * sr, (when(step + length) - at) * (loop.gate ?? 0.96));
    if (token === 'k') { // rasgueo apagado
      const scratch = bank.notes('chasquido'); scratch?.notes.slice(1, 4).forEach(([, data], i) => place(out, data, data, { at: at + i * 0.004 * sr, ratio: scratch.sr / sr, gain: 0.5, hold: 0.05 * sr, release: 0.02 * sr })); continue;
    }
    if (token === 'r') { // rasgueado: golpes seguidos de media casilla, cada vez más fuertes, abajo y arriba
      const strokes = length * 2, gap = (when(step + length) - at) / strokes;
      for (let n = 0; n < strokes; n++) (n % 2 ? notes.toReversed() : notes).forEach((midi, i) => play({ midi, at: at + n * gap, frames: gap * 1.3, level: 0.42 + 0.4 * n / (strokes - 1), extra: i * strum * 0.3 }));
      up = false; continue;
    }
    if (CHORD_LEVEL[token]) {
      const hand = SOUNDS[loop.sound]?.hand, back = up && strum, level = CHORD_LEVEL[token] * (0.9 + 0.1 * (step % 4 === 0)) * (hand && back ? 0.88 : 1), order = back ? notes.toReversed() : notes;
      const pace = strum * (hand ? 0.7 + 0.6 * rnd() : 1); // la mano no siempre va a la misma prisa, y hacia arriba no llega a la cuerda más grave
      (hand && back && order.length > 3 ? order.slice(0, -1) : order).forEach((midi, i) => play({ midi, at, frames: held, level: level * (1 - 0.04 * i), extra: i * pace }));
      up = !up;
      if (low) play({ midi: 36 + (((chordTones(song.key, song.mood, bar, 0)[0] - 36) % 12) + 12) % 12, at, frames: held, level: level * 0.9 });
    } else {
      const index = Number(token) - 1; if (!(index >= 0)) continue;
      const midi = notes[index % notes.length] + 12 * Math.floor(index / notes.length);
      play({ midi, at, frames: pedal ? (STEPS - step % STEPS) * slot : held, level: accent(step) });
    }
  }
}

/** Un signo de la melodía → grado: 0-9, letras minúsculas por debajo de la tónica (e es -1) y mayúsculas por encima (A es 10). */
export const degreeOf = (token) => (/[0-9]/.test(token) ? Number(token) : /[a-e]/.test(token) ? token.charCodeAt(0) - 102 : /[A-E]/.test(token) ? token.charCodeAt(0) - 55 : null);
export const tokenOf = (degree) => (degree < 0 ? String.fromCharCode(102 + degree) : degree < 10 ? String(degree) : String.fromCharCode(55 + degree));

function melody(out, loop, { song, sr, when, rnd, bank, bars }) {
  const play = player(out, loop.sound, bank, sr, rnd), center = loop.center ?? 72, notes = readLine(loop.line, bars);
  const groups = phrases(notes.filter((note) => degreeOf(note.token) !== null), loop.sound), seven = { notes: loop.scale ?? 5 };
  const strong = (note) => !loop.exact && (note.length >= 3 || note.step % 16 === 0 || (note.step % 4 === 0 && note.length >= 2));
  groups.forEach((phrase, i) => {
    const [note] = phrase, last = phrase.at(-1), at = when(note.step), next = groups[i + 1] ? when(groups[i + 1][0].step) : Infinity;
    const frames = Math.min(Math.max(0.04 * sr, (when(last.step + last.length) - at) * (loop.gate ?? 0.97)), loop.ring ? Infinity : next - at);
    for (const [k, more] of [0, ...(loop.harmony ?? [])].entries()) {
      const midi = (n) => melodyNote(degreeOf(n.token) + more, { ...song, ...seven, bar: Math.floor(n.step / STEPS), center, strong: strong(n) || k > 0 });
      play({ midi: midi(note), at, frames: loop.ring ? frames + loop.ring * sr : frames, level: accent(note.step) * (k ? 0.72 : 1), pan: k ? 0.3 * (k % 2 ? 1 : -1) : 0, path: pathOf(phrase, midi, { when, sr, sound: loop.sound }) });
    }
  });
}

/** Disco viejo: un fondo de roce y chasquidos sueltos. */
function crackle(out, loop, { sr, rnd }) {
  const n = out[0].length;
  for (const x of out) { let low = 0; for (let i = 0; i < n; i++) { low += 0.35 * ((rnd() - 0.5) * 0.02 - low); x[i] += low; } }
  for (let count = Math.round(n / sr * 11); count > 0; count--) {
    const at = Math.floor(rnd() * n), level = 0.04 + 0.5 * rnd() ** 5, fall = 0.55 + 0.35 * rnd(), side = rnd();
    for (let k = 0, v = level * (rnd() < 0.5 ? -1 : 1); k < 24 && Math.abs(v) > 0.001; k++, v *= -fall) { const j = (at + k) % n; out[0][j] += v * (1.4 - side); out[1][j] += v * (0.4 + side); }
  }
}

const PLAY = { drums, bass, chords, melody, taps, crackle };

export function effects(out, fx, song, sr, bar) {
  const n = out[0].length, bars = n / bar;
  if (fx.drive) driveLoop(out, fx.drive);
  if (fx.crush) crushLoop(out, sr, fx.crush === true ? {} : fx.crush);
  if (fx.low) filterLoop(out, 'highpass', fx.low, 0.7, sr);
  if (fx.high) filterLoop(out, 'lowpass', fx.high, fx.q ?? 0.7, sr);
  if (fx.chorus) chorusLoop(out, sr, fx.chorus === true ? {} : fx.chorus);
  if (fx.wobble) wobbleLoop(out, sr, { cents: fx.wobble, cycles: Math.max(1, Math.round(bars)) });
  if (fx.pan) panLoop(out, Math.max(1, Math.round(bars * 2)), fx.pan);
  if (fx.pump) pumpLoop(out, Math.round(bar / 4), fx.pump);
  if (fx.echo) echoLoop(out, sr, { seconds: (fx.echo.steps ?? 3) * bar / STEPS / sr, feedback: fx.echo.feedback ?? 0.35, mix: fx.echo.mix ?? 0.3, tone: fx.echo.tone ?? 3000 });
  if (fx.room) roomLoop(out, sr, { seconds: 0.35 + fx.room * 1.2, mix: 0.1 + fx.room * 0.4 });
}

export const TONAL = ['bass', 'chords', 'melody'];
/** Compases que ocupa un loop: los que siguen los acordes duran la rueda entera. */
export const loopBars = (loop) => loop.bars ?? (TONAL.includes(loop.kind) ? 4 : barsOf(loop.parts ?? '.'));

export function renderLoop(loop, song, bank, sr) {
  const bars = loopBars(loop), bar = barFrames(song.bpm, sr), n = bars * bar, out = [new Float32Array(n), new Float32Array(n)];
  const swing = (loop.swing ?? song.swing ?? 0), size = bar / STEPS, when = (step) => (step + (step % 2 ? swing : 0)) * size;
  PLAY[loop.kind](out, loop, { song, bank, sr, bars, when, rnd: random(seedOf(loop.id ?? 'loop')) });
  return finish(out, loop, song, sr, bar);
}

/** Efectos propios del loop y volumen de su fila. También lo usan los loops grabados o traídos de fuera. */
export function finish(out, loop, song, sr, bar) {
  if (peakOf(out) > 1e-5) {
    if (loop.fx) { gainLoop(out, 0.5 / peakOf(out)); effects(out, loop.fx, song, sr, bar); }
    gainLoop(out, dbToGain(ROW_LEVEL[loop.row] + (loop.gain ?? 0) - loudness(out, sr)));
    if (loop.row === 'bateria') softLimit(out, 0.45, 0.76); else if (peakOf(out) > 0.8) softLimit(out);
  }
  return { channels: out, bars: out[0].length / bar, sr };
}
