import type { Continut, ProdusInventar } from './types';

/** One product line of a stock form. `cod` is empty for a product that is not on the stock list. */
export type Linie = { cod: string; nume: string; um: string; q: string };

const simplu = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Products whose name, note or code contains every word typed; accents do not matter. */
export function cauta(produse: ProdusInventar[], text: string, max = 8): ProdusInventar[] {
  const cuv = simplu(text).split(/\s+/).filter(Boolean);
  if (!cuv.length) return [];
  return produse.filter(p => { const t = simplu(`${p.nume} ${p.nota} ${p.cod}`); return cuv.every(w => t.includes(w)); }).slice(0, max);
}

export const produseStoc = (c: Continut) => c.inventar?.grupe.flatMap(g => g.produse) ?? [];

export const cantitate = (q: string) => Number(q.replace(',', '.')) || 0;

/** Everything needs a quantity above zero before it can be saved. */
export const liniiGata = (l: Linie[]) => l.length > 0 && l.every(x => cantitate(x.q) > 0);

/** Readable text for the PDF and the e-mail, one product per row. */
export const liniiText = (l: Linie[]) => l.map(x => `${x.nume}: ${x.q} ${x.um}${x.cod ? ` (cod ${x.cod.replace(/^0+/, '')})` : ''}`).join('; ');
