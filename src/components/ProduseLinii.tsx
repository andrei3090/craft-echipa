import { clsx } from 'clsx';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { curata } from '../lib/inventar';
import { cantitate, cauta, type Linie } from '../lib/stoc';
import type { ProdusInventar } from '../lib/types';
import { inputCls } from './ui';

/** Pick products from the stock list and write how many. Same names as in the weekly count, so nothing gets mixed up. */
export function ProduseLinii({ produse, linii, onChange, tried }: { produse: ProdusInventar[]; linii: Linie[]; onChange: (l: Linie[]) => void; tried: boolean }) {
  const [text, setText] = useState('');
  const gasite = cauta(produse, text).filter(p => !linii.some(l => l.cod === p.cod));
  const add = (l: Omit<Linie, 'q'>) => { onChange([...linii, { ...l, q: '' }]); setText(''); };
  const liber = text.trim();

  return (
    <div>
      <div className="mb-3 space-y-2">
        {linii.map((l, i) => {
          const lipsa = tried && !(cantitate(l.q) > 0);
          return (
            <div key={`${l.cod}-${l.nume}`} className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3">
              <span className="min-w-0 flex-1 font-extrabold leading-snug">{l.nume}</span>
              <input inputMode="decimal" value={l.q} aria-label={`Cantitate: ${l.nume}`} placeholder="cât?"
                onChange={e => onChange(linii.map((x, j) => (j === i ? { ...x, q: curata(e.target.value) } : x)))}
                className={clsx(inputCls, '!w-24 !px-2 text-center text-xl font-extrabold', lipsa && 'border-clay')} />
              <span className="w-8 text-muted">{l.um}</span>
              <button type="button" onClick={() => onChange(linii.filter((_, j) => j !== i))} aria-label={`Scoate: ${l.nume}`} className="grid size-11 place-items-center rounded-2xl border border-line bg-white"><X className="size-5" /></button>
            </div>
          );
        })}
      </div>
      <label className="block">
        <span className="mb-1 block font-bold">{linii.length ? 'Încă un produs' : 'Ce produs?'}</span>
        <input value={text} onChange={e => setText(e.target.value)} placeholder="Scrie câteva litere: croissant, lapte…" autoComplete="off" className={clsx(inputCls, tried && !linii.length && 'border-clay')} />
      </label>
      {liber && (
        <div className="mt-2 space-y-2">
          {gasite.map(p => (
            <button key={p.cod} type="button" onClick={() => add({ cod: p.cod, nume: p.nume, um: p.um })} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-3 text-left active:scale-[.99]">
              <Plus className="size-5 flex-none text-jungle" />
              <span><span className="block font-bold leading-snug">{p.nume}</span>{p.nota && <span className="block text-sm text-muted">{p.nota}</span>}</span>
            </button>
          ))}
          {!linii.some(l => l.nume === liber) && (
            <button type="button" onClick={() => add({ cod: '', nume: liber, um: 'buc' })} className="w-full rounded-2xl border border-dashed border-line p-3 text-left text-muted">Nu e în listă: adaugă „{liber}”</button>
          )}
        </div>
      )}
    </div>
  );
}
