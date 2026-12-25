// El visor: el nombre del tema, en qué compás va y las dieciséis luces.
import { h } from './dom.js';

export function createVisor({ name, where, beat, live, engine, getSong }) {
  const lights = Array.from({ length: 16 }, () => h('i')); const tip = h('span'); beat.append(...lights, tip);
  let shown = -1, text = '', note = '', hint = '';
  const say = (value) => { if (value !== text) { text = value; where.textContent = value; } };
  const light = (step) => { if (step === shown) return; shown = step; lights.forEach((el, i) => el.classList.toggle('on', i <= step)); };

  /** Con la música parada, en vez de luces hay una pista de qué hacer. */
  const advise = (value) => { if (value === hint) return; hint = value; tip.textContent = value; beat.classList.toggle('tip', Boolean(value)); };

  function frame() {
    const p = engine.position();
    const waiting = !p && live.wanted().some(Boolean); advise(note || (p || waiting ? '' : 'Toca un cuadro para empezar'));
    if (!p) { light(-1); say(waiting ? 'preparando…' : ''); return; }
    light(p.step); say((p.bar < 0 ? `entra en ${4 - p.beat}` : `compás ${(p.bar % 4) + 1}`));
  }
  return { frame, refresh() { name.textContent = getSong().name; frame(); }, note(value) { note = value; frame(); }, recording: (on) => beat.classList.toggle('rec', on) };
}
