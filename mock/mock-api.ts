// Dev-only stand-in for the Apps Script backend (npm run dev). Never part of the build.
// It serves the real content from ../backend/continut.json when that file exists locally,
// so the public repository never contains the team manual or the checklists.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const AVATARE = [
  { id: 'girafa', emoji: '🐒', nume: 'Maimuța' },
  { id: 'papagal', emoji: '🦁', nume: 'Leoaica' },
  { id: 'elefant', emoji: '🐘', nume: 'Elefant' },
  { id: 'gorila', emoji: '🦍', nume: 'Gorila', admin: true },
];
const PIN = '2580';

type Row = { id: string; data: string; ora: string; avatar: string; tip: string; titlu: string; rezumat: string; alerta: string; json: unknown };

// Runs the real backend/Scor.gs against the mock rows, so local tests check the real scoring.
function scorFromBackend(rows: Row[], avatar: string, today: string, now: string) {
  const p = resolve(__dirname, '../../backend/Scor.gs');
  if (!existsSync(p)) return { ok: false, error: 'Scor.gs lipsă' };
  const fn = new Function('rows', 'azi', 'ora', 'AVATARE', 'Utilities', 'TZ', 'esc', 'props', 'TRIMITE_EMAIL', 'a',
    readFileSync(p, 'utf8') + '\nreturn scorAvatar(a);');
  const U = { formatString: (_f: string, h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
  return fn(() => rows, () => today, () => now, AVATARE, U, 'Europe/Bucharest', (x: string) => x, () => ({}), false, avatar);
}

// Runs the real backend/Program.gs (schedule + swaps) against an in-memory store.
type ProgRow = { data: string; tura: string; avatar: string; nota: string };
type Cerere = { id: string; [k: string]: string };
const progMem = { ture: [] as ProgRow[], cereri: [] as Cerere[] };
const progStore = {
  ture: () => progMem.ture.map(r => ({ ...r })),
  cereri: () => progMem.cereri.map(r => ({ ...r })),
  salveazaTure: (list: ProgRow[]) => list.forEach(r => {
    const i = progMem.ture.findIndex(x => x.data === r.data && x.tura === r.tura);
    if (i >= 0) progMem.ture[i] = { ...r }; else progMem.ture.push({ ...r });
  }),
  salveazaCerere: (c: Cerere) => { const i = progMem.cereri.findIndex(x => x.id === c.id); if (i >= 0) progMem.cereri[i] = { ...c }; else progMem.cereri.push({ ...c }); },
  dupaSchimbare: () => {},
  anunta: (subiect: string) => console.log('[mock e-mail]', subiect),
};
function program(fn: string, ...args: unknown[]) {
  const p = resolve(__dirname, '../../backend/Program.gs');
  const t = new Date(), today = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const now = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  const f = new Function('azi', 'ora', 'AVATARE', 'Utilities', 'esc', 'STORE', 'ARGS',
    readFileSync(p, 'utf8') + `\nPROG_STORE = STORE; return ${fn}(...ARGS);`);
  return f(() => today, () => now, AVATARE, { getUuid: () => crypto.randomUUID() }, (x: string) => x, progStore, args);
}

// Owner dashboard: the real backend/Admin.gs + Scor.gs over two weeks of made-up records.
function demo(today: string): Row[] {
  const p = resolve(__dirname, '../../backend/Scor.gs');
  const plus = (n: number) => new Date(Date.parse(today + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const sarcini = new Function('t', 'd', readFileSync(p, 'utf8') + '\nreturn sarciniTura(t, d);');
  const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const out: Row[] = [];
  for (let n = -13; n < 0; n++) {
    const d = plus(n);
    const add = (avatar: string, tip: string, titlu: string, ora: string, rezumat: string, alerta: string, json: unknown) =>
      out.push({ id: `${d}-${out.length}`, data: d, ora, avatar, tip, titlu, rezumat, alerta, json });
    ([['dim', 'girafa'], ['sea', 'elefant']] as const).forEach(([t, a], k) => {
      add(a, 'tura', 'Tura', k ? '13:40' : '07:20', t, '', {});
      sarcini(t, d).forEach((s: { tip: string; titlu?: string; nume: string; de: number; pana: number }, i: number) => {
        if ((i * 7 + n * 5 + k * 3 + 200) % 11 === 0) return;                         // missing
        const late = (i * 5 + n * 3 + 300) % 13 === 0;
        const dif = s.tip === 'raport' && n === -4;
        const z = 420 + ((n * n * 37) % 380);
        add(a, s.tip, s.titlu ?? s.nume, hm(late ? s.pana + 20 : s.pana - 15), '', dif ? 'diferență numerar -12 lei' : '', s.tip !== 'raport' ? {} : {
          valori: { z_total: String(z), z_numerar: String(Math.round(z * 0.3)), z_card: String(z - Math.round(z * 0.3)), bonuri: String(Math.round(z / 21)), copii_loc_joaca: '9' },
          dif_card: 0, dif_numerar: dif ? -12 : 0, explicatie: dif ? 'Am dat restul greșit la o comandă' : '',
          pierderi: n % 3 === 0 ? [['Produs demo', '2', 'expirat']] : [], de_comandat: n > -5 ? [['Produs demo ' + -n, '1 din 6']] : [],
        });
      });
    });
  }
  return out;
}
function panou(rows: Row[], today: string, now: string) {
  const src = ['Scor.gs', 'Admin.gs'].map(f => readFileSync(resolve(__dirname, '../../backend', f), 'utf8')).join('\n');
  const U = { formatString: (_f: string, h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
  const dir = resolve(__dirname, '../../vanzari_saga');
  const files = (existsSync(dir) ? readdirSync(dir) : []).map(n => ({ getName: () => n, getBlob: () => ({ getDataAsString: () => readFileSync(resolve(dir, n), 'utf8') }) }));
  const drive = { getFolderById: () => ({ searchFiles: () => { const l = [...files]; return { hasNext: () => l.length > 0, next: () => l.shift() }; } }) };
  return new Function('rows', 'azi', 'ora', 'AVATARE', 'Utilities', 'TZ', 'DriveApp', 'props', 'clip', src + '\nreturn panouAdmin();')(() => [...demo(today), ...rows], () => today, () => now, AVATARE, U, 'Europe/Bucharest', drive, () => ({ getProperty: () => 'x' }), (v: unknown, n = 500) => String(v ?? '').slice(0, n));
}

export function mockApi(): Plugin {
  const rows: Row[] = [];
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const content = () => {
    const p = resolve(__dirname, '../../backend/continut.json');
    return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  };
  return {
    name: 'mock-api',
    configureServer(server) {
      server.middlewares.use('/mock-api', (req, res) => {
        let body = '';
        req.on('data', c => (body += c));
        req.on('end', () => {
          const d = JSON.parse(body || '{}');
          const send = (o: unknown) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
          setTimeout(() => {
            if (d.action === 'avatare') return send({ ok: true, avatare: AVATARE });
            if (d.action === 'program') return send(program('programPublic', d.saptamani));
            if (d.action === 'admin_login') return d.pin === '258000' ? send({ ok: true, token: `admin.${today()}.x`, data: today(), echipa: { avatar: AVATARE.find(a => a.id === 'gorila'), token: `gorila.${today()}.x` } }) : send({ ok: false, error: 'PIN greșit' });
            if (d.action === 'admin_panou') {
              if (d.token !== `admin.${today()}.x`) return send({ ok: false, error: 'sesiune expirată' });
              return send(panou(rows, today(), new Date().toTimeString().slice(0, 5)));
            }
            if (d.action === 'login') return d.pin === PIN ? send({ ok: true, token: `${d.avatar}.${today()}.x`, data: today() }) : send({ ok: false, error: 'PIN greșit' });
            const [avatar, day] = String(d.token || '').split('.');
            if (day !== today()) return send({ ok: false, error: 'sesiune expirată' });
            try {
              if (d.action === 'cereri') return send(program('cereriPentru', avatar));
              if (d.action === 'cere_schimb') return send(program('cereSchimb', avatar, d));
              if (d.action === 'raspunde') return send(program('raspundeCerere', avatar, d));
              if (d.action === 'anuleaza') return send(program('anuleazaCerere', avatar, d));
            } catch (e) { return send({ ok: false, error: String(e) }); }
            if (d.action === 'continut') return send({ ok: true, continut: content() });
            if (d.action === 'scor') { const t = new Date(); return send(scorFromBackend(rows, avatar, today(), `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`)); }
            if (d.action === 'azi') {
              const zi = rows.filter(r => r.data === today()).map(({ json: _j, ...r }) => r);
              const done = (tip: string) => Object.fromEntries(rows.filter(r => r.tip === tip).flatMap(r => ((r.json as { facute?: string[] }).facute ?? []).map(id => [id, { avatar: r.avatar, data: r.data }])));
              return send({ ok: true, data: today(), saptamana: 'W', zi, saptamanal: done('saptamanal'), lunar: done('lunar'), inventar: (r => (r ? { avatar: r.avatar, data: r.data } : null))(rows.filter(r => r.tip === 'inventar').pop()) });
            }
            if (d.action === 'salveaza') {
              const i = d.inregistrare;
              if (!rows.some(r => r.id === i.id)) {
                const t = new Date();
                rows.push({ id: i.id, data: today(), ora: `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`, avatar, tip: i.tip, titlu: i.titlu, rezumat: i.tip === 'tura' ? i.continut.tura : '', alerta: i.tip === 'raport' && (Number(i.continut.dif_card) || Number(i.continut.dif_numerar)) ? 'diferență' : '', json: i.continut });
              }
              return send({ ok: true, id: i.id, pdf: '#' });
            }
            send({ ok: false, error: 'acțiune necunoscută' });
          }, 250);
        });
      });
    },
  };
}
