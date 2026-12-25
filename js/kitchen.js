// La cocina: prepara los loops de uno en uno, sin parar la pantalla, y guarda en memoria los últimos.
import { cook, cookKey } from './cook.js';
import { bankFrom, neededBy } from './instruments.js';
import { loopBars } from './render.js';

const MB = 1024 * 1024;

/** El cocinero: tiene a mano instrumentos, grabaciones y samples. Trabaja igual en segundo plano que en la propia página. */
export function createDesk({ index, sr, bank }) {
  const parts = {}, samples = {}, audio = new Map(), instruments = bank?.() ?? bankFrom(index, parts, samples);
  return {
    setPart(name, data) { parts[name] = data; }, setAudio(id, sound) { audio.set(id, sound); }, setSample(id, sound) { samples[id] = sound; },
    forget(id) { audio.delete(id); delete samples[id]; },
    async cook(loop, song) { return cook(loop, song, { bank: instruments, audio, sr }); },
  };
}

/** Un cocinero en otro hilo. Si el navegador no deja (o no contesta), trabaja en la página. */
export async function openDesk({ index, sr, url = new URL('./worker.js', import.meta.url), patience = 4000 }) {
  const waiting = new Map(); let worker, count = 0;
  try {
    worker = new Worker(url, { type: 'module' });
    await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('sin respuesta')), patience); worker.onerror = reject; worker.onmessage = () => { clearTimeout(timer); resolve(); }; worker.postMessage({ type: 'open', index, sr }); });
  } catch { worker?.terminate(); return createDesk({ index, sr }); }
  worker.onmessage = ({ data }) => { const job = waiting.get(data.job); waiting.delete(data.job); if (data.error) job?.reject(new Error(data.error)); else job?.resolve(data); };
  worker.onerror = (event) => { event.preventDefault?.(); for (const job of waiting.values()) job.reject(new Error('El preparador de loops ha fallado.')); waiting.clear(); };
  const send = (message, list = []) => worker.postMessage(message, list.map((x) => x.buffer));
  return {
    setPart: (name, data) => send({ type: 'part', name, data }, [data]),
    setAudio: (id, { channels, sr: rate }) => send({ type: 'audio', id, channels, sr: rate }, channels), setSample: (id, { channels, sr: rate }) => send({ type: 'sample', id, channels, sr: rate }, channels),
    forget: (id) => send({ type: 'forget', id }),
    cook: (loop, song) => new Promise((resolve, reject) => { const job = ++count; waiting.set(job, { resolve, reject }); send({ type: 'cook', job, loop, song: { bpm: song.bpm, key: song.key, mood: song.mood, swing: song.swing } }); }),
  };
}

/**
 * `loadParts(nombres)`, `loadAudio(id)` y `loadSample(id)` le llevan al cocinero lo que le falte.
 * `budget`: memoria para loops ya preparados (uno de cuatro compases ocupa unos 4 MB).
 */
export function createKitchen({ desk, makeBuffer, loadParts, loadAudio, loadSample, budget = 130 * MB, sr = 48000, onReady = () => {} }) {
  const ready = new Map(), flying = new Map(), loaded = new Map(); // el último usado va al final
  let urgent = [], later = [], busy = false;
  const size = (item) => item.buffer.length * item.buffer.numberOfChannels * 4;

  function keep(key, item) {
    ready.delete(key); ready.set(key, item);
    let total = [...ready.values()].reduce((sum, i) => sum + size(i), 0);
    for (const [old, i] of ready) { if (total <= budget || old === key) break; ready.delete(old); total -= size(i); }
  }

  const once = (id, load) => { if (!loaded.has(id)) loaded.set(id, load().catch((error) => { loaded.delete(id); throw error; })); return loaded.get(id); };
  function bring(loop) {
    const parts = neededBy(loop), fresh = parts.filter((name) => !loaded.has(`part:${name}`));
    if (fresh.length) { const all = loadParts(fresh); for (const name of fresh) once(`part:${name}`, () => all); }
    return Promise.all([
      ...parts.map((name) => loaded.get(`part:${name}`)), ...(loop.audio ? [once(`audio:${loop.audio}`, () => loadAudio(loop.audio))] : []),
      ...[...new Set((loop.hits ?? []).map((hit) => hit.sample))].map((id) => once(`sample:${id}`, () => loadSample(id))),
    ]);
  }

  async function work() {
    if (busy) return;
    busy = true;
    while (urgent.length || later.length) {
      const job = urgent.shift() ?? later.shift(), { key, loop, song } = job;
      try {
        await bring(loop);
        const { channels, bars, sr } = await desk.cook(loop, song), item = { id: loop.id, key, buffer: makeBuffer(channels, sr), bars: Math.round(bars), long: Boolean(loop.long) };
        keep(key, item); job.resolve(item); onReady(loop.id);
      } catch (error) { job.reject(error); } finally { flying.delete(key); }
    }
    busy = false;
  }

  function order(loop, song, list) {
    const key = cookKey(loop, song), job = { key, loop, song };
    job.promise = new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; });
    job.promise.catch(() => {}); // quien lo pide ya se entera por su cuenta
    flying.set(key, job); list.push(job);
    return job.promise;
  }

  /** El loop ya preparado, o null. */
  function peek(loop, song) { const key = cookKey(loop, song), item = ready.get(key); if (!item) return null; keep(key, item); return { ...item, id: loop.id }; }

  function get(loop, song) {
    const done = peek(loop, song); if (done) return Promise.resolve(done);
    const key = cookKey(loop, song), job = flying.get(key);
    if (job) { if (later.includes(job)) { later = later.filter((j) => j !== job); urgent.push(job); } return job.promise; }
    const promise = order(loop, song, urgent); work(); return promise;
  }

  /** Va preparando estos en los ratos libres, hasta donde quepan. Sustituye a lo que hubiera pendiente de antes. */
  function prepare(loops, song) {
    for (const job of later) flying.delete(job.key);
    later = []; let room = budget;
    for (const loop of loops) {
      const key = cookKey(loop, song); room -= loopBars(loop) * 240 / song.bpm * sr * 8; if (room < 0) break;
      if (!flying.has(key) && !ready.has(key)) order(loop, song, later);
    }
    work();
  }

  return { get, peek, prepare, forget(id) { loaded.delete(`audio:${id}`); loaded.delete(`sample:${id}`); desk.forget(id); } };
}
