// Crear con la clave de Venice: loops, samples, frases habladas y bases enteras. El precio se ve antes.
import { IDEAS, VOICES, TONES } from '../ai.js';
import { keyLabel } from '../theory.js';
import { ROWS, ROW_NAMES } from '../loops/index.js';
import { h, glyph, press, pick } from './dom.js';
import { rowPicker } from './filas.js';
import { veniceForm } from './keys.js';
import { toast } from './toast.js';

const KINDS = [['loop', 'Loop'], ['sample', 'Sample'], ['frase', 'Frase'], ['base', 'Base']];
const ASK = { loop: '¿Qué quieres oír?', sample: '¿Qué sonido quieres?', frase: '¿Qué tiene que decir?', base: '¿Cómo es la base?' };
const TIME = { loop: 'Tarda unos 15 segundos.', sample: 'Tarda unos 10 segundos.', frase: 'Tarda unos 10 segundos.', base: 'Suele tardar entre 3 y 5 minutos. Puedes seguir tocando.' };
const LENGTHS = { sample: [['', 'Auto'], ['1', '1 s'], ['2', '2 s'], ['4', '4 s'], ['8', '8 s']], base: [['60', '1 min'], ['90', '1 min y medio'], ['120', '2 min']] };
const draft = { loop: '', sample: '', frase: '', base: '' };

export const cents = (dollars) => { const n = dollars * 100; return n < 0.95 ? 'menos de 1 céntimo' : `unos ${Math.ceil(n - 0.05)} céntimos`.replace('unos 1 céntimos', '1 céntimo'); };

/** `slot`: si es para un pad. `row`: si es para una fila concreta; sin ella, la elige la IA. */
export function createView(app, { row, column, slot, sheet }) {
  const { settings, ai, maker } = app, pad = slot !== undefined; let kind = pad ? 'sample' : 'loop', seconds = {}, voice = VOICES[0][0], tone = 'normal', asking = 0, alive = true;
  const el = h('div', { class: 'field', style: 'gap:18px' }), button = h('button', { type: 'button', class: 'key gold', onclick: make });
  const base = () => sheet.foot.replaceChildren(button);

  function askKey() {
    const form = veniceForm(app, { onsaved: (key) => { if (key) { toast('Venice está conectado'); compose(); } } }); sheet.foot.replaceChildren();
    el.replaceChildren(h('p', null, 'Describe lo que quieres oír y tu Venice lo crea al tempo y en el tono de este tema. Hace falta tu clave, que solo se pone una vez.'), form.el, form.help);
  }

  function compose(problem) {
    const song = app.song(), area = h('textarea', { id: 'prompt', rows: 3, maxlength: 400, placeholder: IDEAS[kind][0], enterkeyhint: 'done', oninput: () => { draft[kind] = area.value; ready(); if (kind === 'frase') quote(); } }); area.value = draft[kind];
    const ready = () => { button.disabled = area.value.trim().length < 2; };
    const label = (price) => button.replaceChildren(glyph('spark'), price ? `Crear · ${cents(price)}` : 'Crear');
    async function quote() { const mine = ++asking; const price = await ai.price({ kind, text: area.value, seconds: seconds[kind], song, tone }).catch(() => null); if (mine === asking && alive) label(price); }
    const parts = [];
    if (!pad) parts.push(pick(KINDS, kind, (v) => { kind = v; compose(); }, { 'aria-label': 'Qué crear' })); else parts.push(pick([['sample', 'Un sonido'], ['frase', 'Una frase']], kind, (v) => { kind = v; compose(); }, { 'aria-label': 'Qué crear' }));
    if (problem) parts.push(h('p', { class: 'error', role: 'alert' }, problem));
    parts.push(h('label', { class: 'field' }, h('span', null, ASK[kind]), area), h('div', { class: 'scroll' }, IDEAS[kind].map((idea) => h('button', { type: 'button', class: 'chip', onclick: () => { area.value = draft[kind] = idea; ready(); if (kind === 'frase') quote(); } }, idea))));
    if (kind === 'loop') {
      const auto = h('button', { type: 'button', class: 'chip', onclick: () => { row = undefined; rows.set(null); press(auto, true); } }, 'Que lo decida la IA'), rows = rowPicker(row ?? null, (v) => { if (v !== row) column = undefined; row = v; press(auto, false); }); press(auto, !row);
      parts.push(h('div', { class: 'field' }, h('span', null, '¿En qué fila?'), rows, h('div', { class: 'wrap' }, auto)), h('p', { class: 'hint' }, `Sale a ${song.bpm} de tempo y en ${keyLabel(song.key, song.mood)}, para que pegue con lo demás. Dura 4 compases.`));
    }
    if (LENGTHS[kind]) { seconds[kind] ??= kind === 'base' ? 60 : undefined; parts.push(h('div', { class: 'field' }, h('span', null, 'Duración'), pick(LENGTHS[kind], String(seconds[kind] ?? ''), (v) => { seconds[kind] = v ? Number(v) : undefined; quote(); }, { 'aria-label': 'Duración' }))); }
    if (kind === 'base') parts.push(h('p', { class: 'hint' }, `Una pista entera de acompañamiento a ${song.bpm} de tempo y en ${keyLabel(song.key, song.mood)}. Va en la fila de Acordes, así que puedes tocar y cantar encima.`));
    if (kind === 'frase') {
      const set = (list, value, on) => { const chips = list.map(([id, name]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(id === value), onclick: (e) => { chips.forEach((c) => press(c, c === e.currentTarget)); on(id); } }, name)); return h('div', { class: 'scroll', role: 'group' }, chips); };
      parts.push(h('div', { class: 'field' }, h('span', null, 'Voz'), set(VOICES, voice, (v) => { voice = v; })), h('div', { class: 'field' }, h('span', null, 'Cómo lo dice'), set(TONES, tone, (v) => { tone = v; quote(); })));
    }
    el.replaceChildren(...parts); base(); label(null); ready(); quote();
  }

  async function make() {
    const song = app.song(), order = { kind, text: draft[kind].trim(), row, seconds: seconds[kind], voice, tone, song }; app.engine.unlock(); button.disabled = true; button.replaceChildren('Preparando…');
    try {
      const target = kind === 'loop' || kind === 'base' ? { song: song.id, row: row ? ROWS.indexOf(row) : null, column: column ?? null } : { song: song.id, slot: slot ?? app.slotForNew() };
      const job = await maker.create(order, target); draft[kind] = ''; app.jobStarted(job);
      toast(`Creando «${(job.loop ?? job.sound).name}»${job.loop ? ` en ${ROW_NAMES[job.loop.row]}` : ''}. ${TIME[kind]}`, { ms: 5000 }); if (alive) sheet.close();
    } catch (error) { if (!alive) { toast(error.message); return; } if (error.kind === 'key') { askKey(); toast(error.message); } else compose(error.message); }
  }

  if (!app.external) { sheet.foot.replaceChildren(); el.replaceChildren(h('div', { class: 'notice' }, h('p', null, 'En esta vista previa no se puede conectar con Venice. En la app describes un loop, un sonido o una frase y se crea con tu clave.'))); } else if (settings.get('venice')) compose(); else askKey();
  return { el, leave: () => { alive = false; } };
}
