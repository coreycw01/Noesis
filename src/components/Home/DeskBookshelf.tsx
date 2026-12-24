'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import type { Media } from '@/lib/types';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';

type Order = 'recent' | 'marked';
const ORDER_KEY = 'noesis:desk-shelf-order';
const time = (value?: string) => { const at = value ? Date.parse(value) : NaN; return Number.isFinite(at) ? at : 0; };
/* A steady number per title, so a book keeps its height and colour between visits. */
const seed = (text: string) => { let h = 7; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/**
 * A small shelf of the sources you are reading, as book spines. Recent puts
 * the last touched first; Most marked puts the ones you annotated most. A
 * spine lifts under the pointer and opens its source. With no sources the
 * shelf still stands, with a ghost book that adds one.
 */
export function DeskBookshelf({ media, onOpen, onAdd }: { media: Media[]; onOpen: (id: string) => void; onAdd: () => void }) {
  const [order, setOrder] = useState<Order>(() => readBrowserPreference(ORDER_KEY) === 'marked' ? 'marked' : 'recent');
  const choose = (next: Order) => { setOrder(next); writeBrowserPreference(ORDER_KEY, next); };
  const books = useMemo(() => [...media]
    .sort((a, b) => order === 'marked'
      ? (b.annotations?.length || 0) - (a.annotations?.length || 0) || time(b.dateUpdated || b.dateAdded) - time(a.dateUpdated || a.dateAdded)
      : time(b.dateUpdated || b.dateAdded) - time(a.dateUpdated || a.dateAdded))
    .slice(0, 12), [media, order]);

  return (
    <section className="noesis-shelf" aria-labelledby="desk-shelf">
      <div className="noesis-shelf__top">
        <h2 id="desk-shelf" className="noesis-eyebrow font-bold">On the shelf</h2>
        <div className="noesis-shelf__order" role="group" aria-label="Order the shelf">
          {(['recent', 'marked'] as const).map(id => (
            <button key={id} type="button" aria-pressed={order === id} onClick={() => choose(id)}>{id === 'recent' ? 'Recent' : 'Most marked'}</button>
          ))}
        </div>
      </div>
      <div className="noesis-shelf__books">
        {books.map(book => {
          const n = seed(book.title || book.id);
          const marks = book.annotations?.length || 0;
          return (
            <button key={book.id} type="button" className="noesis-shelf__book" onClick={() => onOpen(book.id)}
              style={{ ['--h' as string]: `${78 + (n % 5) * 6}%`, ['--hue' as string]: `${[24, 152, 212, 340, 42, 268][n % 6]}` }}
              aria-label={`${book.title}${book.creator ? `, ${book.creator}` : ''}${marks ? `, ${marks} ${marks === 1 ? 'mark' : 'marks'}` : ''}`}
              title={book.creator ? `${book.title}, ${book.creator}` : book.title}>
              <span className="noesis-shelf__spine" aria-hidden="true"><span className="noesis-shelf__title">{book.title}</span>{book.creator && <span className="noesis-shelf__author">{book.creator}</span>}</span>
              {order === 'marked' && marks > 0 && <span className="noesis-shelf__marks" aria-hidden="true">{marks}</span>}
            </button>
          );
        })}
        <button type="button" className="noesis-shelf__book noesis-shelf__book--ghost" onClick={onAdd} aria-label="Add a source">
          <Plus className="size-4" aria-hidden="true" />
          {!books.length && <span className="noesis-shelf__spine">Add a source</span>}
        </button>
      </div>
      <div className="noesis-shelf__plank" aria-hidden="true" />
    </section>
  );
}
