import { describe, expect, it } from 'vitest';
import { comparaSaptamani, deComandat, diferenteSaga, produseVandute, seTermina, vanzariPeZi, zileContinue, inchideriDeVerificat } from './panou';
import type { RaportZi, Saga } from './types';

const z = (data: string, total: number, deCom: string[][] = []): RaportZi => ({ data, total, numerar: 0, card: 0, bonuri: 10, copii: 0, difCard: 0, difNumerar: 0, difZ: 0, explicatie: '', pierderi: [], deComandat: deCom, pdf: '' });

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

describe('sales per product', () => {
  const s: Saga = {
    generat: '2026-12-19',
    zile: [{ d: '2026-12-01', bonuri: 1, total: 99, p: [[1, 99, 99]] }, { d: '2026-12-14', bonuri: 2, total: 40, p: [[1, 2, 20], [2, 2, 20]] }, { d: '2026-12-15', bonuri: 2, total: 30, p: [[1, 2, 20], [9, 1, 10]] }],
    art: { 1: ['Latte', 'BUC', null], 2: ['Suc', 'BUC', 50], 3: ['Lapte', 'BUC', 5], 4: ['Cafea', 'KG', 0.1], 9: ['Atelier', 'BUC', null] },
    ret: { 1: [[3, 0.5], [4, 0.02]] },
  };
  it('counts back from the last day SAGA has', () => {
    const v = produseVandute(s, 7);
    expect(v.produse.map(x => [x.nume, x.buc, x.lei])).toEqual([['Latte', 4, 40], ['Suc', 2, 20], ['Atelier', 1, 10]]);
    expect(produseVandute(s, 0).produse[0].buc).toBe(103);
  });
  it('turns sales into ingredients and adds the days not reported yet', () => {
    // 1 milk and 0.04 kg coffee a day; 16, 17 and 18 Dec are missing, so 3 days are already used
    expect(seTermina(s, '2026-12-19')).toEqual([
      { cod: 4, nume: 'Cafea', um: 'kg', stoc: 0.1, zile: 0, cumpara: 0.4 },
      { cod: 3, nume: 'Lapte', um: 'buc', stoc: 5, zile: 2, cumpara: 5 },
    ]);
  });
  it('finds days missing from SAGA or with another total, not today', () => {
    expect(diferenteSaga(s, [z('2026-11-20', 5), z('2026-12-14', 40), z('2026-12-15', 35), z('2026-12-16', 70), z('2026-12-19', 9)], '2026-12-19')).toEqual({
      inUrma: 3, lipsa: [{ data: '2026-12-16', total: 70 }], altTotal: [{ data: '2026-12-15', raport: 35, saga: 30 }],
    });
  });
  it('takes the day total from SAGA and keeps the report beside it', () => {
    const v = vanzariPeZi(s, [z('2026-12-14', 0), z('2026-12-15', 35), z('2026-12-16', 70)]);
    expect(v.map(x => [x.data, x.total, x.saga, x.raport?.total ?? null])).toEqual([
      ['2026-12-01', 99, 99, null], ['2026-12-14', 40, 40, 0], ['2026-12-15', 30, 30, 35], ['2026-12-16', 70, null, 70],
    ]);
    expect(vanzariPeZi(null, [z('2026-12-16', 70)])).toHaveLength(1);
  });
  it('does not count a report without an amount as a day with sales', () => {
    expect(comparaSaptamani([z('2026-12-17', 0), z('2026-12-18', 100)], '2026-12-19').acum).toMatchObject({ zile: 1, medie: 100 });
  });
});

describe('closings to check', () => {
  const rap = (data: string, o = {}) => ({ data, total: 100, numerar: 50, card: 50, bonuri: 5, copii: 0, difCard: 0, difNumerar: 0, difZ: 0, explicatie: '', pierderi: [], deComandat: [], pdf: '', ...o });
  const saga = { generat: '', art: {}, ret: {}, zile: [{ d: '2026-12-17', bonuri: 3, total: 183, p: [] }] };
  it('finds missing, empty and unbalanced reports, newest first', () => {
    const r = [rap('2026-12-14'), rap('2026-12-15', { total: 0 }), rap('2026-12-16', { difNumerar: -12, explicatie: 'rest greșit' })];
    expect(inchideriDeVerificat(saga, ['2026-12-18', '2026-12-19'], r, '2026-12-19', '20:00').map(x => [x.data, x.fel]))
      .toEqual([['2026-12-18', 'lipsă'], ['2026-12-17', 'lipsă'], ['2026-12-16', 'diferență'], ['2026-12-15', 'fără sume']]);
  });
  it('asks for today only after the deadline, and ignores closed days', () => {
    expect(inchideriDeVerificat(null, ['2026-12-19'], [], '2026-12-19', '21:14')).toEqual([]);
    expect(inchideriDeVerificat(null, ['2026-12-19'], [], '2026-12-19', '21:15')).toHaveLength(1);
  });
});
