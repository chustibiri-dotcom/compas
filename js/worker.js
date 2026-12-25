// El cocinero, en su propio hilo: así preparar un loop no para la pantalla ni el sonido.
import { createDesk } from './kitchen.js';

let desk;
self.onmessage = async ({ data }) => {
  switch (data.type) {
    case 'open': desk = createDesk(data); self.postMessage({ ready: true }); break;
    case 'part': desk.setPart(data.name, data.data); break;
    case 'audio': desk.setAudio(data.id, data); break;
    case 'sample': desk.setSample(data.id, data); break;
    case 'forget': desk.forget(data.id); break;
    case 'cook': try { const { channels, bars, sr } = await desk.cook(data.loop, data.song); self.postMessage({ job: data.job, channels, bars, sr }, channels.map((x) => x.buffer)); } catch (error) { self.postMessage({ job: data.job, error: error.message || 'No se ha podido preparar el loop.' }); }
  }
};
