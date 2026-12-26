// Lo que se crea para un pad o para la fila de Voz se oye al llegar, y se puede pedir otra versión hasta que guste. Se queda la que esté marcada.
import { h } from './dom.js';

/** `place`: { slot } o { row, column }. `onchoose()`: se ha marcado otra. */
export function createVersions(app, place, { onchoose = () => {} } = {}) {
  const spot = app.tryAt(place), list = [], pad = spot.slot !== undefined, where = pad ? `el pad ${spot.slot + 1}` : 'la fila de Voz'; let now = -1;
  const strip = h('div', { class: 'scroll', role: 'group', 'aria-label': 'Versiones' }), note = h('p', { class: 'hint', role: 'status' });

  function paint() {
    strip.replaceChildren(...[spot.had ? 'Lo de antes' : 'Ninguna', ...list.map((_, i) => `Versión ${i + 1}`)].map((name, i) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(i - 1 === now), onclick: () => { app.engine.unlock(); choose(i - 1); } }, name)));
    const said = list[now]?.said; note.textContent = now >= 0 ? `Está en ${where}${said ? `: «${said}»` : '.'}` : spot.had ? `En ${where} está lo de antes.` : 'No se queda ninguna.';
    requestAnimationFrame(() => { strip.scrollLeft = strip.scrollWidth; });
  }
  function choose(i, play = true) {
    now = i; const made = list[i]; if (!made) spot.back(); else if (made.loop) spot.put(made.loop, { play }); else { spot.put(made.sound); if (play) app.launchPad(spot.slot); }
    paint(); onchoose();
  }

  return {
    strip, note, target: pad ? { slot: spot.slot } : { row: spot.row, column: spot.column }, get any() { return list.length > 0; },
    /** Acaba de llegar. Si se está grabando lo que se toca, se pone pero no suena: se colaría en la grabación. */
    add({ sound, loop, job }) { list.push({ sound, loop, said: job.said }); choose(list.length - 1, !app.recording()); },
    /** Las que no se han elegido no se guardan. */
    leave() { list.forEach(({ sound }, i) => { if (sound && i !== now) app.removeSound(sound.id); }); app.library.settle(); if (now >= 0) app.saved(); },
  };
}
