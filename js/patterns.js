// Partituras de texto: 16 casillas por compás. Los espacios y las barras solo ayudan a leer.
//   Golpes:  X fuerte · x normal · o suave · r dos golpes · R tres golpes · t tres golpes en dos casillas · . nada
//   Notas:   un signo por nota · - la alarga · / resbala hasta la siguiente · . silencio
export const STEPS = 16;

const LEVEL = { X: 1, x: 0.75, o: 0.45, r: 0.7, R: 0.7, t: 0.7 }, HITS = { r: 2, R: 3, t: 3 }, SPAN = { t: 2 };
const clean = (text) => text.replace(/[\s|]/g, '');

/** Repite la línea hasta llenar los compases pedidos (o la corta). */
export function fill(text, bars) {
  const line = clean(text), size = bars * STEPS;
  return line ? line.repeat(Math.ceil(size / line.length)).slice(0, size) : '.'.repeat(size);
}

export function barsOf(score) {
  const lines = typeof score === 'string' ? [score] : Object.values(score);
  return Math.max(1, ...lines.map((line) => Math.ceil(clean(line).length / STEPS)));
}

export function readDrums(parts, bars) {
  const events = [];
  for (const [part, text] of Object.entries(parts)) {
    [...fill(text, bars)].forEach((c, step) => { if (LEVEL[c]) events.push({ step, part, level: LEVEL[c], hits: HITS[c] ?? 1, ...(SPAN[c] && { span: SPAN[c] }) }); });
  }
  return events.sort((a, b) => a.step - b.step);
}

export function writeDrums(events, bars) {
  const parts = {};
  for (const { step, part, level, hits, span } of events) {
    parts[part] ??= Array(bars * STEPS).fill('.');
    parts[part][step] = hits > 1 ? (span ? 't' : hits === 2 ? 'r' : 'R') : Object.keys(LEVEL).find((c) => LEVEL[c] === level) ?? 'x';
  }
  return Object.fromEntries(Object.entries(parts).map(([part, line]) => [part, line.join('')]));
}

export function readLine(text, bars) {
  const notes = [];
  let open = null;
  [...fill(text, bars)].forEach((c, step) => {
    if (c === '-' || c === '/') { if (open) { open.length++; if (c === '/') open.slide = (open.slide ?? 0) + 1; else delete open.slide; } return; }
    open = c === '.' ? null : { step, token: c, length: 1 };
    if (open) notes.push(open);
  });
  return notes;
}

export function writeLine(notes, bars) {
  const line = Array(bars * STEPS).fill('.');
  for (const { step, token, length, slide = 0 } of notes) {
    line[step] = token;
    for (let i = 1; i < length && step + i < line.length; i++) line[step + i] = i >= length - slide ? '/' : '-';
  }
  return line.join('');
}

/** Segundo en que cae una casilla. El balanceo (0 a 0,4) retrasa las impares esa parte de casilla. */
export function stepSeconds(step, bpm, swing = 0) {
  const size = 60 / bpm / 4;
  return step * size + (step % 2 ? swing * size : 0);
}

/** Enciende una casilla con esa fuerza; si ya la tenía, la apaga. */
export function toggleDrum(parts, part, step, char, bars) {
  const line = [...fill(parts[part] ?? '.', bars)];
  line[step] = line[step] === char ? '.' : char;
  const next = { ...parts, [part]: line.join('') };
  if (line.every((c) => c === '.')) delete next[part];
  return next;
}

/** Acaba una nota en esa casilla. Si resbalaba, deja de hacerlo. */
export function cutNote(note, step) { note.length = step - note.step; delete note.slide; }

/** Pone una nota; si ya empezaba ahí la misma, la quita. */
export function putNote(text, step, token, length, bars) {
  const notes = readLine(text, bars), same = notes.find((n) => n.step === step && n.token === token);
  if (same) return writeLine(notes.filter((n) => n !== same), bars);
  const kept = notes.filter((n) => n.step !== step);
  for (const n of kept) if (n.step < step && n.step + n.length > step) cutNote(n, step);
  const next = Math.min(bars * STEPS, ...kept.filter((n) => n.step > step).map((n) => n.step));
  return writeLine([...kept, { step, token, length: Math.min(length, next - step) }].sort((a, b) => a.step - b.step), bars);
}
