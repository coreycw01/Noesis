'use client';

import { useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motionResponds } from '@/lib/motion';

export interface BookPage { id: string; line: string; page: ReactNode }

/**
 * One source's notes as a pocket notebook lying open: what it is a notebook of
 * and a list of its lines on the left, one note to a page on the right.
 * Turning a page turns to the next note. The Library's books are covers on a
 * shelf; this is the notebook kept beside them.
 */
export function AnnotationBook({ title, about, pages, action }: { title: string; about: string; pages: readonly BookPage[]; action: ReactNode }) {
  const [openId, setOpenId] = useState(pages[0]?.id);
  const [leaf, setLeaf] = useState<{ from: BookPage; under?: BookPage; way: 'on' | 'back'; key: number } | null>(null);
  const touch = useRef<number | null>(null);
  // A page filtered away or deleted leaves the book open at the nearest one.
  const last = useRef(0);
  const found = pages.findIndex((item) => item.id === openId);
  const at = found >= 0 ? found : Math.min(last.current, pages.length - 1);
  last.current = at;
  const open = pages[at];
  if (!open) return null;

  const turn = (to: number) => {
    if (to === at || to < 0 || to >= pages.length) return;
    if (motionResponds()) setLeaf({ from: to > at ? open : pages[to], under: to < at ? open : undefined, way: to > at ? 'on' : 'back', key: Date.now() });
    setOpenId(pages[to].id);
  };
  const headingId = `notebook-${pages[0].id}`;
  return (
    <section className="noesis-notebook" aria-labelledby={headingId}
      onKeyDown={(event) => {
        if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [role="menu"]')) return;
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); turn(at + (event.key === 'ArrowRight' ? 1 : -1)); }
      }}
      onTouchStart={(event) => { touch.current = event.touches[0].clientX; }}
      onTouchEnd={(event) => { const moved = event.changedTouches[0].clientX - (touch.current ?? event.changedTouches[0].clientX); touch.current = null; if (Math.abs(moved) > 48) turn(at + (moved < 0 ? 1 : -1)); }}>
      <div className="noesis-notebook__inside">
        <h2 id={headingId}>{title}</h2>
        <p>{about}</p>
        <ol>
          {pages.map((item, index) => <li key={item.id}><button type="button" aria-current={index === at ? 'page' : undefined} onClick={() => turn(index)}><i>{index + 1}</i><span>{item.line}</span></button></li>)}
        </ol>
        <div className="noesis-notebook__action">{action}</div>
      </div>
      <div className="noesis-notebook__right">
        <div key={(leaf?.under ?? open).id} className="noesis-notebook__page">{(leaf?.under ?? open).page}</div>
        {leaf && <div key={leaf.key} className="noesis-notebook__leaf" data-way={leaf.way} aria-hidden="true" inert onAnimationEnd={(event) => { if (event.target === event.currentTarget) setLeaf(null); }}>
          <div className="noesis-notebook__page">{leaf.from.page}</div><div className="noesis-notebook__back" />
        </div>}
        <div className="noesis-notebook__turn">
          <button type="button" aria-label="Previous note" disabled={at === 0} onClick={() => turn(at - 1)}><ChevronLeft className="size-5" aria-hidden="true" /></button>
          <span aria-live="polite">{at + 1} of {pages.length}</span>
          <button type="button" aria-label="Next note" disabled={at === pages.length - 1} onClick={() => turn(at + 1)}><ChevronRight className="size-5" aria-hidden="true" /></button>
        </div>
      </div>
    </section>
  );
}
