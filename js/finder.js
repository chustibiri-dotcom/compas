// Busca en los bancos de sonidos. Cada banco es una sección que se carga por su cuenta.
import * as allBanks from './banks.js';
import { toEnglish } from './translate.js';

export const IDEAS = { loop: ['congas', 'batería de jazz', 'guitarra española', 'bajo eléctrico', 'piano triste', 'flauta', 'didgeridoo', 'coro'], sample: ['aplausos', 'claxon', 'trueno', 'risa malvada', 'cristal', 'perro', 'motor', 'gong'] };

export function createFinder({ getKey, banks = allBanks }) {
  let current;
  /** `loop`: se buscan frases musicales que se repiten. */
  function search(text, { loop = false } = {}) {
    current?.abort(); current = new AbortController();
    const { signal } = current, key = getKey(), english = toEnglish(text).text || text, words = loop && !/\bloop\b/i.test(english) ? `${english} loop` : english;
    const from = (bank, query, extra) => (page) => bank(query, { page, long: false, signal, ...extra });
    return { english, sections: [
      key ? { id: 'freesound', name: 'Freesound', auto: true, load: from(banks.searchFreesound, words, { key }) } : { id: 'openverse', name: 'Freesound', auto: false, load: from(banks.searchOpenverse, words) },
      { id: 'wikimedia', name: 'Wikimedia', auto: true, load: from(banks.searchCommons, english) },
    ] };
  }
  return { search, cancel: () => current?.abort() };
}
