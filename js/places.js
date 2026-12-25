// Dónde cae lo nuevo: el hueco de un loop, el pad de un sample y el sitio apartado para lo que se está creando.
import { ROWS, LOOPS } from './loops/index.js';

/**
 * Casilla para un loop nuevo: el primer hueco de su fila. Si está llena, la última que no esté sonando,
 * y antes una de la casa (se recupera cuando se quiera) que una propia.
 * @returns {{ column: number, replaces: string|null }}
 */
export function spareCell(song, row, { taken = [], playing = null } = {}) {
  const cells = song.grid[row], free = cells.findIndex((id, c) => id === null && !taken.includes(c)); if (free >= 0) return { column: free, replaces: null };
  const last = (good) => cells.findLastIndex((id, c) => !taken.includes(c) && id !== playing && good(id)), house = last((id) => id in LOOPS), column = house >= 0 ? house : last(() => true), at = column >= 0 ? column : cells.length - 1;
  return { column: at, replaces: cells[at] };
}

/** Pad para un sample nuevo: el último de la primera página que tenga uno de la casa; si no queda, de la segunda. */
export function spareSlot(pads, isOwn, taken = []) {
  for (const [from, to] of [[0, 8], [8, 16]]) for (let i = to - 1; i >= from; i--) if (!isOwn(pads[i]) && !taken.includes(i)) return i;
  return 7;
}

/** Aparta en la rejilla y en los pads un sitio para cada encargo de este tema. Primero, los que eligieron casilla. */
export function reserve(jobs, song) {
  const cells = new Map(), slots = new Map(), columns = new Map(), mine = jobs.filter((j) => j.target?.song === song.id), key = (row, column) => `${row},${column}`;
  const take = (job, row, column) => { cells.set(key(row, column), job); columns.set(job.id, column); }, taken = (row) => [...cells.keys()].map((k) => k.split(',').map(Number)).filter(([r]) => r === row).map(([, c]) => c).sort((a, b) => a - b);
  const loops = mine.filter((j) => j.loop), chosen = (job) => { const { column } = job.target, row = ROWS.indexOf(job.loop.row); return Number.isInteger(column) && song.grid[row][column] === null && !cells.has(key(row, column)); };
  const rest = loops.filter((job) => { if (!chosen(job)) return true; take(job, ROWS.indexOf(job.loop.row), job.target.column); return false; });
  for (const job of rest) { const row = ROWS.indexOf(job.loop.row), { column, replaces } = spareCell(song, row, { taken: taken(row) }); if (replaces === null && song.grid[row][column] === null) take(job, row, column); }
  for (const job of mine) if (job.sound) slots.set(job.target.slot, job);
  return { cell: (row, column) => cells.get(key(row, column)) ?? null, slot: (i) => slots.get(i) ?? null, columnOf: (id) => columns.get(id) ?? null, taken, slots: [...slots.keys()] };
}
