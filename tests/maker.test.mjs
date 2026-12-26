import test from 'node:test';
import assert from 'node:assert/strict';
import { createMaker } from '../js/maker.js';
import { newSong } from '../js/songs.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
function shop({ jobs = [], fail, song = newSong('funk') } = {}) {
  const log = [], waits = [], asked = [], songs = new Map([[song.id, song]]); let count = 0;
  const library = { jobs: () => jobs, addJob: async (j) => { jobs = [...jobs, j]; log.push(`recibo ${j.id}`); return j; }, dropJob: async (id) => { jobs = jobs.filter((j) => j.id !== id); log.push(`fin ${id}`); }, songs: () => [...songs.values()] };
  const ai = { order: async ({ kind }) => { log.push(`encargo ${kind}`); return kind === 'loop' ? { job: { model: 'm', queue_id: `q${++count}` }, loop: { kind: 'audio', row: 'melodia', name: 'Flauta', bars: 4, from: 0, seconds: 11, root: 0, source: 'ia' } } : { job: { model: 'm', queue_id: `q${++count}` }, sound: { name: 'Láser', icon: 'robot', source: 'ia' } }; } };
  const venice = { collect: (job, { onProgress }) => new Promise((resolve, reject) => waits.push({ job, onProgress, arrive: () => resolve({ bytes: new ArrayBuffer(4), mime: 'audio/mpeg' }), fail: (kind) => reject(Object.assign(new Error('mal'), { kind })) })), finish: async (job) => { log.push(`borra ${job.queue_id}`); } };
  const importer = { toLoop: async (sound, options) => { if (fail) throw new Error('roto'); asked.push(options); return { kind: 'audio', audio: 'a1', row: options.row, name: options.name, bars: options.whole ?? 20, root: 0, source: options.source }; }, toSound: async (sound, options) => ({ id: 'mio-1', ...options }) };
  const done = [], problems = [], maker = createMaker({ ai, venice, library, importer, newId: () => `j${count + 1}`, onDone: (r) => done.push(r), onProblem: (e, job) => problems.push(e.kind ?? e.message), onChange: () => {} });
  return { maker, log, waits, done, problems, asked, song, get jobs() { return jobs; } };
}

test('el recibo se guarda antes de esperar, y al llegar el loop se entrega para su sitio', async () => {
  const s = shop(), job = await s.maker.create({ kind: 'loop', text: 'flauta', song: s.song }, { song: s.song.id, row: 4, column: 5 }); assert.deepEqual(s.log, ['encargo loop', `recibo ${job.id}`]); assert.equal(s.maker.pending().length, 1);
  s.waits[0].onProgress(0.4); assert.equal(s.maker.progress(job.id), 0.4); s.waits[0].arrive(); await tick(); await tick(); assert.equal(s.done.length, 1); const [{ loop, target }] = s.done; assert.equal(loop.name, 'Flauta'); assert.equal(loop.bars, 4); assert.deepEqual(target, { song: s.song.id, row: 4, column: 5 }); assert.deepEqual(s.log.slice(2), [`fin ${job.id}`, 'borra q1']); assert.equal(s.maker.pending().length, 0);
});

test('lo que Venice no entrega cortado justo se mide al llegar: los loops de algunos modelos y todas las bases', async () => {
  const cut = { row: 'melodia', name: 'Piano', bars: 4, from: 0, seconds: 16, root: 7, asked: { bpm: 90, bars: 4 } }, jobs = [['loop', { ...cut, asked: undefined }], ['loop', cut], ['base', { ...cut, asked: { bpm: 90 } }], ['base', { ...cut, asked: undefined }]].map(([kind, loop], i) => ({ id: `v${i}`, venice: { model: 'm', queue_id: `q${i}` }, kind, loop, target: {} }));
  const s = shop({ jobs }); s.maker.resume(); await tick(); s.waits.forEach((w) => w.arrive()); await tick(); await tick(); assert.deepEqual(s.asked.map((o) => [o.whole, o.asked, o.root]), [[4, undefined, 7], [undefined, { bpm: 90, bars: 4 }, 7], [undefined, { bpm: 90 }, 7], [undefined, undefined, 7]]);
});

test('un sample llega como sample', async () => { const s = shop(); await s.maker.create({ kind: 'sample', text: 'láser', song: s.song }, { slot: 3 }); s.waits[0].arrive(); await tick(); await tick(); assert.equal(s.done[0].sound.name, 'Láser'); assert.equal(s.done[0].target.slot, 3); });

test('al volver a abrir la app se recoge lo que quedó a medias, sin pagarlo otra vez', async () => {
  const s = shop({ jobs: [{ id: 'viejo', venice: { model: 'm', queue_id: 'q9' }, kind: 'loop', loop: { row: 'bajo', name: 'Bajo', bars: 4, from: 0, seconds: 11 }, target: { song: 'x' } }] }); s.maker.resume(); s.maker.resume(); await tick(); assert.equal(s.waits.length, 1); s.waits[0].arrive(); await tick(); await tick(); assert.equal(s.done[0].loop.name, 'Bajo'); assert.ok(!s.log.some((l) => l.startsWith('encargo')));
});

test('si Venice dice que no llegará, se olvida; si solo falla la red, se guarda para luego', async () => {
  for (const [kind, left] of [['content', 0], ['expired', 0], ['slow', 1], ['network', 1]]) { const s = shop(); await s.maker.create({ kind: 'loop', text: 'x', song: s.song }, {}); s.waits[0].fail(kind); await tick(); await tick(); assert.equal(s.jobs.length, left, kind); assert.deepEqual(s.problems, [kind]); }
});

test('si el audio llega estropeado se avisa y no se queda atascado', async () => { const s = shop({ fail: true }); await s.maker.create({ kind: 'loop', text: 'x', song: s.song }, {}); s.waits[0].arrive(); await tick(); await tick(); assert.equal(s.jobs.length, 0); assert.deepEqual(s.problems, ['roto']); });
