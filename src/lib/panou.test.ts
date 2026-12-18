import { describe, expect, it } from 'vitest';
import { comparaSaptamani, deComandat, zileContinue } from './panou';
import type { RaportZi } from './types';

const z = (data: string, total: number, deCom: string[][] = []): RaportZi => ({ data, total, numerar: 0, card: 0, bonuri: 10, copii: 0, difCard: 0, difNumerar: 0, pierderi: [], deComandat: deCom, pdf: '' });

describe('owner dashboard', () => {
  it('compares averages per reported day and leaves today out', () => {
    const r = [z('2026-12-06', 100), z('2026-12-07', 100), z('2026-12-14', 150), z('2026-12-19', 9999)];
    const c = comparaSaptamani(r, '2026-12-19');
    expect(c.acum).toMatchObject({ zile: 1, medie: 150, bon: 15 });
    expect(c.inainte).toMatchObject({ zile: 2, medie: 100 });
    expect(c.procent).toBe(50);
  });
  it('has no percentage when there is nothing to compare with', () => {
    expect(comparaSaptamani([z('2026-12-18', 100)], '2026-12-19').procent).toBeNull();
  });
  it('keeps days without a report as gaps, not zeros', () => {
    expect(zileContinue([z('2026-12-17', 5)], '2026-12-19', 3).map(x => [x.data, x.r?.total ?? null])).toEqual([['2026-12-17', 5], ['2026-12-18', null], ['2026-12-19', null]]);
  });
  it('lists each product to order once, with the newest note', () => {
    const l = deComandat([z('2026-12-01', 1, [['Vechi', '']]), z('2026-12-16', 1, [['Lapte', '4 din 12']]), z('2026-12-18', 1, [['lapte ', '1 din 12'], ['', '']])], '2026-12-19');
    expect(l).toEqual([{ produs: 'lapte', nota: '1 din 12', data: '2026-12-18', ori: 2 }]);
  });
});
