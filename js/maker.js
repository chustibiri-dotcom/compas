// Encargos a Venice. Encargar cuesta dinero, así que el recibo se guarda antes de esperar:
// si se cierra la app, al volver se recoge lo que ya está pagado.
const LOST = ['content', 'server', 'expired', 'forbidden', 'request']; // ya no va a llegar

export function createMaker({ ai, venice, library, importer, onDone, onProblem = () => {}, onChange = () => {}, newId = () => `ia-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` }) {
  const progress = new Map(); // encargos en marcha → avance de 0 a 1

  async function follow(job) {
    progress.set(job.id, 0); onChange();
    try {
      const sound = await venice.collect(job.venice, { onProgress: (p) => { progress.set(job.id, p); onChange(); } });
      let made;
      try {
        made = job.loop
          ? { loop: await importer.toLoop(sound, { ...job.loop, tuned: true, whole: job.kind === 'base' ? undefined : job.loop.bars }) } // una base puede traer su propio tempo: se mide
          : { sound: await importer.toSound(sound, job.sound) };
      } catch (error) { await library.dropJob(job.id); throw error; }
      await library.dropJob(job.id); venice.finish(job.venice);
      progress.delete(job.id); onDone({ ...made, target: job.target, job });
    } catch (error) {
      if (LOST.includes(error.kind)) await library.dropJob(job.id);
      progress.delete(job.id); onProblem(error, job);
    } finally { progress.delete(job.id); onChange(); }
  }

  return {
    /** Encarga (aquí se paga) y vuelve enseguida; el resultado llega por `onDone`. */
    async create(order, target) {
      const { job: receipt, loop, sound } = await ai.order(order);
      const job = await library.addJob({ id: newId(), venice: receipt, kind: order.kind, text: order.text, target, created: Date.now(), ...(loop && { loop }), ...(sound && { sound }) });
      follow(job); return job;
    },
    resume() { for (const job of library.jobs()) if (!progress.has(job.id)) follow(job); },
    pending: () => library.jobs(), progress: (id) => progress.get(id) ?? null,
  };
}
