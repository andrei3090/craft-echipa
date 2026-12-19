import type { RaportZi, Saga } from './types';

const ZI = ['dum', 'lun', 'mar', 'mie', 'joi', 'vin', 'sâm'];
export const ziScurt = (d: string) => `${ZI[new Date(d + 'T12:00:00Z').getUTCDay()]} ${+d.slice(8, 10)}.${d.slice(5, 7)}`;
export const lei = (n: number) => n.toLocaleString('ro-RO', { maximumFractionDigits: 0 }) + ' lei';
const plus = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export type ZiVanzari = { data: string; total: number; bonuri: number; saga: number | null; raport: RaportZi | null };

/** One line per day: the total comes from SAGA, and from the closing report only when SAGA does not have the day yet. */
export function vanzariPeZi(s: Saga | null | undefined, r: RaportZi[]): ZiVanzari[] {
  const m = new Map<string, ZiVanzari>(r.map(x => [x.data, { data: x.data, total: x.total, bonuri: x.bonuri, saga: null, raport: x }]));
  for (const z of s?.zile ?? []) m.set(z.d, { data: z.d, total: z.total, bonuri: z.bonuri, saga: z.total, raport: m.get(z.d)?.raport ?? null });
  return [...m.values()].sort((a, b) => a.data.localeCompare(b.data));
}

/**
 * The last 7 days before today against the 7 before them, per day with sales: a day without
 * sales data (closed, or not filled in) must not look like a day with zero sales.
 */
export function comparaSaptamani(v: { data: string; total: number; bonuri: number }[], azi: string) {
  const r = v.filter(x => x.total > 0);
  const per = (de: string, pana: string) => {
    const z = r.filter(x => x.data >= de && x.data <= pana);
    const total = z.reduce((s, x) => s + x.total, 0), bonuri = z.reduce((s, x) => s + x.bonuri, 0);
    return { zile: z.length, total, medie: z.length ? total / z.length : 0, bon: bonuri ? total / bonuri : 0 };
  };
  const acum = per(plus(azi, -7), plus(azi, -1)), inainte = per(plus(azi, -14), plus(azi, -8));
  return { acum, inainte, procent: acum.zile && inainte.medie ? Math.round((acum.medie / inainte.medie - 1) * 100) : null };
}

/** Every calendar day of the period, with its data or null. */
export function zileContinue<T extends { data: string }>(r: T[], azi: string, n: number) {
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

const ultima = (s: Saga) => s.zile[s.zile.length - 1]?.d ?? '';
const dist = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

/** Products sold in the last `n` days that SAGA has (n = 0: everything), best sellers first. */
export function produseVandute(s: Saga, n: number) {
  const u = ultima(s), m = new Map<number, { cod: number; nume: string; buc: number; lei: number }>();
  const zile = s.zile.filter(z => !n || z.d > plus(u, -n));
  for (const z of zile) for (const [cod, q, t] of z.p) {
    const x = m.get(cod) ?? { cod, nume: s.art[cod]?.[0] ?? String(cod), buc: 0, lei: 0 };
    x.buc += q; x.lei += t; m.set(cod, x);
  }
  return { deLa: zile[0]?.d ?? '', panaLa: u, produse: [...m.values()].sort((a, b) => b.buc - a.buc || b.lei - a.lei) };
}

/**
 * What runs out within `acopera` days from today. The daily use is the average over the days with sales
 * in the last 14 days SAGA has, through the recipes; the days since the last sales report are assumed
 * to have used the same, because their sales are not in the stock yet.
 */
export function seTermina(s: Saga, azi: string, acopera = 7) {
  const u = ultima(s), zile = s.zile.filter(z => z.d > plus(u, -14)), folosit = new Map<number, number>();
  const add = (c: number, q: number) => folosit.set(c, (folosit.get(c) ?? 0) + q);
  for (const z of zile) for (const [cod, q] of z.p) { const r = s.ret[cod]; if (r?.length) r.forEach(([i, c]) => add(i, c * q)); else add(cod, q); }
  const trecute = Math.max(0, dist(u, azi) - 1);   // full days without a sales report; today is still ahead
  return [...folosit].flatMap(([cod, total]) => {
    const a = s.art[cod];
    if (!a || a[2] === null) return [];
    const peZi = total / zile.length, ramas = a[2] - peZi * trecute, lipsa = peZi * acopera - ramas;
    if (lipsa <= 0) return [];
    const intreg = !/^(kg|litri|l)$/i.test(a[1]);
    return [{ cod, nume: a[0], um: a[1].toLowerCase() === 'litri' ? 'l' : a[1].toLowerCase(), stoc: a[2], zile: Math.max(0, Math.floor(ramas / peZi)), cumpara: intreg ? Math.ceil(lipsa) : Math.ceil(lipsa * 10) / 10 }];
  }).sort((x, y) => x.zile - y.zile || x.nume.localeCompare(y.nume));
}

/** Closing reports against SAGA: days with sales that never reached SAGA, and days with another total. */
export function diferenteSaga(s: Saga, r: RaportZi[], azi: string) {
  const m = new Map(s.zile.map(z => [z.d, z.total])), prima = s.zile[0]?.d ?? '9999';
  const rap = r.filter(x => x.total > 0 && x.data >= prima && x.data < azi);
  return {
    inUrma: s.zile.length ? Math.max(0, dist(ultima(s), azi) - 1) : 0,
    lipsa: rap.filter(x => !m.has(x.data)).map(x => ({ data: x.data, total: x.total })),
    altTotal: rap.filter(x => m.has(x.data) && Math.abs(m.get(x.data)! - x.total) >= 1).map(x => ({ data: x.data, raport: x.total, saga: m.get(x.data)! })),
  };
}

export type Inchidere = { data: string; fel: 'lipsă' | 'fără sume' | 'diferență'; text: string };
/**
 * Closings of the last `n` days that need the owner's attention, newest first. A day counts as open when SAGA
 * has sales for it or the team saved something that day. Today counts only after 21:15, when the report is due.
 */
export function inchideriDeVerificat(s: Saga | null | undefined, zile: string[], r: RaportZi[], azi: string, ora: string, n = 14): Inchidere[] {
  const rap = new Map(r.map(x => [x.data, x])), dif = (nume: string, x: number) => (x ? [`${nume} ${x > 0 ? '+' : ''}${x.toLocaleString('ro-RO')} lei`] : []);
  const toate = new Set([...(s?.zile ?? []).filter(z => z.total > 0).map(z => z.d), ...zile, ...rap.keys()]);
  return [...toate].filter(d => d > plus(azi, -n) && (d < azi || (d === azi && (ora >= '21:15' || rap.has(d))))).sort().reverse().flatMap((data): Inchidere[] => {
    const x = rap.get(data);
    if (!x) return [{ data, fel: 'lipsă', text: 'nu există raport de închidere' }];
    if (!x.total) return [{ data, fel: 'fără sume', text: 'raport trimis fără sume' }];
    const d = [...dif('Z', x.difZ), ...dif('card', x.difCard), ...dif('numerar', x.difNumerar)];
    return d.length ? [{ data, fel: 'diferență', text: d.join(', ') + (x.explicatie ? `. „${x.explicatie}”` : '. Fără explicație.') }] : [];
  });
}
