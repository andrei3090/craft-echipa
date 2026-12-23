import { describe, expect, it } from 'vitest';
import { calculeaza, greseliRaport, inAfaraLimitei, num, temperaturaValida, textLimita, totalBancnote, greseliSaga, problemeCuSaga } from './calc';

describe('closing report', () => {
  it('balances when cash and card match', () => {
    const r = calculeaza({ z_total: '1250', z_numerar: '450', z_card: '800', pos_total: '800', fond_start: '500', plati: '35', numerar: '915', fond_ramas: '500' });
    expect(r).toEqual({ dif_card: 0, dif_numerar: 0, plic: 415, dif_z: 0 });
  });
  it('shows the difference when cash is short', () => {
    const r = calculeaza({ z_numerar: '450', fond_start: '500', plati: '0', numerar: '940' });
    expect(r.dif_numerar).toBe(-10);
  });
  it('accepts comma decimals and blanks', () => {
    expect(num('12,5')).toBe(12.5);
    expect(num('')).toBe(0);
    expect(calculeaza({ pos_total: '100,10', z_card: '100,1' }).dif_card).toBe(0);
  });
  it('shows when cash + card is not the Z total', () => {
    expect(calculeaza({ z_total: '500', z_numerar: '200', z_card: '290' }).dif_z).toBe(10);
  });
  const bun = { z_nr: '12', z_total: '1250,50', z_numerar: '450', z_card: '800.5', pos_total: '800,5', fond_start: '500', numerar: '950', fond_ramas: '500' };
  it('accepts a complete report, with payments left empty', () => {
    expect(greseliRaport(bun)).toEqual({});
    expect(greseliRaport({ ...bun, z_numerar: '0' })).toEqual({});
  });
  it('refuses dots, blanks and thousand separators instead of amounts', () => {
    expect(Object.keys(greseliRaport({ ...bun, z_total: '.', numerar: ' ', z_card: '1.250', plati: ',' })).sort()).toEqual(['numerar', 'plati', 'z_card', 'z_total']);
  });
  it('counts banknotes and coins', () => {
    expect(totalBancnote({ '200': '2', '50': '3', '1': '7', monede: '4,30' })).toBe(561.3);
  });
});

describe('temperatures', () => {
  it('flags values outside the DSP limits', () => {
    expect(inAfaraLimitei('5', 0, 4)).toBe(true);
    expect(inAfaraLimitei('3,5', 0, 4)).toBe(false);
    expect(inAfaraLimitei('-15', null, -18)).toBe(true);
    expect(inAfaraLimitei('-20', null, -18)).toBe(false);
    expect(inAfaraLimitei('', 0, 4)).toBe(false);
  });
  it('does not take a lone dot or minus for 0 degrees', () => {
    expect(['3', '-18', '3,5', '-18.5'].every(temperaturaValida)).toBe(true);
    expect(['', '.', '-', ',', '-.', '3-', '1.2.3'].some(temperaturaValida)).toBe(false);
  });
  it('writes limits the way the register does', () => {
    expect(textLimita(2, 8)).toBe('+2 … +8 °C');
    expect(textLimita(0, 4)).toBe('0 … +4 °C');
    expect(textLimita(null, -18)).toBe('-18 °C sau mai rece');
  });
});

describe('sales sent to SAGA', () => {
  it('needs an answer, and a reason when the sales were not sent', () => {
    expect(greseliSaga(undefined, '')).not.toBe('');
    expect(greseliSaga('nu', '  ')).not.toBe('');
    expect(greseliSaga('nu', 'nu merge netul')).toBe('');
    expect(greseliSaga('da', '')).toBe('');
  });
  it('puts unsent sales first under problems and leaves the rest alone', () => {
    expect(problemeCuSaga('nu', ' eroare ', 'cană spartă')).toBe('Vânzările NU sunt trimise în SAGA (eroare). cană spartă');
    expect(problemeCuSaga('da', 'text vechi', ' cană spartă ')).toBe('cană spartă');
    expect(problemeCuSaga('da', '', '')).toBe('');
  });
});
