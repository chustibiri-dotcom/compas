// Los cambios que se hacen en la mesa: poner, quitar y cambiar loops y samples. Cada uno se guarda, se oye y se puede deshacer.
import { ROWS, ROW_NAMES, LOOPS } from './loops/index.js';
import { addLoop, clear, loopOf, place, setPad } from './songs.js';
import { reserve, spareCell, spareSlot } from './places.js';

/** `say(texto, { action, onaction })` avisa; `show(fila, columna)` y `showPad(casilla)` enseñan dónde ha quedado. */
export function createTable({ library, live, say, show = () => {}, showPad = () => {}, onChange = () => {} }) {
  const song = library.current, places = () => reserve(library.jobs(), song());

  function change(next, label, options) { library.change(next, label, options); if (next.id === song().id) live.update(next); onChange(); return next; }
  /** Solo si sigue abierto el mismo tema: un aviso puede quedarse en pantalla después de cambiar. */
  const here = (id, act) => () => { if (song().id === id) act(); };

  /** Mete el loop en el tema: los de la casa por su nombre, los propios guardados dentro. */
  function insert(s, loop, column) { return loop.id in LOOPS ? { song: place(s, ROWS.indexOf(loop.row), column, loop.id), id: loop.id } : addLoop(s, loop, column); }
  function sound(row, id) { if (live.trial && ROWS.indexOf(live.trial.row) === row) live.adopt(id); else { if (live.trial) live.audition(null); live.play(row, id); } }

  /** Pone un loop en la casilla pedida o en la que toque, y lo hace sonar. */
  function putLoop(loop, { column, quiet = false, play = true, into = song() } = {}) {
    const row = ROWS.indexOf(loop.row), open = into.id === song().id, free = Number.isInteger(column) && into.grid[row][column] === null, spot = free ? { column, replaces: null } : spareCell(into, row, { taken: reserve(library.jobs(), into).taken(row), playing: open ? live.wanted()[row] : null });
    const before = spot.replaces && loopOf(into, spot.replaces), made = insert(into, loop, spot.column); change(made.song, `Poner «${loop.name}»`);
    if (open) { if (play) sound(row, made.id); show(row, spot.column); }
    if (before) say(`«${loop.name}» ocupa el sitio de «${before.name}»`, { action: 'Deshacer', onaction: here(into.id, () => change(place(song(), row, spot.column, spot.replaces), `Recuperar «${before.name}»`)) }); else if (!quiet && !open) say(`«${loop.name}» ya está en el tema «${into.name}»`);
    return { id: made.id, row, column: spot.column };
  }

  function replaceLoop(row, column, loop, play) { const made = insert(song(), loop, column); change(made.song, `Cambiar a «${loop.name}»`); if (play) sound(row, made.id); else if (live.trial) live.audition(null); show(row, column); return made.id; }

  function removeLoop(row, column, { quiet = false } = {}) {
    const s = song(), id = s.grid[row][column], loop = loopOf(s, id), sounding = live.wanted()[row] === id; change(clear(s, row, column), `Quitar «${loop.name}»`); if (quiet) return;
    say(`«${loop.name}» quitado de ${ROW_NAMES[loop.row]}`, { action: 'Deshacer', onaction: here(s.id, () => {
      const at = song().grid[row][column] === null ? column : spareCell(song(), row, { playing: live.wanted()[row] }).column; change(place(song(), row, at, id), `Recuperar «${loop.name}»`); if (sounding && !live.wanted()[row]) live.play(row, id); show(row, at);
    }) });
  }

  function putPad(slot, id) {
    const s = song(), before = s.pads[slot], name = (x) => library.sound(x)?.name; change(setPad(s, slot, id), 'Sample'); showPad(slot);
    say(`«${name(id)}» está en el pad ${slot + 1}${name(before) && before !== id ? `, donde estaba «${name(before)}»` : ''}`, { action: 'Deshacer', onaction: here(s.id, () => { change(setPad(song(), slot, before), 'Sample'); showPad(slot); }) });
  }

  /**
   * Un sitio donde ir probando versiones hasta quedarse con una: { put, back, had }. Cada una sustituye a la anterior, sin avisos,
   * y todo se deshace de una vez. `slot`: un pad; `row` y `column`: un cuadro de la rejilla. Sin decirlo, el que toque.
   */
  function tryAt({ slot = slotForNew(), row, column }) {
    const s = song(), join = { join: true };
    if (row === undefined) { const before = s.pads[slot], set = (id) => change(setPad(song(), slot, id), 'Sample', join); return { slot, had: Boolean(library.sound(before)), put: (sound) => { set(sound.id); showPad(slot); }, back: () => { set(before); showPad(slot); } }; }
    const at = Number.isInteger(column) ? column : spareCell(s, row, { taken: places().taken(row), playing: live.wanted()[row] }).column, before = s.grid[row][at], was = live.wanted()[row];
    return {
      row, column: at, had: before !== null,
      put(loop, { play = true } = {}) { const made = insert(song(), loop, at); change(made.song, ROW_NAMES[ROWS[row]], join); if (play) sound(row, made.id); show(row, at); return made.id; },
      back() { change(place(song(), row, at, before), ROW_NAMES[ROWS[row]], join); if (was) sound(row, was); else live.stopRow(row); show(row, at); },
    };
  }

  /** Llega un encargo de la IA. No se pone a sonar solo: podría caer en mitad de una grabación. */
  function arrive({ loop, sound: made, target, job }) {
    const into = library.songs().find((s) => s.id === target.song) ?? song(), open = into.id === song().id;
    if (made) { if (open) putPad(target.slot ?? slotForNew(), made.id); else { change(setPad(into, target.slot ?? 7, made.id), 'Sample'); say(`«${made.name}» ya está en el tema «${into.name}»`); } return; }
    const jobs = [...library.jobs().filter((j) => j.id !== job.id), { ...job, target: { ...target, song: into.id } }].sort((a, b) => a.created - b.created), column = reserve(jobs, into).columnOf(job.id) ?? undefined, at = putLoop(loop, { column, play: false, quiet: open, into });
    if (open) say(`«${loop.name}» ya está en ${ROW_NAMES[loop.row]}`, { action: 'Tocar', onaction: here(into.id, () => { if (loopOf(song(), at.id)) live.play(at.row, at.id); }) });
  }

  const slotForNew = () => spareSlot(song().pads, (id) => library.ownSounds().some((s) => s.id === id), places().slots);

  return {
    song, change, places, putLoop, replaceLoop, removeLoop, putPad, tryAt, arrive, slotForNew,
    undo() { const label = library.undo(); if (!label) return; live.update(song()); onChange(); say(`Deshecho: ${label.charAt(0).toLowerCase()}${label.slice(1)}`); },
  };
}
