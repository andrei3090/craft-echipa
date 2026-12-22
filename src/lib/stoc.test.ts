import { describe, expect, it } from 'vitest';
import { cauta, liniiGata, liniiText } from './stoc';

const p = (cod: string, nume: string, nota = '') => ({ cod, nume, nota, um: 'buc', campuri: [] });
const lista = [p('00000136', 'Croissant cu cremă de alune'), p('00001069', 'Croissant cu unt și fistic'), p('00001499', 'Gogoașă SIMPLĂ', 'fără glazură')];

describe('stock forms', () => {
  it('finds products without accents, by any word or code', () => {
    expect(cauta(lista, 'croissant').length).toBe(2);
    expect(cauta(lista, 'crema alune').map(x => x.cod)).toEqual(['00000136']);
    expect(cauta(lista, 'gogoasa glazura').map(x => x.cod)).toEqual(['00001499']);
    expect(cauta(lista, '1069').length).toBe(1);
    expect(cauta(lista, '  ')).toEqual([]);
  });
  it('needs a quantity on every line', () => {
    const l = { cod: '00000136', nume: 'Croissant', um: 'buc', q: '2' };
    expect(liniiGata([])).toBe(false);
    expect(liniiGata([l, { ...l, q: '' }])).toBe(false);
    expect(liniiGata([l, { ...l, q: '0' }])).toBe(false);
    expect(liniiGata([l, { ...l, q: '0,5' }])).toBe(true);
  });
  it('writes the lines as readable text', () => {
    expect(liniiText([{ cod: '00000136', nume: 'Croissant', um: 'buc', q: '2' }, { cod: '', nume: 'Zahăr', um: 'buc', q: '1' }]))
      .toBe('Croissant: 2 buc (cod 136); Zahăr: 1 buc');
  });
});
