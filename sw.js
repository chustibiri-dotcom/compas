// Hace que Compás funcione sin conexión.
// VERSION y SHELL los escribe «npm run preparar»; no se tocan a mano.
const VERSION = '965e877a6736';
const SHELL = [
 "./",
 "manifest.webmanifest",
 "instrumentos/indice.json",
 "sonidos/indice.json",
 "css/app.css",
 "fuentes/sofia-500.woff2",
 "fuentes/sofia-600.woff2",
 "fuentes/sofia-700.woff2",
 "fuentes/sofia-800.woff2",
 "iconos/app-180.png",
 "iconos/app-192.png",
 "iconos/app-512.png",
 "iconos/sprite.svg",
 "js/ai.js",
 "js/analyze.js",
 "js/app.js",
 "js/backup.js",
 "js/banks.js",
 "js/clock.js",
 "js/cook.js",
 "js/decode.js",
 "js/dsp.js",
 "js/editor.js",
 "js/engine.js",
 "js/finder.js",
 "js/icons.js",
 "js/importer.js",
 "js/instruments.js",
 "js/kitchen.js",
 "js/library.js",
 "js/listen.js",
 "js/live.js",
 "js/loops/costa.js",
 "js/loops/drill.js",
 "js/loops/electro.js",
 "js/loops/flamenco.js",
 "js/loops/funk.js",
 "js/loops/hiphop.js",
 "js/loops/house.js",
 "js/loops/index.js",
 "js/loops/jazz.js",
 "js/loops/lofi.js",
 "js/loops/phonk.js",
 "js/loops/reggae.js",
 "js/loops/regueton.js",
 "js/loops/soul.js",
 "js/loops/trap.js",
 "js/maker.js",
 "js/mic.js",
 "js/models.js",
 "js/mp3.js",
 "js/offline.js",
 "js/pads.js",
 "js/parts.js",
 "js/patterns.js",
 "js/pcm.js",
 "js/places.js",
 "js/press-worker.js",
 "js/press.js",
 "js/preview.js",
 "js/render.js",
 "js/samples.js",
 "js/session.js",
 "js/shelf.js",
 "js/songs.js",
 "js/sounds.js",
 "js/store.js",
 "js/stretch.js",
 "js/synths.js",
 "js/table.js",
 "js/take.js",
 "js/tap.js",
 "js/theory.js",
 "js/translate.js",
 "js/ui/ajustes.js",
 "js/ui/archivo.js",
 "js/ui/buscar.js",
 "js/ui/casillas.js",
 "js/ui/cinta.js",
 "js/ui/crear.js",
 "js/ui/dom.js",
 "js/ui/filas.js",
 "js/ui/frase.js",
 "js/ui/grabar.js",
 "js/ui/grid.js",
 "js/ui/hold.js",
 "js/ui/keys.js",
 "js/ui/lista.js",
 "js/ui/loop.js",
 "js/ui/modelos.js",
 "js/ui/nuevo.js",
 "js/ui/pad.js",
 "js/ui/panes.js",
 "js/ui/ritmo.js",
 "js/ui/sheet.js",
 "js/ui/temas.js",
 "js/ui/toast.js",
 "js/ui/tune.js",
 "js/ui/versiones.js",
 "js/ui/visor.js",
 "js/ui/voz.js",
 "js/venice.js",
 "js/voice.js",
 "js/voices.js",
 "js/worker.js",
 "vendor/lamejs.js"
];

const APP = `compas-app-${VERSION}`, SOUNDS = 'compas-sonidos';
const isSound = (path) => /\/(sonidos|instrumentos)\/(.+\/)?[^/]+\.(flac|mp3)$/.test(path);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP);
    await cache.addAll(SHELL.map((file) => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('compas-app-') && name !== APP) await caches.delete(name);
    await self.clients.claim();
  })());
});

async function sound(request) {
  const url = request.url, cache = await caches.open(SOUNDS), saved = await cache.match(url);
  if (saved) return saved;
  const response = await fetch(url);
  if (response.status === 200) await cache.put(url, response.clone()).catch(() => {}); // sin sitio: suena igual, pero no se guarda
  return response;
}

async function shell(request) {
  const cache = await caches.open(APP);
  const saved = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
  return saved ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return; // los bancos y Venice van directos
  event.respondWith(isSound(url.pathname) ? sound(request) : shell(request));
});
