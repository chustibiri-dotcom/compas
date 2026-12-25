// Pasa audio a MP3 (192 kbps) con LAME.
import { Mp3Encoder } from '../vendor/lamejs.js';

const BLOCK = 1152;
export function createMp3(sr, channels = 2) {
  const encoder = new Mp3Encoder(channels, sr, 192), out = []; let left = new Int16Array(0), right = left;
  const whole = (x) => (x instanceof Int16Array ? x : Int16Array.from(x, (v) => Math.max(-1, Math.min(1, v)) * 32767));
  const join = (a, b) => { const c = new Int16Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
  function push(l, r) { const size = l.length - l.length % BLOCK; for (let i = 0; i < size; i += BLOCK) { const part = encoder.encodeBuffer(l.subarray(i, i + BLOCK), r.subarray(i, i + BLOCK)); if (part.length) out.push(new Uint8Array(part)); } return size; }
  return {
    add([l, r = l]) { left = join(left, whole(l)); right = join(right, whole(r)); const used = push(left, right); left = left.slice(used); right = right.slice(used); },
    finish() {
      if (left.length) { const part = encoder.encodeBuffer(left, right); if (part.length) out.push(new Uint8Array(part)); }
      out.push(new Uint8Array(encoder.flush())); const bytes = new Uint8Array(out.reduce((s, x) => s + x.length, 0)); let at = 0; for (const x of out) { bytes.set(x, at); at += x.length; } return bytes.buffer;
    },
  };
}
/** Todo de una vez, dejando respirar a la página. */
export async function encodeMp3(blocks, sr) { const mp3 = createMp3(sr); for (const [i, block] of blocks.entries()) { mp3.add(block); if (i % 12 === 11) await new Promise((r) => setTimeout(r, 0)); } return mp3.finish(); }
