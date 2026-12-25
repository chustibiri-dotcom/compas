// La rejilla: seis filas de loops por ocho columnas, con las escenas arriba.
import { ROWS, ROW_NAMES } from '../loops/index.js';
import { COLUMNS, loopOf, sceneOf } from '../songs.js';
import { h, glyph, icon, press } from './dom.js';
import { holds } from './hold.js';

export const ROW_ICONS = { bateria: 'drum', percusion: 'maracas', bajo: 'guitar', acordes: 'musical-keyboard', melodia: 'flute', voz: 'studio-microphone' };

/** `making(fila, columna)`: { name, progress } si Venice está creando algo para esa casilla. */
export function createGrid({ board, live, engine, getSong, making, onTap, onScene, onOpen, onEmpty, onMute, onEditing }) {
  let cells = [], heads = [], scenes = [], editing = false, fresh = null;
  const grid = h('div', { class: 'grid' }), pencil = h('button', { type: 'button', class: 'head', 'aria-label': 'Cambiar loops y samples', 'aria-pressed': 'false', onclick: () => setEditing(!editing) }, glyph('pencil'));
  board.append(grid);

  function cell(song, row, column) {
    const id = song.grid[row][column], loop = loopOf(song, id), job = !loop && making(row, column), name = ROW_NAMES[ROWS[row]];
    if (!loop && !job) return h('button', { type: 'button', class: 'cell empty', 'data-row': ROWS[row], 'data-at': `${row},${column}`, 'aria-label': `Hueco ${column + 1} de ${name}: poner un loop` }, glyph('plus'));
    return h('button', { type: 'button', class: `cell ${job ? 'making' : ''}`, lang: 'es', 'data-row': ROWS[row], 'data-at': `${row},${column}`, 'aria-label': job ? `${job.name}, creándose` : `${name}: ${loop.name}` }, h('span', null, job ? job.name : loop.name), editing && !job && h('i', { class: 'edit' }, glyph('pencil')));
  }

  function render() {
    const song = getSong(), left = board.scrollLeft;
    scenes = Array.from({ length: COLUMNS }, (_, c) => h('button', { type: 'button', class: 'scene', 'data-scene': c, 'aria-label': `Lanzar la columna ${c + 1}` }, glyph('play'), String(c + 1)));
    heads = ROWS.map((id, row) => h('button', { type: 'button', class: 'head', 'data-row': id, 'data-mute': row, 'aria-label': `Silenciar ${ROW_NAMES[id]}` }, icon(ROW_ICONS[id])));
    cells = ROWS.map((_, row) => Array.from({ length: COLUMNS }, (__, column) => cell(song, row, column)));
    grid.replaceChildren(pencil, ...scenes, ...heads.flatMap((head, row) => [head, ...cells[row]]));
    if (fresh) { cells[fresh.row][fresh.column].classList.add('fresh'); fresh = null; }
    board.scrollLeft = left; paint();
  }

  /** Pone al día qué suena, qué espera y qué se está preparando, sin rehacer nada. */
  function paint() {
    const song = getSong(), wanted = live.wanted();
    cells.forEach((list, row) => {
      const { on, next, cooking } = live.view(row);
      list.forEach((el, column) => { const id = song.grid[row][column]; el.classList.toggle('on', id !== null && id === on); el.classList.toggle('next', id !== null && id === next && !cooking); el.classList.toggle('cooking', id !== null && id === next && cooking); el.classList.toggle('out', id !== null && id === on && next !== undefined); });
      heads[row].classList.toggle('mute', song.rows[row].mute); press(heads[row], song.rows[row].mute);
    });
    scenes.forEach((el, c) => { const all = sceneOf(song, c); el.classList.toggle('on', all.some(Boolean) && all.every((id, row) => id === (wanted[row] ?? null))); });
  }

  /** Una vez por imagen: por dónde va cada loop. */
  function frame() {
    const song = getSong();
    cells.forEach((list, row) => { const { on } = live.view(row); if (!on) return; const p = engine.progress(row).toFixed(3); song.grid[row].forEach((id, c) => { if (id === on) list[c].style.setProperty('--part', p); }); }); // el mismo loop puede estar en varias columnas
    for (const el of grid.querySelectorAll('.making')) { const [row, column] = el.dataset.at.split(',').map(Number); el.style.setProperty('--part', Math.max(0.06, making(row, column)?.progress ?? 0)); }
  }

  function setEditing(on) { editing = on; press(pencil, on); render(); onEditing(on); }

  const at = (el) => el.dataset.at.split(',').map(Number);
  holds(board, '.cell:not(.empty):not(.making)', (el) => onOpen(...at(el)));
  grid.addEventListener('click', (e) => {
    const el = e.target.closest('button'); if (!el || el === pencil) return;
    if (el.dataset.scene !== undefined) onScene(Number(el.dataset.scene));
    else if (el.dataset.mute !== undefined) onMute(Number(el.dataset.mute));
    else if (el.classList.contains('making')) return;
    else if (el.classList.contains('empty')) onEmpty(...at(el));
    else if (editing) onOpen(...at(el)); else onTap(...at(el));
  });

  return {
    render, paint, frame, setEditing, get editing() { return editing; },
    /** Enseña una casilla: la trae a la vista y la hace saltar. */
    show(row, column) {
      fresh = { row, column }; render(); const el = cells[row][column], side = heads[row].offsetWidth;
      if (el.offsetLeft - side < board.scrollLeft || el.offsetLeft + el.offsetWidth > board.scrollLeft + board.clientWidth) board.scrollTo({ left: el.offsetLeft - side - 40, behavior: 'smooth' });
    },
  };
}
