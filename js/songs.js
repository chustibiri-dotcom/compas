// Los temas. Un tema es un objeto normal que nunca se modifica: cada cambio devuelve otro nuevo, y así deshacer es volver al anterior.
import { LOOPS, STYLES, ROWS, loopsOf } from './loops/index.js';
import { MOODS, DEFAULT_MOOD } from './theory.js';
import { STYLE_PADS } from './pads.js';

export const COLUMNS = 8, PADS = 16, MIN_BPM = 60, MAX_BPM = 180, ROWS_COUNT = ROWS.length;
const FULL = 0.8; // volumen con el que empieza cada fila: sin subir ni bajar nada
const OWN = ['drums', 'bass', 'chords', 'melody', 'taps', 'crackle', 'audio', 'voice'];

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4);

export function newSong(styleId, { id = newId(), name } = {}) {
  const style = STYLES.find((s) => s.id === styleId) ?? STYLES[0];
  return {
    v: 1, id, name: name ?? style.song.name, style: style.id, bpm: style.song.bpm, key: style.song.key, mood: style.song.mood, swing: style.song.swing,
    rows: ROWS.map(() => ({ vol: FULL, mute: false })),
    grid: ROWS.map((row) => { const ids = loopsOf(row, style.id).map((l) => l.id); return Array.from({ length: COLUMNS }, (_, c) => (c < 4 ? ids[c] ?? null : null)); }),
    loops: {}, pads: [...STYLE_PADS[style.id]],
  };
}

export const loopOf = (song, id) => (id ? song.loops[id] ?? LOOPS[id] ?? null : null);
export const sceneOf = (song, column) => song.grid.map((row) => row[column]);
export const freeCell = (song, row) => song.grid[row].indexOf(null);
export const rowGain = ({ vol, mute }) => (mute ? 0 : (vol / FULL) ** 2);

const withRow = (song, row, cells) => ({ ...song, grid: song.grid.map((r, i) => (i === row ? cells : r)) });
export const place = (song, row, column, id) => withRow(song, row, song.grid[row].map((c, i) => (i === column ? id : c)));
export const clear = (song, row, column) => place(song, row, column, null);
/** Cambia dos casillas de sitio dentro de su fila. */
export const move = (song, row, from, to) => withRow(song, row, song.grid[row].map((c, i, all) => (i === from ? all[to] : i === to ? all[from] : c)));
export const setRow = (song, row, patch) => ({ ...song, rows: song.rows.map((r, i) => (i === row ? { ...r, ...patch } : r)) });
export const setPad = (song, slot, sound) => ({ ...song, pads: song.pads.map((p, i) => (i === slot ? sound : p)) });

/** Mete un loop propio en la casilla pedida, o en el primer hueco de su fila. Si no hay hueco, column es -1 y no se guarda. */
export function addLoop(song, loop, column = freeCell(song, ROWS.indexOf(loop.row))) {
  const row = ROWS.indexOf(loop.row), id = `mio-${newId()}`;
  if (column < 0) return { song, id: null, column: -1 };
  return { song: place({ ...song, loops: { ...song.loops, [id]: { ...loop, id } } }, row, column, id), id, column };
}
export const editLoop = (song, id, patch) => ({ ...song, loops: { ...song.loops, [id]: { ...song.loops[id], ...patch } } });

/** Loops propios que están puestos en alguna casilla. */
export const ownLoops = (song) => { const used = new Set(song.grid.flat()); return Object.values(song.loops).filter((l) => used.has(l.id)); };
/** Grabaciones y archivos que usa el tema. */
export const audioOf = (song) => new Set(Object.values(song.loops).map((l) => l.audio).filter(Boolean));

/** «Mi voz 1», «Mi voz 2»… */
export function nextName(song, base) {
  const taken = new Set(Object.values(song.loops).map((l) => l.name)); let n = 1;
  while (taken.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

const wrap = (n) => ((Math.round(n) % 12) + 12) % 12;
/** La menor y Do mayor tienen las mismas notas: todo se compara por su menor. */
export const rootOf = ({ key, mood }) => wrap(MOODS[mood]?.minor ? key : key + 9);
/** Semitonos, los menos posibles, para llevar un sonido al tono del tema. */
export function tuneShift(root, song) { if (root === null || root === undefined) return 0; const up = wrap(rootOf(song) - root); return up > 6 ? up - 12 : up; }

const number = (value, min, max, fallback) => (Number.isFinite(Number(value)) && value !== null && value !== '' ? Math.min(max, Math.max(min, Number(value))) : fallback);
const text = (value, fallback, max = 40) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback);

/** Revisa un tema que llega de fuera (una copia, una versión antigua): lo que no se entiende se quita. */
export function cleanSong(raw) {
  const base = newSong(raw?.style, { id: text(raw?.id, newId()) }), loops = {};
  for (const [id, loop] of Object.entries(raw?.loops ?? {})) if (loop && OWN.includes(loop.kind) && ROWS.includes(loop.row)) loops[id] = { ...loop, id, name: text(loop.name, 'Loop', 24) };
  const used = new Set((Array.isArray(raw?.grid) ? raw.grid : []).flat()); for (const id of Object.keys(loops)) if (!used.has(id)) delete loops[id]; // quitados de la rejilla: solo hacían falta para deshacer
  const known = (id, row) => { const loop = loops[id] ?? LOOPS[id]; return loop?.row === ROWS[row] ? id : null; };
  return {
    v: 1, id: base.id, ...(Number.isFinite(raw?.created) && { created: raw.created }), style: base.style, name: text(raw?.name, base.name), bpm: number(raw?.bpm, MIN_BPM, MAX_BPM, base.bpm), key: wrap(number(raw?.key, -1200, 1200, base.key)),
    mood: MOODS[raw?.mood] ? raw.mood : MOODS[base.mood] ? base.mood : DEFAULT_MOOD, swing: number(raw?.swing, 0, 0.4, base.swing),
    rows: ROWS.map((_, i) => ({ vol: number(raw?.rows?.[i]?.vol, 0, 1, FULL), mute: Boolean(raw?.rows?.[i]?.mute) })),
    grid: ROWS.map((_, r) => Array.from({ length: COLUMNS }, (__, c) => (Array.isArray(raw?.grid?.[r]) ? known(raw.grid[r][c], r) : null))),
    loops, pads: Array.from({ length: PADS }, (_, i) => text(raw?.pads?.[i], base.pads[i])),
  };
}
