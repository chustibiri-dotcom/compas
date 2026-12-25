// Todos los loops de la casa. Cada uno tiene un nombre fijo por dentro (estilo-fila-número) para que los temas guardados lo encuentren.
import lofi from './lofi.js';
import house from './house.js';
import regueton from './regueton.js';
import funk from './funk.js';
import reggae from './reggae.js';
import hiphop from './hiphop.js';

export const ROWS = ['bateria', 'percusion', 'bajo', 'acordes', 'melodia', 'voz'];
export const ROW_NAMES = { bateria: 'Batería', percusion: 'Percusión', bajo: 'Bajo', acordes: 'Acordes', melodia: 'Melodía', voz: 'Voz' };
const sources = [lofi, house, regueton, funk, reggae, hiphop];

export const LOOPS = Object.freeze(Object.fromEntries(sources.flatMap((style) => ROWS.flatMap((row) => style[row].map((loop, i) => {
  const id = `${style.id}-${row}-${i + 1}`;
  // Los coros acompañan: van más bajos que la voz de quien graba.
  return [id, Object.freeze({ ...loop, ...(row === 'voz' && { gain: -3 }), id, row, style: style.id })];
})))));

export const STYLES = sources.map(({ id, name, song }) => ({ id, name, song }));
export const loopsOf = (row, style) => Object.values(LOOPS).filter((l) => l.row === row && (!style || l.style === style));
