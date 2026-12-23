// Closing-report arithmetic, the same formulas as the paper form.
//   card:    C − B = 0
//   numerar: N + P − F − A = 0
//   plic:    N − fond lăsat

export const num = (v: unknown): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const r2 = (n: number) => Math.round(n * 100) / 100;

export type Valori = Record<string, string>;

/** Cash counted from the banknote table; "monede" is entered as a lei amount. */
export function totalBancnote(b: Record<string, string>): number {
  return r2(Object.entries(b).reduce((s, [k, v]) => s + (k === 'monede' ? num(v) : num(k) * num(v)), 0));
}

export function calculeaza(v: Valori) {
  const A = num(v.z_numerar), B = num(v.z_card), C = num(v.pos_total);
  const F = num(v.fond_start), P = num(v.plati), N = num(v.numerar);
  return {
    dif_card: r2(C - B),
    dif_numerar: r2(N + P - F - A),
    plic: r2(N - num(v.fond_ramas)),
    dif_z: r2(num(v.z_total) - (A + B)),
  };
}

const SUMA = /^\d+([.,]\d{1,2})?$/;   // "1.250" is refused: it would be read as 1.25
const OBLIGATORII = ['z_nr', 'z_total', 'z_numerar', 'z_card', 'pos_total', 'fond_start', 'numerar', 'fond_ramas'];
const OPTIONALE = ['bonuri', 'x_dimineata', 'plati'];

/** What is wrong with each field of the closing report; empty = it can be sent. */
export function greseliRaport(v: Valori): Record<string, string> {
  const g: Record<string, string> = {};
  for (const k of [...OBLIGATORII, ...OPTIONALE]) {
    const x = (v[k] ?? '').trim();
    if (!x) { if (OBLIGATORII.includes(k)) g[k] = 'Lipsește. Dacă e zero, scrie 0.'; continue; }
    if (k === 'z_nr' || k === 'bonuri') { if (!/^\d+$/.test(x)) g[k] = 'Doar cifre.'; }
    else if (!SUMA.test(x)) g[k] = 'Scrie suma fără punct la mii, de exemplu 1250,50.';
  }
  return g;
}

export type TrimisSaga = 'da' | 'nu' | undefined;
/** What is missing from the "sales sent to SAGA" step; empty = the report can be sent. */
export function greseliSaga(trimis: TrimisSaga, motiv: string): string {
  if (!trimis) return 'Alege dacă ai trimis vânzările în SAGA.';
  if (trimis === 'nu' && motiv.trim().length < 5) return 'Scrie pe scurt de ce nu s-au trimis vânzările.';
  return '';
}

/** Unsent sales go first under "probleme", which the evening e-mail already lists as a thing to check. */
export function problemeCuSaga(trimis: TrimisSaga, motiv: string, probleme: string): string {
  return [trimis === 'nu' ? `Vânzările NU sunt trimise în SAGA (${motiv.trim()}).` : '', probleme.trim()].filter(Boolean).join(' ');
}

/** A real reading: digits, one optional sign and decimals. "." or "-" alone would be read as 0 °C. */
export const temperaturaValida = (v: string): boolean => /^-?\d+([.,]\d+)?$/.test(v.trim());

/** Temperature check against the limits of the DSP register. */
export function inAfaraLimitei(valoare: string, min: number | null, max: number | null): boolean {
  if (!temperaturaValida(valoare)) return false;
  const t = num(valoare);
  return (min !== null && t < min) || (max !== null && t > max);
}

export function textLimita(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${min > 0 ? '+' : ''}${min} … +${max} °C`;
  if (max !== null) return `${max} °C sau mai rece`;
  if (min !== null) return `minim ${min} °C`;
  return '—';
}

/** Espresso dial-in: below, inside or above the target range. */
export function verdict(t: { min: number; max: number }, v: string): 'ok' | 'jos' | 'sus' | null {
  if (!v.trim()) return null;
  const n = num(v);
  return n < t.min ? 'jos' : n > t.max ? 'sus' : 'ok';
}
