import { describe, expect, it } from 'vitest';
import { curata, goale, lunea, nuAvem, numarat, totalProdus } from './inventar';

const buc = { cod: '1', nume: 'Produs', um: 'buc', nota: '', campuri: [{ id: 'a', label: 'Bar', factor: 1 }, { id: 'b', label: 'Depozit', factor: 1 }] };
const tort = { ...buc, campuri: [{ id: 'a', label: 'Întregi', factor: 1 }, { id: 'b', label: 'Felii', factor: 1 / 12 }] };
const lapte = { ...buc, um: 'l', campuri: [{ id: 'a', label: 'Cutii', factor: 1 }, { id: 'b', label: 'ml', factor: 0.001 }] };

describe('weekly stock count', () => {
  it('adds the places where a product is kept', () => {
    expect(totalProdus(buc, { a: '12', b: '30' })).toBe(42);
  });
  it('turns slices and opened cartons into the stock unit', () => {
    expect(totalProdus(tort, { a: '1', b: '11' })).toBe(1.917);
    expect(totalProdus(lapte, { a: '40', b: '350' })).toBe(40.35);
  });
  it('tells "none left" apart from "not counted"', () => {
    expect(numarat(buc, undefined)).toBe(false);
    expect(numarat(buc, { a: '', b: '' })).toBe(false);
    expect(numarat(buc, { a: ',', b: '1' })).toBe(false);
    expect(numarat(buc, { a: '0', b: '0' })).toBe(true);
  });
  it('is not counted while one of the places is still empty', () => {
    expect(numarat(buc, { b: '0' })).toBe(false);
    expect(numarat(buc, { a: '5', b: '' })).toBe(false);
    expect(goale(buc, { b: '0' })).toEqual(['Bar']);
    expect(goale(buc, { a: '5', b: '2' })).toEqual([]);
  });
  it('"none left" fills every place with zero', () => {
    expect(nuAvem(lapte)).toEqual({ a: '0', b: '0' });
    expect(numarat(lapte, nuAvem(lapte))).toBe(true);
  });
  it('keeps only digits and one decimal comma', () => {
    expect(curata('12a')).toBe('12');
    expect(curata('-3')).toBe('3');
    expect(curata('1,5.2')).toBe('1,52');
  });
  it('finds the Monday of the week, Sunday included', () => {
    expect(lunea('2026-12-21')).toBe('2026-12-21');
    expect(lunea('2026-12-27')).toBe('2026-12-21');
    expect(lunea('2027-01-01')).toBe('2026-12-28');
  });
});
