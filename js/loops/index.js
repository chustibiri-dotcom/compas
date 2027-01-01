// Todos los loops de la casa. Cada uno tiene un nombre fijo por dentro (estilo-fila-número) para que los temas guardados lo encuentren.
import lofi from './lofi.js';
import house from './house.js';
import regueton from './regueton.js';
import funk from './funk.js';
import reggae from './reggae.js';
import hiphop from './hiphop.js';
import jazz from './jazz.js';
import soul from './soul.js';
import costa from './costa.js';
import electro from './electro.js';
import trap from './trap.js';
import drill from './drill.js';
import phonk from './phonk.js';
import flamenco from './flamenco.js';

export const ROWS = ['bateria', 'percusion', 'bajo', 'acordes', 'melodia', 'voz'];
export const ROW_NAMES = { bateria: 'Batería', percusion: 'Percusión', bajo: 'Bajo', acordes: 'Acordes', melodia: 'Melodía', voz: 'Voz' };
const sources = [lofi, house, regueton, funk, reggae, hiphop, jazz, soul, costa, electro, trap, drill, phonk, flamenco];

export const LOOPS = Object.freeze(Object.fromEntries(sources.flatMap((style) => ROWS.flatMap((row) => style[row].map((loop, i) => {
  const id = `${style.id}-${row}-${i + 1}`;
  // Los coros acompañan: van más bajos que la voz de quien graba.
  return [id, Object.freeze({ ...loop, ...(row === 'voz' && { gain: (loop.gain ?? 0) - 3 }), id, row, style: style.id })];
})))));

/** Estilos. Los que comparten `family` son tipos de lo mismo: se eligen juntos. */
export const STYLES = sources.map(({ id, name, song, family = id, type = name, about = '' }) => ({ id, name, song, family, type, about }));
/** Familias, en orden: cada una con sus tipos (casi todas, uno solo). */
export const FAMILIES = [...new Set(STYLES.map((s) => s.family))].map((id) => ({ id, name: STYLES.find((s) => s.id === id).name, types: STYLES.filter((s) => s.family === id) }));
export const loopsOf = (row, style) => Object.values(LOOPS).filter((l) => l.row === row && (!style || l.style === style));
