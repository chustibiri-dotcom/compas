// Grabar la voz encima de la música: entra sola a compás y se convierte en un loop.
import { VOICE_EFFECTS } from '../voice.js';
import { recordTake } from '../mic.js';
import { encodeWav, loudness, peaks } from '../pcm.js';
import { nextName, rootOf, editLoop, loopOf } from '../songs.js';
import { h, glyph, press, pick, toggle } from './dom.js';
import { toast } from './toast.js';

const IDLE = 'Canta, rapea o haz ruidos: entra sola a compás.';

/** Dibujo de la voz: barras rosas. `values`: picos de 0 a 1. */
export function drawWave(canvas, values, color = '#FF8DC6') {
  const box = canvas.getBoundingClientRect(), scale = devicePixelRatio || 1, g = canvas.getContext('2d'); canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale); g.fillStyle = color; if (!values.length) return;
  const step = canvas.width / values.length, bar = Math.max(1, step * 0.62), top = Math.max(0.12, ...values);
  values.forEach((v, i) => { const size = Math.max(2 * scale, v / top * canvas.height * 0.84); g.beginPath(); g.roundRect(i * step + (step - bar) / 2, (canvas.height - size) / 2, bar, size, bar / 2); g.fill(); });
}

export function voiceView(app, { column, sheet }) {
  const { settings, engine, live } = app; let bars = settings.get('voiceBars'), effect = settings.get('voiceEffect'), state = 'idle', made = null, levels = [], stopper = null;
  const canvas = h('canvas', { 'aria-hidden': 'true' }), say = h('div', { class: 'say text', role: 'status' }, IDLE), head = h('i', { class: 'head', hidden: true }), wave = h('div', { class: 'wave' }, canvas, head, say);
  const button = h('button', { type: 'button', class: 'key red', onclick: () => (state === 'idle' ? record() : state === 'done' ? again() : stopper?.abort()) }), done = h('button', { type: 'button', class: 'key cream', onclick: () => sheet.close() }, 'Listo');
  const chips = VOICE_EFFECTS.map(({ id, name }) => h('button', { type: 'button', class: 'chip', 'data-effect': id, onclick: () => { effect = id; settings.set('voiceEffect', id); paintChips(); if (made) app.change(editLoop(app.song(), made.id, { effect }), 'Efecto de voz', { join: true }); } }, name));
  const paintChips = () => chips.forEach((c) => press(c, c.dataset.effect === effect));
  const phones = toggle('Llevo auriculares', settings.get('headphones'), (on) => { settings.set('headphones', on); explain(); }), hint = h('p', { class: 'hint' });
  const explain = () => { hint.textContent = settings.get('headphones') ? 'Oirás la música mientras grabas y no se colará en la toma. Con cable va mejor: los auriculares Bluetooth llegan tarde y hay que ajustarlo después.' : 'Sin auriculares, la música se calla mientras grabas para que no se cuele. Sigue las luces: marcan el compás.'; };

  function foot() {
    const busy = state === 'on' || state === 'opening'; button.disabled = state === 'saving'; button.replaceChildren(glyph(busy ? 'stop' : 'record'), { idle: 'Grabar · entra en 4, 3, 2, 1', opening: 'Abriendo el micrófono…', on: 'Dejarlo', saving: 'Guardando…', done: 'Grabar otra' }[state]);
    sheet.foot.replaceChildren(...(state === 'done' ? [button, done] : [button]));
  }
  function words(text, big = false) { if (say.textContent !== text) say.textContent = text; say.classList.toggle('text', !big); say.hidden = !text; }

  async function record() {
    if (state !== 'idle') return;
    state = 'opening'; levels = []; stopper = new AbortController(); made = null; words(''); drawWave(canvas, []); foot();
    try {
      const take = await recordTake({ engine, live, bars, delay: app.voiceDelay(), headphones: settings.get('headphones'), signal: stopper.signal, onLevel: (v) => { if (state === 'on') levels.push(v); }, onStart: () => { state = 'on'; levels = []; app.wake(); foot(); } });
      head.hidden = true; if (!take) { state = 'idle'; words(IDLE); drawWave(canvas, []); foot(); return; }
      state = 'saving'; foot();
      if (loudness([take.data], take.sr) < -58) throw new Error('No se ha oído nada. Acércate al micrófono y prueba otra vez.');
      const audio = await app.library.addAudio({ bytes: encodeWav([take.data], take.sr), mime: 'audio/wav' }), song = app.song();
      made = app.putLoop({ kind: 'voice', row: 'voz', name: nextName(song, 'Mi voz'), audio, effect, bars, recorded: { bpm: song.bpm, root: rootOf(song) } }, { column, quiet: true }); made.name = loopOf(app.song(), made.id).name;
      state = 'done'; words(''); drawWave(canvas, peaks([take.data], 58)); foot(); app.saved();
    } catch (error) { state = 'idle'; head.hidden = true; words(error.message); drawWave(canvas, []); foot(); }
  }
  /** Otra toma en el mismo sitio. La anterior se quita, pero se puede recuperar deshaciendo. */
  function again() { if (made) { column = made.column; app.removeLoop(made.row, made.column, { quiet: true }); } state = 'idle'; record(); }

  const el = h('div', { class: 'field', style: 'gap:18px' }, wave, phones, hint, h('div', { class: 'field' }, h('span', null, 'Duración, en compases'), pick([['1', '1'], ['2', '2'], ['4', '4'], ['8', '8']], String(bars), (v) => { bars = Number(v); settings.set('voiceBars', bars); }, { 'aria-label': 'Compases' })),
    h('div', { class: 'field' }, h('span', null, 'Efecto de voz'), h('div', { class: 'wrap', role: 'group', 'aria-label': 'Efecto de voz' }, chips)));
  if (!app.external) { sheet.foot.replaceChildren(); return { el: h('div', { class: 'notice' }, h('p', null, 'En esta vista previa no se puede usar el micrófono. En la app grabas encima de la música y tu voz se queda como un loop más.')) }; }
  explain(); paintChips(); foot(); requestAnimationFrame(() => drawWave(canvas, []));
  return {
    el,
    frame() {
      if (state !== 'on') return; const p = engine.position(); if (!p) return;
      if (p.bar < 0) { words(String(4 - p.beat), true); return; }
      const part = (p.bar + p.part) / bars; words(part >= 1 ? 'Un momento…' : ''); head.hidden = part >= 1; head.style.setProperty('--part', Math.min(1, part));
      const total = 58, filled = Math.max(1, Math.round(Math.min(1, part) * total)), show = Array.from({ length: total }, (_, i) => (i < filled ? levels[Math.floor(i / filled * levels.length)] ?? 0 : 0)); drawWave(canvas, show);
    },
    leave() { stopper?.abort(); if (state === 'done' && made) toast(`«${made.name}» está en la fila de Voz`, { action: 'Ajustar', onaction: () => app.openLoop(made.row, made.column) }); },
  };
}
