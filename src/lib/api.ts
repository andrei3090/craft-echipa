import { get, set } from 'idb-keyval';
import { Avatar, Cerere, Continut, PanouDate, Program, Scor, Stare, type Inregistrare } from './types';
import { z } from 'zod';

let apiUrl: string | null = null;

export class SessionExpired extends Error {}

async function endpoint(): Promise<string> {
  if (apiUrl !== null) return apiUrl;
  if (import.meta.env.DEV) return (apiUrl = '/mock-api');
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-store' });
    apiUrl = ((await r.json()) as { api?: string }).api ?? '';
    await set('cfg.api', apiUrl);
  } catch {
    apiUrl = ((await get('cfg.api')) as string | undefined) ?? '';
  }
  return apiUrl;
}

// Apps Script web apps accept a "simple" POST (text/plain), which avoids a CORS preflight.
export async function call<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const url = await endpoint();
  if (!url) throw new Error('Aplicația nu e legată încă de Google (lipsește adresa în config.json).');
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, ...payload }) });
  const j = (await r.json()) as { ok: boolean; error?: string } & T;
  if (!j.ok) {
    if (/sesiune/i.test(j.error ?? '')) throw new SessionExpired(j.error);
    throw new Error(j.error ?? 'eroare');
  }
  return j;
}

export async function getAvatare(): Promise<Avatar[]> {
  try {
    const r = await call<{ avatare: unknown }>('avatare');
    const list = z.array(Avatar).parse(r.avatare);
    await set('avatare', list);
    return list;
  } catch (e) {
    const cached = (await get('avatare')) as Avatar[] | undefined;
    if (cached) return cached;
    throw e;
  }
}

export async function login(avatar: string, pin: string) {
  return call<{ token: string; data: string }>('login', { avatar, pin });
}

export async function getContinut(token: string): Promise<Continut> {
  try {
    const r = await call<{ continut: unknown }>('continut', { token });
    const c = Continut.parse(r.continut);
    await set('continut', c);
    return c;
  } catch (e) {
    if (e instanceof SessionExpired) throw e;
    const cached = (await get('continut')) as Continut | undefined;
    if (cached) return cached;
    throw e;
  }
}

export async function getStare(token: string): Promise<Stare> {
  const r = await call<unknown>('azi', { token });
  return Stare.parse(r);
}

export async function salveaza(token: string, inregistrare: Inregistrare) {
  return call<{ id: string; pdf: string }>('salveaza', { token, inregistrare });
}

export async function getScor(token: string): Promise<Scor> {
  const r = await call<unknown>('scor', { token });
  return Scor.parse(r);
}

// ------------------------------------------------------------------ owner dashboard
export const loginAdmin = (pin: string) => call<{ token: string; data?: string; echipa?: { avatar: Avatar; token: string } | null }>('admin_login', { pin });
export async function getPanou(token: string): Promise<PanouDate> {
  return PanouDate.parse(await call<unknown>('admin_panou', { token }));
}

// ------------------------------------------------------------------ shift schedule (public) and swaps
export async function getProgram(): Promise<Program> {
  try {
    const p = Program.parse(await call<unknown>('program', { saptamani: 3 }));
    await set('program', p);
    return p;
  } catch (e) {
    const cached = (await get('program')) as Program | undefined;
    if (cached) return cached;
    throw e;
  }
}
export async function getCereri(token: string): Promise<Cerere[]> {
  const r = await call<{ cereri: unknown }>('cereri', { token });
  return z.array(Cerere).parse(r.cereri);
}
export const cereSchimb = (token: string, slot: string, catre: string, slot2: string, nota: string) =>
  call<{ cerere: unknown }>('cere_schimb', { token, slot, catre, slot2, nota });
export const raspunde = (token: string, id: string, accept: boolean) => call<{ stare: string }>('raspunde', { token, id, accept });
export const anuleaza = (token: string, id: string) => call<{ stare: string }>('anuleaza', { token, id });
