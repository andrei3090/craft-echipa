import { clsx } from 'clsx';
import { useState } from 'react';
import { Button, Card, PageTitle, Progress, SaveBar, inputCls } from '../components/ui';
import { curata, goale, lunea, nuAvem, numarat, totalProdus, type Numaratoare } from '../lib/inventar';
import { go } from '../lib/route';
import { azi, newId, oraAcum, useDraft } from '../lib/session';
import { useAvatare } from '../lib/status';
import type { Continut, ProdusInventar, Stare } from '../lib/types';
import { useSave } from '../lib/useSave';

type Draft = { start: string; val: Record<string, Numaratoare>; obs: string };

// Weekly stock count. It is blind on purpose: the app never shows the expected stock or the last count.
export default function Inventar({ c, stare }: { c: Continut; stare?: Stare }) {
  const inv = c.inventar;
  const [draft, setDraft, clear] = useDraft<Draft>(`W:inventar:${lunea(azi())}`, { start: '', val: {}, obs: '' });
  const [grupa, setGrupa] = useState(0);
  const [tried, setTried] = useState(false);
  const { save, busy } = useSave();
  const av = useAvatare();
  if (!inv) return <PageTitle emoji="📦" title="Inventar" sub="Lista de numărat nu s-a încărcat încă. Închide și deschide aplicația." />;

  const toate = inv.grupe.flatMap(g => g.produse);
  const lipsa = (p: ProdusInventar[]) => p.filter(x => !numarat(x, draft.val[x.cod])).length;
  const ramase = lipsa(toate);
  const g = inv.grupe[grupa];
  const gata = stare?.inventar;

  const put = (cod: string, v: Numaratoare) => setDraft(d => ({ ...d, start: d.start || new Date().toISOString(), val: { ...d.val, [cod]: v } }));
  const goGrupa = (i: number) => { setGrupa(i); scrollTo(0, 0); };

  const submit = async () => {
    setTried(true);
    if (ramase) { goGrupa(inv.grupe.findIndex(x => lipsa(x.produse) > 0)); return; }
    const ok = await save({
      id: newId('inventar'), tip: 'inventar', titlu: 'Inventar săptămânal',
      continut: {
        inceput: draft.start, terminat: oraAcum(), observatii: draft.obs,
        produse: inv.grupe.flatMap(x => x.produse.map(p => ({
          g: x.nume, cod: p.cod, nume: p.nume, um: p.um, total: totalProdus(p, draft.val[p.cod]),
          detaliu: p.campuri.filter(f => draft.val[p.cod]?.[f.id]).map(f => `${f.label}: ${draft.val[p.cod][f.id]}`).join(' · '),
        }))),
      },
    });
    if (ok) { clear(); go('azi'); }
  };

  return (
    <div>
      <PageTitle emoji="📦" title="Inventarul săptămânii" sub={inv.cand} />
      {gata && <Card tone="leaf" className="mb-4">Săptămâna aceasta a numărat {av(gata.avatar).emoji} {av(gata.avatar).nume}, pe {gata.data.slice(8, 10)}.{gata.data.slice(5, 7)}. Numeri din nou doar dacă îți cere Andrei.</Card>}
      <Card className="mb-4">
        <ul className="list-disc space-y-1 pl-5">{inv.reguli.map(r => <li key={r}>{r}</li>)}</ul>
      </Card>
      <div className="mb-3"><Progress done={toate.length - ramase} total={toate.length} /></div>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {inv.grupe.map((x, i) => {
          const r = lipsa(x.produse);
          return (
            <button key={x.id} onClick={() => goGrupa(i)} aria-pressed={i === grupa}
              className={clsx('rounded-2xl border p-2 text-center font-extrabold', i === grupa ? 'border-jungle bg-jungle text-white' : r === 0 ? 'border-[#cfe0d3] bg-leaf' : 'border-line bg-card')}>
              <span className="block text-2xl" aria-hidden>{x.emoji}</span>
              <span className="block text-sm leading-tight">{x.nume}</span>
              <span className="block text-sm font-bold opacity-80">{r === 0 ? '✔ gata' : `${x.produse.length - r}/${x.produse.length}`}</span>
            </button>
          );
        })}
      </div>
      <div className="space-y-3">
        {g.produse.map(p => {
          const v = draft.val[p.cod];
          const ok = numarat(p, v);
          const gol = goale(p, v);
          const inceput = !ok && gol.length < p.campuri.length;   // some places counted, some not
          const zero = ok && totalProdus(p, v) === 0;
          return (
            <Card key={p.cod} tone={ok ? 'leaf' : tried || inceput ? 'clay' : undefined} className="!p-3 sm:!p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-48 flex-1 self-center">
                  <div className="font-extrabold leading-snug">{p.nume}</div>
                  {p.nota && <div className="text-sm text-muted">{p.nota}</div>}
                  {inceput && <div className="text-sm font-bold text-clay">Mai completează: {gol.join(', ')}. Scrie 0 dacă nu e nimic.</div>}
                </div>
                {p.campuri.map(f => (
                  <label key={f.id} className="block w-28 flex-1 sm:flex-none">
                    <span className="mb-1 block text-sm font-bold text-muted">{f.label}</span>
                    <input inputMode="decimal" value={v?.[f.id] ?? ''} aria-label={`${p.nume}, ${f.label}`}
                      onChange={e => put(p.cod, { ...v, [f.id]: curata(e.target.value) })}
                      className={clsx(inputCls, '!px-2 text-center text-xl font-extrabold')} />
                  </label>
                ))}
                <button onClick={() => put(p.cod, zero ? {} : nuAvem(p))} aria-pressed={zero} aria-label={`Nu avem: ${p.nume}`}
                  className={clsx('min-h-[3.4rem] w-20 rounded-2xl border text-sm font-bold', zero ? 'border-jungle bg-jungle text-white' : 'border-line bg-white text-muted')}>Nu avem</button>
              </div>
            </Card>
          );
        })}
      </div>
      {grupa === inv.grupe.length - 1 && (
        <label className="mt-4 block">
          <span className="mb-1 block font-bold">Observații</span>
          <textarea rows={3} value={draft.obs} onChange={e => setDraft(d => ({ ...d, obs: e.target.value }))} className={inputCls}
            placeholder="Ex.: 2 croissante rupte, o cutie de lapte expirată" />
        </label>
      )}
      {tried && ramase > 0 && <p className="mt-4 font-bold text-clay">{ramase === 1 ? 'Mai e un produs neterminat' : `Mai sunt ${ramase} ${ramase % 100 >= 20 || ramase % 100 === 0 ? 'de ' : ''}produse neterminate`}. Completează toate câmpurile; dacă un produs nu mai e deloc, apasă „Nu avem”.</p>}
      <SaveBar>
        {grupa < inv.grupe.length - 1 && <Button variant="ghost" onClick={() => goGrupa(grupa + 1)}>Mai departe: {inv.grupe[grupa + 1].nume}</Button>}
        <Button onClick={submit} busy={busy}>Salvează inventarul</Button>
      </SaveBar>
    </div>
  );
}
