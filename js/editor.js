// Lo que se ve y se toca al editar un loop: filas de casillas, sea batería, bajo, acordes o melodía.
import { STEPS, fill, readDrums, readLine, writeLine, toggleDrum, putNote, cutNote } from './patterns.js';
import { PIECES, piecesOf } from './sounds.js';
import { degreeOf, tokenOf, loopBars } from './render.js';
import { KEYS, melodyNote } from './theory.js';
import { loopsOf } from './loops/index.js';

/** Con qué se pinta: en la batería, la fuerza; en las notas, lo que duran (en casillas). */
export const BRUSHES = { drums: [['X', 'Fuerte'], ['x', 'Normal'], ['o', 'Suave'], ['r', 'Doble'], ['t', 'Tresillo']], notes: [[1, 'Corta'], [2, 'Media'], [4, 'Larga'], [8, 'Muy larga']] };
const BASIC = { bateria: ['bombo', 'caja', 'palmas', 'charles', 'abierto', 'aro'], percusion: ['shaker', 'conga', 'tumba', 'bongo', 'cencerro', 'palmada'] };
const NAMES = { 9: 'Muy aguda', 8: 'Aguda', 7: 'Séptima', 6: 'Sexta', 5: 'Quinta', 4: 'Cuarta', 3: 'Tercera', 2: 'Segunda', 1: 'Base', l: 'Grave', A: 'Enlace ↓', a: 'Enlace ↑', m: 'Apagada' };
const SPANISH = ['espanola', 'nylon'], BASS = [...'9876543Aa21lm'], SHOWN = { bass: [...'87531l'], chords: [...'xo54321'] };

const isLine = (loop) => typeof loop.line === 'string';
export const isEmpty = (loop) => (loop.hits ? !loop.hits.length : isLine(loop) ? !/[^.\-/\s|]/.test(loop.line) : !Object.keys(loop.parts ?? {}).length);

/** Compases que se escriben. Un bajo de uno se repite en los cuatro acordes del tema, así que no es lo mismo que lo que dura. */
export const unitOf = (loop) => (isLine(loop) ? loop.line.length / STEPS : loop.bars);

/** Un loop vacío para una fila, con el sonido propio del estilo del tema. */
export function blank(row, song) {
  const model = loopsOf(row, song.style)[row === 'bajo' ? 1 : 0] ?? loopsOf(row)[0];
  if (row === 'bateria' || row === 'percusion') return { kind: 'drums', row, name: '', kit: row === 'bateria' ? model.kit : 'percu', parts: {}, bars: 1 };
  const { sound, kind } = model.sound ? model : loopsOf(row).find((l) => l.sound), line = '.'.repeat((kind === 'melody' ? 2 : 1) * STEPS);
  return { kind, row, name: '', sound, line, bars: 4, ...(row === 'voz' && kind === 'chords' && { voices: 3, center: 64 }) };
}

/** Un loop cualquiera, listo para editar: todas sus líneas escritas enteras. Null si no se puede (un audio, el ruido de vinilo). */
export function openLoop(loop) {
  if (!loop.parts && !isLine(loop) && !loop.hits) return null;
  const bars = loopBars(loop), { style: _style, ...rest } = loop, whole = isLine(loop) && fill(loop.line, bars);
  return resize({ ...rest, bars }, whole ? [1, 2, 4, 8].find((unit) => unit >= bars || whole === fill(whole.slice(0, unit * STEPS), bars)) : bars);
}

/** Cambia los compases que se escriben: al alargar se repite, al acortar se queda el principio. */
export function resize(loop, bars) {
  if (loop.hits) { const old = loop.bars * STEPS, size = bars * STEPS, times = Math.max(1, Math.ceil(size / old)); return { ...loop, bars, hits: Array.from({ length: times }, (_, i) => loop.hits.map((hit) => ({ ...hit, step: hit.step + i * old }))).flat().filter((hit) => hit.step < size) }; }
  if (isLine(loop)) return { ...loop, bars: Math.max(loop.bars, bars), line: tidy(fill(loop.line, bars), bars) };
  return { ...loop, bars, parts: Object.fromEntries(Object.entries(loop.parts).map(([part, line]) => [part, fill(line, bars)])) };
}
/** Una nota no puede seguir sonando si no ha empezado. */
const tidy = (line, bars) => writeLine(readLine(line, bars), bars);

/** Filas del editor: { id, name, home? }. Las de notas van de agudo a grave. `all`: también las que no se usan. */
export function lanesOf(loop, song, { all = false } = {}) {
  if (loop.kind === 'drums') {
    const pieces = piecesOf(loop.kit), used = Object.keys(loop.parts), basic = BASIC[loop.kit === 'percu' ? 'percusion' : 'bateria'];
    const shown = pieces.filter((p) => all || basic.includes(p) || used.includes(p)), other = used.filter((p) => !pieces.includes(p));
    return [...basic.filter((p) => shown.includes(p)), ...shown.filter((p) => !basic.includes(p)), ...other].map((id) => ({ id, name: PIECES[id]?.[0] ?? id }));
  }
  const used = new Set(readLine(loop.line, unitOf(loop)).map((n) => n.token));
  if (loop.kind === 'melody') {
    const { scale = 5 } = loop, degrees = [...used].map(degreeOf).filter((d) => d !== null), top = Math.max(7, ...degrees), low = Math.min(0, ...degrees);
    return Array.from({ length: top - low + 1 }, (_, i) => top - i).map((d) => ({ id: tokenOf(d), name: song ? KEYS[melodyNote(d, { ...song, bar: 0, notes: scale }) % 12] : '', home: d % scale === 0 }));
  }
  if (loop.kind === 'bass') return BASS.filter((t) => SHOWN.bass.includes(t) || used.has(t) || all).map((id) => ({ id, name: NAMES[id], home: id === '1' || id === '8' }));
  const extra = [...used].filter((t) => !SHOWN.chords.includes(t) && !'Xkr'.includes(t)).sort().reverse();
  return [...(used.has('X') ? [{ id: 'X', name: 'Fuerte' }] : []), { id: 'x', name: 'Acorde', home: true }, { id: 'o', name: 'Suave' }, ...(used.has('k') || loop.sound === 'guitarra' ? [{ id: 'k', name: 'Apagado' }] : []), ...(used.has('r') || SPANISH.includes(loop.sound) ? [{ id: 'r', name: 'Rasgueado' }] : []), ...[...extra, ...'54321'].map((id) => ({ id, name: `Nota ${id}` }))];
}

/** Una fila sola, para oírla: justo la nota que pone, sin acomodarla al acorde. */
export const alone = ({ kind, row, sound, style, scale }, lane) => ({ kind, row, sound, style, ...(scale && { scale }), line: `${lane}---${'.'.repeat(STEPS - 4)}`, bars: 1, name: '', id: 'nota', exact: true });

/** Lo que hay en una casilla: null o { on, start, level, hits }. */
export function cellAt(loop, lane, step) {
  if (loop.kind === 'drums') { const hit = loop.parts[lane] && cached(loop, () => new Map(readDrums(loop.parts, loop.bars).map((e) => [`${e.part}/${e.step}`, e]))).get(`${lane}/${step}`); return hit ? { on: true, level: hit.level, hits: hit.hits, start: true } : null; }
  const note = cached(loop, () => readLine(loop.line, unitOf(loop))).find((n) => n.token === lane && step >= n.step && step < n.step + n.length);
  return note ? { on: true, level: 1, hits: 1, start: note.step === step } : null;
}
const memory = new WeakMap(); // los loops no se modifican nunca: lo leído de uno vale siempre
const cached = (loop, make) => { if (!memory.has(loop)) memory.set(loop, make()); return memory.get(loop); };

/** Marca una casilla (o la borra, si ya estaba igual). `brush`: fuerza en la batería, casillas que dura en las notas. */
export function paint(loop, lane, step, brush) {
  if (loop.kind === 'drums') return { ...loop, parts: toggleDrum(loop.parts, lane, step, brush, loop.bars) };
  const unit = unitOf(loop), notes = readLine(loop.line, unit), inside = notes.find((n) => n.token === lane && step > n.step && step < n.step + n.length);
  if (inside) { cutNote(inside, step); return { ...loop, line: writeLine(notes, unit) }; } // tocar una nota larga por la mitad la acorta
  return { ...loop, line: putNote(loop.line, step, lane, brush, unit) };
}

/** Apunta un sample tocado en directo en la casilla más cercana. `position`: { bar, part } del reloj. */
export function addTap(loop, { bar, part }, sample, level = 1) {
  const size = loop.bars * STEPS, step = ((bar * STEPS + Math.round(part * STEPS)) % size + size) % size;
  return { ...loop, hits: [...loop.hits.filter((h) => h.step !== step || h.sample !== sample), { step, sample, level, pan: 0 }].sort((a, b) => a.step - b.step) };
}
