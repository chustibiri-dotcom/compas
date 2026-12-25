// El motor: un reloj, seis filas de loops, los samples de los pads y los efectos que duran mientras se aprietan.
import { createClock } from './clock.js';
import { STEPS } from './patterns.js';

/** Los loops se preparan a esta frecuencia; así valen aunque iOS cambie de altavoz a auriculares. */
export const OUTPUT_RATE = 48000;
export const EFFECTS = [['eco', 'Eco'], ['filtro', 'Filtro'], ['repetir', 'Repetir'], ['freno', 'Freno'], ['alreves', 'Al revés'], ['subida', 'Subida'], ['cortes', 'Cortes'], ['reverb', 'Reverb']];

const LEAD = 0.08;    // segundos de ventaja al empezar, para que todo esté puesto antes de la primera muestra
const MARGIN = 0.03;  // lo mínimo para llegar a tiempo a un compás
const FADE = 0.012;   // cruce entre un loop y el siguiente
const CHECK = 1200;   // ms para que el reloj de audio demuestre que avanza
const OPEN = 24000, SHUT = 10; // filtros en reposo: dejan pasar todo
const nothing = () => {};

export function createEngine({
  Context = globalThis.AudioContext ?? globalThis.webkitAudioContext, session = globalThis.navigator?.audioSession,
  later = (fn, ms) => setTimeout(fn, ms), onStuck = nothing, rows = 6,
} = {}) {
  let ctx, graph, clock = null, after = null, stale = false, mix = false, capturing = false, volume = 1, tempo = 100, overlay = null, tail = 0, counting = false, clicks = [];
  const lines = Array.from({ length: rows }, () => ({ now: null, next: null, level: 1 }));
  const hits = new Map(), held = new Map();

  function setSession() {
    const type = capturing ? 'play-and-record' : mix ? 'ambient' : 'playback';
    if (session && session.type !== type) try { session.type = type; } catch { /* iOS antiguo */ }
  }

  function create() { try { return new Context({ latencyHint: 'interactive', sampleRate: OUTPUT_RATE }); } catch { return new Context({ latencyHint: 'interactive' }); } }

  function open() {
    forget();
    if (ctx && ctx.state !== 'closed') ctx.close().catch(nothing);
    ctx = create();
    const gain = (value = 1) => { const n = ctx.createGain(); n.gain.value = value; return n; };
    const filter = (type, frequency, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = frequency; n.Q.value = q; return n; };
    const chain = (...nodes) => nodes.reduce((a, b) => a.connect(b) ?? b);
    const loops = gain(), over = gain(), pads = gain(), cue = gain(), bus = gain(), gate = gain(), low = filter('lowpass', OPEN), low2 = filter('lowpass', OPEN), high = filter('highpass', SHUT), master = gain(volume ** 2);
    const echo = gain(0), delay = ctx.createDelay(2), again = gain(0.52), reverb = gain(0), room = ctx.createConvolver();
    const limiter = ctx.createDynamicsCompressor(), output = gain(0.82), analyser = ctx.createAnalyser();
    limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.15; // y output le quita la subida que hace por su cuenta
    const lineGains = lines.map((line) => { const n = gain(line.level); n.connect(loops); return n; });
    loops.connect(bus); over.connect(bus); pads.connect(bus);
    chain(bus, gate, low, low2, high, master);
    chain(high, echo, delay, filter('highpass', 240), filter('lowpass', 3600), again, delay); chain(again, gain(1.5), master); // el eco pierde graves y agudos en cada vuelta
    chain(high, reverb, filter('highpass', 220), room, gain(1.1), master); room.buffer = space();
    cue.connect(master); chain(master, limiter, output, analyser, ctx.destination);
    analyser.fftSize = 1024;
    graph = { loops, over, pads, cue, gate, low, low2, high, master, echo, delay, reverb, limiter, output, analyser, lineGains, samples: new Float32Array(1024) };
    delay.delayTime.value = createClock({ sr: ctx.sampleRate, bpm: tempo, at: 0 }).length * 3 / STEPS;
    stale = false;
  }

  /** Una sala grande, inventada: ruido que se apaga y se oscurece. */
  function space(seconds = 2.4) {
    const sr = ctx.sampleRate, n = Math.round(seconds * sr), buffer = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const x = buffer.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const t = i / n; low += (0.75 - 0.6 * t) * ((Math.random() * 2 - 1) - low); x[i] = low * (1 - t) ** 3 * Math.min(1, i / (0.012 * sr)); } }
    return buffer;
  }

  /** Hay que llamarla dentro de un toque: es la única ocasión en que iOS deja despertar el audio. */
  function unlock() {
    setSession();
    if (!ctx || stale || ctx.state === 'closed') open();
    return ctx.state === 'running' ? Promise.resolve() : ctx.resume().catch(nothing);
  }

  const now = () => ctx.currentTime;
  function forget() { for (const line of lines) { line.now = null; line.next = null; } hits.clear(); held.clear(); clock = null; after = null; overlay = null; }

  /** iOS puede decir que el audio está en marcha y tenerlo congelado. El reloj no miente. */
  function watch() {
    const mine = ctx, from = now();
    later(() => { if (mine !== ctx || stale || now() - from > 0.05) return; stale = true; forget(); onStuck(); }, CHECK);
  }

  // —— Reloj ——
  const clockAt = (t) => (after && t >= after.at ? after.clock : clock);

  function start(bpm, { countIn = false } = {}) {
    if (clock) halt();
    tempo = bpm; counting = countIn;
    const sr = ctx.sampleRate, { length } = createClock({ sr, bpm, at: 0 });
    clock = createClock({ sr, bpm, at: Math.ceil((now() + LEAD + (countIn ? length : 0)) * sr) / sr });
    graph.delay.delayTime.setValueAtTime(length * 3 / STEPS, now());
    watch();
  }

  // —— Filas ——
  function silence(voice, at, fade = FADE) { const g = voice.gain.gain; g.setValueAtTime(1, at); g.linearRampToValueAtTime(0, at + fade); }
  function discard(voice, at = 0) { try { voice.source.stop(at); } catch { /* ya había acabado */ } }

  /** Pone en su sitio lo que ya ha empezado. Hay que llamarla de vez en cuando; dice si ha cambiado algo. */
  function tick() {
    if (!clock) return false;
    const t = now(); let changed = false;
    if (after && t >= after.at) { clock = after.clock; after = null; }
    for (const line of lines) if (line.next && t >= line.next.at) {
      if (line.now) discard(line.now, t + FADE * 2);
      line.now = line.next.voice; line.next = null; changed = true;
    }
    return changed;
  }

  function cancel(row) {
    const line = lines[row]; tick();
    if (!line.next) return;
    if (line.next.voice) discard(line.next.voice);
    if (line.now) { const g = line.now.gain.gain; g.cancelScheduledValues(now()); g.setValueAtTime(1, now()); }
    line.next = null;
  }

  /** Pone un loop { id, buffer, bars, long } en una fila (o la calla, con null) al empezar un compás. */
  function launch(row, item, bar) {
    if (!clock) return;
    const line = lines[row], same = [line.next?.voice, line.now].find((v) => item && v?.id === item.id);
    cancel(row);
    const c = after?.clock ?? clock; bar ??= Math.max(0, after?.bar ?? 0, c.nextBar(now(), MARGIN));
    const at = c.timeOf(bar);
    if (line.now) silence(line.now, at);
    let voice = null;
    if (item) {
      const from = item.long && same ? same.from : bar, wrap = (n) => ((n % item.bars) + item.bars) % item.bars;
      const source = ctx.createBufferSource(), gain = ctx.createGain(), offset = item.long ? wrap(bar - from) * c.length : c.offsetAt(at, item.bars);
      source.buffer = item.buffer; source.loop = true; source.connect(gain); gain.connect(graph.lineGains[row]);
      gain.gain.setValueAtTime(0, now()); gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(1, at + 0.0015);
      source.start(at, offset);
      voice = { id: item.id, item, source, gain, at, offset, from };
    }
    line.next = { at, bar, voice };
    if (!item && !line.now) line.next = null;
  }

  /** Cambia el tempo al empezar el compás siguiente. `items`: lo que tiene que sonar en cada fila, ya preparado al tempo nuevo. */
  function retime(bpm, items) {
    tick(); if (!clock) return;
    const bar = Math.max(0, clock.nextBar(now(), MARGIN));
    lines.forEach((_, row) => cancel(row));
    after = { bar, at: clock.timeOf(bar), clock: clock.retime(bpm, bar) }; tempo = bpm;
    graph.delay.delayTime.setValueAtTime(after.clock.length * 3 / STEPS, after.at);
    items.forEach((item, row) => { if (item || lines[row].now) launch(row, item ?? null, bar); });
  }

  function halt(fade = 0.04) {
    if (!ctx) return;
    for (const name of [...held.keys()]) release(name);
    const t = now(); tail = Math.max(tail, t + fade);
    const end = (voice) => { const g = voice.gain.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); discard(voice, t + fade + 0.01); };
    for (const line of lines) { if (line.now) end(line.now); if (line.next?.voice) end(line.next.voice); line.now = null; line.next = null; }
    for (const id of [...hits.keys()]) stopHit(id, fade);
    for (const click of clicks) discard({ source: click }); clicks = [];
    clock = null; after = null;
  }

  // —— Samples ——
  function stopHit(id, fade = 0.02) {
    const hit = hits.get(id); if (!hit) return;
    hits.delete(id); const g = hit.gain.gain, t = now(); tail = Math.max(tail, t + fade);
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); discard(hit, t + fade + 0.01);
  }

  /** Suelta un sample. `snap`: espera a la próxima casilla, para que caiga siempre a ritmo. */
  function hit(id, buffer, { gain: level = 1, rate = 1, loop = false, snap = false, from = 0, seconds } = {}) {
    if (!ctx) open();
    if (hits.has(id)) { stopHit(id); if (loop) return false; }
    const source = ctx.createBufferSource(), gain = ctx.createGain(), at = snap && clock ? clockAt(now()).nextStep(now(), 0.002) : now();
    source.buffer = buffer; source.loop = loop; source.playbackRate.value = rate; gain.gain.value = level;
    if (loop) { source.loopStart = from; source.loopEnd = from + (seconds ?? buffer.duration - from); }
    source.connect(gain); gain.connect(graph.pads);
    const entry = { source, gain, at, length: (seconds ?? buffer.duration - from) / rate, loop };
    source.onended = () => { if (hits.get(id) === entry) hits.delete(id); };
    if (loop || seconds === undefined) source.start(at, from); else source.start(at, from, seconds);
    hits.set(id, entry); if (!clock) watch();
    return true;
  }

  // —— Efectos ——
  const hold = (param, t = now()) => { const { value } = param; param.cancelScheduledValues(t); param.setValueAtTime(value, t); return param; };
  const glide = (param, value, seconds) => hold(param).setTargetAtTime(value, now(), seconds / 4);
  const sweep = (param, value, seconds, from) => { hold(param); if (from) param.setValueAtTime(from, now()); param.exponentialRampToValueAtTime(value, now() + seconds); };
  const lowpass = (value, seconds) => { for (const f of [graph.low, graph.low2]) sweep(f.frequency, value, seconds); };

  /** Lo que suena en cada fila en un momento dado: { voice, level, offset }. */
  function sounding(t) {
    return lines.flatMap((line) => {
      const voice = line.next && line.next.at <= t ? line.next.voice : line.now;
      return voice && line.level > 0 ? [{ buffer: voice.source.buffer, level: line.level, offset: (voice.offset + Math.max(0, t - voice.at)) % voice.source.buffer.duration }] : [];
    });
  }

  /**
   * Tapa la música con otra versión de lo mismo. Los loops siguen corriendo por debajo, callados:
   * al soltar, la canción está justo donde estaría si no se hubiera tocado nada.
   */
  function cover(name, t, make) {
    const all = clock ? sounding(t) : [];
    if (!all.length) return null;
    uncover();
    const sources = all.map((sound) => { const source = ctx.createBufferSource(), gain = ctx.createGain(); source.connect(gain); gain.connect(graph.over); gain.gain.setValueAtTime(0, now()); gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(sound.level, t + 0.003); make({ ...sound, source, gain: gain.gain }); return { source, gain }; });
    const main = hold(graph.loops.gain); main.setValueAtTime(1, t); main.linearRampToValueAtTime(0, t + 0.004);
    overlay = { name, sources };
    return () => { if (overlay?.name === name) uncover(); };
  }
  function uncover() {
    if (!overlay) return;
    const t = now(); for (const v of overlay.sources) { hold(v.gain.gain).linearRampToValueAtTime(0, t + 0.008); discard(v, t + 0.02); }
    hold(graph.loops.gain).linearRampToValueAtTime(1, t + 0.006); overlay = null;
  }

  /** Copia un trozo de un loop, dando la vuelta al llegar al final. */
  function piece(buffer, from, frames, { backwards = false, soft = 0 } = {}) {
    const out = ctx.createBuffer(buffer.numberOfChannels, frames, buffer.sampleRate), size = buffer.length;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const x = buffer.getChannelData(c), y = out.getChannelData(c); let j = ((from % size) + size) % size;
      if (backwards) for (let i = 0; i < frames; i++) { if (--j < 0) j = size - 1; y[i] = x[j]; } else for (let i = 0; i < frames; i++) { y[i] = x[j]; if (++j === size) j = 0; }
      for (let i = 0; i < soft; i++) { y[i] *= i / soft; y[frames - 1 - i] *= i / soft; }
    }
    return out;
  }

  const effects = {
    eco: () => { glide(graph.echo.gain, 0.85, 0.03); return () => glide(graph.echo.gain, 0, 0.08); },
    reverb: () => { glide(graph.reverb.gain, 0.8, 0.05); return () => glide(graph.reverb.gain, 0, 0.12); },
    filtro: () => { for (const f of [graph.low, graph.low2]) glide(f.Q, f === graph.low2 ? 5 : 0.7, 0.1); lowpass(380, 0.35); return () => { lowpass(OPEN, 0.25); glide(graph.low2.Q, 0.7, 0.2); }; },
    subida() {
      const two = clockLength() * 2; sweep(graph.high.frequency, 2400, two, 60); hold(graph.reverb.gain).linearRampToValueAtTime(0.5, now() + two);
      return () => { sweep(graph.high.frequency, SHUT, 0.03); glide(graph.reverb.gain, 0, 0.1); };
    },
    cortes() {
      const sr = ctx.sampleRate, length = clockLength(), n = Math.round(length * sr), shape = ctx.createBuffer(1, n, sr), y = shape.getChannelData(0), edge = 0.002 * sr;
      for (let i = 0; i < n; i++) { const p = (i / n * STEPS) % 1 * n / STEPS, shut = n / STEPS * 0.55; y[i] = -Math.max(0, Math.min(1, (p - shut) / edge, (n / STEPS - p) / edge)); }
      const source = ctx.createBufferSource(), t = now() + 0.005, c = clock && clockAt(t); source.buffer = shape; source.loop = true; source.connect(graph.gate.gain);
      source.start(t, c ? Math.max(0, c.position(t).part) * length : 0);
      return () => { discard({ source }); source.disconnect(); };
    },
    repetir() {
      if (!clock) return null;
      const c = clockAt(now()), t = c.nextStep(now(), 0.005), { bar, step } = c.position(t), begin = c.timeOf(bar) + Math.floor(step / 2) * 2 / STEPS * c.length, slot = c.length / 8, sr = ctx.sampleRate, inside = t - begin;
      return cover('repetir', t, ({ buffer, offset, source }) => {
        const cut = piece(buffer, Math.round((offset - inside) * sr), Math.round(slot * sr), { soft: Math.round(0.002 * sr) });
        source.buffer = cut; source.loop = true; source.start(t, Math.max(0, inside) % cut.duration);
      });
    },
    freno() {
      const t = now() + 0.005, time = Math.min(1.4, Math.max(0.6, clockLength() / 2));
      return cover('freno', t, ({ buffer, offset, level, source, gain }) => {
        source.buffer = buffer; source.loop = true; source.playbackRate.setValueAtTime(1, t); source.playbackRate.linearRampToValueAtTime(0.02, t + time);
        gain.setValueAtTime(level, t + time * 0.7); gain.linearRampToValueAtTime(0, t + time); source.start(t, offset);
      });
    },
    alreves() {
      const t = now() + 0.012, sr = ctx.sampleRate, frames = Math.round(clockLength() * 2 * sr);
      return cover('alreves', t, ({ buffer, offset, source }) => { source.buffer = piece(buffer, Math.round(offset * sr), frames, { backwards: true }); source.loop = true; source.start(t); });
    },
  };
  const clockLength = () => (clock ? clockAt(now()).length : createClock({ sr: ctx.sampleRate, bpm: tempo, at: 0 }).length);

  function press(name) { if (!ctx || held.has(name) || !effects[name]) return; tick(); held.set(name, effects[name]() ?? nothing); }
  function release(name) { const undo = held.get(name); held.delete(name); undo?.(); }

  /** El cuadro: x de oscuro (0) a brillante (1), y de seco (0) a con eco (1). Con null vuelve al reposo. */
  function xy(x, y = 0) {
    if (!ctx) return;
    const rest = x === null, off = 0.05, left = rest ? 0 : Math.min(1, Math.max(0, (0.5 - off - x) / (0.5 - off))), right = rest ? 0 : Math.min(1, Math.max(0, (x - 0.5 - off) / (0.5 - off))), seconds = rest ? 0.25 : 0.06;
    for (const f of [graph.low, graph.low2]) glide(f.frequency, OPEN * (220 / OPEN) ** left, seconds);
    glide(graph.high.frequency, SHUT * (3500 / SHUT) ** right, seconds); glide(graph.echo.gain, held.has('eco') ? 0.85 : rest ? 0 : Math.min(1, Math.max(0, y)) * 0.9, seconds);
  }

  // —— Cuenta atrás ——
  let blip;
  /** Cuatro toques antes del primer compás; el primero, más agudo. `bars`: compases que sigue marcando, más flojo. */
  function count({ bars = 0 } = {}) {
    const sr = ctx.sampleRate; if (blip?.sampleRate !== sr) { blip = ctx.createBuffer(1, Math.round(0.05 * sr), sr); const y = blip.getChannelData(0); for (let i = 0; i < y.length; i++) y[i] = Math.sin(2 * Math.PI * 1000 * i / sr) * Math.exp(-i / (0.011 * sr)) * Math.min(1, i / 40) * 0.6; }
    const soft = ctx.createGain(); soft.gain.value = 0.35; soft.connect(graph.cue);
    for (let beat = 0; beat < 4 + bars * 4; beat++) { const source = ctx.createBufferSource(); source.buffer = blip; source.playbackRate.value = beat % 4 ? 1 : 1.5; source.connect(beat < 4 ? graph.cue : soft); source.start(clock.timeOf(-1) + beat * clock.length / 4); clicks.push(source); }
  }

  /** Pico de lo que está saliendo ahora mismo, de 0 a 1. */
  function level() {
    if (!graph || (!clock && !hits.size && now() >= tail + 3)) return 0;
    graph.analyser.getFloatTimeDomainData(graph.samples); let max = 0;
    for (const v of graph.samples) { const a = v < 0 ? -v : v; if (a > max) max = a; }
    return Math.min(1, max);
  }

  /** Al volver a la app iOS puede haber dormido el audio aunque diga lo contrario. */
  function returned() {
    if (!ctx || stale) return;
    if (!clock && !hits.size) { stale = true; return; }
    const mine = ctx, before = now();
    later(() => { if (mine === ctx && now() - before < 0.05) { stale = true; forget(); onStuck(); } }, 300);
  }

  return {
    unlock, start, launch, cancel, retime, halt, tick, hit, stopHit, press, release, xy, count, level, returned,
    /** Empezar de cero en el próximo toque. */
    reset() { halt(); stale = Boolean(ctx); },
    row: (i) => { const { now: on, next } = lines[i]; return { now: on?.id ?? null, next: next?.voice?.id ?? null, waiting: Boolean(next) }; },
    /** Lo último que se ha pedido para una fila, y lo que suena de verdad. */
    itemOf: (i) => (lines[i].next ? lines[i].next.voice?.item : lines[i].now?.item) ?? null, nowItem: (i) => lines[i].now?.item ?? null,
    /** Por dónde va el loop de una fila, de 0 a 1. */
    progress(i) { const v = lines[i].now; return v && ctx ? ((v.offset + Math.max(0, now() - v.at)) / v.source.buffer.duration) % 1 : 0; },
    position() {
      if (!clock || !ctx) return null;
      const p = clockAt(now()).position(now()), first = counting ? -1 : 0; // la ventaja del principio no cuenta
      return p.bar < first ? { bar: first, beat: 0, step: 0, part: 0 } : p;
    },
    timeOf: (bar) => (after && bar >= after.bar ? after.clock : clock)?.timeOf(bar) ?? null,
    setRow(i, gain) { lines[i].level = gain; if (graph) glide(graph.lineGains[i].gain, gain, 0.04); },
    rowGain: (i) => graph?.lineGains[i].gain.value ?? lines[i].level,
    /** Calla la música sin pararla, para grabar la voz sin auriculares. */
    hush(on) { if (graph) for (const n of [graph.loops, graph.pads]) glide(n.gain, on ? 0 : 1, 0.05); },
    isHit: (id) => hits.has(id),
    hitProgress(id) { const v = hits.get(id); if (!v) return null; const t = Math.max(0, now() - v.at); return { part: v.loop ? (t % v.length) / v.length : Math.min(1, t / v.length), loop: v.loop }; },
    meters: () => ({ low: graph.low.frequency.value, high: graph.high.frequency.value, echo: graph.echo.gain.value, reverb: graph.reverb.gain.value }),
    get ctx() { return ctx; }, get output() { return graph?.output; }, /** Entrada del último tramo: mismo camino que la música, sin pasar por el volumen. */ get speaker() { return graph?.limiter; }, get now() { return ctx ? now() : 0; }, get rate() { return ctx?.sampleRate ?? OUTPUT_RATE; },
    get running() { return Boolean(clock); }, get bpm() { return (after?.clock ?? clock)?.bpm ?? null; }, get length() { return ctx ? clockLength() : 0; },
    /** ¿Puede sonar algo ya, al apoyar el dedo, sin despertar nada? */
    get instant() { return ctx?.state === 'running' && !stale; },
    get mix() { return mix; }, set mix(value) { mix = value; setSession(); },
    get capturing() { return capturing; }, set capturing(value) { capturing = value; setSession(); },
    get volume() { return volume; }, set volume(value) { volume = Math.min(1, Math.max(0, value)); if (graph) glide(graph.master.gain, volume ** 2, 0.05); },
  };
}
