// Prueba la app entera en un navegador, con pantalla de iPhone y de iPad: npm run e2e
// Para probar solo una parte: npm run e2e -- voz      Para repartirlas entre varios: npm run e2e -- --parte=1/3
// Los servicios de fuera (Venice, Freesound, Wikimedia) están simulados: no gasta saldo ni búsquedas.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { serve } from '../herramientas/servir.mjs';
import { encodeWav } from '../js/pcm.js';
import { LOOPS } from '../js/loops/index.js';
import { veniceList, voiceList, complaints, official } from './helpers.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')).join(' ').toLowerCase(), [part, parts] = (args.find((a) => a.startsWith('--parte='))?.slice(8) ?? '1/1').split('/').map(Number);
const server = await serve(0), HOME = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const IPHONE = { viewport: { width: 390, height: 763 }, hasTouch: true, isMobile: true }, IPAD = { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true };
const SR = 48000;
/** Un audio de mentira: acordes de La menor con un golpe en cada tiempo. */
const music = (seconds, bpm = 82) => Buffer.from(encodeWav([Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => { const t = i / SR, beat = (t * bpm / 60) % 1; return Math.exp(-beat * 5) * 0.16 * [220, 261.63, 329.63].reduce((s, f) => s + Math.sin(2 * Math.PI * f * t), 0); })], SR));

const tests = [];
const test = (name, options, run, extra = {}) => tests.push({ name, options, run, extra });
const ready = (page) => page.waitForSelector('html[data-ready]');
/** Lo que sale por el altavoz ahora mismo, de 0 a 1. */
const level = (page) => page.evaluate(() => window.salida?.context.state === 'running' ? (() => { const x = new Float32Array(1024); window.salida.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)); })() : 0);
const loud = (page, ms = 6000) => page.waitForFunction(() => { const x = new Float32Array(1024); window.salida?.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)) > 0.02; }, null, { timeout: ms });
const loudest = async (page, ms = 500) => { let top = 0; for (const end = Date.now() + ms; Date.now() < end;) { top = Math.max(top, await level(page)); await page.waitForTimeout(15); } return top; };
/** Cuánto brillo tiene lo que suena: lo más alto que hay entre 5 y 12 kHz, en decibelios. */
const sparkle = async (page, ms = 1200) => { let top = -200; for (const end = Date.now() + ms; Date.now() < end;) { top = Math.max(top, await page.evaluate(() => { const a = window.salida, x = new Float32Array(a.frequencyBinCount); a.smoothingTimeConstant = 0; a.getFloatFrequencyData(x); const hz = a.context.sampleRate / a.fftSize; return Math.max(...x.slice(Math.round(5000 / hz), Math.round(12000 / hz))); })); await page.waitForTimeout(25); } return top; };
const quiet = async (page) => { await page.waitForTimeout(120); assert.ok(await loudest(page, 300) < 0.003, 'tendría que estar en silencio'); };
const on = (page) => page.$$eval('.cell.on', (els) => els.map((e) => e.dataset.at));
/** Espera a que suenen justo esos cuadros. Con ocho pruebas a la vez, preparar seis loops puede pasar de cinco segundos. */
const sounding = (page, list, ms = 20000) => page.waitForFunction((want) => JSON.stringify([...document.querySelectorAll('.cell.on')].map((e) => e.dataset.at)) === want, JSON.stringify(list), { timeout: ms });
const cell = (row, column) => `[data-at="${row},${column}"]`;
const text = (page, selector) => page.textContent(selector);
const said = (page, pattern) => page.waitForFunction((p) => new RegExp(p).test(document.querySelector('#toasts').textContent), pattern.source);
const closed = (page) => page.waitForFunction(() => !document.querySelector('dialog'));
/** Espera a que se cumpla algo que hay que preguntar de forma asíncrona. */
async function until(ask, ms = 8000) { for (const end = Date.now() + ms; Date.now() < end;) { if (await ask()) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error(`No ha llegado a cumplirse: ${ask}`); }
/** Lo guardado en el dispositivo. */
const saved = (page) => page.evaluate(() => new Promise((resolve, reject) => { const r = indexedDB.open('compas'); r.onerror = reject; r.onsuccess = () => { const names = [...r.result.objectStoreNames].filter((n) => n !== 'audio'), t = r.result.transaction(names), out = {}; for (const n of names) t.objectStore(n).getAll().onsuccess = (e) => { out[n] = e.target.result; }; t.oncomplete = () => { r.result.close(); resolve(out); }; }; }));

/** Dedos de verdad: cada uno con su número. */
async function hands(page) {
  const cdp = await page.context().newCDPSession(page), down = new Map(), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down.values()] });
  const at = async (selector, dx = 0.5, dy = 0.5) => { const box = await page.locator(selector).first().boundingBox(); return { x: box.x + box.width * dx, y: box.y + box.height * dy }; };
  return {
    async press(id, selector, dx, dy) { down.set(id, { ...(await at(selector, dx, dy)), id }); await send('touchStart'); },
    async move(id, selector, dx, dy) { down.set(id, { ...(await at(selector, dx, dy)), id }); await send('touchMove'); },
    async slide(id, x, y) { const p = down.get(id); down.set(id, { ...p, x: p.x + x, y: p.y + y }); await send('touchMove'); },
    async lift(id) { down.delete(id); await send('touchEnd'); },
  };
}
const hold = async (page, selector, ms = 650) => { const h = await hands(page); await h.press(1, selector); await page.waitForTimeout(ms); await h.lift(1); };

async function services(page, { venice = {}, log = [] } = {}) {
  let asked = 0; const orders = new Map();
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
  const audio = (route, seconds = 3, bpm) => route.fulfill({ contentType: 'audio/mpeg', headers: { 'Access-Control-Allow-Origin': '*', 'Accept-Ranges': 'bytes' }, body: music(seconds, bpm) });
  await page.route(/^https:/, (r) => { log.push(`fuera ${r.request().url()}`); return r.abort(); });
  await page.route('https://cdn.freesound.org/**', (r) => (r.request().url().includes('sin-permiso') ? r.abort('failed') : audio(r, 8 * 60 / 120, 120)));
  await page.route('https://upload.wikimedia.org/**', (r) => audio(r));
  await page.route('https://freesound.org/apiv2/search/**', (r) => {
    const u = new URL(r.request().url()); log.push(`freesound ${u.searchParams.get('query')} ${u.searchParams.get('token')}`); if (u.searchParams.get('token') === 'mala') return json(r, { detail: 'Invalid token.' }, 401);
    const make = (id, name, extra = '') => ({ id, name, duration: 4, username: 'ana', license: 'https://creativecommons.org/licenses/by/4.0/', url: `https://freesound.org/people/ana/sounds/${id}/`, previews: { 'preview-hq-mp3': `https://cdn.freesound.org/previews/${id}${extra}.mp3` } });
    return json(r, { count: 2, next: null, results: [make(101, 'Conga loop 120 bpm.wav'), make(102, 'Conga hit.wav', '-sin-permiso')] });
  });
  await page.route('https://api.openverse.org/**', (r) => { log.push('openverse'); return json(r, { page_count: 1, results: [] }); });
  await page.route('https://commons.wikimedia.org/**', (r) => { log.push('wikimedia'); return json(r, { query: { pages: [{ pageid: 7, index: 1, title: 'File:Conga.ogg', videoinfo: [{ url: 'https://upload.wikimedia.org/conga.ogg', mime: 'application/ogg', duration: 3, descriptionurl: 'https://commons.wikimedia.org/wiki/File:Conga.ogg', extmetadata: { Artist: { value: '<b onclick="alert(1)">Eva</b>' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0/' } }, derivatives: [{ type: 'audio/mpeg', src: 'https://upload.wikimedia.org/conga.mp3' }] }] }] } }); });
  await page.route('https://api.venice.ai/**', async (r) => {
    const url = new URL(r.request().url()), path = url.pathname.replace('/api/v1', ''), body = r.request().postDataJSON?.() ?? null, key = r.request().headers().authorization;
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
    log.push(`${path}${body?.queue_id ? ` ${body.queue_id}` : ''}`); if (venice[path]) return venice[path](r, json, audio, body);
    if (path === '/models') return json(r, url.search.includes('music') ? veniceList : url.search.includes('tts') ? voiceList : { data: [{ id: 'deepseek-flash', created: 1, model_spec: { capabilities: { supportsResponseSchema: true }, pricing: { input: { usd: 0.1 }, output: { usd: 0.1 } } } }] });
    const bad = /queue|quote|speech/.test(path) ? complaints(path.endsWith('quote') ? { prompt: '', ...body } : body, { quote: path.endsWith('quote') }) : []; if (bad.length) { log.push(`mal pedido a ${body.model}: ${bad}`); return json(r, { error: 'Invalid request parameters' }, 400); }
    if (path === '/audio/quote') return json(r, { quote: official(body) });
    if (key !== 'Bearer buena') return json(r, { error: 'Authentication failed' }, 401);
    if (path === '/api_keys/rate_limits') return json(r, { data: { balances: { USD: 12.5, DIEM: 0 } } });
    if (path === '/chat/completions') { const wants = Object.keys(body.response_format.json_schema.schema.properties), spoken = { say: "Don't let the party stop!", how: 'Tired old pirate, slurred.', tag: 'tired pirate', accent: false }; log.push(`pregunta ${body.messages.at(-1).content}`); return json(r, { choices: [{ message: { content: JSON.stringify(wants.some((x) => x in spoken) ? Object.fromEntries(wants.map((x) => [x, spoken[x]])) : wants.includes('row') ? { prompt: 'Sad felt piano, slow and intimate', name: 'Piano triste', row: 'acordes' } : wants.includes('icon') ? { prompt: 'Air horn, loud', name: 'Bocina', icon: 'loudspeaker', seconds: 2 } : { prompt: 'Bright summer funk', name: 'Verano' }) } }] }); }
    if (path === '/audio/speech') { log.push(`voz ${JSON.stringify(body)}`); return audio(r, 1.5); }
    if (path === '/audio/queue') { const id = `cola-${++asked}`; orders.set(id, body); log.push(`encargo ${JSON.stringify(body)}`); return json(r, { queue_id: id, status: 'QUEUED' }); }
    if (path === '/audio/retrieve') { const { duration_seconds: long, prompt = '' } = orders.get(body.queue_id) ?? {}, bpm = Number(/(\d+) BPM/.exec(prompt)?.[1]); return venice.wait?.() ? json(r, { status: 'PROCESSING', average_execution_time: 5000, execution_duration: 1000 }) : audio(r, long ?? (bpm ? 30 : 2), bpm || undefined); }
    if (path === '/audio/complete') return json(r, { success: true });
    return json(r, {}, 404);
  });
  return log;
}
const withKeys = (page, keys) => page.addInitScript((k) => { for (const [name, value] of Object.entries(k)) if (localStorage.getItem(`compas.${name}`) === null) localStorage.setItem(`compas.${name}`, JSON.stringify(value)); }, keys);

// ————— La rejilla —————

test('un cuadro entra a compás, el siguiente de la fila lo sustituye y Parar lo calla', IPHONE, async (page) => {
  assert.match(await text(page, '#beat'), /Toca un cuadro para empezar/);
  await page.tap(cell(0, 0)); await sounding(page, ['0,0']); await loud(page); assert.match(await text(page, '#where'), /^compás [1-4]$/);
  await page.tap(cell(0, 1)); await page.waitForSelector(`${cell(0, 1)}.next`); assert.deepEqual(await on(page), ['0,0'], 'hasta que acaba el compás sigue el de antes'); await sounding(page, ['0,1']);
  await page.tap(cell(2, 0)); await sounding(page, ['0,1', '2,0']); await page.tap(cell(0, 1)); await sounding(page, ['2,0']);
  await page.tap('#stop'); assert.deepEqual(await on(page), []); await quiet(page);
});

test('el número de arriba lanza la columna, pasa a la siguiente y la para', IPHONE, async (page) => {
  await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); assert.ok(await page.locator('.scene.on').count() === 1);
  await page.tap('.scene >> nth=1'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},1`));
  await page.tap('.scene >> nth=1'); await sounding(page, []); await quiet(page);
  await page.locator('.scene').nth(6).tap(); await said(page, /columna está vacía/);
});

test('lo que suena se ve encendido con el color de su fila, y los samples con el suyo', IPHONE, async (page) => {
  const color = (selector) => page.$eval(selector, (el) => getComputedStyle(el).backgroundColor), idle = await page.$$eval('[data-slot]', (els) => els.map((el) => getComputedStyle(el).backgroundColor));
  await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); await page.waitForTimeout(300); assert.deepEqual(await Promise.all([0, 1, 2, 3, 4, 5].map((r) => color(cell(r, 0)))), ['rgb(255, 90, 71)', 'rgb(255, 154, 46)', 'rgb(255, 210, 63)', 'rgb(85, 204, 136)', 'rgb(98, 174, 255)', 'rgb(255, 141, 198)']);
  for (const slot of [4, 5]) { await page.tap(`[data-slot="${slot}"]`); await page.waitForSelector(`[data-slot="${slot}"].on`); assert.equal(await color(`[data-slot="${slot}"]`), idle[slot]); }
});

test('el tempo, el tono y el aire se cambian con la música en marcha y se recuerdan', IPHONE, async (page) => {
  await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`));
  await page.tap('#tempo'); for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Más rápido' }).tap(); await page.getByRole('button', { name: 'Listo' }).tap(); assert.equal(await text(page, '#tempo b'), '87');
  await page.tap('#tone'); await page.tap('dialog .notes .key >> nth=9'); await page.locator('dialog .moods .key', { hasText: 'Oscuro' }).tap(); await page.getByRole('button', { name: 'Listo' }).tap(); assert.equal(await text(page, '#tone b'), 'La m');
  await page.waitForTimeout(3500); assert.equal((await on(page)).length, 6, 'no se ha callado nada'); assert.ok(await loudest(page) > 0.05);
  await page.reload(); await ready(page); assert.equal(await text(page, '#tempo b'), '87'); assert.equal(await text(page, '#tone b'), 'La m');
});

test('silenciar una fila con su dibujo y mover su volumen', IPHONE, async (page) => {
  await page.tap(cell(3, 1)); await sounding(page, ['3,1']); await loud(page);
  await page.tap('[data-mute="3"]'); await quiet(page); assert.equal(await page.getAttribute('[data-mute="3"]', 'aria-pressed'), 'true'); assert.deepEqual(await on(page), ['3,1'], 'sigue dando vueltas');
  await page.tap('[data-mute="3"]'); await loud(page); await page.tap('[data-pane=vol]'); const before = await loudest(page, 1500), fader = await page.locator('.fader[data-row=acordes]').boundingBox(), h = await hands(page);
  await h.press(1, '.fader[data-row=acordes]'); for (let i = 0; i < 10; i++) await h.slide(1, 0, fader.height * 0.05); await h.lift(1); await page.waitForTimeout(150); const after = await loudest(page, 1500); assert.ok(after < before * 0.75, `${before} → ${after}`);
  assert.equal(await page.getAttribute('[data-mute="3"]', 'aria-pressed'), 'false', 'arrastrar no silencia'); await until(async () => (await saved(page)).songs.some((s) => s.rows[3].vol < 0.6));
});

// ————— Samples y efectos —————

test('los samples suenan al apoyar el dedo, varios a la vez y encima de la música', IPHONE, async (page) => {
  const h = await hands(page), lit = () => page.$$eval('.pad.on', (els) => els.map((e) => e.dataset.slot));
  await h.press(1, '[data-slot="3"]'); await page.waitForTimeout(80); assert.deepEqual(await lit(), [], 'el primero suena al soltar: antes iOS no deja'); await h.lift(1); await loud(page); await page.waitForTimeout(1300);
  await h.press(1, '[data-slot="0"]'); await h.press(2, '[data-slot="1"]'); await page.waitForFunction(() => document.querySelectorAll('.pad.on').length >= 2); await h.lift(1); await h.lift(2);
  await page.tap(cell(0, 0)); await sounding(page, ['0,0']); await h.press(1, '[data-slot="2"]'); await page.waitForSelector('[data-slot="2"].on'); await h.lift(1); assert.deepEqual(await on(page), ['0,0']);
  await page.tap('[data-pane=b]'); await page.tap('[data-slot="15"]'); await page.waitForSelector('[data-slot="15"].on');
});

test('los efectos duran mientras se aprietan y no se quedan enganchados', IPHONE, async (page) => {
  await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); await page.tap('[data-pane=fx]'); const h = await hands(page), usual = await loudest(page, 900);
  await h.press(1, '[data-fx=freno]'); await page.waitForSelector('[data-fx=freno].down'); await page.waitForTimeout(1600); assert.ok(await loudest(page, 250) < usual * 0.12, 'el freno lo para'); await h.lift(1); await page.waitForTimeout(150); assert.ok(await loudest(page, 900) > usual * 0.5, 'y al soltar vuelve');
  for (const fx of ['eco', 'filtro', 'repetir', 'alreves', 'subida', 'cortes', 'reverb']) { await h.press(1, `[data-fx=${fx}]`); await page.waitForTimeout(260); assert.ok(await loudest(page, 400) > 0.01, `${fx} no calla la música`); await h.lift(1); await page.waitForTimeout(60); }
  await h.press(1, '[data-fx=eco]'); await h.press(2, '[data-fx=reverb]'); await page.waitForFunction(() => document.querySelectorAll('.fx .down').length === 2); await h.lift(2); await h.lift(1); assert.equal(await page.locator('.fx .down').count(), 0);
  await h.press(1, '[data-fx=freno]'); await page.waitForTimeout(1500); await page.evaluate(() => document.querySelector('[data-pane=a]').click()); await page.waitForTimeout(200); assert.ok(await loudest(page, 900) > usual * 0.5, 'cambiar de pantalla con el dedo puesto lo suelta'); await h.lift(1);
  assert.equal((await on(page)).length, 6);
});

test('en el iPad, el cuadro mueve el filtro y el eco', IPAD, async (page) => {
  await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); const usual = await sparkle(page), h = await hands(page);
  assert.equal(await page.locator('.pad').count(), 16); await h.press(1, '.xy', 0.5, 0.95); await h.move(1, '.xy', 0.02, 0.98); await until(async () => await sparkle(page) < usual - 15); await h.lift(1); await until(async () => await sparkle(page) > usual - 6);
});

// ————— Cambiar y hacer loops —————

test('mantener pulsado abre el loop; pintar hace una copia y deshacer la quita', IPHONE, async (page) => {
  await hold(page, cell(0, 0)); await page.waitForSelector('dialog .steps'); assert.match(await text(page, 'dialog h2'), /Boom bap/); assert.deepEqual(await on(page), [], 'mantener no lo toca');
  const step = page.locator('dialog [data-lane][data-step="2"]').first(), was = await step.getAttribute('aria-pressed'); await step.tap(); assert.notEqual(await step.getAttribute('aria-pressed'), was);
  await page.locator('dialog .foot .key').first().tap(); await sounding(page, ['0,0']); await loud(page); await page.waitForSelector('dialog .st.now'); await page.fill('#loop-name', 'Mi bombo'); await page.getByRole('button', { name: 'Listo' }).tap(); await closed(page);
  assert.match(await text(page, cell(0, 0)), /Mi bombo/); await until(async () => (await saved(page)).songs.some((s) => Object.values(s.loops).some((l) => l.name === 'Mi bombo')));
  await page.reload(); await ready(page); assert.match(await text(page, cell(0, 0)), /Mi bombo/);
});

test('hacer un ritmo nuevo: suena mientras se marca y se pone en su fila', IPHONE, async (page) => {
  await page.tap('#new'); await page.tap('dialog [data-value=ritmo]'); assert.ok(await page.locator('dialog .foot .key.cream').isDisabled());
  for (const s of [0, 4]) await page.locator(`dialog [data-lane][data-step="${s}"]`).first().tap(); await loud(page); await page.waitForSelector('dialog .st.now');
  await page.locator('dialog .chip', { hasText: 'House' }).tap(); await page.locator('dialog .foot .key.cream').tap(); await closed(page); await sounding(page, ['0,4']); assert.match(await text(page, cell(0, 4)), /Mi ritmo/);
  await page.tap('#new'); await page.tap('dialog [data-value=ritmo]'); await page.tap('dialog .rows [data-row=bajo]'); await page.locator('dialog [data-lane][data-step="0"]').nth(4).tap(); await page.tap('.close'); await said(page, /No has puesto el loop/); await page.tap('.toast button'); await sounding(page, ['0,4', '2,4']);
});

test('tocar los samples a ritmo hace un loop', IPHONE, async (page) => {
  await page.tap('#new'); await page.tap('dialog [data-value=ritmo]'); await page.tap('dialog [data-value=tocar]'); await page.locator('dialog .key.red').tap(); await page.waitForTimeout(3300);
  for (let i = 0; i < 3; i++) { await page.tap('dialog [data-tap="3"]'); await page.waitForTimeout(700); } assert.match(await text(page, 'dialog'), /Dejar de grabar/); await page.locator('dialog .key.red').tap(); assert.match(await text(page, 'dialog'), /3 golpes grabados/);
  await page.locator('dialog .foot .key.cream').tap(); await closed(page); await until(async () => (await saved(page)).songs.some((s) => Object.values(s.loops).some((l) => l.kind === 'taps' && l.hits.length === 3))); await loud(page);
});

test('probar un loop de la casa con lo que suena, ponerlo, moverlo, quitarlo y deshacer', IPHONE, async (page) => {
  await page.tap(cell(0, 0)); await sounding(page, ['0,0']); await page.tap('#new'); await page.tap('dialog [data-value=buscar]'); await page.tap('dialog .rows [data-row=bajo]'); await page.locator('dialog .chip', { hasText: 'Funk' }).tap();
  await page.locator('dialog .item .try').first().tap(); await page.waitForSelector('dialog .try.on'); await page.locator('dialog .item .take').first().tap(); await closed(page); await sounding(page, ['0,0', '2,4']);
  await hold(page, cell(2, 4)); await page.waitForSelector('dialog'); await page.getByRole('button', { name: 'Mover a la derecha' }).tap(); await page.getByRole('button', { name: 'Quitar' }).tap(); await closed(page); await said(page, /quitado de Bajo/); await page.waitForFunction(() => !document.querySelector('[data-at="2,5"]').textContent.trim()); await page.tap('.toast button'); await sounding(page, ['0,0', '2,5']);
});

// ————— Voz —————

test('grabar la voz: entra a compás, suena, cambia de efecto y queda en su fila', IPHONE, async (page) => {
  await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); await page.tap('#voice'); assert.match(await text(page, 'dialog'), /Sin auriculares, la música se calla/); await page.tap('dialog .switch input'); await page.tap('dialog .pick:not([aria-label="Cómo hacerlo"]) [data-value="1"]');
  await page.tap('dialog .key.red'); await page.waitForFunction(() => /^[1-4]$/.test(document.querySelector('dialog .say').textContent)); await page.waitForFunction(() => /Grabar otra/.test(document.querySelector('dialog .foot').textContent), null, { timeout: 15000 });
  await page.tap('[data-effect=robot]'); await page.getByRole('button', { name: 'Listo' }).tap(); await closed(page); await said(page, /«Mi voz 1» está en la fila de Voz/); assert.match(await text(page, cell(5, 3)), /Mi voz 1/); await page.waitForSelector(`${cell(5, 3)}.on`);
  const { songs } = await until(async () => (await saved(page)).songs.some((s) => Object.values(s.loops).some((l) => l.kind === 'voice'))).then(() => saved(page)), voice = songs.flatMap((s) => Object.values(s.loops)).find((l) => l.kind === 'voice'); assert.equal(voice.effect, 'robot'); assert.equal(voice.bars, 1);
  await page.tap('.toast button'); await page.waitForSelector('#loop-name'); await page.getByRole('button', { name: '¿Entra tarde o pronto?: antes' }).tap(); assert.match(await text(page, 'dialog'), /10 milésimas antes/);
});

test('dejar una toma a medias no guarda nada y la música vuelve a oírse', IPHONE, async (page) => {
  await page.tap(cell(0, 0)); await sounding(page, ['0,0']); await page.tap('#voice'); await page.tap('dialog .key.red'); await page.waitForFunction(() => /Dejarlo/.test(document.querySelector('dialog .foot').textContent)); await page.waitForTimeout(500); await page.tap('.close'); await closed(page); await page.waitForTimeout(600); await loud(page);
  assert.equal((await saved(page)).songs.flatMap((s) => Object.values(s.loops ?? {})).length, 0); assert.equal(await page.evaluate(() => navigator.audioSession?.type ?? 'playback'), 'playback');
});

test('sin permiso de micrófono se explica', IPHONE, async (page) => {
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; }); await page.tap('#voice'); await page.tap('dialog .key.red'); await page.waitForFunction(() => /No hay permiso para usar el micrófono/.test(document.querySelector('dialog').textContent)); assert.match(await text(page, 'dialog .foot'), /Grabar/);
});

// ————— Con IA —————

test('crear un loop con Venice: clave, precio, y al llegar espera a que se toque', IPHONE, async (page, { log }) => {
  await page.tap('#new'); await page.tap('dialog [data-value=ia]'); await page.fill('#venice-key', 'mala'); await page.tap('dialog form .key'); await page.waitForSelector('dialog .error'); assert.match(await text(page, 'dialog .error'), /no acepta la clave/);
  await page.fill('#venice-key', 'buena'); await page.tap('dialog form .key'); await page.waitForSelector('#prompt'); await page.waitForFunction(() => /Crear · unos 3 céntimos/.test(document.querySelector('dialog .foot').textContent));
  await page.fill('#prompt', 'piano triste'); await page.tap('dialog .key.gold'); await closed(page); await said(page, /Piano triste.* ya está en Acordes/); assert.deepEqual(await on(page), [], 'no se pone a sonar solo'); await page.locator('.toast button', { hasText: 'Tocar' }).tap(); await sounding(page, ['3,4'], 12000); await loud(page);
  const order = JSON.parse(log.find((l) => l.startsWith('encargo')).slice(8)); assert.equal(order.loop, true); assert.equal(order.duration_seconds, 12); assert.match(order.prompt, /80 BPM, key of Eb major, exactly 4 bars/); assert.equal(log.filter((l) => l === '/audio/queue').length, 1); await until(() => log.includes('/audio/complete cola-1'));
  assert.ok(!JSON.stringify(await saved(page)).includes('buena'));
});

test('si se cierra la app mientras Venice trabaja, al volver se recoge sin pagar otra vez', IPHONE, async (page, { log, state }) => {
  await page.tap(cell(0, 5)); await page.tap('dialog [data-value=ia]'); await page.fill('#prompt', 'batería rara'); await page.tap('dialog .key.gold'); await closed(page); await page.waitForSelector(`${cell(0, 5)}.making`);
  await page.reload(); await ready(page); assert.equal(await page.locator('.cell.making').count(), 1); state.wait = false; await page.waitForSelector(`${cell(0, 5)}:not(.making):not(.empty)`, { timeout: 12000 }); assert.equal(log.filter((l) => l === '/audio/queue').length, 1);
}, { keys: { venice: 'buena' }, waiting: true });

/** Abre un pad por «Con IA». */
async function padAi(page, slot, kind) { await hold(page, `[data-slot="${slot}"]`); await page.waitForSelector('dialog'); await page.tap('dialog [data-value=ia]'); if (kind) await page.tap(`dialog [data-value=${kind}]`); await page.waitForSelector('dialog .models button', { state: 'attached' }); }
const voiced = (log) => log.filter((l) => l.startsWith('voz ')).map((l) => JSON.parse(l.slice(4))), versions = (page) => page.locator('dialog [aria-label=Versiones] button'), chosen = (page) => page.$eval('dialog [aria-label=Versiones] [aria-pressed=true]', (b) => b.textContent);
const version = (page, n) => page.waitForFunction((n) => document.querySelector('dialog [aria-label=Versiones] [aria-pressed=true]')?.textContent === `Versión ${n}`, n), chip = (page, group, text) => page.locator(`dialog [aria-label="${group}"] .chip`, { hasText: text }).first();
const padSound = async (page, slot) => { const { songs, sounds, state } = await saved(page), at = songs.find((x) => x.id === state[0].current) ?? songs[0]; return sounds.find((x) => x.id === at.pads[slot])?.name; };

test('una frase suena al llegar; se pide otra, se vuelve a la primera, y las que sobran no se guardan', IPHONE, async (page, { log }) => {
  await padAi(page, 5, 'frase'); await page.fill('#prompt', '¡Manos arriba!'); await chip(page, 'Cómo lo dice', 'Gritando').tap(); await costs(page, /Crear · menos de 1 céntimo/); await page.tap('dialog .key.gold'); await version(page, 1); await loud(page); assert.match(await text(page, 'dialog .foot'), /Está en el pad 6/);
  const [first] = voiced(log); assert.equal(first.model, 'tts-gemini-3-8-flash'); assert.equal(first.input, '¡Manos arriba!'); assert.match(first.prompt, /Madrid: shouting/); assert.ok(!log.some((l) => l.startsWith('pregunta')), 'sin nada que traducir, no se pregunta');
  await chip(page, 'Cómo lo dice', 'Susurrando').tap(); await page.locator('dialog .foot .key', { hasText: 'Otra versión' }).tap(); await version(page, 2); assert.match(voiced(log)[1].prompt, /Madrid: whispering/); assert.deepEqual(await versions(page).allTextContents(), ['Lo de antes', 'Versión 1', 'Versión 2']); assert.equal((await saved(page)).sounds.length, 2);
  await versions(page).nth(1).tap(); assert.equal(await chosen(page), 'Versión 1'); await page.locator('dialog .foot .key', { hasText: 'Listo' }).tap(); await closed(page); assert.match(await page.getAttribute('[data-slot="5"]', 'aria-label'), /Manos arriba/); await until(async () => (await saved(page)).sounds.length === 1); await page.tap('[data-slot="5"]'); await page.waitForSelector('[data-slot="5"].on');
  await page.tap('#visor'); await page.locator('dialog .key', { hasText: 'Deshacer' }).tap(); await said(page, /Deshecho/); await page.keyboard.press('Escape'); await closed(page); assert.doesNotMatch(await page.getAttribute('[data-slot="5"]', 'aria-label'), /Manos arriba/, 'se deshace de una vez');
}, { keys: { venice: 'buena' } });

test('una frase en inglés, a su manera y con acento: se escribe en español y dice lo traducido', IPHONE, async (page, { log }) => {
  await padAi(page, 5, 'frase'); await page.tap('dialog [aria-label=Idioma] [data-value=en]'); await page.waitForFunction(() => /en español o en inglés/.test(document.querySelector('dialog').textContent)); assert.match(await page.getAttribute('#prompt', 'placeholder'), /Let's go/); await page.fill('#prompt', 'Que no pare la fiesta');
  await page.fill('#how', 'como un pirata cansado'); await chip(page, 'Acento', 'Jamaicano').tap(); await chip(page, 'Voz de hombre', 'Puck').tap(); await page.tap('dialog .key.gold'); await version(page, 1); assert.match(await text(page, 'dialog .foot'), /Don't let the party stop!/, 'se ve lo que dice');
  const [order] = voiced(log); assert.deepEqual([order.input, order.voice, order.language], ["Don't let the party stop!", 'Puck', 'English (US)']); assert.match(order.prompt, /Kingston.*: tired old pirate/); assert.equal(log.filter((l) => l.startsWith('pregunta')).length, 1);
  await page.locator('dialog .foot .key', { hasText: 'Listo' }).tap(); await closed(page); await page.reload(); await ready(page); await padAi(page, 4, 'frase'); assert.equal(await page.getAttribute('dialog [aria-label=Idioma] [data-value=en]', 'aria-pressed'), 'true', 'se recuerda el idioma'); assert.equal(await chip(page, 'Voz de hombre', 'Puck').getAttribute('aria-pressed'), 'true', 'y la voz'); assert.equal(await chip(page, 'Acento', 'Jamaicano').getAttribute('aria-pressed'), 'true', 'y el acento');
}, { keys: { venice: 'buena' } });

test('si se escribe en inglés, se pone en inglés solo; si se elige a mano, manda lo elegido', IPHONE, async (page, { log }) => {
  await padAi(page, 5, 'frase'); const english = page.locator('dialog [aria-label=Idioma] [data-value=en]'); await page.fill('#prompt', 'Put your hands up'); assert.equal(await english.getAttribute('aria-pressed'), 'true'); await page.fill('#prompt', 'Que suban esas manos'); assert.equal(await english.getAttribute('aria-pressed'), 'false');
  await page.fill('#prompt', 'Put your hands up'); await page.tap('dialog [aria-label=Idioma] [data-value=es]'); await page.fill('#prompt', 'Put your hands up now'); assert.equal(await english.getAttribute('aria-pressed'), 'false'); await page.tap('dialog .key.gold'); await version(page, 1); assert.equal(voiced(log)[0].language, 'Spanish (Spain)'); assert.equal(await page.evaluate(() => localStorage.getItem('compas.language')), '"es"');
}, { keys: { venice: 'buena' } });

test('una frase para la fila de Voz entra como loop, suena con la música y se puede cambiar', IPHONE, async (page) => {
  await page.tap(cell(5, 6)); await page.tap('dialog [data-value=ia]'); assert.equal(await page.getAttribute('dialog [aria-label="Qué crear"] [data-value=frase]', 'aria-pressed'), 'true', 'en esa fila, lo primero es la voz'); assert.equal(await page.getAttribute('dialog [aria-label="Dónde va"] [data-value=voz]', 'aria-pressed'), 'true'); await page.fill('#prompt', 'Arriba esas palmas'); await page.tap('dialog .key.gold'); await version(page, 1); assert.match(await text(page, 'dialog .foot'), /Está en la fila de Voz/); await page.waitForSelector(`${cell(5, 6)}.on`, { state: 'attached', timeout: 12000 }); await loud(page);
  await page.locator('dialog .foot .key', { hasText: 'Listo' }).tap(); await closed(page); const loop = (await saved(page)).songs.flatMap((s) => Object.values(s.loops)).find((l) => l.kind === 'voice'); assert.deepEqual([loop.name, loop.bars, loop.effect, loop.long], ['Arriba esas palmas', 2, 'normal', true]); await hold(page, cell(5, 6)); await page.waitForSelector('dialog [data-effect=robot]'); await page.tap('dialog [data-effect=robot]'); await until(async () => (await saved(page)).songs.some((s) => Object.values(s.loops).some((l) => l.effect === 'robot')));
}, { keys: { venice: 'buena' } });

test('un sample con IA también se oye en la hoja; si se cierra antes, llega igual y avisa', IPHONE, async (page, { log, state }) => {
  await padAi(page, 5); await page.fill('#prompt', 'una bocina'); await page.tap('dialog .key.gold'); await version(page, 1); await loud(page); await page.fill('#prompt', 'otra bocina'); await page.locator('dialog .foot .key', { hasText: 'Otra versión' }).tap(); await version(page, 2); await versions(page).first().tap(); await page.locator('dialog .foot .key', { hasText: 'Listo' }).tap(); await closed(page); await until(async () => !(await saved(page)).sounds.length); assert.doesNotMatch(await page.getAttribute('[data-slot="5"]', 'aria-label'), /Bocina/, 'no se queda ninguna');
  state.wait = true; await padAi(page, 5); await page.fill('#prompt', 'un claxon'); await page.tap('dialog .key.gold'); await page.waitForFunction(() => /Creando/.test(document.querySelector('dialog .foot').textContent)); await page.keyboard.press('Escape'); await closed(page); await page.waitForSelector('[data-slot="5"].making'); state.wait = false; await said(page, /Bocina» está en el pad 6/); assert.equal(log.filter((l) => l === '/audio/queue').length, 3); assert.ok(await loudest(page, 300) < 0.003, 'no suena solo si ya no se está delante');
}, { keys: { venice: 'buena' } });

test('de lo hecho con IA se puede pedir otra versión, con todo como estaba', IPHONE, async (page, { log }) => {
  await padAi(page, 5, 'frase'); await page.tap('dialog [aria-label=Idioma] [data-value=en]'); await page.fill('#prompt', 'Put your hands up'); await chip(page, 'Cómo lo dice', 'Susurrando').tap(); await page.fill('#how', 'muy lento'); await chip(page, 'Voz de hombre', 'Fenrir').tap(); await page.tap('dialog .key.gold'); await version(page, 1); await page.keyboard.press('Escape'); await closed(page); await until(async () => (await padSound(page, 5)) === 'Put your hands up');
  await page.evaluate(() => { localStorage.setItem('compas.language', '"es"'); localStorage.setItem('compas.voices', '{}'); }); await page.reload(); await ready(page); await hold(page, '[data-slot="5"]'); await page.waitForSelector('dialog'); await page.locator('dialog .chip', { hasText: 'Otra versión' }).tap(); await page.waitForSelector('dialog .models button', { state: 'attached' });
  assert.equal(await page.getAttribute('dialog [aria-label="De dónde sale el sample"] [data-value=ia]', 'aria-pressed'), 'true'); assert.equal(await page.inputValue('#prompt'), 'Put your hands up'); assert.equal(await page.inputValue('#how'), 'muy lento'); assert.equal(await page.getAttribute('dialog [aria-label=Idioma] [data-value=en]', 'aria-pressed'), 'true'); for (const [group, name] of [['Cómo lo dice', 'Susurrando'], ['Voz de hombre', 'Fenrir']]) assert.equal(await chip(page, group, name).getAttribute('aria-pressed'), 'true', name);
  await page.tap('dialog .key.gold'); await version(page, 1); const { prompt: _a, ...first } = voiced(log)[0], { prompt: _b, ...second } = voiced(log)[1]; assert.deepEqual(first, second); await versions(page).first().tap(); assert.equal((await saved(page)).sounds.length, 2, 'la de antes sigue ahí'); await page.keyboard.press('Escape'); await closed(page); assert.equal(await page.evaluate(() => localStorage.getItem('compas.language')), '"es"', 'los gustos no cambian por repetir una');
}, { keys: { venice: 'buena' } });

test('lo escrito se borra con un toque, para escribir otra cosa', IPHONE, async (page) => {
  await padAi(page, 5, 'frase'); const wipe = page.locator('[aria-label="Borrar lo escrito"]'); assert.equal(await wipe.isVisible(), false, 'no hay nada que borrar'); await page.locator('dialog [aria-label=Ideas] .chip').first().tap(); assert.ok(await page.inputValue('#prompt')); await wipe.tap();
  assert.equal(await page.inputValue('#prompt'), ''); assert.equal(await page.isDisabled('dialog .key.gold'), true); assert.equal(await page.evaluate(() => document.activeElement.id), 'prompt'); assert.equal(await wipe.isVisible(), false);
}, { keys: { venice: 'buena' } });

test('la voz elegida sigue al cambiar de idioma, y lo marcado se ve aunque quede a la derecha', IPHONE, async (page) => {
  const seen = (group) => page.waitForFunction((group) => { const strip = document.querySelector(`dialog [aria-label="${group}"]`), on = strip?.querySelector('[aria-pressed=true]')?.getBoundingClientRect(), box = strip?.getBoundingClientRect(); return on && on.left >= box.left - 1 && on.right <= box.right + 1; }, group);
  await padAi(page, 5, 'frase'); await chip(page, 'Voz de hombre', 'Charon').tap(); await chip(page, 'Cómo lo dice', 'Con maldad').tap(); await page.tap('dialog [aria-label=Idioma] [data-value=en]'); await page.waitForFunction(() => /Americano/.test(document.querySelector('dialog .body').textContent));
  assert.equal(await page.locator('dialog [aria-label="Voz de hombre"] [aria-pressed=true]').textContent(), 'Charon · grave'); await seen('Voz de hombre'); await seen('Cómo lo dice');
  await chip(page, 'Voz de mujer', 'Leda').tap(); await page.tap('dialog [aria-label=Idioma] [data-value=es]'); await page.waitForFunction(() => /De España/.test(document.querySelector('dialog .body').textContent)); assert.equal(await page.locator('dialog [aria-label="Voz de hombre"] [aria-pressed=true]').textContent(), 'Charon · grave', 'cada idioma recuerda la suya');
}, { keys: { venice: 'buena' } });

test('mirar «otra versión» y cerrar sin crearla no cambia lo que se estaba escribiendo', IPHONE, async (page) => {
  await padAi(page, 5, 'frase'); await page.fill('#prompt', '¡Manos arriba!'); await chip(page, 'Cómo lo dice', 'Gritando').tap(); await page.tap('dialog .key.gold'); await version(page, 1); await page.keyboard.press('Escape'); await closed(page);
  await padAi(page, 6, 'frase'); await page.fill('#prompt', 'a medio escribir'); await chip(page, 'Cómo lo dice', 'Susurrando').tap(); await page.fill('#how', 'muy lento'); await page.keyboard.press('Escape'); await closed(page);
  await hold(page, '[data-slot="5"]'); await page.waitForSelector('dialog'); await page.locator('dialog .chip', { hasText: 'Otra versión' }).tap(); await page.waitForSelector('dialog .models button', { state: 'attached' }); assert.equal(await page.inputValue('#prompt'), '¡Manos arriba!'); await page.keyboard.press('Escape'); await closed(page);
  await padAi(page, 6, 'frase'); assert.equal(await page.inputValue('#prompt'), 'a medio escribir'); assert.equal(await page.inputValue('#how'), 'muy lento'); assert.equal(await chip(page, 'Cómo lo dice', 'Susurrando').getAttribute('aria-pressed'), 'true');
}, { keys: { venice: 'buena' } });

test('de un loop hecho con IA también: va a otro cuadro y el primero se queda', IPHONE, async (page, { log }) => {
  await page.tap(cell(3, 5)); await page.tap('dialog [data-value=ia]'); await page.fill('#prompt', 'piano triste'); await page.tap('dialog .key.gold'); await closed(page); await said(page, /ya está en Acordes/); await hold(page, cell(3, 5)); await page.waitForSelector('dialog'); await page.locator('dialog .chip', { hasText: 'Otra versión' }).tap(); await page.waitForSelector('#prompt'); assert.equal(await page.inputValue('#prompt'), 'piano triste'); assert.equal(await page.getAttribute('dialog .rows [data-row=acordes]', 'aria-pressed'), 'true');
  await page.tap('dialog .key.gold'); await closed(page); await page.waitForSelector(`${cell(3, 4)}:not(.making):not(.empty)`, { timeout: 12000 }); assert.match(await text(page, cell(3, 5)), /Piano triste/); assert.equal(log.filter((l) => l === '/audio/queue').length, 2);
}, { keys: { venice: 'buena' } });

let broken; const mute = { '/audio/speech': (r, json, audio) => (broken ? json(r, { error: broken === 402 ? 'Insufficient balance' : 'content policy violation' }, broken) : audio(r, 1)) };
test('si una frase falla se dice allí mismo, no se pierde lo escrito y se puede repetir', IPHONE, async (page) => {
  broken = 422; await padAi(page, 5, 'frase'); await page.fill('#prompt', 'Vamos allá'); await page.tap('dialog .key.gold'); await page.waitForSelector('dialog .foot .error'); assert.equal(await page.inputValue('#prompt'), 'Vamos allá'); broken = 402; await page.tap('dialog .key.gold'); await page.waitForFunction(() => /saldo/.test(document.querySelector('dialog .foot .error')?.textContent)); assert.equal(await page.locator('dialog [aria-label=Versiones]').count(), 0); broken = 0; await page.tap('dialog .key.gold'); await version(page, 1); assert.equal(await page.locator('dialog .foot .error').count(), 0);
}, { keys: { venice: 'buena' }, venice: mute });

test('una base entera de un minuto suena en la fila de acordes', IPHONE, async (page) => {
  await page.tap('#new'); await page.tap('dialog [data-value=ia]'); await page.tap('dialog [data-value=base]'); await page.waitForFunction(() => /Crear · unos 3 céntimos/.test(document.querySelector('dialog .foot').textContent)); await page.locator('dialog .chip').first().tap(); await page.tap('dialog .key.gold'); await closed(page); await said(page, /Verano.* ya está en Acordes/);
  await page.locator('.toast button', { hasText: 'Tocar' }).tap(); await sounding(page, ['3,4'], 15000); await loud(page); const l = (await saved(page)).songs.flatMap((s) => Object.values(s.loops ?? {})).find((x) => x.long); assert.ok(l.bars >= 16, `${l.bars} compases`);
}, { keys: { venice: 'buena' } });

test('sin saldo en Venice se explica y no se pierde lo escrito', IPHONE, async (page) => {
  await page.tap('#new'); await page.tap('dialog [data-value=ia]'); await page.fill('#prompt', 'trueno lejano'); await page.tap('dialog .key.gold'); await page.waitForSelector('dialog .error'); assert.match(await text(page, 'dialog .error'), /saldo/); assert.equal(await page.inputValue('#prompt'), 'trueno lejano');
}, { keys: { venice: 'buena' }, venice: { '/audio/queue': (r, json) => json(r, { error: 'Insufficient balance' }, 402) } });

/** Abre «Nuevo → Con IA» y espera a que lleguen los modelos. */
async function openAi(page, kind) { await page.tap('#new'); await page.tap('dialog [data-value=ia]'); if (kind) await page.tap(`dialog [data-value=${kind}]`); await page.waitForSelector('dialog .models button', { state: 'attached' }); }
const ordered = (log) => JSON.parse(log.findLast((l) => l.startsWith('encargo')).slice(8)), costs = (page, pattern) => page.waitForFunction((p) => new RegExp(p).test(document.querySelector('dialog .foot').textContent), pattern.source);
const aiLoop = async (page) => (await saved(page)).songs.flatMap((s) => Object.values(s.loops ?? {})).find((l) => l.source === 'ia');
const model = (page, name) => page.locator('dialog .models button', { hasText: name });

test('elegir el modelo de un loop: se ve lo que cuesta cada uno, se corta a cuatro compases y se recuerda', IPHONE, async (page, { log }) => {
  await openAi(page); assert.match(await text(page, 'dialog summary'), /Modelo.*ElevenLabs Sound Effects/); await page.fill('#prompt', 'piano triste'); await page.tap('dialog summary'); assert.equal(await page.locator('dialog .models button').count(), 6);
  const first = page.locator('dialog .models button').first(); assert.match(await first.textContent(), /ElevenLabs Sound Effects.*3 céntimos.*Recomendado/); assert.equal(await first.getAttribute('aria-pressed'), 'true'); assert.match(await model(page, 'ElevenLabs Music v2.5').textContent(), /69 céntimos.*cara/);
  await model(page, 'Sonilo').tap(); await page.waitForSelector('dialog .models:not([open])'); assert.match(await text(page, 'dialog summary'), /Sonilo/); await costs(page, /Crear · unos 5 céntimos/); assert.equal(await page.inputValue('#prompt'), 'piano triste', 'lo escrito sigue ahí');
  await page.tap('dialog .key.gold'); await closed(page); await said(page, /Piano triste.* ya está en Acordes/); const { model: used, duration_seconds, loop } = ordered(log); assert.deepEqual([used, duration_seconds, loop], ['sonilo-v1-1-music', 17, undefined]);
  await until(() => aiLoop(page)); const made = await aiLoop(page); assert.equal(made.bars, 4); assert.ok(Math.abs(made.seconds - 4 * 240 / 82) < 0.03 && made.from < 0.03, `${made.from} + ${made.seconds} s`);
  await page.reload(); await ready(page); await openAi(page); assert.match(await text(page, 'dialog summary'), /Sonilo/, 'se recuerda'); await page.tap('dialog [data-value=sample]'); await page.waitForFunction(() => /ElevenLabs Sound Effects/.test(document.querySelector('dialog summary').textContent)); await page.tap('dialog [data-value=loop]');
  await page.tap('dialog summary'); await first.tap(); assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('compas.models'))), {}, 'el recomendado no se fija: si un día cambia, cambia');
}, { keys: { venice: 'buena' } });

test('si se elige una manera que solo sale a ratos, se avisa', IPHONE, async (page) => {
  await padAi(page, 1, 'frase'); const said = () => page.locator('dialog', { hasText: 'Rapear le sale a ratos' }).count(); assert.equal(await said(), 0); await chip(page, 'Cómo lo dice', 'Rapeando').tap(); assert.equal(await said(), 1); await chip(page, 'Cómo lo dice', 'Cantando').tap(); assert.equal(await said(), 0);
}, { keys: { venice: 'buena' } });

test('elegir el modelo de una frase cambia las voces, y solo deja decir cómo a quien hace caso', IPHONE, async (page, { log }) => {
  await padAi(page, 5, 'frase'); const women = page.locator('dialog [aria-label="Voz de mujer"] .chip'), men = page.locator('dialog [aria-label="Voz de hombre"] .chip'), ways = page.locator('dialog [aria-label="Cómo lo dice"] .chip'), accents = page.locator('dialog [aria-label="Acento"]');
  assert.match(await women.first().textContent(), /Kore/); assert.equal(await women.count() + await men.count(), 30); assert.equal(await ways.count(), 20); assert.equal(await accents.count(), 1); await page.fill('#prompt', 'Dale al play');
  await page.tap('dialog summary'); await model(page, 'ElevenLabs TTS v4 Turbo').tap(); assert.match(await women.first().textContent(), /Laura/); assert.ok(await ways.count() < 20); await chip(page, 'Cómo lo dice', 'Susurrando').tap(); await page.tap('dialog .key.gold'); await version(page, 1); const eleven = ordered(log); assert.equal(eleven.prompt, '[whispers] Dale al play'); assert.equal(eleven.voice, 'Laura');
  await page.tap('dialog summary'); await model(page, 'xAI').tap(); assert.equal(await ways.count(), 0); assert.equal(await page.locator('#how').count(), 0); assert.match(await text(page, 'dialog .body'), /no se le puede decir cómo/); await men.first().tap(); await page.locator('dialog .foot .key', { hasText: 'Otra versión' }).tap(); await version(page, 2); assert.deepEqual(voiced(log), [{ model: 'tts-xai-v1', voice: 'rex', input: 'Dale al play', language: 'es' }]);
  await page.tap('dialog [aria-label=Idioma] [data-value=en]'); await page.tap('dialog summary'); assert.equal(await model(page, 'Inworld').count(), 1, 'en inglés hay más donde elegir'); await model(page, 'Inworld').tap(); await page.tap('dialog [aria-label=Idioma] [data-value=es]'); await page.waitForFunction(() => /Gemini/.test(document.querySelector('dialog summary').textContent), null, { timeout: 3000 });
}, { keys: { venice: 'buena' } });

test('la duración solo se elige si el modelo la admite', IPHONE, async (page, { log }) => {
  await openAi(page, 'sample'); await page.tap('dialog [aria-label="Duración"] [data-value="2"]'); await page.tap('dialog summary'); await model(page, 'Stable Audio').tap(); assert.deepEqual(await page.locator('dialog [aria-label="Duración"] button').allTextContents(), ['Auto', '5 s', '8 s']); assert.equal(await text(page, 'dialog [aria-label="Duración"] [aria-pressed=true]'), '5 s'); await costs(page, /19 céntimos/);
  await page.tap('dialog [data-value=base]'); await page.waitForSelector('dialog [aria-label="Duración"]'); await page.tap('dialog summary'); await model(page, 'Lyria').tap(); assert.equal(await page.locator('dialog [aria-label="Duración"]').count(), 0); assert.match(await text(page, 'dialog .body'), /decide cuánto dura/); await costs(page, /10 céntimos/);
  await page.fill('#prompt', 'funk de verano'); await page.tap('dialog .key.gold'); await closed(page); await said(page, /Verano.* ya está en Acordes/); const order = ordered(log); assert.deepEqual(Object.keys(order), ['model', 'prompt']); await until(async () => (await aiLoop(page))?.long);
}, { keys: { venice: 'buena' } });

let down; const flaky = { '/models': (r, json) => (down ? json(r, { error: 'x' }, 500) : json(r, r.request().url().includes('tts') ? voiceList : veniceList)) };
test('si no llega la lista de modelos se dice, y no se gasta en uno que no se ha elegido', IPHONE, async (page, { log }) => {
  down = true; await page.tap('#new'); await page.tap('dialog [data-value=ia]'); await page.fill('#prompt', 'lluvia lenta'); await page.tap('dialog summary'); await page.waitForFunction(() => /No ha llegado la lista de modelos/.test(document.querySelector('dialog .models').textContent)); await page.tap('dialog .key.gold'); await page.waitForSelector('dialog .error'); assert.ok(!log.includes('/audio/queue')); assert.equal(await page.inputValue('#prompt'), 'lluvia lenta');
  down = false; await page.getByText('Reintentar').tap(); await page.waitForFunction(() => /Stable Audio/.test(document.querySelector('dialog summary').textContent)); await costs(page, /19 céntimos/); await page.tap('dialog .key.gold'); await closed(page); assert.equal(ordered(log).model, 'stable-audio-25');
}, { keys: { venice: 'buena', models: { loop: 'stable-audio-25' } }, venice: flaky });

for (const kind of ['loop', 'sample', 'frase', 'base']) test(`la lista de modelos se lee entera en cualquier pantalla: ${kind}`, IPHONE, async (page) => {
  const all = []; for (const [width, height] of [[320, 568], [390, 763], [844, 390], [1180, 820]]) {
    await page.setViewportSize({ width, height }); await openAi(page, kind); await page.waitForTimeout(300); if (height > 700 && kind !== 'frase') all.push(...await page.evaluate(() => (document.querySelector('dialog summary').getBoundingClientRect().bottom > document.querySelector('dialog .foot').getBoundingClientRect().top + 1 ? [`${innerWidth}: hay que bajar para ver el modelo`] : [])));
    await page.tap('dialog summary'); await page.waitForTimeout(120); all.push(...(await page.evaluate(faults, [])).map((b) => `${width}×${height}: ${b}`), ...await page.evaluate(() => { const s = document.querySelector('dialog summary').getBoundingClientRect(), top = document.querySelector('dialog .body').getBoundingClientRect().top; return s.top < top - 1 || s.top > innerHeight - 150 ? [`${innerWidth}×${innerHeight}: al abrir la lista no se ve su principio`] : []; }));
    await page.keyboard.press('Escape'); await closed(page);
  }
  assert.equal(all.length, 0, `\n${all.join('\n')}`);
}, { keys: { venice: 'buena' } });

test('con versiones ya creadas, los botones de abajo caben y queda sitio para la hoja en cualquier pantalla', IPHONE, async (page) => {
  const all = []; await padAi(page, 5, 'frase'); await page.tap('dialog [aria-label=Idioma] [data-value=en]'); await page.fill('#prompt', 'Que no pare la fiesta esta noche'); await page.tap('dialog .key.gold'); await version(page, 1); await page.locator('dialog .foot .key', { hasText: 'Otra versión' }).tap(); await version(page, 2); await costs(page, /menos de 1 céntimo/);
  for (const [width, height] of [[320, 568], [375, 667], [390, 763], [430, 880], [667, 375], [844, 390], [932, 430], [744, 1133], [1180, 820]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(120); all.push(...(await page.evaluate(faults, [])).map((b) => `${width}×${height}: ${b}`), ...await page.evaluate(() => { const room = document.querySelector('dialog .body').clientHeight; return room < 150 ? [`${innerWidth}×${innerHeight}: no queda sitio para la hoja: ${room}`] : []; }));
  }
  assert.equal(all.length, 0, `\n${all.join('\n')}`);
}, { keys: { venice: 'buena' } });

// ————— Bancos, archivos y micrófono —————

test('buscar loops en los bancos: se encajan en el tema y guardan autor y licencia', IPHONE, async (page, { log }) => {
  await page.tap('#new'); await page.tap('dialog [data-value=buscar]'); await page.tap('dialog .rows [data-row=percusion]'); await page.fill('#search', 'congas'); await page.keyboard.press('Enter'); await page.waitForSelector('[data-bank=freesound] .item'); await page.waitForSelector('[data-bank=wikimedia] .item');
  assert.ok(log.some((l) => /^freesound conga.* loop mi-clave$/.test(l)), log.join(' | ')); assert.match(await text(page, '[data-bank=freesound] .item small'), /4,0 s · ana · CC BY/); assert.equal(await page.locator('b[onclick]').count(), 0);
  await page.locator('[data-bank=freesound] .take').first().tap(); await page.waitForFunction(() => /Puesto/.test(document.querySelector('[data-bank=freesound] .take').textContent)); await said(page, /Congas» está en Percusión/);
  await page.locator('[data-bank=freesound] .take').nth(1).tap(); await said(page, /No he podido descargar/); await page.locator('.toast button', { hasText: 'Ajustar' }).tap(); await page.waitForSelector('#loop-name'); assert.match(await text(page, 'dialog'), /«Conga loop 120 bpm», de ana \(Freesound, CC BY/); await page.getByRole('button', { name: 'Listo' }).tap(); await sounding(page, ['1,4']);
  const l = (await saved(page)).songs.flatMap((s) => Object.values(s.loops ?? {}))[0]; assert.equal(l.bars, 2, 'cuatro segundos a 120 son dos compases');
}, { keys: { freesound: 'mi-clave' } });

test('sin clave de Freesound solo se gasta una búsqueda gratuita si se pide', IPHONE, async (page, { log }) => {
  await hold(page, '[data-slot="2"]'); await page.waitForSelector('dialog'); await page.tap('dialog [data-value=buscar]'); await page.fill('#search', 'trueno'); await page.keyboard.press('Enter'); await page.waitForSelector('[data-bank=wikimedia] .item'); assert.ok(!log.includes('openverse')); await page.tap('[data-bank=openverse] .chip >> nth=0'); await until(() => log.includes('openverse'));
  await page.locator('[data-bank=wikimedia] .take').tap(); await said(page, /Trueno» está en el pad 3/);
});

test('un archivo del dispositivo se convierte en loop o en sample', IPHONE, async (page) => {
  await page.tap('#new'); await page.tap('dialog [data-value=archivo]'); await page.tap('dialog .rows [data-row=melodia]'); await page.setInputFiles('#files', { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no soy audio') }); await page.waitForSelector('dialog .error'); assert.match(await text(page, 'dialog .error'), /no puede abrir/);
  await page.setInputFiles('#files', { name: 'mi_guitarra-120bpm.wav', mimeType: 'audio/wav', buffer: music(8, 120) }); await closed(page); await said(page, /Mi guitarra 120bpm» está en Melodía/); await sounding(page, ['4,4']);
  await hold(page, '[data-slot="0"]'); await page.waitForSelector('dialog'); await page.tap('dialog [data-value=archivo]'); await page.setInputFiles('#files', { name: 'saludo.wav', mimeType: 'audio/wav', buffer: music(1) }); await closed(page); await said(page, /Saludo» está en el pad 1/);
});

test('grabar un sample con el micrófono, cambiarle el nombre y borrarlo', IPHONE, async (page) => {
  await hold(page, '[data-slot="1"]'); await page.waitForSelector('dialog'); await page.tap('dialog [data-value=grabar]'); await page.tap('dialog .key.red'); await page.waitForFunction(() => /Parar y guardar/.test(document.querySelector('dialog .foot').textContent)); await page.waitForTimeout(1600); await page.tap('dialog .key.red'); await closed(page); await said(page, /Grabación 1» está en el pad 2/);
  await page.tap('[data-slot="1"]'); await page.waitForSelector('[data-slot="1"].on'); await hold(page, '[data-slot="1"]'); await page.fill('#pad-name', 'Mi pitido'); await page.keyboard.press('Enter'); await page.waitForFunction(() => /Mi pitido/.test(document.querySelector('dialog h2').textContent)); await page.locator('dialog .danger').tap(); await closed(page); await said(page, /Mi pitido» borrado/); await page.locator('.toast', { hasText: 'borrado' }).locator('button').tap(); await page.waitForFunction(() => /Mi pitido/.test(document.querySelector('[data-slot="1"]').textContent));
});

test('cambiar el sample de un pad por otro de la app', IPHONE, async (page) => {
  await page.tap('.head[aria-label^="Cambiar"]'); assert.match(await text(page, '#beat'), /Toca lo que quieras cambiar/); await page.tap('[data-slot="0"]'); await page.waitForSelector('dialog .pads'); const other = page.locator('dialog .pad:not(.on)').nth(3), name = await other.textContent(); await other.tap(); await loud(page); await page.getByRole('button', { name: 'Listo' }).tap(); await closed(page); assert.equal((await text(page, '[data-slot="0"]')).trim(), name.trim());
});

// ————— Temas, grabaciones y copia —————

test('temas: empezar uno, cambiarle el nombre, copiarlo, borrarlo y recuperarlo', IPHONE, async (page) => {
  await page.tap('#visor'); await page.locator('dialog .styles .key', { hasText: 'Reggae' }).tap(); await closed(page); assert.equal(await text(page, '#tempo b'), '74'); await page.tap('.scene >> nth=0'); await sounding(page, (await page.$$eval('.cell:not(.empty)', (els) => els.map((e) => e.dataset.at))).filter((at) => at.endsWith(',0')));
  await page.tap('#visor'); await page.fill('#song-name', 'Playa'); await page.keyboard.press('Enter'); await page.getByRole('button', { name: 'Hacer una copia de Playa' }).tap(); assert.equal(await text(page, '#song'), 'Playa 2'); assert.deepEqual(await on(page), [], 'al cambiar de tema se para');
  await page.getByRole('button', { name: 'Borrar Playa 2' }).tap(); await said(page, /Playa 2» borrado/); await page.locator('.toast button', { hasText: 'Deshacer' }).tap(); await page.getByRole('button', { name: 'Abrir Playa', exact: true }).tap(); await closed(page); assert.equal(await text(page, '#song'), 'Playa'); await page.reload(); await ready(page); assert.equal(await text(page, '#song'), 'Playa');
});

test('hip hop: los nueve tipos se despliegan y cada uno empieza su tema', IPHONE, async (page) => {
  await page.tap('#visor'); assert.equal(await page.locator('dialog .item', { hasText: 'Azotea' }).count(), 1, 'de serie hay un tema por estilo'); const more = page.locator('dialog .styles .key', { hasText: 'Hip hop' }), types = page.locator('dialog .types button');
  assert.equal(await types.count(), 9); assert.equal(await types.first().isVisible(), false); await more.tap(); assert.equal(await more.getAttribute('aria-expanded'), 'true'); await types.first().waitFor(); assert.match(await types.nth(1).textContent(), /^Jazz.*90/);
  await more.tap(); await types.first().waitFor({ state: 'hidden' }); await more.tap(); await types.filter({ hasText: 'Flamenco' }).tap(); await closed(page); assert.equal(await text(page, '#song'), 'Tablao'); assert.equal(await text(page, '#tempo b'), '96');
  await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); await loud(page); assert.ok(await page.locator('[data-slot]', { hasText: '¡Olé!' }).count());
  await page.tap('#visor'); assert.match(await text(page, 'dialog .item.current'), /Tablao.*Hip hop flamenco · 96/);
});

test('hip hop: en la lista de loops se elige también el tipo', IPHONE, async (page) => {
  await page.tap(`${cell(0, 4)}`); const families = page.locator('dialog [aria-label="Estilo"]'), types = page.locator('dialog [aria-label="Tipo"]'); await families.waitFor(); assert.equal(await families.locator('.chip').count(), 6); assert.equal(await types.isVisible(), false, 'el lo-fi no tiene tipos');
  await families.getByText('Hip hop').tap(); await types.waitFor(); assert.equal(await types.locator('.chip').count(), 9); assert.equal(await types.locator('[aria-pressed=true]').textContent(), 'Clásico');
  await types.getByText('Drill').tap(); assert.equal(await families.locator('[aria-pressed=true]').textContent(), 'Hip hop'); await page.getByRole('button', { name: 'Poner Cojera' }).tap(); await closed(page); assert.match(await text(page, cell(0, 4)), /Cojera/);
  assert.equal(await text(page, '#tempo b'), '82', 'el tema sigue siendo el que era');
});

test('grabar lo que se toca deja un MP3 que suena y se puede compartir', IPHONE, async (page) => {
  await page.evaluate(() => { navigator.canShare = undefined; }); await page.tap('#record'); await page.waitForSelector('#record.on'); await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); await page.waitForTimeout(3000); assert.match(await text(page, '#record'), /0:0[2-9]/); await page.tap('#record'); await said(page, /toma 1» guardada/);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.toast button', { hasText: 'Compartir' }).tap()]), file = await readFile(await download.path()); assert.match(download.suggestedFilename(), /^Noche lenta, toma 1\.mp3$/);
  const heard = await page.evaluate(async (b64) => { const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), b = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(bytes.buffer), x = b.getChannelData(0); let first = 0; while (Math.abs(x[first]) < 0.005) first++; return { seconds: b.duration, channels: b.numberOfChannels, top: x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), first: first / b.sampleRate }; }, file.toString('base64'));
  assert.ok(heard.seconds > 2.5 && heard.seconds < 9, `${heard.seconds} s`); assert.equal(heard.channels, 2); assert.ok(heard.top > 0.2 && heard.first < 0.15, JSON.stringify(heard));
  await page.tap('#stop'); await page.tap('#visor'); await page.getByRole('button', { name: 'Escuchar Noche lenta, toma 1' }).tap(); await page.waitForSelector('dialog .try.on'); await page.getByRole('button', { name: 'Borrar Noche lenta, toma 1' }).tap(); await said(page, /toma 1» borrada/);
});

test('la copia lleva temas, loops y samples de un dispositivo a otro, sin las claves', IPHONE, async (page) => {
  await page.tap('#visor'); await page.fill('#song-name', 'Mi canción'); await page.keyboard.press('Enter'); await page.tap('.close'); await page.tap('#new'); await page.tap('dialog [data-value=archivo]'); await page.setInputFiles('#files', { name: 'base.wav', mimeType: 'audio/wav', buffer: music(4, 120) }); await closed(page); await page.evaluate(() => { navigator.canShare = undefined; });
  await page.tap('#visor'); await page.tap('dialog header [aria-label=Ajustes]'); const [download] = await Promise.all([page.waitForEvent('download'), page.getByText('Guardar copia').tap()]), file = await readFile(await download.path()); assert.match(download.suggestedFilename(), /^Compás \d{4}-\d\d-\d\d\.compas$/); assert.ok(!file.includes('secreta'));
  const other = await browser.newContext({ ...IPAD, serviceWorkers: 'block' }), ipad = await other.newPage(); await ipad.addInitScript(ear); await ipad.route(/^https:/, (r) => r.abort()); await ipad.goto(HOME); await ready(ipad); await ipad.tap('#settings'); await ipad.setInputFiles('#backup-file', { name: 'x.compas', mimeType: 'application/octet-stream', buffer: file }); await said(ipad, /Añadido/);
  await closed(ipad); await ipad.tap('#songs'); await ipad.getByRole('button', { name: 'Abrir Mi canción' }).tap(); await closed(ipad); const spot = await ipad.locator('.cell', { hasText: 'Base' }).getAttribute('data-at'); await ipad.tap(`[data-at="${spot}"]`); await sounding(ipad, [spot]); await loud(ipad); await other.close();
}, { keys: { venice: 'secreta', freesound: 'secreta' } });

// ————— Lo que ayuda a orientarse —————

test('al editar una melodía se ve qué nota es cada fila, y los trozos caben en una línea', IPHONE, async (page) => {
  await hold(page, cell(4, 0)); await page.waitForSelector('dialog .steps'); const names = await page.$$eval('dialog .lane>button:first-child', (els) => els.map((e) => e.textContent)); assert.ok(names.length >= 8 && names.every((n) => /^(Do|Re|Mi|Fa|Sol|La|Si)[♯♭]?$/.test(n)), names.join(' ')); assert.match(await text(page, 'dialog'), /se acomodan al acorde/);
  const parts = page.locator('dialog [aria-label="Trozo que se ve"] button'); assert.equal(await parts.count(), 8); const lines = await parts.evaluateAll((els) => els.map((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size; })); assert.deepEqual(lines, Array(8).fill(1)); for (const box of await parts.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))) assert.ok(box >= 60, `muy estrecho: ${box}`);
});

test('los ajustes están arriba en la hoja de temas, y las dos tandas de samples se llaman igual', IPHONE, async (page) => {
  assert.deepEqual(await page.$$eval('[data-pane]', (els) => els.map((e) => e.textContent)), ['Samples 1', 'Samples 2', 'Efectos', 'Volumen']);
  await page.tap('#visor'); const gear = page.locator('dialog header [aria-label=Ajustes]'), box = await gear.boundingBox(); assert.ok(box.y < 120 && box.width >= 44 && box.height >= 44); await gear.tap(); await page.waitForSelector('dialog[aria-label=Ajustes]'); assert.equal(await page.locator('dialog').count(), 1);
});

// ————— Todo lo demás —————

test('funciona sin conexión: arranca, suena y se cambia de estilo', { ...IPHONE, serviceWorkers: 'allow' }, async (page, { context }) => {
  const read = async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url))), { sounds } = await read('sonidos/indice.json'), { notas, baterias } = await read('instrumentos/indice.json'), files = sounds.length + Object.keys(notas).length + Object.keys(baterias).length;
  await until(() => page.evaluate(async (all) => (await (await caches.open('compas-sonidos')).keys()).length >= all, files), 45000); await context.setOffline(true); await page.reload(); await ready(page);
  await page.tap('.scene >> nth=0'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); await loud(page); await page.tap('#visor'); await page.locator('dialog .styles .key', { hasText: 'Hip hop' }).tap(); await page.locator('dialog .types button', { hasText: 'Drill' }).tap(); await closed(page); await page.tap('.scene >> nth=1'); await page.waitForFunction(() => document.querySelectorAll('.cell.on').length >= 5, null, { timeout: 15000 }); await page.tap('[data-slot="0"]'); await page.waitForSelector('[data-slot="0"].on');
  await page.tap('#visor'); await page.tap('dialog header [aria-label=Ajustes]'); await page.waitForFunction(() => /funciona sin conexión/.test(document.querySelector('dialog').textContent));
}, { services: false });

test('vista previa: no ofrece lo que ahí no puede funcionar, y dice por qué', IPHONE, async (page, { log }) => {
  await page.route(HOME, async (r) => { const answer = await r.fetch(); await r.fulfill({ response: answer, body: (await answer.text()).replace('<title>', '<meta name="compas-vista-previa"><title>') }); }); await page.reload(); await ready(page);
  await page.tap(cell(0, 0)); await sounding(page, ['0,0']); await page.tap('#record'); await page.waitForTimeout(1200); await page.tap('#record'); await page.locator('.toast button', { hasText: 'Compartir' }).tap(); await said(page, /En esta vista previa no se puede compartir/);
  await page.tap('#voice'); assert.match(await text(page, 'dialog'), /En esta vista previa no se puede usar el micrófono/); await page.tap('dialog [data-value=ia]'); assert.match(await text(page, 'dialog'), /En esta vista previa no se puede conectar con Venice/);
  await page.tap('dialog [data-value=buscar]'); await page.fill('#search', 'congas'); await page.keyboard.press('Enter'); await page.waitForFunction(() => /En esta vista previa no se puede salir/.test(document.querySelector('dialog').textContent)); await page.tap('.close'); await page.tap('#visor'); await page.tap('dialog header [aria-label=Ajustes]'); assert.equal(await page.locator('#venice-key').count(), 0); assert.equal(await page.getByText('Guardar copia').count(), 0); assert.deepEqual(log, []);
});

test('si el navegador prohíbe guardar, arranca, suena y avisa', IPHONE, async (page) => {
  await page.addInitScript(() => { for (const name of ['localStorage', 'indexedDB']) Object.defineProperty(window, name, { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); }); await page.reload(); await ready(page); await page.tap(cell(0, 0)); await sounding(page, ['0,0']); await loud(page);
  await page.tap('#new'); await page.tap('dialog [data-value=archivo]'); await page.setInputFiles('#files', { name: 'a.wav', mimeType: 'audio/wav', buffer: music(4, 120) }); await said(page, /no deja guardar/);
});

test('si iOS no abre lo guardado, la app arranca, suena y ofrece reintentar', IPHONE, async (page) => {
  await page.addInitScript(() => { if (!sessionStorage.fallo) { sessionStorage.fallo = 1; IDBFactory.prototype.open = () => ({}); } }); await page.evaluate(() => sessionStorage.clear()); await page.reload(); await ready(page); await said(page, /No he podido abrir lo que tenías guardado/); await page.tap(cell(0, 0)); await sounding(page, ['0,0']); await page.getByText('Reintentar').tap(); await page.waitForFunction(() => document.documentElement.dataset.ready === '' && !document.querySelector('.toast'));
});

test('los créditos enlazan al origen y a la licencia', IPHONE, async (page) => {
  await page.tap('#visor'); await page.tap('dialog header [aria-label=Ajustes]'); await page.getByText('Créditos y licencias').tap(); await page.waitForSelector('dialog details[open] li'); const links = await page.$$eval('dialog details[open] a', (els) => els.map((a) => a.href)); for (const url of ['https://github.com/sfzinstruments/jlearman.jRhodes3d', 'https://creativecommons.org/licenses/by/4.0/', 'https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/']) assert.ok(links.includes(url), url);
  const said = await text(page, 'dialog'); assert.doesNotMatch(said, /undefined|null|\(\)/); assert.match(said, /Muelle: «Boing», de Oculus VR, LLC, origen \(CC BY 4\.0\)/); assert.match(said, /Rayado: Sonic Pi/);
});

test('teclado: los números lanzan columnas, Escape para y se llega a todo con el tabulador', { viewport: { width: 1180, height: 800 } }, async (page) => {
  await page.click('#songs'); await page.keyboard.press('Escape'); await closed(page); await page.keyboard.press('1'); await sounding(page, [0, 1, 2, 3, 4, 5].map((r) => `${r},0`)); await page.keyboard.press('Escape'); await sounding(page, []);
  await page.focus(cell(1, 1)); await page.keyboard.press('Enter'); await sounding(page, ['1,1']); await page.focus('[data-slot="4"]'); await page.keyboard.press('Space'); await page.waitForSelector('[data-slot="4"].on');
});

/** Lo que se ve mal en la pantalla abierta: cosas fuera, demasiado pequeñas o con el texto cortado. */
const faults = (names) => {
  const root = document.querySelector('dialog') ?? document.body, out = [], name = (el) => el.id || el.ariaLabel || el.textContent;
  for (const el of root.querySelectorAll('button,input:not(.hidden),textarea,summary,label.key')) {
    const b = el.getBoundingClientRect(); if (!b.width || el.closest('.board,.scroll')) continue; const slim = el.closest('.steps') ? (innerWidth < 360 ? 22 : 27) : el.closest('.pick,.rows') ? 27 : 34;
    if (b.left < -1 || b.right > innerWidth + 1) out.push(`fuera: ${name(el)}`); if (b.height < 34 || b.width < slim) out.push(`pequeño: ${name(el)} ${b.width | 0}×${b.height | 0}`); if (!(el.ariaLabel || el.textContent.trim() || el.labels?.length)) out.push(`sin nombre: ${el.outerHTML.slice(0, 80)}`);
  }
  for (const el of root.querySelectorAll('.key,.pick button,.chip,.rows button,.models button')) if (el.scrollWidth > el.clientWidth + 1) out.push(`texto cortado: ${name(el)}`);
  const label = root.querySelector('.side .pad b'), was = label?.textContent; if (label) { for (const n of names) { label.textContent = n; if (label.scrollWidth > label.clientWidth) out.push(`nombre cortado: ${n}`); } label.textContent = was; }
  for (const pad of root.querySelectorAll('.side .pad')) { const b = pad.querySelector('b'), icon = pad.querySelector('.icon')?.getBoundingClientRect(); if (b && (b.clientHeight < parseFloat(getComputedStyle(b).fontSize) * 1.1 || b.getBoundingClientRect().bottom > pad.getBoundingClientRect().bottom - 1)) out.push(`nombre tapado: ${name(pad)}`); if (icon?.width && icon.height < icon.width - 2) out.push(`dibujo aplastado: ${name(pad)} ${icon.height | 0}`); }
  if (document.documentElement.scrollWidth > innerWidth) out.push('desplazamiento lateral'); const body = root.querySelector('.body'); if (body && body.scrollWidth > body.clientWidth + 1) out.push('la hoja se desplaza de lado');
  const board = document.querySelector('#board'), cells = [...board.querySelectorAll('.cell')].slice(0, 1).map((c) => c.getBoundingClientRect()); if (cells[0].height < (innerHeight < 600 ? 28 : 34)) out.push(`cuadros bajos: ${cells[0].height | 0}`); const bar = document.querySelector('.bar').getBoundingClientRect(); if (bar.bottom > innerHeight + 1) out.push('la barra de abajo no cabe');
  return out;
};
for (const sizes of [[[320, 568], [375, 667]], [[390, 763], [430, 880]], [[844, 390], [744, 1133]], [[1024, 768], [1376, 1032]], [[1133, 670], [1180, 725]], [[1200, 610], [900, 480]]]) test(`nada se sale de la pantalla y todo se puede tocar con el dedo: ${sizes.map((s) => s.join('×')).join(' y ')}`, IPHONE, async (page) => {
  const all = [], names = JSON.parse(await readFile(new URL('../sonidos/indice.json', import.meta.url))).sounds.map((s) => s.name);
  const loops = [...new Set([...Object.values(LOOPS).map((l) => l.name), 'Mi ritmo 12', 'Mi percusión 2', 'Acordes 3', 'Mi melodía 4', 'Mi voz 12', 'Mi coro 2'])];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(80);
    for (const open of [null, ['#visor'], ['#tempo'], ['#tone'], ['#new', 'voz'], ['#new', 'ritmo'], ['#new', 'ia'], ['#new', 'buscar'], ['#new', 'archivo'], ['loop'], ['pad']]) {
      if (open) { if (open[0] === 'loop') await hold(page, cell(2, 0), 560); else if (open[0] === 'pad') await hold(page, '[data-slot="1"]', 560); else await page.click(open[0]); await page.waitForSelector('dialog'); if (open[1]) await page.click(`dialog [data-value=${open[1]}]`); await page.waitForTimeout(100); await page.evaluate(() => Promise.all(document.querySelector('dialog').getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))); }
      const bad = await page.evaluate(faults, names);
      if (!open) bad.push(...await page.evaluate((loops) => {
        const cell = document.querySelector('.cell'), span = cell.querySelector('span'), was = span.textContent, wide = cell.offsetWidth, most = Number(getComputedStyle(span).webkitLineClamp), out = [];
        for (const n of loops) { span.textContent = n; const r = document.createRange(); r.selectNodeContents(span); const box = cell.getBoundingClientRect(), all = [...r.getClientRects()]; if (cell.offsetWidth !== wide) out.push(`ensancha la rejilla: ${n}`); else if (new Set(all.map((q) => Math.round(q.top))).size > most || all.some((q) => q.top < box.top - 2 || q.right > box.right - 1)) out.push(`loop cortado: ${n}`); }
        span.textContent = was; return out;
      }, loops));
      all.push(...bad.map((b) => `${width}×${height} ${open ?? ''}: ${b}`)); if (open) { await page.keyboard.press('Escape'); await closed(page); }
    }
  }
  assert.equal(all.length, 0, `\n${all.join('\n')}`);
});

const SAFARI = { ...IPHONE, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' };
test('en Safari, el aviso de ponerla como app no quita sitio a la rejilla ni tapa los botones, y cerrado no vuelve', SAFARI, async (page) => {
  const all = [], close = page.getByRole('button', { name: 'Cerrar aviso' }); await close.waitFor();
  for (const [width, height] of [[390, 664], [375, 629], [375, 553], [430, 739], [390, 763], [744, 1050], [1180, 735]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(80); const bad = await page.evaluate(faults, []);
    bad.push(...await page.evaluate(() => {
      const box = (css) => document.querySelector(css).getBoundingClientRect(), note = box('.install'), over = (b) => note.left < b.right && note.right > b.left && note.top < b.bottom - 1 && note.bottom > b.top + 1, out = [];
      if (box('[data-at="5,0"]').bottom > box('#board').bottom + 1) out.push('la fila de la voz no se ve entera'); for (const [name, css] of [['la rejilla', '#board'], ['la barra de abajo', '.bar .key'], ['el nombre del tema', '#visor'], ['las pestañas', '.panes']]) if (over(box(css))) out.push(`tapa ${name}`);
      if (note.top < 0 || note.bottom > innerHeight) out.push('el aviso se sale'); return out;
    })); all.push(...bad.map((b) => `${width}×${height}: ${b}`));
  }
  assert.equal(all.length, 0, `\n${all.join('\n')}`); await close.tap(); assert.equal(await page.locator('.install').count(), 0); await page.waitForTimeout(300); await page.reload(); await ready(page); assert.equal(await page.locator('.install').count(), 0);
});

// ————— En marcha —————

/** Se queda con el último nodo antes del altavoz, para poder medir lo que sale. */
function ear() { const old = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...rest) { if (to instanceof AudioDestinationNode && this instanceof AnalyserNode) window.salida = this; return old.call(this, to, ...rest); }; }

let failed = 0;
const queue = tests.filter((t, i) => t.name.toLowerCase().includes(only) && i % parts === part - 1), total = queue.length, started = Date.now();
async function runOne({ name, options, run, extra }) {
  const context = await browser.newContext({ serviceWorkers: 'block', permissions: ['microphone'], ...options }), page = await context.newPage(), problems = [], state = { wait: Boolean(extra.waiting) }, from = Date.now();
  page.setDefaultTimeout(9000); await page.addInitScript(ear); page.on('pageerror', (e) => problems.push(e.stack));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|CORS policy/.test(m.text())) problems.push(m.text()); });
  const log = extra.services === false ? [] : await services(page, { venice: { ...extra.venice, wait: () => state.wait } }); if (extra.keys) await withKeys(page, extra.keys);
  try {
    await page.goto(HOME); await ready(page); await run(page, { context, log, state }); assert.deepEqual(problems, [], 'errores en la consola'); assert.deepEqual(log.filter((l) => l.startsWith('mal pedido')), []); console.log(`✓ ${name} (${((Date.now() - from) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failed++; console.log(`✗ ${name}\n    ${String(error.stack).split('\n').slice(0, Number(process.env.LINEAS ?? 10)).join('\n    ')}${problems.length ? `\n    consola: ${problems.join('\n')}` : ''}`); if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/fallo-${part}-${failed}.png` }).catch(() => {});
  }
  await context.close();
}
const at = Number(process.env.A_LA_VEZ ?? 3);
await Promise.all(Array.from({ length: at }, async () => { while (queue.length) await runOne(queue.shift()); }));
console.log(`${failed ? `${failed} fallos` : 'Todo bien'}: ${total - failed} de ${total} en ${((Date.now() - started) / 1000).toFixed(0)} s`);
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
