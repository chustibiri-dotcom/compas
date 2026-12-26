// Une las piezas y arranca la mesa.
import * as banks from './banks.js';
import { createAi } from './ai.js';
import { decodeAt, download, makeBuffer } from './decode.js';
import { alone } from './editor.js';
import { createEngine, OUTPUT_RATE } from './engine.js';
import { createFinder } from './finder.js';
import { createImporter } from './importer.js';
import { createKitchen, openDesk } from './kitchen.js';
import { createLibrary } from './library.js';
import { prepareEar } from './listen.js';
import { createLive } from './live.js';
import { createMaker } from './maker.js';
import { registerWorker, saveForOffline } from './offline.js';
import { createParts } from './parts.js';
import { createPreview } from './preview.js';
import { createShelf } from './shelf.js';
import { loopOf, rowGain, setRow } from './songs.js';
import { openSettings as loadSettings, openStore } from './store.js';
import { createTable } from './table.js';
import { createVenice } from './venice.js';
import { keyLabel, keyName } from './theory.js';
import { openSettings } from './ui/ajustes.js';
import { createTape } from './ui/cinta.js';
import { $, h, glyph, dragAnywhere } from './ui/dom.js';
import { createGrid } from './ui/grid.js';
import { openLoop } from './ui/loop.js';
import { openNew } from './ui/nuevo.js';
import { openPad } from './ui/pad.js';
import { createPanes } from './ui/panes.js';
import { openSongs } from './ui/temas.js';
import { toast } from './ui/toast.js';
import { openTempo, openTone } from './ui/tune.js';
import { createVisor } from './ui/visor.js';

const settings = loadSettings({ volume: 90, mix: false, snap: false, awake: true, headphones: false, delay: null, voiceBars: 4, voiceEffect: 'normal', pane: 'a', models: {}, language: 'es', accents: {}, voices: {}, venice: '', freesound: '', installHint: true });
const external = !$('meta[name=compas-vista-previa]'); // la vista previa no puede salir a internet ni usar el micrófono
const json = async (file) => { const r = await fetch(file); if (!r.ok) throw new Error(file); return r.json(); };

const [catalog, index, store, sprite] = await Promise.all([json('sonidos/indice.json'), json('instrumentos/indice.json'), openStore(), fetch('iconos/sprite.svg').then((r) => r.text())]);
$('#icons').innerHTML = sprite; // archivo propio de la app

const library = createLibrary({ store, catalog, onError: () => toast('No he podido guardar el último cambio. Puede que falte espacio en el dispositivo.') });
const engine = createEngine({ onStuck() { live.lost(); toast('El sonido se había dormido. Toca otra vez.'); tape.cut(); } });
const desk = await openDesk({ index, sr: OUTPUT_RATE });
const parts = createParts({ index, desk, download, decode: decodeAt, makeBuffer, sr: OUTPUT_RATE }), shelf = createShelf({ library, store, decode: decodeAt, download, makeBuffer, sr: OUTPUT_RATE });
const kitchen = createKitchen({
  desk, makeBuffer, sr: OUTPUT_RATE, loadParts: parts.load,
  async loadAudio(id) { const audio = await store.getAudio(id); if (!audio) throw new Error('La grabación de este loop ya no está en el dispositivo.'); desk.setAudio(id, await decodeAt(audio.bytes.slice(0), OUTPUT_RATE)); },
  async loadSample(id) { const { channels, sr } = await shelf.get(id); desk.setSample(id, { channels: channels.map((x) => x.slice()), sr }); }, // copias: al otro hilo se le regalan
});
const live = createLive({ engine, kitchen, onChange: () => { grid?.paint(); wake(); }, onError: (error, id) => toast(`No he podido preparar «${loopOf(library.current(), id)?.name ?? 'este loop'}». ${error.message}`) });

let grid, panes, visor, tape, places, ahead = 0;
const table = createTable({ library, live, say: toast, show: (row, column) => { refresh(); grid.show(row, column); }, showPad: (slot) => { places = table.places(); panes.reveal(slot); }, onChange: () => refresh() });
const { song } = table;

const importer = createImporter({ library, decode: (bytes) => decodeAt(bytes, OUTPUT_RATE), getSong: song });
const venice = createVenice({ getKey: () => settings.get('venice') }), ai = createAi({ venice });
const maker = createMaker({ ai, venice, library, importer, onChange: () => wake(), onDone(made) { table.arrive(made); refresh(true); }, onProblem(error, job) { refresh(true); toast(`${(job.loop ?? job.sound).name}: ${error.message}`, { ms: 7000 }); } });
const finder = createFinder({ getKey: () => settings.get('freesound') }), preview = createPreview({ onError: () => toast('No he podido reproducir este sonido.') });

const soundOf = (slot) => library.sound(song().pads[slot]), padGain = (sound) => sound.gain ?? 1;
const byColumn = (s) => Array.from({ length: s.grid[0].length }, (_, c) => s.grid.map((r) => loopOf(s, r[c]))).flat().filter(Boolean);

const app = {
  ...table, library, store, settings, engine, live, kitchen, shelf, importer, venice, ai, maker, finder, preview, banks, external, soundOf, padGain, offlineFiles: [], frames: new Set(), wake, refresh: () => refresh(true),
  get visor() { return visor; },
  openLoop: (row, column) => openLoop(app, row, column), newLoop: (options) => openNew(app, options), settingsSheet: (focus) => openSettings(app, focus), shareTake: (take) => tape.share(take),
  openSong(id) { library.open(id); app.songChanged(); },
  /** Se ha abierto, creado o borrado un tema. */
  songChanged() { live.load(song()); refresh(true); board.scrollLeft = 0; warm(); },
  stopMusic() { live.stop(); }, recording: () => tape.on,
  jobStarted() { refresh(true); wake(); },
  /** Algo propio acaba de entrar: se pide que no lo borre el sistema. */
  saved() { navigator.storage?.persist?.().catch(() => {}); if (!store.persistent) toast('Este navegador no deja guardar: al cerrar se perderá lo tuyo.'); },
  editSound(id, patch) { library.editSound(id, patch); refresh(true); },
  removeSound(id) { const undo = library.removeSound(id); refresh(true); return () => { undo(); refresh(true); }; },
  async launchPad(slot) {
    const sound = soundOf(slot); if (!sound) { toast('Este pad está vacío. Mantenlo pulsado para ponerle un sample.'); return; }
    engine.unlock();
    try { const item = shelf.peek(sound.id) ?? await shelf.get(sound.id); engine.hit(`pad:${slot}`, item.buffer, { gain: padGain(sound), loop: Boolean(sound.loop), snap: settings.get('snap'), ...(sound.audio && { from: sound.from, seconds: sound.seconds }) }); wake(); } catch (error) { toast(error.message); }
  },
  /** Oír una pieza de la batería o una nota suelta del instrumento. */
  async hearLane(loop, lane) {
    engine.unlock();
    try {
      if (loop.kit) { const hit = await parts.piece(loop.kit, lane); if (hit) engine.hit('muestra', hit.buffer, { gain: 0.9, from: hit.from, seconds: Math.min(1.5, hit.seconds) }); return; }
      const item = await kitchen.get(alone(loop, lane), song()); engine.hit('muestra', item.buffer, { seconds: Math.min(1.2, item.buffer.duration) });
    } catch { /* solo era para oírlo */ }
  },
  /** Segundos que tarda la voz en llegar. Si no se ha medido, lo que dice el dispositivo. */
  voiceDelay: () => (settings.get('delay') ?? ((engine.ctx?.outputLatency || 0.02) + 0.02) * 1000) / 1000,
  learnDelay(ms) { settings.set('delay', Math.max(0, Math.min(600, Math.round(app.voiceDelay() * 1000 + ms)))); },
  apply(key) { if (key === 'mix') engine.mix = settings.get('mix'); if (key === 'awake') keepAwake(); },
};
app.undo = () => { table.undo(); };

// —— Pantalla ——
const board = $('#board'), wide = () => matchMedia('(min-width:700px) and (min-height:591px)').matches;
const making = (job) => job && { name: (job.loop ?? job.sound).name, progress: maker.progress(job.id) };
visor = createVisor({ name: $('#song'), where: $('#where'), beat: $('#beat'), live, engine, getSong: song });
tape = createTape(app, $('#record'));
grid = createGrid({
  board, live, engine, getSong: song, making: (row, column) => making(places.cell(row, column)),
  onTap(row, column) { engine.unlock(); live.tap(row, column); wake(); },
  onScene(column) {
    const all = song().grid.map((r) => r[column]); if (!all.some(Boolean)) { toast('Esta columna está vacía: pon algún loop en ella.'); return; }
    engine.unlock(); const on = live.wanted(); if (all.every((id, row) => id === (on[row] ?? null))) all.forEach((_, row) => live.stopRow(row)); else live.scene(column); wake();
  },
  onOpen: app.openLoop, onEmpty: (row, column) => openNew(app, { row, column }), onMute: mute, onEditing: () => { panes?.render(); visor.note(grid.editing ? 'Toca lo que quieras cambiar' : ''); },
});
panes = createPanes({
  tabs: $('#panes'), pane: $('#pane'), wide, engine, getSong: song, soundOf, making: (slot) => making(places.slot(slot)), launch: app.launchPad, onOpen: (slot) => openPad(app, slot), isEditing: () => grid.editing,
  onRow(i, vol) { library.touch(setRow(song(), i, { vol, mute: false })); live.update(song()); levels(); grid.paint(); }, onMute: mute,
  getVolume: () => settings.get('volume') / 100, onVolume(v, end) { setVolume(v * 100); if (end) settings.set('volume', Math.round(v * 100)); }, start: settings.get('pane'), onPane: (id) => settings.set('pane', id),
});
function mute(row) { library.touch(setRow(song(), row, { mute: !song().rows[row].mute })); live.update(song()); levels(); grid.paint(); panes.paint(); }
const levels = () => song().rows.forEach((row, i) => engine.setRow(i, rowGain(row)));

let padsShown = '';
/** Pone la pantalla al día con el tema. Los samples solo se rehacen si han cambiado: puede haber un dedo encima. */
function refresh(all = false) {
  const s = song(); places = table.places(); grid.render(); visor.refresh(); levels();
  $('#tempo b').textContent = s.bpm; $('#tone b').textContent = keyName(s.key, s.mood); $('#tempo').setAttribute('aria-label', `Tempo: ${s.bpm}`); $('#tone').setAttribute('aria-label', `Tono: ${keyLabel(s.key, s.mood)}`);
  const pads = JSON.stringify([s.id, s.pads, places.slots]); if (all || pads !== padsShown) { padsShown = pads; panes.render(); } else panes.paint();
  clearTimeout(ahead); ahead = setTimeout(() => kitchen.prepare(byColumn(song()), song()), 350);
}
const warm = () => shelf.warm([...new Set(song().pads)]);

// —— Una vuelta por imagen, solo mientras hay algo que mover ——
let turning = false, calm = 0;
function wake() { calm = 20; if (!turning) { turning = true; requestAnimationFrame(turn); } }
function turn() {
  live.frame(); grid.frame(); visor.frame(); tape.frame(); const hitting = panes.frame(); for (const frame of app.frames) frame();
  if (engine.running || hitting || tape.on || app.frames.size || library.jobs().length || calm-- > 0) requestAnimationFrame(turn); else turning = false;
}

// —— Botones de alrededor ——
const volume = $('#volume');
function setVolume(value) { engine.volume = value / 100; volume.value = value; volume.style.setProperty('--v', `${value}%`); volume.parentElement.classList.toggle('low', value < 20); }
setVolume(settings.get('volume'));
volume.addEventListener('input', () => { setVolume(Number(volume.value)); panes.paint(); }); volume.addEventListener('change', () => settings.set('volume', Number(volume.value))); dragAnywhere(volume.parentElement, volume);

const on = (id, act) => $(id).addEventListener('click', act);
on('#visor', () => openSongs(app)); on('#songs', () => openSongs(app)); on('#settings', () => openSettings(app)); on('#tempo', () => openTempo(app)); on('#tone', () => openTone(app));
on('#stop', () => { live.stop(); preview.stop(); }); on('#voice', () => openNew(app, { tab: 'voz' })); on('#new', () => openNew(app));
document.addEventListener('keydown', (e) => { if ($('dialog[open]') || e.target.matches('input,textarea')) return; if (e.key === 'Escape') live.stop(); else if (/^[1-8]$/.test(e.key) && !e.metaKey && !e.ctrlKey) $(`.scene[data-scene="${e.key - 1}"]`).click(); });
let was = wide(); addEventListener('resize', () => { if (wide() !== was) { was = wide(); panes.render(); } });

// Cualquier toque deja el audio despierto: así el siguiente sample responde al instante.
document.addEventListener('click', () => { if (!engine.instant) engine.unlock(); prepareEar(engine.ctx).catch(() => {}); keepAwake(); }, true);
let lock = null;
async function keepAwake() {
  if (!settings.get('awake')) { lock?.release().catch(() => {}); lock = null; return; }
  if (!external || lock || document.hidden || !navigator.wakeLock) return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { library.flush(); panes.letGo(); } else { engine.returned(); keepAwake(); wake(); } });
addEventListener('pagehide', library.flush);

app.apply('mix'); live.load(song()); refresh(true); warm(); keepAwake();

// En Safari, lo guardado no pasa a la app instalada: conviene instalarla antes de empezar.
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (external && apple && !navigator.standalone && settings.get('installHint')) {
  const hint = h('div', { class: 'install' }, h('p', null, 'Ponla como app antes de empezar: toca Compartir ', glyph('share'), ' y «Añadir a pantalla de inicio».'), h('button', { type: 'button', 'aria-label': 'Cerrar aviso', onclick: () => { hint.remove(); settings.set('installHint', false); } }, glyph('close')));
  $('.top').append(hint);
}

// Lo que puede esperar: encargos a medias, limpieza y guardarlo todo para usar sin conexión.
if (settings.get('venice') && external) maker.resume();
library.sweep().catch(() => {});
if (store.lost) toast('No he podido abrir lo que tenías guardado.', { action: 'Reintentar', onaction: () => location.reload(), ms: 20000 });
document.documentElement.dataset.ready = '';
if (external && await registerWorker()) {
  app.offlineFiles = [...catalog.sounds.map((s) => s.file), ...[...Object.keys(index.notas), ...Object.keys(index.baterias)].map((name) => `instrumentos/${name}.flac`)];
  setTimeout(() => saveForOffline(app.offlineFiles).catch(() => {}), 6000);
}
