import { num } from './calc';
import type { ProdusInventar } from './types';

export type Numaratoare = Record<string, string>;   // field id -> what she typed

/** The places (bar, freezer, opened pack...) with nothing written yet. Zero is a count, an empty field or a lone comma is not. */
export const goale = (p: ProdusInventar, v: Numaratoare | undefined): string[] =>
  p.campuri.filter(c => !/\d/.test(v?.[c.id] ?? '')).map(c => c.label);

/** Counted = every place filled in: "0 in the display" says nothing about the freezer. */
export const numarat = (p: ProdusInventar, v: Numaratoare | undefined): boolean => goale(p, v).length === 0;

/** "None left": zero in every place. */
export const nuAvem = (p: ProdusInventar): Numaratoare => Object.fromEntries(p.campuri.map(c => [c.id, '0']));

/** Total in the stock unit (pieces, kg, litres), with 3 decimals like the stock ledger. */
export const totalProdus = (p: ProdusInventar, v: Numaratoare | undefined): number =>
  Math.round(p.campuri.reduce((s, c) => s + num(v?.[c.id]) * c.factor, 0) * 1000) / 1000;

export function curata(v: string): string {
  const [intreg, ...rest] = v.replace(/[^\d,.]/g, '').replace(/\./g, ',').split(',');
  return rest.length ? `${intreg},${rest.join('')}` : intreg;
}

/** Monday of the week of a date (yyyy-mm-dd): an unfinished count never carries over to the next week. */
export function lunea(data: string): string {
  const d = new Date(data + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
