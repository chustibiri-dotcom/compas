// Crear con la clave de Venice: loops, samples, frases habladas y bases enteras. El precio se ve antes, y el modelo se puede elegir.
import { ideasFor } from '../ai.js';
import { secondsFor, estimate } from '../models.js';
import { keyLabel } from '../theory.js';
import { ROWS, ROW_NAMES } from '../loops/index.js';
import { h, glyph, press, pick } from './dom.js';
import { rowPicker } from './filas.js';
import { phraseFields } from './frase.js';
import { veniceForm } from './keys.js';
import { cents, chosenModel, modelList } from './modelos.js';
import { toast } from './toast.js';
import { createVersions } from './versiones.js';

const KINDS = [['loop', 'Loop'], ['sample', 'Sample'], ['frase', 'Frase'], ['base', 'Base']];
const ASK = { loop: '¿Qué quieres oír?', sample: '¿Qué sonido quieres?', frase: '¿Qué tiene que decir?', base: '¿Cómo es la base?' };
const TIME = { loop: 'Tarda unos 15 segundos.', base: 'Suele tardar entre 3 y 5 minutos. Puedes seguir tocando.' }, WAIT = 'Suena en cuanto llegue, en unos segundos.';
const LENGTHS = { sample: [1, 2, 4, 8], base: [60, 90, 120] }, IN_WORDS = { 60: '1 min', 90: '1 min y medio', 120: '2 min' };
const drafts = { loop: '', sample: '', frase: '', base: '' }; // lo que se estaba escribiendo, por si se cierra sin crear

/**
 * `slot`: si es para un pad. `row`: si es para una fila concreta; sin ella, la elige la IA.
 * `again`: con qué se hizo algo ({ kind, text… }), para pedir otra versión.
 */
export function createView(app, { row, column, slot, again: made, sheet }) {
  const { settings, ai, maker } = app, pad = slot !== undefined; let kind = made?.kind ?? (pad ? 'sample' : row === 'voz' ? 'frase' : 'loop'), place = row === 'voz' ? 'voz' : 'pad', seconds = { [made?.kind]: made?.seconds }, cost = null, asking = 0, alive = true, creating = false, versions = null, phrase = null;
  const draft = made ? { loop: '', sample: '', frase: '', base: '', [kind]: made.text } : drafts;
  const el = h('div', { class: 'field', style: 'gap:18px' }), button = h('button', { type: 'button', class: 'key gold', onclick: make }), done = h('button', { type: 'button', class: 'key cream', onclick: () => sheet.close() }, 'Listo');

  function askKey() {
    const form = veniceForm(app, { onsaved: (key) => { if (key) { toast('Venice está conectado'); compose(); } } }); sheet.foot.replaceChildren();
    el.replaceChildren(h('p', null, 'Describe lo que quieres oír y tu Venice lo crea al tempo y en el tono de este tema. Hace falta tu clave, que solo se pone una vez.'), form.el, form.help);
  }

  // —— Abajo: el botón, con lo que cuesta, y las versiones que han ido llegando ——
  function paint() {
    const again = Boolean(versions?.any), price = cost && cents(cost); button.disabled = creating || draft[kind].trim().length < 2; button.classList.toggle('two', again && !creating);
    button.replaceChildren(...(creating ? ['Creando…'] : again ? ['Otra versión', ...(price ? [h('small', null, price)] : [])] : [glyph('spark'), price ? `Crear · ${price}` : 'Crear']));
  }
  function foot(error) {
    const again = Boolean(versions?.any), here = kind === 'sample' || kind === 'frase', lines = [error ? h('p', { class: 'error', role: 'alert' }, error) : creating && here ? h('p', { class: 'hint', role: 'status' }, WAIT) : again && versions.note, again && versions.strip].filter(Boolean); paint();
    sheet.foot.replaceChildren(lines.length ? h('div', { class: 'stack' }, lines, h('div', { class: 'pair' }, button, again && done)) : button); if (pad) sheet.title(app.soundOf(slot)?.name ?? `Pad ${slot + 1}`);
  }
  /** Lo que se haga ahora va a otro sitio, o es otra cosa: lo anterior se queda como esté. */
  function settle() { versions?.leave(); versions = null; creating = false; }

  function compose() {
    const song = app.song(), english = () => phrase?.language === 'en', characters = () => (kind === 'frase' ? area.value.trim().length || 1 : null), ideas = h('div', { class: 'scroll', role: 'group', 'aria-label': 'Ideas' }), hint = h('p', { class: 'hint' }, 'Escríbela en español o en inglés: la dirá en inglés.');
    phrase = kind === 'frase' ? phraseFields(app, { made: made?.kind === 'frase' ? made : null, onlanguage: () => { speak(); list.reload().then(quote); }, onchange: () => { quote(); } }) : null;
    const area = h('textarea', { id: 'prompt', rows: 2, maxlength: kind === 'frase' ? 280 : 400, enterkeyhint: 'done', value: draft[kind], oninput: () => write(area.value) }), wipe = h('button', { type: 'button', class: 'wipe', 'aria-label': 'Borrar lo escrito', hidden: !draft[kind], onclick: () => { write(''); area.focus(); } }, glyph('close'));
    function write(text) { draft[kind] = text; if (area.value !== text) area.value = text; wipe.hidden = !text; paint(); if (phrase) { phrase.listen(text); quote(); } }
    function speak() { const all = ideasFor(kind, phrase?.language); area.placeholder = all[0]; hint.hidden = !english(); ideas.replaceChildren(...all.map((idea) => h('button', { type: 'button', class: 'chip', onclick: () => write(idea) }, idea))); ideas.scrollLeft = 0; }

    const price = (model) => ai.price({ kind, text: area.value, seconds: seconds[kind], song, model, ...phrase?.order() }).catch(() => null);
    async function quote() { const mine = ++asking, found = await price(chosenModel(app, kind)); if (mine === asking && alive) { cost = found; paint(); } }

    /** Lo que cambia con el modelo: la duración, o las voces y cómo lo dice. */
    const own = h('div', { style: 'display:contents' });
    function fit(m) {
      if (phrase) { phrase.fit(m); return; } if (!LENGTHS[kind]) return;
      const length = secondsFor(kind, m, { asked: seconds[kind], bpm: song.bpm }); if (length === null) { own.replaceChildren(h('p', { class: 'hint' }, 'Este modelo decide cuánto dura.')); return; }
      const able = [...new Set(LENGTHS[kind].map((s) => secondsFor(kind, m, { asked: s })))], names = able.map((s) => [String(s), IN_WORDS[s] ?? `${s} s`]);
      own.replaceChildren(h('div', { class: 'field' }, h('span', null, 'Duración'), pick(kind === 'sample' ? [['', 'Auto'], ...names] : names, kind === 'sample' && !seconds.sample ? '' : String(length), (v) => { seconds[kind] = v ? Number(v) : undefined; quote(); list.costs(); }, { 'aria-label': 'Duración' })));
    }
    const list = modelList(app, kind, { language: () => phrase?.language, price, guess: (m) => estimate(m, { seconds: secondsFor(kind, m, { asked: seconds[kind], bpm: song.bpm }), characters: characters() }), onready: (m) => { fit(m); quote(); }, onpick: (m) => { fit(m); quote(); } });

    const parts = [pick(pad ? [['sample', 'Un sonido'], ['frase', 'Una frase']] : KINDS, kind, (v) => { settle(); kind = v; compose(); }, { 'aria-label': 'Qué crear' })];
    parts.push(h('div', { class: 'field' }, h('div', { class: 'line' }, h('label', { class: 'grow', for: 'prompt' }, ASK[kind]), phrase?.languages), h('div', { class: 'typing' }, area, wipe), hint, ideas));
    if (kind === 'loop') {
      const auto = h('button', { type: 'button', class: 'chip', onclick: () => { row = undefined; rows.set(null); press(auto, true); } }, 'Que lo decida la IA'), rows = rowPicker(row ?? null, (v) => { if (v !== row) column = undefined; row = v; press(auto, false); }); press(auto, !row);
      parts.push(h('div', { class: 'field' }, h('div', { class: 'line' }, h('h3', { class: 'grow' }, '¿En qué fila?'), auto), rows), h('p', { class: 'hint' }, `Sale a ${song.bpm} de tempo y en ${keyLabel(song.key, song.mood)}, para que pegue con lo demás. Dura 4 compases.`));
    }
    parts.push(own); if (phrase) parts.push(phrase.el); if (kind === 'base') parts.push(h('p', { class: 'hint' }, `Una pista entera de acompañamiento a ${song.bpm} de tempo y en ${keyLabel(song.key, song.mood)}. Va en la fila de Acordes, así que puedes tocar y cantar encima.`));
    if (phrase && !pad) parts.push(h('div', { class: 'field' }, h('span', null, '¿Dónde va?'), pick([['pad', 'En un pad'], ['voz', 'En la fila de Voz']], place, (v) => { settle(); place = v; foot(); }, { 'aria-label': 'Dónde va' })));
    speak(); el.replaceChildren(...parts, list.el); cost = null; foot(); quote();
  }

  async function make() {
    const song = app.song(), here = kind === 'sample' || kind === 'frase', sung = kind === 'frase' && !pad && place === 'voz', model = chosenModel(app, kind);
    const order = { kind, text: draft[kind].trim(), row: sung ? 'voz' : kind === 'loop' ? row : undefined, seconds: seconds[kind], song, model, ...phrase?.order() }; app.engine.unlock(); creating = true; foot();
    try {
      if (here) {
        const mine = versions ??= createVersions(app, sung ? { row: ROWS.indexOf('voz'), column: row === 'voz' ? column : undefined } : { slot }, { onchoose: () => foot() }), still = () => alive && versions === mine;
        app.jobStarted(await maker.create(order, { song: song.id, ...mine.target }, { take: (made) => { if (!still()) return false; creating = false; mine.add(made); return true; }, fail: (error) => { if (!still()) return false; stop(error); return true; } })); return;
      }
      const job = await maker.create(order, { song: song.id, row: row && kind === 'loop' ? ROWS.indexOf(row) : null, column: column ?? null }); draft[kind] = ''; app.jobStarted(job);
      toast(`Creando «${job.loop.name}» en ${ROW_NAMES[job.loop.row]}. ${model ? 'Puedes seguir tocando mientras llega.' : TIME[kind]}`, { ms: 5000 }); if (alive) sheet.close();
    } catch (error) { if (alive) stop(error); else toast(error.message); }
  }
  function stop(error) { creating = false; if (error.kind === 'key') { askKey(); toast(error.message); } else foot(error.message); }

  if (!app.external) { sheet.foot.replaceChildren(); el.replaceChildren(h('div', { class: 'notice' }, h('p', null, 'En esta vista previa no se puede conectar con Venice. En la app describes un loop, un sonido o una frase y se crea con tu clave.'))); } else if (settings.get('venice')) compose(); else askKey();
  return { el, leave: () => { alive = false; if (versions?.any) draft[kind] = ''; versions?.leave(); } };
}
