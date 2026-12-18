import type { RaportZi } from './types';

const ZI = ['dum', 'lun', 'mar', 'mie', 'joi', 'vin', 'sâm'];
export const ziScurt = (d: string) => `${ZI[new Date(d + 'T12:00:00Z').getUTCDay()]} ${+d.slice(8, 10)}.${d.slice(5, 7)}`;
export const lei = (n: number) => n.toLocaleString('ro-RO', { maximumFractionDigits: 0 }) + ' lei';
const plus = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

/**
 * The last 7 days before today against the 7 before them, per day with a report: a day without a
 * closing report (closed, or not filled in) must not look like a day with zero sales.
 */
export function comparaSaptamani(r: RaportZi[], azi: string) {
  const per = (de: string, pana: string) => {
    const z = r.filter(x => x.data >= de && x.data <= pana);
    const total = z.reduce((s, x) => s + x.total, 0), bonuri = z.reduce((s, x) => s + x.bonuri, 0);
    return { zile: z.length, total, medie: z.length ? total / z.length : 0, bon: bonuri ? total / bonuri : 0 };
  };
  const acum = per(plus(azi, -7), plus(azi, -1)), inainte = per(plus(azi, -14), plus(azi, -8));
  return { acum, inainte, procent: acum.zile && inainte.medie ? Math.round((acum.medie / inainte.medie - 1) * 100) : null };
}

/** Every calendar day of the period, with the report or null. */
export function zileContinue(r: RaportZi[], azi: string, n: number) {
  const m = new Map(r.map(x => [x.data, x]));
  return Array.from({ length: n }, (_, i) => plus(azi, i - n + 1)).map(data => ({ data, r: m.get(data) ?? null }));
}

/** What the team wrote under "De comandat" in the last days; the same product once, newest note wins. */
export function deComandat(r: RaportZi[], azi: string, zile = 7) {
  const m = new Map<string, { produs: string; nota: string; data: string; ori: number }>();
  for (const x of r.filter(y => y.data > plus(azi, -zile))) for (const [produs = '', nota = ''] of x.deComandat) {
    const k = produs.trim().toLowerCase();
    if (k) m.set(k, { produs: produs.trim(), nota, data: x.data, ori: (m.get(k)?.ori ?? 0) + 1 });
  }
  return [...m.values()].sort((a, b) => b.data.localeCompare(a.data));
}
