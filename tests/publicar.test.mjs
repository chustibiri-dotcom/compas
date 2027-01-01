import { test } from 'node:test';
import assert from 'node:assert/strict';
import { houseCredit } from '../js/samples.js';
import { readFile, readdir } from 'node:fs/promises';
import { shellFiles, version } from '../herramientas/preparar.mjs';

const root = new URL('../', import.meta.url);
const sw = await readFile(new URL('sw.js', root), 'utf8');

test('sw.js está al día: si falla, ejecuta «npm run preparar» antes de publicar', async () => {
  assert.equal(/const VERSION = '([^']*)'/.exec(sw)?.[1], await version());
  assert.deepEqual(JSON.parse(/const SHELL = (\[[\s\S]*?\]);/.exec(sw)[1]), await shellFiles());
});

test('la app guarda todo lo que necesita para arrancar sin conexión', async () => {
  const files = await shellFiles();
  for (const needed of ['./', 'css/app.css', 'js/app.js', 'js/ui/grid.js', 'js/worker.js', 'js/tap.js', 'js/press-worker.js', 'js/loops/reggae.js', 'sonidos/indice.json', 'instrumentos/indice.json', 'iconos/sprite.svg', 'iconos/app-180.png', 'vendor/lamejs.js', 'fuentes/sofia-700.woff2', 'manifest.webmanifest']) assert.ok(files.includes(needed), needed);
  assert.ok(!files.some((f) => /\.(mp3|flac)$|tests\/|herramientas|docs/.test(f)));
});

test('la política de seguridad solo deja conectar con los servicios que usa la app', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8'), connect = /connect-src ([^;]*)/.exec(html)[1];
  const code = (await Promise.all((await readdir(new URL('js/', root), { recursive: true })).filter((f) => f.endsWith('.js')).map((f) => readFile(new URL(`js/${f}`, root), 'utf8')))).join('\n');
  for (const host of ['https://api.venice.ai', 'https://freesound.org', 'https://api.openverse.org', 'https://commons.wikimedia.org']) { assert.ok(connect.includes(host), host); assert.ok(code.includes(host), host); }
  assert.ok(!/connect-src[^;]*(\*|http:)/.test(html) && !/unsafe-(inline|eval)/.test(html));
});

test('ninguna clave ni dato personal en los archivos que se publican', async () => {
  for (const f of (await shellFiles()).filter((x) => x !== './' && !x.startsWith('vendor/'))) if (/\.(js|css|json|html|webmanifest)$/.test(f)) {
    const text = await readFile(new URL(f, root), 'utf8');
    assert.ok(!/VENICE_API_KEY|Bearer [A-Za-z0-9_-]{20,}|[\w.]+@(gmail|hotmail|outlook)\./.test(text), f);
  }
});

test('cada sonido e instrumento de los índices existe, y no sobra ninguno', async () => {
  const sounds = JSON.parse(await readFile(new URL('sonidos/indice.json', root), 'utf8')).sounds.map((s) => s.file), index = JSON.parse(await readFile(new URL('instrumentos/indice.json', root), 'utf8')), parts = [...Object.keys(index.notas), ...Object.keys(index.baterias)].map((name) => `instrumentos/${name}.flac`);
  const there = (await Promise.all(['sonidos', 'instrumentos'].map(async (folder) => (await readdir(new URL(`${folder}/`, root))).filter((f) => f !== 'indice.json' && !f.startsWith('LICENSE')).map((f) => `${folder}/${f}`)))).flat();
  assert.deepEqual([...sounds, ...parts].sort(), there.sort());
});

test('los créditos nombran todas las licencias que piden que se cite al autor', async () => {
  const credits = await readFile(new URL('js/ui/ajustes.js', root), 'utf8'), readme = await readFile(new URL('README.md', root), 'utf8'), { sounds } = JSON.parse(await readFile(new URL('sonidos/indice.json', root), 'utf8'));
  for (const text of [credits, readme]) for (const needed of ['jRhodes3d', 'Jeffrey Learman', 'Karoryfer', 'Versilian Community Sample Library', 'VSCO 2', 'Virtuosity Drums', 'Big Rusty Drums', 'Sonic Pi', 'Kokoro', 'FreePats', 'Fluid R3', 'Frank Wen', 'midi-js-soundfonts', 'Fluent Emoji', 'Sofia Sans', 'lamejs']) assert.ok(text.includes(needed), needed);
  const named = sounds.map((s) => [s.id, houseCredit(s.credit)]).filter(([, c]) => c), asked = named.filter(([, c]) => /BY/.test(c.license.label));
  assert.ok(asked.length >= 5); for (const [id, c] of asked) assert.ok(c.title && c.author && /^https:/.test(c.page) && c.license.url === 'https://creativecommons.org/licenses/by/4.0/', id);
  for (const [id, c] of named) assert.ok(c.author && c.license.url && !JSON.stringify(c).includes('undefined'), id); assert.equal(houseCredit(undefined), undefined);
});

test('los sonidos con licencia MIT llevan su aviso al lado, entero', async () => {
  const notice = await readFile(new URL('instrumentos/LICENSE-fluid-r3.txt', root), 'utf8'); for (const text of ['Frank Wen', 'Toby Smithe', 'Permission is hereby granted, free of charge', 'shall be\nincluded in all copies', 'THE SOFTWARE IS PROVIDED "AS IS"']) assert.ok(notice.includes(text), text);
  const { sounds } = JSON.parse(await readFile(new URL('sonidos/indice.json', root), 'utf8')), fluid = sounds.filter((s) => s.credit?.[1] === 'MIT'); assert.ok(fluid.length >= 2); for (const s of fluid) assert.match(s.credit[0], /Frank Wen/, s.id);
});
