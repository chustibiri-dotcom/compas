import { createMp3 } from './mp3.js';

let mp3;
self.onmessage = ({ data }) => {
  if (data.sr) { mp3 = createMp3(data.sr); self.postMessage({ ready: true }); } else if (data.end) { const bytes = mp3.finish(); self.postMessage({ bytes }, [bytes]); } else mp3.add(data.data);
};
