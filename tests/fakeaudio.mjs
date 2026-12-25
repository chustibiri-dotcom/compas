// Un AudioContext de mentira: apunta lo que se le pide y deja mover el reloj a mano (o congelarlo, como hace iOS).
export function param(first = 1) {
  const events = [];
  const p = {
    events, get value() { return p.at(p.now()); }, set value(v) { events.push({ t: p.now(), v, kind: 'set' }); }, now: () => 0,
    setValueAtTime(v, t) { events.push({ t, v, kind: 'set' }); return p; }, linearRampToValueAtTime(v, t) { events.push({ t, v, kind: 'line' }); return p; },
    exponentialRampToValueAtTime(v, t) { if (!(v > 0)) throw new RangeError('exponencial a cero'); events.push({ t, v, kind: 'exp' }); return p; }, setTargetAtTime(v, t, c) { events.push({ t, v, c, kind: 'target' }); return p; },
    cancelScheduledValues(t) { for (let i = events.length - 1; i >= 0; i--) if (events[i].t >= t) events.splice(i, 1); return p; },
    /** Valor en un momento dado. */
    at(t) {
      let value = first, from = -Infinity;
      const sorted = events.map((e, i) => ({ ...e, i })).sort((a, b) => a.t - b.t || a.i - b.i);
      for (const e of sorted) {
        if (e.kind === 'set') { if (e.t > t) break; value = e.v; from = e.t; } else if (e.kind === 'target') { if (e.t > t) break; value = t - e.t > e.c * 5 ? e.v : value + (e.v - value) * (1 - Math.exp(-(t - e.t) / e.c)); from = e.t; } else {
          if (e.t <= t) { value = e.v; from = e.t; continue; }
          const start = Math.max(from, 0), f = (t - start) / (e.t - start); return f <= 0 ? value : e.kind === 'line' ? value + (e.v - value) * f : value * (e.v / value) ** f;
        }
      }
      return value;
    },
  };
  return p;
}

export function buffer(seconds, sampleRate = 48000, channels = 2) {
  const data = Array.from({ length: channels }, () => new Float32Array(Math.round(seconds * sampleRate)).fill(0.1));
  return { duration: data[0].length / sampleRate, sampleRate, numberOfChannels: channels, length: data[0].length, getChannelData: (c) => data[c], copyToChannel(x, c, from = 0) { data[c].set(x, from); } };
}

export function world({ rate = 48000 } = {}) {
  const w = { contexts: [], frozen: false, startState: 'running', timers: [], stuck: [], now: 0, session: { type: 'auto' } };
  w.Context = class {
    constructor(options) { this.options = options; this.state = w.startState; this.t0 = w.now; this.sampleRate = options?.sampleRate ?? rate; this.sources = []; this.nodes = []; this.destination = this.node('destination'); w.contexts.push(this); }
    get currentTime() { return w.frozen ? 0 : w.now - this.t0; }
    param(v) { const p = param(v); p.now = () => this.currentTime; return p; }
    node(type, extra) { const n = { type, to: [], connect(x) { n.to.push(x); return x; }, disconnect(x) { n.to = x ? n.to.filter((y) => y !== x) : []; }, ...extra }; this.nodes.push(n); return n; }
    createGain() { return this.node('gain', { gain: this.param(1) }); }
    createDelay() { return this.node('delay', { delayTime: this.param(0) }); }
    createBiquadFilter() { return this.node('biquad', { frequency: this.param(350), Q: this.param(1), gain: this.param(0) }); }
    createConvolver() { return this.node('convolver'); }
    createWaveShaper() { return this.node('shaper'); }
    createDynamicsCompressor() { return this.node('compressor', { threshold: this.param(0), knee: this.param(0), ratio: this.param(1), attack: this.param(0), release: this.param(0) }); }
    createAnalyser() { return this.node('analyser', { fftSize: 2048, getFloatTimeDomainData(a) { a.fill(0.5); } }); }
    createBuffer(channels, length, sampleRate) { return buffer(length / sampleRate, sampleRate, channels); }
    createBufferSource() {
      const s = this.node('source', { playbackRate: this.param(1), loop: false, loopStart: 0, loopEnd: 0, start(at = 0, offset = 0, length) { s.started = { at, offset, length }; }, stop(at) { s.stopped = at ?? w.now; } });
      this.sources.push(s); return s;
    }
    resume() { this.state = 'running'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  };
  w.later = (fn, ms) => { const t = { fn, at: w.now + ms / 1000 }; w.timers.push(t); return t; };
  w.advance = (seconds) => { const end = w.now + seconds; for (;;) { const next = w.timers.filter((t) => t.at <= end + 1e-9).sort((a, b) => a.at - b.at)[0]; if (!next) break; w.timers.splice(w.timers.indexOf(next), 1); w.now = Math.max(w.now, next.at); next.fn(); } w.now = end; };
  return w;
}

/** Camino de un nodo hasta otro. */
export function reaches(from, to, seen = new Set()) { if (from === to) return true; if (seen.has(from)) return false; seen.add(from); return (from.to ?? []).some((n) => reaches(n, to, seen)); }
