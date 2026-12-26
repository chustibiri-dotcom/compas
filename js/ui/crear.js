// Crear con la clave de Venice: loops, samples, frases habladas y bases enteras. El precio se ve antes, y el modelo se puede elegir.
import { IDEAS, TONES } from '../ai.js';
import { chooseModel, secondsFor, voicesOf, toned, estimate } from '../models.js';
import { keyLabel } from '../theory.js';
import { ROWS, ROW_NAMES } from '../loops/index.js';
import { h, glyph, press, pick } from './dom.js';
import { rowPicker } from './filas.js';
import { veniceForm } from './keys.js';
import { toast } from './toast.js';

const KINDS = [['loop', 'Loop'], ['sample', 'Sample'], ['frase', 'Frase'], ['base', 'Base']];
const ASK = { loop: '¿Qué quieres oír?', sample: '¿Qué sonido quieres?', frase: '¿Qué tiene que decir?', base: '¿Cómo es la base?' };
const TIME = { loop: 'Tarda unos 15 segundos.', sample: 'Tarda unos 10 segundos.', frase: 'Tarda unos 10 segundos.', base: 'Suele tardar entre 3 y 5 minutos. Puedes seguir tocando.' };
const LENGTHS = { sample: [1, 2, 4, 8], base: [60, 90, 120] }, IN_WORDS = { 60: '1 min', 90: '1 min y medio', 120: '2 min' };
const draft = { loop: '', sample: '', frase: '', base: '' };

export const cents = (dollars) => { const n = dollars * 100; return n < 0.95 ? 'menos de 1 céntimo' : n > 99.5 ? `unos ${dollars.toFixed(2).replace('.', ',')} $` : `unos ${Math.ceil(n - 0.05)} céntimos`.replace('unos 1 céntimos', '1 céntimo'); };

/** Opciones en una tira que se desliza de lado. */
function strip(label, options, value, onpick) {
  const chips = options.map(([id, name]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(id === value), onclick: (e) => { chips.forEach((c) => press(c, c === e.currentTarget)); onpick(id); } }, name));
  return h('div', { class: 'field' }, h('span', null, label), h('div', { class: 'scroll', role: 'group', 'aria-label': label }, chips));
}

/** `slot`: si es para un pad. `row`: si es para una fila concreta; sin ella, la elige la IA. */
export function createView(app, { row, column, slot, sheet }) {
  const { settings, ai, maker } = app, pad = slot !== undefined; let kind = pad ? 'sample' : 'loop', seconds = {}, voice, tone = 'normal', asking = 0, alive = true;
  const el = h('div', { class: 'field', style: 'gap:18px' }), button = h('button', { type: 'button', class: 'key gold', onclick: make });
  const base = () => sheet.foot.replaceChildren(button), chosen = () => settings.get('models')[kind];

  function askKey() {
    const form = veniceForm(app, { onsaved: (key) => { if (key) { toast('Venice está conectado'); compose(); } } }); sheet.foot.replaceChildren();
    el.replaceChildren(h('p', null, 'Describe lo que quieres oír y tu Venice lo crea al tempo y en el tono de este tema. Hace falta tu clave, que solo se pone una vez.'), form.el, form.help);
  }

  function compose(problem) {
    const song = app.song(), area = h('textarea', { id: 'prompt', rows: 2, maxlength: kind === 'frase' ? 280 : 400, placeholder: IDEAS[kind][0], enterkeyhint: 'done', oninput: () => { draft[kind] = area.value; ready(); if (kind === 'frase') quote(); } }); area.value = draft[kind];
    const ready = () => { button.disabled = area.value.trim().length < 2; };
    const label = (price) => button.replaceChildren(glyph('spark'), price ? `Crear · ${cents(price)}` : 'Crear');
    const cost = (model) => ai.price({ kind, text: area.value, seconds: seconds[kind], song, tone, model }).catch(() => null);
    async function quote() { const mine = ++asking, price = await cost(chosen()); if (mine === asking && alive) label(price); }

    /** Lo que cambia con el modelo: la duración, las voces y cómo lo dice. */
    const own = h('div', { style: 'display:contents' });
    function fit(m) {
      const parts = [], length = secondsFor(kind, m, { asked: seconds[kind], bpm: song.bpm });
      if (LENGTHS[kind] && length === null) parts.push(h('p', { class: 'hint' }, 'Este modelo decide cuánto dura.'));
      else if (LENGTHS[kind]) {
        const able = [...new Set(LENGTHS[kind].map((s) => secondsFor(kind, m, { asked: s })))], names = able.map((s) => [String(s), IN_WORDS[s] ?? `${s} s`]);
        parts.push(h('div', { class: 'field' }, h('span', null, 'Duración'), pick(kind === 'sample' ? [['', 'Auto'], ...names] : names, kind === 'sample' && !seconds.sample ? '' : String(length), (v) => { seconds[kind] = v ? Number(v) : undefined; quote(); list.costs(); }, { 'aria-label': 'Duración' })));
      }
      if (kind === 'frase') { const voices = voicesOf(m); parts.push(strip('Voz', voices, voices.some(([id]) => id === voice) ? voice : voices[0]?.[0], (v) => { voice = v; })); if (toned(m)) parts.push(strip('Cómo lo dice', TONES, tone, (v) => { tone = v; quote(); })); }
      own.replaceChildren(...parts);
    }

    const list = modelList(kind, { chosen, price: cost, guess: (m) => estimate(m, { seconds: secondsFor(kind, m, { asked: seconds[kind], bpm: song.bpm }), characters: kind === 'frase' ? area.value.trim().length || 1 : null }), onready: fit, onpick: (m) => { const { [kind]: _, ...others } = settings.get('models'); settings.set('models', m.best ? others : { ...others, [kind]: m.id }); fit(m); quote(); } });
    const parts = [pick(pad ? [['sample', 'Un sonido'], ['frase', 'Una frase']] : KINDS, kind, (v) => { kind = v; compose(); }, { 'aria-label': 'Qué crear' })];
    if (problem) parts.push(h('p', { class: 'error', role: 'alert' }, problem));
    parts.push(h('label', { class: 'field' }, h('span', null, ASK[kind]), area), h('div', { class: 'scroll' }, IDEAS[kind].map((idea) => h('button', { type: 'button', class: 'chip', onclick: () => { area.value = draft[kind] = idea; ready(); if (kind === 'frase') quote(); } }, idea))));
    if (kind === 'loop') {
      const auto = h('button', { type: 'button', class: 'chip', onclick: () => { row = undefined; rows.set(null); press(auto, true); } }, 'Que lo decida la IA'), rows = rowPicker(row ?? null, (v) => { if (v !== row) column = undefined; row = v; press(auto, false); }); press(auto, !row);
      parts.push(h('div', { class: 'field' }, h('div', { class: 'line' }, h('h3', { class: 'grow' }, '¿En qué fila?'), auto), rows), h('p', { class: 'hint' }, `Sale a ${song.bpm} de tempo y en ${keyLabel(song.key, song.mood)}, para que pegue con lo demás. Dura 4 compases.`));
    }
    parts.push(own); if (kind === 'base') parts.push(h('p', { class: 'hint' }, `Una pista entera de acompañamiento a ${song.bpm} de tempo y en ${keyLabel(song.key, song.mood)}. Va en la fila de Acordes, así que puedes tocar y cantar encima.`));
    el.replaceChildren(...parts, list.el); base(); label(null); ready(); quote();
  }

  /** «Modelo · nombre», que se abre para elegir otro. */
  function modelList(kind, { chosen, price, guess, onready, onpick }) {
    const name = h('span'), box = h('div', { class: 'field', role: 'group', 'aria-label': 'Modelo' }), el = h('details', { class: 'models', ontoggle: () => { if (el.open) { el.scrollIntoView({ block: 'nearest' }); costs(); } } }, h('summary', null, name), box); let rows = [];
    const title = (m) => name.replaceChildren(m ? `Modelo · ${m.name}` : 'Modelo');
    const costs = () => rows.forEach(({ m, cost }) => { const show = (p) => { if (p) cost.replaceChildren(cents(p).replace('unos ', '')); }; show(guess(m)); if (el.open) price(m.id).then(show); });
    async function load() {
      const usual = chooseModel(kind, null); if (!chosen() || chosen() === usual.id) { title(usual); onready(usual); } else title(null);
      box.replaceChildren(h('div', { class: 'loading' }, h('i'), h('i'), h('i')));
      try {
        const models = await ai.models(kind), now = models.find((m) => m.id === chosen()) ?? models[0];
        rows = models.map((m) => { const cost = h('span', { class: 'cost' }), button = h('button', { type: 'button', 'aria-pressed': String(m === now), onclick: () => { rows.forEach((r) => press(r.button, r.m === m)); title(m); el.open = false; el.firstChild.focus({ preventScroll: true }); onpick(m); } }, h('strong', null, m.name), cost, h('small', null, [m.best && 'Recomendado', m.note].filter(Boolean).join(' · '))); return { m, cost, button }; });
        box.replaceChildren(...rows.map((r) => r.button)); title(now); onready(now); costs();
      } catch { box.replaceChildren(h('p', { class: 'hint' }, 'No ha llegado la lista de modelos de Venice.'), h('div', { class: 'wrap' }, h('button', { type: 'button', class: 'chip', onclick: () => { load().then(quoteAgain); } }, 'Reintentar'))); }
    }
    const quoteAgain = () => { if (alive && rows.length) onpick(rows.find((r) => r.button.getAttribute('aria-pressed') === 'true').m); };
    load(); return { el, costs };
  }

  async function make() {
    const song = app.song(), order = { kind, text: draft[kind].trim(), row, seconds: seconds[kind], voice, tone, song, model: chosen() }; app.engine.unlock(); button.disabled = true; button.replaceChildren('Preparando…');
    try {
      const target = kind === 'loop' || kind === 'base' ? { song: song.id, row: row ? ROWS.indexOf(row) : null, column: column ?? null } : { song: song.id, slot: slot ?? app.slotForNew() };
      const job = await maker.create(order, target); draft[kind] = ''; app.jobStarted(job);
      toast(`Creando «${(job.loop ?? job.sound).name}»${job.loop ? ` en ${ROW_NAMES[job.loop.row]}` : ''}. ${order.model ? 'Puedes seguir tocando mientras llega.' : TIME[kind]}`, { ms: 5000 }); if (alive) sheet.close();
    } catch (error) { if (!alive) { toast(error.message); return; } if (error.kind === 'key') { askKey(); toast(error.message); } else compose(error.message); }
  }

  if (!app.external) { sheet.foot.replaceChildren(); el.replaceChildren(h('div', { class: 'notice' }, h('p', null, 'En esta vista previa no se puede conectar con Venice. En la app describes un loop, un sonido o una frase y se crea con tu clave.'))); } else if (settings.get('venice')) compose(); else askKey();
  return { el, leave: () => { alive = false; } };
}
