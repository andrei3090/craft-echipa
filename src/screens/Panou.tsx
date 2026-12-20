import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { AlertTriangle, Check, Clock, FileText, LogOut, Minus, RefreshCw, X } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Card, inputCls } from '../components/ui';
import { getPanou, loginAdmin, SessionExpired } from '../lib/api';
import { comparaSaptamani, deComandat, diferenteSaga, inchideriDeVerificat, lei, produseVandute, seTermina, vanzariPeZi, zileContinue, ziScurt, type ZiVanzari } from '../lib/panou';
import { lunea } from '../lib/inventar';
import { go } from '../lib/route';
import { retoken } from '../lib/outbox';
import { ADMIN_IDLE_MS, PANOU_KEY, useSession } from '../lib/session';
import { retry } from '../lib/useSave';
import type { PanouDate, Persoana, Saga, ZiPanou } from '../lib/types';

const KEY = PANOU_KEY;
const IDLE_MS = ADMIN_IDLE_MS;   // locks itself, in case it was opened on the shared tablet

export default function Panou() {
  const [token, setToken] = useState(() => sessionStorage.getItem(KEY) ?? '');
  const put = (t: string) => { if (t) sessionStorage.setItem(KEY, t); else sessionStorage.removeItem(KEY); setToken(t); };
  const iesire = () => { put(''); if (useSession.getState().session?.avatar.admin) useSession.getState().signOut(); };
  return token ? <Ecran token={token} iesire={iesire} /> : <Intrare onToken={put} />;
}

function Intrare({ onToken }: { onToken: (t: string) => void }) {
  const [pin, setPin] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await loginAdmin(pin);
      if (r.echipa) {
        await retoken(r.echipa.avatar.id, r.echipa.token);
        useSession.getState().signIn({ avatar: r.echipa.avatar, token: r.echipa.token, data: r.data ?? '' });
        retry();
      }
      onToken(r.token);
    } catch (x) { setErr((x as Error).message); setPin(''); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-4 px-4 text-center">
      <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Craft Cafe" className="mx-auto h-24 w-auto" />
      <h1 className="font-display text-3xl text-jungle">Panou administrator</h1>
      <input type="password" inputMode="numeric" autoComplete="off" maxLength={6} autoFocus value={pin} aria-label="PIN administrator" placeholder="PIN de 6 cifre"
        onChange={e => setPin(e.target.value.replace(/\D/g, ''))} className={clsx(inputCls, 'text-center text-2xl')} />
      <Button type="submit" busy={busy} disabled={pin.length !== 6}>Intră</Button>
      <Button type="button" variant="ghost" onClick={() => go('azi')}>Înapoi la echipă</Button>
      <p className="min-h-6 font-bold text-clay" role="alert">{err}</p>
    </form>
  );
}

const TABURI = [['azi', 'Pe zile'], ['echipa', 'Echipa'], ['cumparat', 'De cumpărat'], ['vanzari', 'Vânzări']] as const;

function Ecran({ token, iesire }: { token: string; iesire: () => void }) {
  const q = useQuery({ queryKey: ['panou', token], queryFn: () => getPanou(token), refetchInterval: 2 * 60_000, retry: 1 });
  const [tab, setTab] = useState<(typeof TABURI)[number][0]>('azi');
  useEffect(() => { if (q.error instanceof SessionExpired) iesire(); });
  useEffect(() => {
    let t = setTimeout(iesire, IDLE_MS);
    const bump = () => { clearTimeout(t); t = setTimeout(iesire, IDLE_MS); };
    addEventListener('pointerdown', bump); addEventListener('scroll', bump, { passive: true });
    return () => { clearTimeout(t); removeEventListener('pointerdown', bump); removeEventListener('scroll', bump); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const p = q.data, echipa = useSession(s => !!s.session?.avatar.admin);
  return (
    <div className="mx-auto max-w-4xl px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-12 sm:px-6">
      <header className="mb-4 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl text-jungle sm:text-3xl">Panou Craft Cafe</h1>
          <p className="text-sm text-muted">{p ? `Actualizat ${ziScurt(p.data)}, ${p.ora}` : 'Se încarcă…'}</p>
        </div>
        {echipa && <button onClick={() => go('azi')} className="min-h-12 rounded-2xl border border-line bg-card px-3 text-sm font-extrabold">Aplicația echipei</button>}
        <button onClick={() => q.refetch()} aria-label="Actualizează" className="grid size-12 place-items-center rounded-2xl border border-line bg-card"><RefreshCw className={clsx('size-5', q.isFetching && 'animate-spin')} /></button>
        <button onClick={iesire} aria-label="Ieșire" className="grid size-12 place-items-center rounded-2xl border border-line bg-card"><LogOut className="size-5" /></button>
      </header>
      <nav className="mb-5 grid grid-cols-4 gap-1 rounded-2xl border border-line bg-card p-1">
        {TABURI.map(([id, t]) => (
          <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id} className={clsx('min-h-12 rounded-xl px-1 text-sm font-extrabold sm:text-base', tab === id ? 'bg-jungle text-white' : 'text-muted')}>{t}</button>
        ))}
      </nav>
      {q.isError && !p && <Card tone="clay">Nu s-a putut încărca: {(q.error as Error).message}</Card>}
      {!p ? !q.isError && <div className="h-40 animate-pulse rounded-3xl bg-line/60" />
        : tab === 'azi' ? <Zile p={p} /> : tab === 'echipa' ? <Echipa p={p} /> : tab === 'cumparat' ? <Cumparat p={p} /> : <Vanzari p={p} />}
    </div>
  );
}

const cine = (p: PanouDate, id: string) => p.avatare.find(a => a.id === id) ?? { id, emoji: '', nume: id };
const Titlu = ({ children }: { children: ReactNode }) => <h2 className="mb-2 font-extrabold">{children}</h2>;
const Pdf = ({ url }: { url: string }) => /^https:/.test(url) ? <a href={url} target="_blank" rel="noreferrer" aria-label="Deschide PDF-ul" className="grid size-11 flex-none place-items-center text-jungle"><FileText className="size-5" /></a> : null;

const STARE: Record<string, [typeof Check, string]> = {
  'la timp': [Check, 'text-jungle'], 'cu diferențe': [AlertTriangle, 'text-clay'], 'târziu': [Clock, 'text-ink'], 'prea devreme': [Clock, 'text-ink'],
  'lipsă': [X, 'text-clay'], 'de făcut': [Minus, 'text-muted'],
};

function Zile({ p }: { p: PanouDate }) {
  const [data, setData] = useState(p.data);
  const z = p.zile.find(x => x.data === data) ?? p.zile[0];
  const n = (...s: string[]) => z.sarcini.filter(x => s.includes(x.stare)).length;
  const inch = inchideriDeVerificat(p.saga, p.zile.filter(x => x.ture.length || x.sarcini.some(s => s.avatar)).map(x => x.data), p.rapoarte, p.data, p.ora);
  const inv = p.inventar, facut = !!inv && inv.data >= lunea(p.data);
  return (
    <div className="space-y-4">
      <Card tone={facut ? 'leaf' : undefined}>
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-48 flex-1"><b>📦 Inventarul săptămânii: {facut ? 'numărat' : 'de făcut'}</b>
            <span className="block text-sm text-muted">{inv ? `Ultimul: ${ziScurt(inv.data)}, ${cine(p, inv.avatar).nume}, ${inv.numarate} produse` : 'Nu a fost făcut niciodată.'}</span></p>
          <Button variant="ghost" onClick={() => go('inventar')}>Deschide inventarul</Button>
        </div>
      </Card>
      {inch.length > 0 && (
        <Card tone="clay"><Titlu>Închideri de verificat, ultimele 14 zile</Titlu>
          <ul className="space-y-1">{inch.map(x => <li key={x.data}><b>{x.data === p.data ? 'Azi' : ziScurt(x.data)}</b>: {x.text}</li>)}</ul>
        </Card>
      )}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
        {p.zile.map(x => {
          const l = x.sarcini.filter(s => s.stare === 'lipsă').length;
          return (
            <button key={x.data} onClick={() => setData(x.data)} aria-pressed={x.data === z.data}
              className={clsx('min-h-14 flex-none rounded-2xl border px-3 text-sm font-bold', x.data === z.data ? 'border-jungle bg-jungle text-white' : 'border-line bg-card')}>
              <span className="block">{x.data === p.data ? 'Azi' : ziScurt(x.data)}</span>
              <span className="block font-normal">{l ? `${l} lipsă` : 'fără lipsuri'}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Cifra v={n('la timp', 'cu diferențe')} t="făcute la timp" /><Cifra v={n('târziu', 'prea devreme')} t="la altă oră" /><Cifra v={n('lipsă')} t="nefăcute" rau={n('lipsă') > 0} />
      </div>
      <Echipaj p={p} z={z} />
      {z.alerte.length > 0 && (
        <Card tone="clay"><Titlu>De verificat</Titlu>
          <ul className="space-y-1">{z.alerte.map((a, i) => <li key={i} className="flex items-center gap-2"><span className="flex-1"><b>{a.titlu}</b>, {a.ora}, {cine(p, a.avatar).nume}: {a.text}</span><Pdf url={a.pdf} /></li>)}</ul>
        </Card>
      )}
      <Card><Titlu>Sarcinile zilei</Titlu>
        <ul className="divide-y divide-line">
          {z.sarcini.map(s => {
            const [Icon, cul] = STARE[s.stare] ?? [Minus, 'text-muted'];
            return (
              <li key={s.nume} className="flex min-h-12 items-center gap-3 py-1">
                <Icon className={clsx('size-5 flex-none', cul)} aria-hidden />
                <span className="min-w-0 flex-1"><span className="block font-bold">{s.nume}</span>
                  <span className={clsx('block text-sm', s.stare === 'lipsă' ? 'font-bold text-clay' : 'text-muted')}>
                    {s.avatar ? `${cine(p, s.avatar).emoji} ${cine(p, s.avatar).nume}, ${s.ora}${s.stare === 'la timp' ? '' : ` · ${s.stare}`}` : s.stare === 'lipsă' ? `nefăcut, termen ${s.pana}` : `până la ${s.pana}`}
                  </span></span>
                <Pdf url={s.pdf} />
              </li>
            );
          })}
        </ul>
      </Card>
      {z.altele.length > 0 && (
        <Card><Titlu>Altele făcute</Titlu>
          <ul className="space-y-1">{z.altele.map((a, i) => <li key={i} className="flex items-center gap-2"><span className="flex-1">{cine(p, a.avatar).emoji} {a.titlu}, {a.ora}{a.rezumat && <span className="text-muted"> · {a.rezumat}</span>}</span><Pdf url={a.pdf} /></li>)}</ul>
        </Card>
      )}
    </div>
  );
}
const Echipaj = ({ p, z }: { p: PanouDate; z: ZiPanou }) =>
  <p className="text-muted">{z.ture.length ? 'În tură: ' + z.ture.map(t => `${cine(p, t.avatar).emoji} ${cine(p, t.avatar).nume} (${t.tura})`).join(', ') : 'Nimeni nu și-a ales tura în aplicație.'}</p>;

function Cifra({ v, t, rau }: { v: ReactNode; t: string; rau?: boolean }) {
  return <Card tone={rau ? 'clay' : undefined} className="!p-3"><div className="text-2xl font-extrabold">{v}</div><div className="text-sm text-muted">{t}</div></Card>;
}

function Echipa({ p }: { p: PanouDate }) {
  const [n, setN] = useState<7 | 30>(7);
  const l = n === 7 ? p.echipa7 : p.echipa30;
  return (
    <div className="space-y-4">
      <div className="flex gap-2">{([7, 30] as const).map(x => <button key={x} onClick={() => setN(x)} aria-pressed={n === x} className={clsx('min-h-12 rounded-2xl border px-4 font-bold', n === x ? 'border-jungle bg-leaf' : 'border-line bg-card text-muted')}>Ultimele {x} zile</button>)}</div>
      {!l.length && <Card>Nu sunt înregistrări în perioada aceasta.</Card>}
      {l.map(x => <Om key={x.avatar} p={p} x={x} />)}
      <p className="text-sm text-muted">Sarcinile unei ture sunt comune: se socotesc făcute dacă le-a salvat oricine din echipă în ziua aceea. „Cu PIN-ul propriu” arată doar ce s-a trimis de pe avatarul acela. Zilele fără tură aleasă nu intră în procent. Un avatar folosit de mai multe persoane apare o singură dată.</p>
    </div>
  );
}
function Om({ p, x }: { p: PanouDate; x: Persoana }) {
  const a = cine(p, x.avatar);
  return (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <span className="text-4xl" aria-hidden>{a.emoji}</span>
        <div className="flex-1"><div className="text-lg font-extrabold">{a.nume}</div><div className="text-sm text-muted">{x.ture} {x.ture === 1 ? 'tură' : 'ture'}</div></div>
        <div className="text-right"><div className="text-2xl font-extrabold">{x.procent === null ? '—' : `${x.procent}%`}</div><div className="text-sm text-muted">din puncte</div></div>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([['La timp', x.laTimp], ['La altă oră', x.intarziate], ['Nefăcute', x.lipsa], ['Cu PIN-ul propriu', x.salvate]] as const).map(([t, v]) => <div key={t} className="rounded-2xl bg-cream p-3"><dt className="text-sm text-muted">{t}</dt><dd className="text-xl font-extrabold">{v}</dd></div>)}
      </dl>
      {x.deUrmarit.length > 0 && <p className="mt-3">Cel mai des nefăcute sau la altă oră: {x.deUrmarit.map(u => `${u.nume} (${u.ori})`).join(', ')}</p>}
    </Card>
  );
}

function Cumparat({ p }: { p: PanouDate }) {
  const l = deComandat(p.rapoarte, p.data), inv = p.inventar;
  const pierderi = p.rapoarte.slice(-14).flatMap(r => r.pierderi.map(x => ({ data: r.data, x }))).reverse();
  return (
    <div className="space-y-4">
      {p.saga && p.saga.zile.length > 0 && <SeTermina s={p.saga} azi={p.data} />}
      <Card><Titlu>Scrise de echipă la „De comandat”, ultimele 7 zile</Titlu>
        {l.length ? <ul className="divide-y divide-line">{l.map(x => <li key={x.produs} className="py-2"><b>{x.produs}</b>{x.nota && `: ${x.nota}`}<span className="block text-sm text-muted">{ziScurt(x.data)}{x.ori > 1 && ` · cerut de ${x.ori} ori`}</span></li>)}</ul> : <p className="text-muted">Nimic notat.</p>}
      </Card>
      <Card><Titlu>Puține sau terminate la inventar</Titlu>
        {!inv ? <p className="text-muted">Apare după primul inventar săptămânal.</p> : <>
          <p className="mb-2 flex items-center text-sm text-muted"><span className="flex-1">Numărat {ziScurt(inv.data)} de {cine(p, inv.avatar).nume}, {inv.numarate} produse. Prag: 3 bucăți, 1 kg sau 2 litri.</span><Pdf url={inv.pdf} /></p>
          {inv.putine.length ? <ul className="divide-y divide-line">{inv.putine.map(x => <li key={x.nume} className="flex gap-3 py-2"><span className="flex-1"><b>{x.nume}</b><span className="block text-sm text-muted">{x.grupa}</span></span><span className={clsx('font-bold', x.total === 0 && 'text-clay')}>{x.total === 0 ? 'terminat' : `${x.total.toLocaleString('ro-RO')} ${x.um}`}</span></li>)}</ul> : <p>Toate sunt peste prag.</p>}
        </>}
      </Card>
      <Card><Titlu>Pierderi notate, ultimele 14 rapoarte</Titlu>
        {pierderi.length ? <ul className="divide-y divide-line">{pierderi.map((y, i) => <li key={i} className="py-2"><b>{y.x[0]}</b> {y.x[1]}{y.x[2] && `, ${y.x[2]}`}<span className="block text-sm text-muted">{ziScurt(y.data)}</span></li>)}</ul> : <p className="text-muted">Nimic notat.</p>}
      </Card>
    </div>
  );
}

function SeTermina({ s, azi }: { s: Saga; azi: string }) {
  const l = seTermina(s, azi), u = s.zile[s.zile.length - 1].d;
  return (
    <Card><Titlu>De cumpărat pentru următoarele 7 zile</Titlu>
      {l.length ? <ul className="divide-y divide-line">{l.map(x => (
        <li key={x.cod} className="flex gap-3 py-2">
          <span className="min-w-0 flex-1"><b>{x.nume}</b><span className={clsx('block text-sm', x.zile < 2 ? 'font-bold text-clay' : 'text-muted')}>
            {x.zile === 0 ? 'probabil terminat' : x.zile === 1 ? 'ajunge o zi' : `ajunge ${x.zile} zile`} · în SAGA: {x.stoc.toLocaleString('ro-RO', { maximumFractionDigits: 1 })} {x.um}</span></span>
          <span className="font-bold whitespace-nowrap">{x.cumpara.toLocaleString('ro-RO')} {x.um}</span>
        </li>))}</ul> : <p>Stocul din SAGA ajunge pentru 7 zile la toate produsele vândute.</p>}
      <p className="mt-2 text-sm text-muted">Estimare: stocul din SAGA minus media zilnică din ultimele 14 zile cu vânzări (până pe {ziScurt(u)}), prin rețete. Verifică raftul înainte să comanzi: pierderile și facturile neintrate în SAGA nu se văd aici.</p>
    </Card>
  );
}

function Produse({ p, s }: { p: PanouDate; s: Saga }) {
  const [n, setN] = useState<7 | 14 | 0>(7), [tot, setTot] = useState(false);
  const v = produseVandute(s, n), l = tot ? v.produse : v.produse.slice(0, 15), max = v.produse[0]?.buc ?? 1, d = diferenteSaga(s, p.rapoarte, p.data);
  return (
    <>
      {(d.inUrma > 0 || d.lipsa.length > 0 || d.altTotal.length > 0) && (
        <Card tone="clay"><Titlu>De verificat în SAGA</Titlu>
          {d.inUrma > 0 && <p>Nicio vânzare în SAGA după {ziScurt(v.panaLa)}: {d.inUrma === 1 ? 'lipsește o zi' : `lipsesc ${d.inUrma} zile`}, dacă a fost deschis.</p>}
          {d.lipsa.length > 0 && <p>Cu raport de închidere, dar fără vânzări în SAGA: {d.lipsa.map(x => `${ziScurt(x.data)} (${lei(x.total)})`).join(', ')}.</p>}
          {d.altTotal.length > 0 && <p>Alt total: {d.altTotal.map(x => `${ziScurt(x.data)} (raport ${lei(x.raport)}, SAGA ${lei(x.saga)})`).join(', ')}.</p>}
        </Card>
      )}
      <Card><Titlu>Produse vândute, din SAGA</Titlu>
        <div className="mb-2 flex gap-2">{([[7, '7 zile'], [14, '14 zile'], [0, 'Tot']] as const).map(([x, t]) => <button key={x} onClick={() => setN(x)} aria-pressed={n === x} className={clsx('min-h-12 rounded-2xl border px-4 font-bold', n === x ? 'border-jungle bg-leaf' : 'border-line bg-card text-muted')}>{t}</button>)}</div>
        <p className="mb-2 text-sm text-muted">{ziScurt(v.deLa)} – {ziScurt(v.panaLa)}, ultima zi ajunsă în SAGA.</p>
        <ul>{l.map(x => (
          <li key={x.cod} className="py-1.5"><div className="flex gap-3"><span className="min-w-0 flex-1 font-bold">{x.nume}</span><span className="tabular-nums whitespace-nowrap"><b>{x.buc.toLocaleString('ro-RO')}</b> <span className="text-muted">· {lei(x.lei)}</span></span></div>
            <div className="mt-1 h-1.5 rounded-r bg-jungle" style={{ width: `${(x.buc / max) * 100}%` }} aria-hidden /></li>))}</ul>
        {v.produse.length > 15 && <Button variant="ghost" onClick={() => setTot(!tot)}>{tot ? 'Arată primele 15' : `Arată toate (${v.produse.length})`}</Button>}
      </Card>
    </>
  );
}

function Vanzari({ p }: { p: PanouDate }) {
  const v = vanzariPeZi(p.saga, p.rapoarte), c = comparaSaptamani(v, p.data), ult = [...v].reverse();
  const saga = p.saga && p.saga.zile.length > 0 ? <Produse p={p} s={p.saga} /> : null;
  if (!ult.length) return <Card>Nu există încă vânzări din SAGA sau rapoarte de închidere.</Card>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Cifra v={lei(c.acum.total)} t={`ultimele 7 zile (${c.acum.zile} cu vânzări)`} />
        <Cifra v={lei(c.acum.medie)} t="medie pe zi" />
        <Cifra v={c.procent === null ? '—' : `${c.procent > 0 ? '+' : ''}${c.procent}%`} t="media față de cele 7 zile dinainte" />
        <Cifra v={c.acum.bon ? lei(c.acum.bon) : '—'} t="medie pe bon" />
      </div>
      <Card><Titlu>Total pe zi, ultimele 14 zile</Titlu><Grafic r={v.filter(x => x.total > 0)} azi={p.data} /></Card>
      <Card><Titlu>SAGA și raportul de închidere, pe zile</Titlu>
        <table className="w-full text-right text-sm tabular-nums sm:text-base [&_td]:px-1 [&_th]:px-1">
          <thead className="text-muted"><tr><th className="py-2 text-left">Ziua</th><th>SAGA</th><th>Raport</th><th>Diferență</th><th /></tr></thead>
          <tbody>{ult.map(z => <RandZi key={z.data} z={z} azi={p.data} />)}</tbody>
        </table>
      </Card>
      {saga}
      <p className="text-sm text-muted">Totalul pe zi vine din SAGA. Dacă ziua nu a ajuns încă acolo, se folosește suma din raportul de închidere.</p>
    </div>
  );
}

function RandZi({ z, azi }: { z: ZiVanzari; azi: string }) {
  const r = z.raport, scris = r && r.total > 0, nr = (n: number) => n.toLocaleString('ro-RO');
  const dif = z.saga !== null && scris && z.data !== azi ? Math.round((r.total - z.saga) * 100) / 100 : null;
  const casa = r ? ([['card', r.difCard], ['numerar', r.difNumerar]] as const).filter(x => x[1] !== 0) : [];
  return (
    <tr className="border-t border-line">
      <td className="py-1.5 text-left"><span className="whitespace-nowrap">{ziScurt(z.data)}{z.data === azi && ' (azi)'}</span>
        {scris && <span className="block text-xs text-muted">numerar {nr(r.numerar)} · card {nr(r.card)}</span>}
        {casa.length > 0 && <span className="block text-xs font-bold text-clay">la casă: {casa.map(x => `${x[0]} ${nr(x[1])}`).join(', ')}</span>}</td>
      <td className="font-bold">{z.saga === null ? <span className="font-normal text-muted">lipsește</span> : nr(z.saga)}</td>
      <td>{scris ? nr(r.total) : <span className="text-muted">{r ? 'fără sumă' : '–'}</span>}</td>
      <td className={clsx(dif && 'font-bold text-clay')}>{dif === null ? '' : dif > 0 ? `+${nr(dif)}` : nr(dif)}</td>
      <td className="w-11">{r && <Pdf url={r.pdf} />}</td>
    </tr>
  );
}

function Grafic({ r, azi }: { r: ZiVanzari[]; azi: string }) {
  const z = zileContinue(r, azi, 14), [sel, setSel] = useState<string | null>(null);
  const max = Math.max(1, ...z.map(x => x.r?.total ?? 0)), best = z.find(x => x.r?.total === max)?.data;
  const s = z.find(x => x.data === sel);
  return (
    <div onPointerLeave={() => setSel(null)}>
      <p className="mb-2 min-h-6 text-sm" aria-live="polite">{s ? <><b>{ziScurt(s.data)}</b>: {s.r ? `${lei(s.r.total)}, ${s.r.bonuri} bonuri${s.r.saga === null ? ' (din raport)' : ''}` : 'fără vânzări'}</> : <span className="text-muted">Atinge o zi pentru detalii.</span>}</p>
      <div className="flex h-44 items-stretch border-b border-line">
        {z.map(x => (
          <button key={x.data} onPointerEnter={() => setSel(x.data)} onFocus={() => setSel(x.data)} onClick={() => setSel(x.data)} aria-label={`${ziScurt(x.data)}: ${x.r ? lei(x.r.total) : 'fără vânzări'}`}
            className="flex min-w-0 flex-1 flex-col items-center justify-end">
            {x.r && x.data === best && <span className="text-xs font-bold whitespace-nowrap">{x.r.total.toLocaleString('ro-RO', { maximumFractionDigits: 0 })}</span>}
            {x.r ? <span className={clsx('w-[calc(100%-4px)] max-w-6 rounded-t bg-jungle', sel && sel !== x.data && 'opacity-50')} style={{ height: `${(x.r.total / max) * 85}%` }} /> : <span className="pb-1 text-xs text-muted">–</span>}
          </button>
        ))}
      </div>
      <div className="flex pt-1 text-center text-xs text-muted">{z.map((x, i) => <span key={x.data} className="min-w-0 flex-1">{i % 2 ? '' : `${+x.data.slice(8, 10)}.${x.data.slice(5, 7)}`}</span>)}</div>
    </div>
  );
}
