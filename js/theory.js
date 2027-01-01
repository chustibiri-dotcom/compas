// Escalas, acordes y progresiones: lo que hace que cualquier loop suene afinado con cualquier otro.
export const KEYS = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const PENTA = { minor: [0, 3, 5, 7, 10], major: [0, 2, 4, 7, 9] };

/** Clases de acorde. Las notas van de la más propia a la más adornada: tríada, séptima, novena. */
const QUALITY = {
  m: [0, 3, 7, 10, 14],   // menor
  M: [0, 4, 7, 11, 14],   // mayor
  D: [0, 4, 7, 10, 14],   // dominante
  H: [0, 4, 7, 10, 13],   // dominante que tira hacia un acorde menor
  N: [0, 3, 7, 10, 17],   // menor cuya novena se sale de la escala: se adorna con la cuarta
  B: [0, 3, 6, 10, 17],   // semidisminuido
};

/** «Aire» de un tema: su escala y los cuatro acordes, uno por compás. */
export const MOODS = {
  melancolico: { name: 'Melancólico', minor: true, scale: MINOR, chords: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'D']] },
  oscuro: { name: 'Oscuro', minor: true, scale: MINOR, chords: [[0, 'm'], [8, 'M'], [5, 'm'], [7, 'H', HARMONIC]] },
  suave: { name: 'Suave', minor: false, scale: MAJOR, chords: [[2, 'm'], [7, 'D'], [0, 'M'], [9, 'm']] },
  alegre: { name: 'Alegre', minor: false, scale: MAJOR, chords: [[0, 'M'], [7, 'D'], [9, 'm'], [5, 'M']] },
  playa: { name: 'Playa', minor: false, scale: MAJOR, chords: [[0, 'M'], [5, 'M'], [7, 'D'], [5, 'M']] },
  fiesta: { name: 'Fiesta', minor: true, scale: DORIAN, chords: [[0, 'm'], [5, 'D'], [0, 'm'], [5, 'D']] },
  andaluz: { name: 'Andaluz', minor: true, scale: MINOR, chords: [[0, 'm'], [10, 'D'], [8, 'M'], [7, 'H', HARMONIC]] },
  nocturno: { name: 'Nocturno', minor: true, scale: MINOR, chords: [[0, 'm'], [5, 'm'], [2, 'B'], [7, 'H', HARMONIC]] },
  calido: { name: 'Cálido', minor: false, scale: MAJOR, chords: [[5, 'M'], [4, 'N'], [2, 'm'], [0, 'M']] },
  futuro: { name: 'Futurista', minor: true, scale: MINOR, chords: [[0, 'm'], [0, 'm'], [8, 'M'], [10, 'D']] },
  peligro: { name: 'Peligroso', minor: true, scale: MINOR, chords: [[0, 'm'], [0, 'm'], [1, 'M', PHRYGIAN], [7, 'H', HARMONIC]] },
  hipnotico: { name: 'Hipnótico', minor: true, scale: MINOR, chords: [[0, 'm'], [0, 'm'], [0, 'm'], [8, 'M']] },
};
export const DEFAULT_MOOD = 'melancolico';

const pc = (n) => ((n % 12) + 12) % 12;
const moodOf = (id) => MOODS[id] ?? MOODS[DEFAULT_MOOD];
const chordAt = (mood, bar) => moodOf(mood).chords[((bar % 4) + 4) % 4];

export const keyName = (key, mood) => KEYS[pc(key)] + (moodOf(mood).minor ? ' m' : '');
/** «La menor», «Do mayor» */
export const keyLabel = (key, mood) => `${KEYS[pc(key)]} ${moodOf(mood).minor ? 'menor' : 'mayor'}`;

/** Las siete notas (de 0 a 11) que valen en ese compás. */
export function scaleAt(key, mood, bar) {
  const [, , own] = chordAt(mood, bar);
  return (own ?? moodOf(mood).scale).map((n) => pc(n + key));
}

/** Notas del acorde de ese compás, desde la raíz. color: 0 tríada, 1 con séptima, 2 con novena. */
export function chordTones(key, mood, bar, color = 1) {
  const [root, quality] = chordAt(mood, bar);
  return QUALITY[quality].slice(0, 3 + color).map((n) => pc(key + root) + n);
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Qué notas del acorde se quedan cuando hay menos voces que notas: la tercera y la séptima mandan. */
function wanted(key, mood, bar, color, voices) {
  const [root, third, fifth, seventh, ninth] = chordTones(key, mood, bar, color).map(pc);
  const order = color === 2 ? [third, seventh, ninth, fifth, root] : color === 1 ? [third, seventh, root, fifth] : [third, root, fifth];
  return order.slice(0, voices);
}

function arrangements(pcs, voices, low, high) {
  const pool = range(low, high).filter((n) => pcs.includes(pc(n))), found = [];
  const pick = (chosen, from) => {
    if (chosen.length === voices) { if (pcs.every((p) => chosen.some((n) => pc(n) === p))) found.push(chosen); return; }
    for (let i = from; i < pool.length; i++) {
      const gap = chosen.length ? pool[i] - chosen.at(-1) : 3;
      if (gap > 9) break;
      if (gap >= 2) pick([...chosen, pool[i]], i + 1);
    }
  };
  pick([], 0);
  return found;
}

const voiced = new Map();

/** Los cuatro acordes del aire, repartidos en voces que se mueven lo menos posible de uno a otro. */
export function voicings(key, mood, { color = 1, voices = 4, center = 60 } = {}) {
  const id = [pc(key), mood, color, voices, center].join('/');
  if (voiced.has(id)) return voiced.get(id);
  const mean = (notes) => notes.reduce((s, n) => s + n, 0) / notes.length;
  let best = null;
  // Se prueba a empezar por cada posición del primer acorde y se queda la rueda entera que menos salta.
  const options = [0, 1, 2, 3].map((bar) => arrangements(wanted(key, mood, bar, color, voices), voices, center - 12, center + 14));
  const place = (notes) => Math.abs(mean(notes) - center) * 0.7 + (notes.at(-1) - notes[0] > 16 ? 6 : 0);
  const move = (a, b) => a.reduce((s, n, i) => s + Math.abs(n - b[i]) + (Math.abs(n - b[i]) > 5 ? 3 : 0), 0);
  const starts = options[0].toSorted((a, b) => place(a) - place(b)).slice(0, 8);
  for (const start of starts) {
    const wheel = [start];
    let cost = place(start);
    for (let bar = 1; bar < 4; bar++) {
      const after = bar === 3 ? (notes) => move(notes, start) * 0.5 : () => 0;
      const scored = options[bar].map((notes) => ({ notes, cost: move(wheel[bar - 1], notes) + place(notes) + after(notes) }));
      const next = scored.reduce((a, b) => (b.cost < a.cost ? b : a));
      wheel.push(next.notes); cost += next.cost;
    }
    if (!best || cost < best.cost) best = { wheel, cost };
  }
  voiced.set(id, best.wheel);
  return best.wheel;
}

/** La nota más cercana al centro que cumple. En empate, la de abajo, que canta mejor. */
const nearest = (n, ok) => { for (let d = 0; d < 12; d++) { if (ok(n - d)) return n - d; if (ok(n + d)) return n + d; } return n; };

/**
 * Grado de la escala → nota. 0 es la tónica y -1 la de justo debajo.
 * `notes`: 5 (la escala de cinco notas, que nunca choca; el 5 es la octava) o 7 (la escala entera de ese compás; la octava es el 7).
 */
export function melodyNote(degree, { key, mood, bar, center = 72, strong = false, notes = 5 }) {
  const tonic = center - 6 + pc(key - (center - 6)), steps = notes === 7 ? chordAt(mood, bar)[2] ?? moodOf(mood).scale : PENTA[moodOf(mood).minor ? 'minor' : 'major'];
  let note = tonic + 12 * Math.floor(degree / notes) + steps[((degree % notes) + notes) % notes];
  const scale = scaleAt(key, mood, bar);
  if (!scale.includes(pc(note))) note += scale.includes(pc(note + 1)) ? 1 : -1;
  if (!strong) return note;
  const tones = chordTones(key, mood, bar, 1).map(pc);
  return nearest(note, (n) => tones.includes(pc(n)));
}

const LOW = 28; // el mi grave de un bajo

/** Notas del bajo, contadas desde la raíz del acorde de ese compás. */
export function bassNote(token, { key, mood, bar }) {
  const rootOf = (b) => LOW + pc(key + chordAt(mood, b)[0] - LOW);
  const root = rootOf(bar), quality = QUALITY[chordAt(mood, bar)[1]], next = rootOf(bar + 1);
  const scale = scaleAt(key, mood, bar), step = (n) => { let note = root, left = n - 1; while (left > 0) { note++; if (scale.includes(pc(note))) left--; } return note; };
  switch (token) {
    case '3': return root + quality[1];
    case '5': return root + quality[2];
    case '7': return root + quality[3];
    case '8': return root + 12;
    case '9': return root + 12 + quality[1];
    case 'l': return root - 5 >= LOW - 2 ? root - 5 : root + 7;
    case 'a': return next - 1;
    case 'A': return next + 1;
    case '2': case '4': case '6': return step(Number(token));
    default: return root;
  }
}
