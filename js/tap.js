// Escucha un punto del audio y manda lo que oye, muestra a muestra y con la hora exacta. Corre en el hilo de sonido.
const SIZE = 4096;
class Tap extends AudioWorkletProcessor {
  constructor({ processorOptions: { channels } }) { super(); this.channels = channels; this.on = true; this.fresh(); this.port.onmessage = () => { this.flush(); this.on = false; this.port.postMessage({ end: true }); }; }
  fresh() { this.data = Array.from({ length: this.channels }, () => new Float32Array(SIZE)); this.at = 0; }
  flush() { if (!this.at) return; const data = this.at === SIZE ? this.data : this.data.map((x) => x.slice(0, this.at)); this.port.postMessage({ frame: this.frame, data }, data.map((x) => x.buffer)); this.fresh(); }
  process([input]) {
    if (!this.at) this.frame = currentFrame;
    const size = input[0]?.length ?? 128;
    for (let c = 0; c < this.channels; c++) { const x = input[c] ?? input[0]; if (x) this.data[c].set(x, this.at); }
    this.at += size; if (this.at >= SIZE) this.flush();
    return this.on;
  }
}
registerProcessor('tap', Tap);
