// Elegir a qué fila va un loop.
import { ROWS, ROW_NAMES } from '../loops/index.js';
import { h, icon, press } from './dom.js';
import { ROW_ICONS } from './grid.js';

export function rowPicker(value, onpick, rows = ROWS) {
  const buttons = rows.map((row) => h('button', { type: 'button', 'data-row': row, 'aria-label': ROW_NAMES[row], onclick: () => { set(row); onpick(row); } }, icon(ROW_ICONS[row]), ROW_NAMES[row]));
  const set = (row) => { value = row; buttons.forEach((b) => press(b, b.dataset.row === row)); }; set(value);
  return Object.assign(h('div', { class: 'rows', role: 'group', 'aria-label': 'Fila', style: `grid-template-columns:repeat(${rows.length},minmax(0,1fr))` }, buttons), { set });
}
