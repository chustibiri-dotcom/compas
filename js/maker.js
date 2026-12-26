// Encargos a Venice. Encargar cuesta dinero, así que el recibo se guarda antes de esperar:
// si se cierra la app, al volver se recoge lo que ya está pagado. Las frases que se dicen al momento no dejan recibo: llegan en segundos o se piden otra vez.
const LOST = ['content', 'server', 'expired', 'forbidden', 'request']; // ya no va a llegar

export function createMaker({ ai, venice, library, importer, onDone, onProblem = () => {}, onChange = () => {}, newId = () => `ia-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` }) {
  const progress = new Map(); // encargos en marcha → avance de 0 a 1

  /** `take(lo que llega)` y `fail(error)`: quien lo encargó, si aún está delante y se hace cargo (contestando que sí). */
  async function follow(job, { take = () => false, fail = () => false } = {}, speech) {
    progress.set(job.id, 0); onChange();
    try {
      const sound = speech ? await venice.speak(speech) : await venice.collect(job.venice, { onProgress: (p) => { progress.set(job.id, p); onChange(); } });
      let made;
      try {
        made = !job.loop ? { sound: await importer.toSound(sound, job.sound) } : job.loop.kind === 'voice' ? { loop: await importer.toVoice(sound, job.loop) }
          : { loop: await importer.toLoop(sound, { ...job.loop, whole: job.kind === 'base' || job.loop.asked ? undefined : job.loop.bars }) }; // lo que no llega cortado justo se mide
      } catch (error) { await library.dropJob(job.id); throw error; }
      await library.dropJob(job.id); if (!speech) venice.finish(job.venice);
      progress.delete(job.id); if (!take({ ...made, job })) onDone({ ...made, target: job.target, job });
    } catch (error) {
      if (speech || LOST.includes(error.kind)) await library.dropJob(job.id);
      progress.delete(job.id); if (!fail(error, job)) onProblem(error, job);
    } finally { progress.delete(job.id); onChange(); }
  }

  return {
    /** Encarga (aquí se paga) y vuelve enseguida; el resultado llega por `onDone`. */
    async create(order, target, handlers) {
      const { job: receipt, speech, said, loop, sound } = await ai.order(order);
      const job = await library.addJob({ id: newId(), ...(receipt && { venice: receipt }), kind: order.kind, text: order.text, ...(said && { said }), target, created: Date.now(), ...(loop && { loop }), ...(sound && { sound }) });
      follow(job, handlers, speech); return job;
    },
    resume() { for (const job of library.jobs()) if (!progress.has(job.id)) follow(job); },
    pending: () => library.jobs(), progress: (id) => progress.get(id) ?? null,
  };
}
