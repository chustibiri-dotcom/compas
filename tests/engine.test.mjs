import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, OUTPUT_RATE } from '../js/engine.js';
import { world, buffer, reaches } from './fakeaudio.mjs';

const near = (a, b, e = 1e-6, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} ≠ ${b}`);
const BAR = 2; // a 120
const loop = (id, bars, extra) => ({ id, bars, buffer: buffer(bars * BAR), ...extra });
async function ready(options) {
  const w = world(options), stuck = []; w.stuck = stuck;
  w.engine = createEngine({ Context: w.Context, session: w.session, later: w.later, onStuck: () => stuck.push(1), rows: 6 });
  await w.engine.unlock(); w.ctx = w.contexts[0]; w.go = (s) => { w.advance(s); w.engine.tick(); };
  w.playing = () => w.ctx.sources.filter((s) => s.started && s.loop);
  return w;
}

test('el audio se abre siempre a la misma frecuencia y suena aunque el iPhone esté en silencio', async () => {
  const w = await ready(); assert.equal(w.ctx.options.sampleRate, OUTPUT_RATE); assert.equal(w.session.type, 'playback'); assert.equal(w.engine.instant, true); assert.equal(w.engine.position(), null);
  w.engine.mix = true; assert.equal(w.session.type, 'ambient');
});

test('al empezar, todos los loops arrancan en la misma muestra', async () => {
  const w = await ready(); w.go(1); w.engine.start(120); w.engine.launch(0, loop('a', 1)); w.engine.launch(2, loop('b', 4));
  const [a, b] = w.playing(); assert.equal(a.started.at, b.started.at); assert.ok(a.started.at > 1 && a.started.at < 1.3); near(a.started.at * 48000 % 1, 0, 1e-4); assert.equal(a.started.offset, 0); assert.equal(b.loop, true);
  assert.equal(w.engine.row(0).now, null); w.go(0.3); assert.equal(w.engine.row(0).now, 'a'); assert.equal(w.engine.position().bar, 0); assert.ok(reaches(a, w.ctx.destination));
});

test('con música, un loop espera al compás siguiente, entra por su sitio del ciclo y el anterior se va', async () => {
  const w = await ready(); w.engine.start(120); w.engine.launch(1, loop('a', 1)); const t0 = w.playing()[0].started.at;
  w.go(t0 + 1 * BAR + 0.5); w.engine.launch(1, loop('b', 4)); const [a, b] = w.playing();
  near(b.started.at, t0 + 2 * BAR); near(b.started.offset, 2 * BAR, 1e-6, 'tercer compás de cuatro'); assert.deepEqual(w.engine.row(1), { now: 'a', next: 'b', waiting: true });
  const gainA = a.to[0].gain, gainB = b.to[0].gain; near(gainA.at(t0 + 2 * BAR - 0.01), 1); near(gainA.at(t0 + 2 * BAR + 0.05), 0); near(gainB.at(t0 + 2 * BAR + 0.05), 1);
  w.go(1.6); assert.deepEqual(w.engine.row(1), { now: 'b', next: null, waiting: false }); assert.ok(a.stopped >= 0, 'el anterior se para del todo');
});

test('lo que estaba esperando se puede cancelar, y lo que sonaba sigue igual', async () => {
  const w = await ready(); w.engine.start(120); w.engine.launch(0, loop('a', 1)); w.go(1); w.engine.launch(0, loop('b', 1)); w.engine.cancel(0);
  const [a, b] = w.playing(); assert.ok(b.stopped !== undefined); w.go(3); assert.equal(w.engine.row(0).now, 'a'); near(a.to[0].gain.at(w.now), 1);
  w.engine.launch(0, null); assert.deepEqual(w.engine.row(0), { now: 'a', next: null, waiting: true }); w.go(BAR + 0.1); assert.deepEqual(w.engine.row(0), { now: null, next: null, waiting: false });
});

test('una base larga empieza por su principio y no pierde el sitio si se vuelve a preparar', async () => {
  const w = await ready(); w.engine.start(120); w.engine.launch(0, loop('a', 1)); w.go(BAR * 3 + 0.5); w.engine.launch(3, loop('base', 30, { long: true }));
  const base = w.playing().at(-1); assert.equal(base.started.offset, 0); w.go(BAR * 5); w.engine.launch(3, loop('base', 30, { long: true })); const again = w.playing().at(-1);
  near(again.started.offset, again.started.at - base.started.at);
});

test('al cambiar de tempo, todo cambia a la vez en el compás siguiente y la cuenta sigue', async () => {
  const w = await ready(); w.engine.start(120); w.engine.launch(0, loop('a', 1)); w.engine.launch(1, loop('b', 4)); const t0 = w.playing()[0].started.at; w.go(t0 + 5 * BAR + 0.3);
  const slow = (id, bars) => ({ id, bars, buffer: buffer(bars * 2.4) }); w.engine.retime(100, [slow('a', 1), slow('b', 4), null, null, null, null]);
  const [, , a, b] = w.playing(); near(a.started.at, t0 + 6 * BAR); near(b.started.at, a.started.at); near(b.started.offset, 2 * 2.4, 1e-4); assert.equal(w.engine.position().bar, 5);
  w.go(BAR); assert.equal(w.engine.position().bar, 6); assert.equal(w.engine.bpm, 100); w.go(2.4); assert.equal(w.engine.position().bar, 7); assert.equal(w.engine.row(1).now, 'b');
});

test('parar lo calla todo y la siguiente vez se empieza por el compás uno', async () => {
  const w = await ready(); w.engine.start(120); w.engine.launch(0, loop('a', 1)); w.go(3); w.engine.halt(); assert.equal(w.engine.position(), null); assert.equal(w.engine.row(0).now, null); assert.ok(w.playing()[0].stopped);
  w.engine.start(120); w.go(0.3); assert.equal(w.engine.position().bar, 0);
});

test('se puede empezar con un compás de cuenta atrás', async () => {
  const w = await ready(); w.engine.start(120, { countIn: true }); w.engine.launch(0, loop('a', 1)); const { at } = w.playing()[0].started; assert.ok(at > BAR); w.go(0.5); assert.equal(w.engine.position().bar, -1); near(w.engine.timeOf(0), at);
});

test('un pad suena al instante; si se pide a compás, en la siguiente casilla', async () => {
  const w = await ready(); w.go(1); w.engine.hit('laser', buffer(1)); let s = w.ctx.sources.at(-1); assert.ok(s.started.at - 1 < 0.01); assert.ok(reaches(s, w.ctx.destination)); assert.equal(w.engine.isHit('laser'), true);
  w.engine.start(120); w.engine.launch(0, loop('a', 1)); const t0 = w.playing()[0].started.at; w.go(1); w.engine.hit('pop', buffer(1), { snap: true, rate: 1.5 }); s = w.ctx.sources.at(-1); near((s.started.at - t0) * 8 % 1, 0, 1e-3); near(s.playbackRate.value, 1.5);
  s.onended(); assert.equal(w.engine.isHit('pop'), false);
});

test('repetir un pad lo reinicia; el que se queda sonando se apaga al tocarlo otra vez', async () => {
  const w = await ready(); w.engine.hit('a', buffer(2)); const first = w.ctx.sources.at(-1); w.go(0.2); w.engine.hit('a', buffer(2)); assert.ok(first.stopped); assert.equal(w.engine.isHit('a'), true);
  w.engine.hit('lluvia', buffer(5), { loop: true }); const rain = w.ctx.sources.at(-1); assert.equal(rain.loop, true); w.engine.hit('lluvia', buffer(5), { loop: true }); assert.ok(rain.stopped); assert.equal(w.engine.isHit('lluvia'), false);
});

/** Un loop en el que cada muestra dice por dónde va, de 0 a 1. */
const ruler = (id, bars) => { const l = loop(id, bars); for (let c = 0; c < 2; c++) { const x = l.buffer.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = i / x.length; } return l; };

test('«Repetir» agarra una corchea de lo que suena y al soltar la música sigue por donde iría', async () => {
  const w = await ready(); w.engine.start(120); w.engine.launch(0, ruler('a', 1)); w.engine.launch(2, ruler('b', 4)); const [a] = w.playing(), t0 = a.started.at; w.go(t0 + BAR * 2 + 0.6); const before = w.ctx.sources.length;
  w.engine.press('repetir'); const over = w.ctx.sources.slice(before); assert.equal(over.length, 2);
  over.forEach((s, i) => {
    near(s.buffer.duration, BAR / 8, 1e-4); assert.equal(s.loop, true); assert.ok(s.started.at - w.now < BAR / 16 + 0.01);
    const size = [1, 4][i] * BAR, inside = Math.round((s.started.offset + 0.01) * 48000); near(s.buffer.getChannelData(0)[inside], ((s.started.at - t0 + 0.01) % size) / size, 1e-3, 'lo que se repite es lo que sonaba');
  });
  const main = a.to[0].to[0].to[0].gain, t = over[0].started.at; near(main.at(t + 0.05), 0); w.go(1); w.engine.release('repetir'); w.go(0.1); near(main.value, 1); assert.ok(over.every((s) => s.stopped)); assert.equal(a.stopped, undefined);
});

test('«Freno» para el disco y «Al revés» lo gira hacia atrás; sin música no hacen nada', async () => {
  const w = await ready(); w.engine.press('freno'); w.engine.release('freno'); assert.equal(w.ctx.sources.length, 0);
  w.engine.start(120); w.engine.launch(0, ruler('a', 1)); w.go(1.5); w.engine.press('freno'); let s = w.ctx.sources.at(-1); assert.ok(s.playbackRate.at(w.now + 0.4) < 0.8); assert.ok(s.playbackRate.at(w.now + 2) < 0.05); w.engine.release('freno');
  w.engine.press('alreves'); s = w.ctx.sources.at(-1); const x = s.buffer.getChannelData(0); assert.ok(x[0] > x[100] && x[100] > x[200], 'va hacia atrás'); w.engine.release('alreves'); assert.ok(s.stopped);
});

test('el eco, la reverb y el filtro actúan mientras se aprietan y vuelven a su sitio al soltar', async () => {
  const w = await ready(); w.engine.start(120); w.engine.launch(0, loop('a', 1)); w.go(1);
  const idle = w.engine.meters(); w.engine.press('eco'); w.engine.press('filtro'); w.engine.press('reverb'); w.go(1.2); const held = w.engine.meters();
  assert.ok(held.echo > 0.5 && idle.echo < 0.001); assert.ok(held.low < 1000 && idle.low > 20000); assert.ok(held.reverb > 0.4); for (const f of ['eco', 'filtro', 'reverb']) w.engine.release(f); w.go(1); const after = w.engine.meters();
  assert.ok(after.echo < 0.01 && after.reverb < 0.01 && after.low > 18000);
});

test('el cuadro de efectos: a los lados el brillo, hacia arriba el eco, y al soltar nada', async () => {
  const w = await ready(); w.engine.xy(0.05, 0.9); w.go(0.5); let m = w.engine.meters(); assert.ok(m.low < 700); assert.ok(m.high < 30); assert.ok(m.echo > 0.6);
  w.engine.xy(0.95, 0); w.go(0.5); m = w.engine.meters(); assert.ok(m.high > 1200); assert.ok(m.low > 15000); assert.ok(m.echo < 0.05); w.engine.xy(null); w.go(1); m = w.engine.meters(); assert.ok(m.high < 30 && m.low > 18000);
});

test('«Cortes» trocea el sonido a ritmo y «Subida» lo va afinando hasta soltar', async () => {
  const w = await ready(); w.engine.start(120); w.engine.launch(0, loop('a', 1)); w.go(1); const n = w.ctx.sources.length; w.engine.press('cortes'); const gate = w.ctx.sources[n]; assert.equal(gate.loop, true); near(gate.buffer.duration, BAR, 1e-3); const y = gate.buffer.getChannelData(0); assert.equal(y.filter((v, i) => v < -0.5 && y[i - 1] >= -0.5).length, 16, 'dieciséis cortes por compás'); w.engine.release('cortes'); assert.notEqual(gate.stopped, undefined);
  w.engine.press('subida'); w.go(3.9); assert.ok(w.engine.meters().high > 700); w.engine.release('subida'); w.go(0.3); assert.ok(w.engine.meters().high < 30);
});

test('el volumen de cada fila y el general se mueven sin saltos', async () => {
  const w = await ready(); w.engine.setRow(3, 0.25); w.go(0.3); near(w.engine.rowGain(3), 0.25, 0.01); w.engine.volume = 0.5; w.go(0.3); assert.equal(w.engine.volume, 0.5);
});

test('si iOS dice que suena pero el reloj no avanza, se avisa y el siguiente toque lo abre de nuevo', async () => {
  const w = world(); const stuck = []; const engine = createEngine({ Context: w.Context, session: w.session, later: w.later, onStuck: () => stuck.push(1), rows: 6 }); await engine.unlock(); w.frozen = true; engine.start(120); engine.launch(0, loop('a', 1)); w.advance(1.5);
  assert.equal(stuck.length, 1); assert.equal(engine.instant, false); assert.equal(engine.position(), null); w.frozen = false; await engine.unlock(); assert.equal(w.contexts.length, 2); engine.start(120); w.advance(1.5); assert.equal(stuck.length, 1); assert.ok(engine.position());
});

test('al volver a la app con el audio dormido se avisa; si sigue sonando, no se toca', async () => {
  const w = await ready(); w.engine.start(120); w.go(1); w.engine.returned(); w.advance(0.5); assert.equal(w.stuck.length, 0); const real = Object.getOwnPropertyDescriptor(w.Context.prototype, 'currentTime'); const stop = w.ctx.currentTime; Object.defineProperty(w.ctx, 'currentTime', { get: () => stop }); w.engine.returned(); w.advance(0.5); assert.equal(w.stuck.length, 1); assert.ok(real);
});

test('la cuenta atrás puede seguir marcando el ritmo flojito mientras se graba sin música', async () => {
  const s = await ready(); s.engine.start(120, { countIn: true }); const c = s.ctx, before = c.sources.length; s.engine.count({ bars: 2 }); const clicks = c.sources.slice(before); assert.equal(clicks.length, 4 + 8); const at = clicks.map((x) => x.started.at); assert.ok(at.every((t, i) => !i || Math.abs(t - at[i - 1] - 0.5) < 1e-6)); assert.ok(Math.abs(at[4] - s.engine.timeOf(0)) < 1e-6);
  s.go(2.1); s.engine.halt(); assert.ok(clicks.slice(-6).every((x) => x.stopped !== undefined), 'al parar se callan los toques que quedaban');
});
