// Los samples de los pads: los que trae la app y los propios (grabados, buscados, creados o traídos de un archivo).
import { ICONS } from './icons.js';

export const GROUPS = [['cambios', 'Cambios'], ['voces', 'Voces'], ['efectos', 'Efectos'], ['vinilo', 'Vinilo'], ['campanas', 'Campanas'], ['notas', 'Acordes'], ['ambiente', 'Ambiente']];
export const COLORS = ['r', 'n', 'a', 'v', 'z', 'p', 'l'];
const known = new Set(ICONS.map((i) => i.id));

const text = (value, fallback, max = 60) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback);
const number = (value, min, max, fallback) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback);
const page = (value) => (typeof value === 'string' && /^https:\/\//.test(value) ? value : null);

const LICENSES = { CC0: 'https://creativecommons.org/publicdomain/zero/1.0/', 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'Apache 2.0': 'https://www.apache.org/licenses/LICENSE-2.0', MIT: 'https://opensource.org/license/mit' };
/** El crédito de un sample de la casa: en el índice va corto, ['Título · Autor', licencia, enlace]. */
export function houseCredit(short) {
  if (!short) return undefined;
  const [who, label, url] = short, parts = who.split(' · ');
  return { title: parts.length > 1 ? parts[0] : '', author: parts.at(-1), bank: '', page: page(url), license: { label, url: LICENSES[label] ?? null } };
}

/** Con qué se pidió a la IA, para poder pedir otra versión. Lo que no se entienda se quita. */
function cleanMade(raw) {
  if (!['sample', 'frase'].includes(raw?.kind) || !text(raw.text, '')) return undefined;
  const words = Object.fromEntries(['language', 'how', 'accent', 'voice'].filter((key) => typeof raw[key] === 'string').map((key) => [key, raw[key].slice(0, 160)]));
  return { kind: raw.kind, text: text(raw.text, '', 400), ...words, ...(Number.isFinite(raw.seconds) && { seconds: raw.seconds }) };
}

/** Deja un sample propio con datos de fiar, venga de donde venga. */
export function cleanSound(raw) {
  const sound = {
    id: text(raw?.id, `mio-${Math.random().toString(36).slice(2)}`), name: text(raw?.name, 'Mi sample', 24), icon: known.has(raw?.icon) ? raw.icon : 'musical-note', color: COLORS.includes(raw?.color) ? raw.color : 'z',
    group: 'mios', audio: text(raw?.audio, ''), seconds: number(raw?.seconds, 0, 600, 1), from: number(raw?.from, 0, 600, 0), gain: number(raw?.gain, 0, 16, 1), loop: raw?.loop === true, source: text(raw?.source, 'archivo', 12), created: number(raw?.created, 0, 1e14, 0),
  };
  if (raw?.credit) sound.credit = { title: text(raw.credit.title, ''), author: text(raw.credit.author, ''), bank: text(raw.credit.bank, ''), page: page(raw.credit.page), license: { label: text(raw.credit.license?.label, ''), url: page(raw.credit.license?.url) } };
  const made = cleanMade(raw?.made); if (made) sound.made = made;
  return sound;
}
