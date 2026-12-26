// «Nuevo loop»: cinco maneras de hacerlo.
import { ROWS } from '../loops/index.js';
import { h, pick } from './dom.js';
import { openSheet } from './sheet.js';
import { voiceView } from './voz.js';
import { rhythmView } from './ritmo.js';
import { createView } from './crear.js';
import { searchView } from './buscar.js';
import { fileView } from './archivo.js';

const TABS = [['voz', 'Voz', voiceView], ['ritmo', 'Ritmo', rhythmView], ['ia', 'Con IA', createView], ['buscar', 'Buscar', searchView], ['archivo', 'Archivo', fileView]];
let last = 'buscar';

/** `row` y `column`: el hueco que se ha tocado; sin ellos, cada loop va a su fila. `again`: con qué se pidió algo a la IA, para otra versión. */
export function openNew(app, { tab, row, column, again } = {}) {
  let view = null; const place = h('div'), sheet = openSheet({ title: 'Nuevo loop', tall: true, onclose: () => { view?.leave?.(); app.frames.delete(tick); } });
  const tick = () => view?.frame?.();
  function show(id) { view?.leave?.(); last = id; sheet.foot.replaceChildren(); app.targetRow = row; view = TABS.find(([t]) => t === id)[2](app, { row: row === undefined ? undefined : ROWS[row], column, sheet, again: id === 'ia' ? again : undefined }); place.replaceChildren(view.el); sheet.body.scrollTop = 0; }
  const first = tab ?? (row !== undefined && ROWS[row] === 'voz' ? 'voz' : last), tabs = pick(TABS.map(([id, name]) => [id, name]), first, show, { 'aria-label': 'Cómo hacerlo' });
  sheet.body.append(tabs, place); show(first); app.frames.add(tick); app.wake();
}
