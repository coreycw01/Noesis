'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import type { Media } from '@/lib/types';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';

export type ShelfOrder = 'worked' | 'opened' | 'created' | 'consumed' | 'marked' | 'custom';
export const SHELF_ORDERS: { id: ShelfOrder; label: string }[] = [
  { id: 'worked', label: 'Recently worked on' },
  { id: 'opened', label: 'Recently opened' },
  { id: 'created', label: 'Recently added' },
  { id: 'consumed', label: 'Recently consumed' },
  { id: 'marked', label: 'Most marked' },
  { id: 'custom', label: 'My picks' },
];
const ORDER_KEY = 'noesis:desk-shelf-order';
const PICKS_KEY = 'noesis:desk-shelf-picks';
const OPENED_KEY = 'noesis:sources-opened';
const time = (value?: string) => { const at = value ? Date.parse(value) : NaN; return Number.isFinite(at) ? at : 0; };
const seed = (text: string) => { let h = 7; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const readJson = <T,>(key: string, fallback: T): T => { try { const raw = readBrowserPreference(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };

/** Remember, on this device, when a source was opened, for the shelf's Recently opened. */
export function noteSourceOpened(id: string) {
  const opened = readJson<Record<string, number>>(OPENED_KEY, {});
  opened[id] = Date.now();
  const recent = Object.entries(opened).sort((a, b) => b[1] - a[1]).slice(0, 60);
  writeBrowserPreference(OPENED_KEY, JSON.stringify(Object.fromEntries(recent)));
}

const workedOn = (book: Media) => Math.max(time(book.dateUpdated), ...(book.annotations || []).map(a => time(a.date)), time(book.dateAdded));

/**
 * A small shelf of your sources as book spines. Choose what fills it: what
 * you worked on, opened, added or consumed most recently, what you marked
 * most, or books you pick yourself. A spine lifts under the pointer and opens
 * its source; with nothing to show, a ghost book adds one.
 */
export function DeskBookshelf({ media, onOpen, onAdd }: { media: Media[]; onOpen: (id: string) => void; onAdd: () => void }) {
  const [order, setOrder] = useState<ShelfOrder>(() => { const v = readBrowserPreference(ORDER_KEY); return SHELF_ORDERS.some(o => o.id === v) ? v as ShelfOrder : v === 'recent' ? 'worked' : 'worked'; });
  const [picks, setPicks] = useState<string[]>(() => readJson<string[]>(PICKS_KEY, []));
  const [picking, setPicking] = useState(false);
  const choose = (next: ShelfOrder) => { setOrder(next); writeBrowserPreference(ORDER_KEY, next); if (next === 'custom' && !picks.length) setPicking(true); };
  const togglePick = (id: string) => setPicks(current => {
    const next = current.includes(id) ? current.filter(x => x !== id) : [...current, id].slice(0, 12);
    writeBrowserPreference(PICKS_KEY, JSON.stringify(next));
    return next;
  });

  const books = useMemo(() => {
    const byTime = (score: (b: Media) => number) => [...media].sort((a, b) => score(b) - score(a));
    if (order === 'custom') return picks.map(id => media.find(m => m.id === id)).filter((m): m is Media => Boolean(m));
    if (order === 'opened') { const opened = readJson<Record<string, number>>(OPENED_KEY, {}); return byTime(b => opened[b.id] || 0).filter(b => opened[b.id]).slice(0, 12); }
    if (order === 'created') return byTime(b => time(b.dateAdded)).slice(0, 12);
    if (order === 'consumed') return byTime(b => time(b.dateUpdated || b.dateAdded)).filter(b => b.status === 'Consuming' || b.status === 'Finished')
      .sort((a, b) => Number(b.status === 'Consuming') - Number(a.status === 'Consuming')).slice(0, 12);
    if (order === 'marked') return byTime(b => (b.annotations?.length || 0) * 1e13 + workedOn(b)).slice(0, 12);
    return byTime(workedOn).slice(0, 12);
  }, [media, order, picks]);
  const empty = order === 'opened' ? 'Sources you open will stand here.' : order === 'consumed' ? 'Nothing being read or finished yet.' : order === 'custom' ? 'Pick the books for your shelf.' : '';
  const open = (id: string) => { noteSourceOpened(id); onOpen(id); };

  return (
    <section className="noesis-shelf" aria-labelledby="desk-shelf">
      <div className="noesis-shelf__top">
        <h2 id="desk-shelf" className="noesis-eyebrow font-bold">On the shelf</h2>
        <div className="flex items-center gap-1.5">
          <select className="noesis-shelf__select" aria-label="What fills the shelf" value={order} onChange={e => choose(e.target.value as ShelfOrder)}>
            {SHELF_ORDERS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
          {order === 'custom' && <button type="button" className="noesis-shelf__edit" aria-expanded={picking} onClick={() => setPicking(!picking)}>{picking ? 'Done' : 'Choose books'}</button>}
        </div>
      </div>
      {picking && order === 'custom' ? (
        <ul className="noesis-shelf__picker" aria-label="Choose books for your shelf">
          {media.map(book => (
            <li key={book.id}><label><input type="checkbox" checked={picks.includes(book.id)} disabled={!picks.includes(book.id) && picks.length >= 12} onChange={() => togglePick(book.id)} /> <span>{book.title}</span></label></li>
          ))}
        </ul>
      ) : (
      <div className="noesis-shelf__books">
        {books.map(book => {
          const n = seed(book.title || book.id);
          const marks = book.annotations?.length || 0;
          return (
            <button key={book.id} type="button" className="noesis-shelf__book" onClick={() => open(book.id)}
              style={{ ['--h' as string]: `${78 + (n % 5) * 6}%`, ['--hue' as string]: `${[24, 152, 212, 340, 42, 268][n % 6]}` }}
              aria-label={`${book.title}${book.creator ? `, ${book.creator}` : ''}${marks ? `, ${marks} ${marks === 1 ? 'mark' : 'marks'}` : ''}`}
              title={book.creator ? `${book.title}, ${book.creator}` : book.title}>
              <span className="noesis-shelf__spine" aria-hidden="true"><span className="noesis-shelf__title">{book.title}</span>{book.creator && <span className="noesis-shelf__author">{book.creator}</span>}</span>
              {order === 'marked' && marks > 0 && <span className="noesis-shelf__marks" aria-hidden="true">{marks}</span>}
            </button>
          );
        })}
        {!books.length && empty && <p className="noesis-shelf__empty">{empty}</p>}
        <button type="button" className="noesis-shelf__book noesis-shelf__book--ghost" onClick={order === 'custom' ? () => setPicking(true) : onAdd} aria-label={order === 'custom' ? 'Choose books for your shelf' : 'Add a source'}>
          <Plus className="size-4" aria-hidden="true" />
          {!media.length && <span className="noesis-shelf__spine">Add a source</span>}
        </button>
      </div>
      )}
      <div className="noesis-shelf__plank" aria-hidden="true" />
    </section>
  );
}
