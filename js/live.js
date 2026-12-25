// Lo que está sonando. Se apunta qué quiere la persona en cada fila y se va llevando el motor hasta ahí,
// sin prisas: cada loop entra cuando está preparado y al empezar un compás.
import { loopOf, sceneOf } from './songs.js';
import { cookKey } from './cook.js';
import { ROWS as ROWS_ORDER } from './loops/index.js';

export function createLive({ engine, kitchen, onChange = () => {}, onError = () => {} }) {
  let song = null, want = [], trial = null; // trial: { row, loop, before }, lo que se está probando sin haberlo puesto aún
  const ROWS = () => song.grid.keys(), find = (id) => (trial && trial.loop.id === id ? trial.loop : loopOf(song, id));

  /** Compara lo que se quiere con lo que hay y avanza todo lo posible. Se puede llamar las veces que haga falta. */
  function sync() {
    if (!song) return;
    const wanted = want.map(find), s = song, items = wanted.map((loop) => (loop ? kitchen.peek(loop, s) : null));
    wanted.forEach((loop, row) => { if (loop && !items[row]) kitchen.get(loop, s).then(sync, (error) => failed(row, loop.id, s, error)); });
    const complete = wanted.every((loop, row) => !loop || items[row]);
    if (!engine.running) {
      if (complete && wanted.some(Boolean)) { engine.start(s.bpm); items.forEach((item, row) => { if (item) engine.launch(row, item); }); }
    } else if (engine.bpm !== s.bpm) {
      if (complete) engine.retime(s.bpm, items);
    } else wanted.forEach((loop, row) => {
      const { now, next, waiting } = engine.row(row), coming = engine.itemOf(row);
      if (!loop) { if (now ? !(waiting && next === null) : waiting) engine.launch(row, null); return; }
      if (!items[row] || (waiting ? next !== null && coming?.key === items[row].key : now && coming?.key === items[row].key)) return;
      if (waiting && now === loop.id && playing(row)?.key === items[row].key) engine.cancel(row); else engine.launch(row, items[row]);
    });
    onChange();
  }
  const playing = (row) => engine.nowItem(row);

  function failed(row, id, s, error) {
    if (want[row] !== id || s !== song) return;
    want[row] = engine.running ? engine.row(row).now : null;
    onError(error, id); sync();
  }

  function aim(row, id) { if (trial?.row === row) trial = null; want[row] = id; }
  function stop() { want = want.map(() => null); trial = null; engine.halt(); onChange(); }
  /** Quita lo que se estaba probando y devuelve a su fila lo que sonaba. */
  function putBack() { if (!trial) return; want[trial.row] = trial.before !== null && loopOf(song, trial.before) ? trial.before : null; trial = null; }

  return {
    get song() { return song; },
    /** Otro tema: se para todo. */
    load(next) { engine.halt(); song = next; want = next.grid.map(() => null); trial = null; onChange(); },
    /** El mismo tema, con algún cambio. */
    update(next) {
      const before = song; song = next;
      want = want.map((id, row) => (id === null || trial?.row === row || next.grid[row].includes(id) ? id : next.grid[row][before.grid[row].indexOf(id)] ?? null));
      sync();
    },
    /** Prueba un loop en su fila, con todo lo demás sonando. Se puede llamar en cada cambio. Con null se deja. */
    audition(loop) {
      const row = loop ? ROWS_ORDER.indexOf(loop.row) : -1;
      if (!loop || (trial && trial.row !== row)) putBack();
      if (loop) { trial = { row, loop: { ...loop, id: loop.id ?? 'prueba' }, before: trial ? trial.before : want[row] }; want[row] = trial.loop.id; }
      sync();
    },
    /** Se queda con lo que se probaba, que ya está puesto en la rejilla con este nombre. */
    adopt(id) { if (!trial) return; const { row } = trial; trial = null; want[row] = id; sync(); },
    get trial() { return trial?.loop ?? null; },
    tap(row, column) { const id = song.grid[row][column]; if (!id) return; aim(row, want[row] === id ? (engine.row(row).now && engine.row(row).now !== id ? engine.row(row).now : null) : id); sync(); },
    scene(column) { sceneOf(song, column).forEach((id, row) => aim(row, id)); sync(); },
    stopRow(row) { aim(row, null); sync(); },
    play(row, id) { aim(row, id); sync(); },
    /** Lo para todo al momento. También cuando iOS ha dormido el audio. */
    stop, lost: stop,
    /** Vuelve al primer compás con los mismos loops. */
    async restart(options) {
      const s = song, items = await Promise.all(want.map((id) => (id ? kitchen.get(find(id), s) : null)));
      engine.start(s.bpm, options); items.forEach((item, row) => { if (item) engine.launch(row, item); }); onChange();
    },
    /** { on, next, cooking }. `next` es undefined si no hay nada esperando y null si espera para callarse. */
    view(row) {
      const { now, next, waiting } = engine.row(row), id = want[row] ?? null;
      if (waiting) return { on: now, next: next === now ? undefined : next, cooking: false };
      return id === now ? { on: now, next: undefined, cooking: false } : { on: now, next: id, cooking: id !== null };
    },
    wanted: () => [...want], keyOf: (id) => cookKey(find(id), song),
    /** Una vez por imagen: pone al día lo que ha empezado y para la mesa cuando no queda nada. */
    frame() {
      if (!engine.running) return;
      const changed = engine.tick();
      if (changed) { if ([...ROWS()].every((row) => { const { now, waiting } = engine.row(row); return !now && !waiting; }) && want.every((id) => !id)) engine.halt(); onChange(); }
    },
  };
}
