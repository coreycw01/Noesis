'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { motionResponds } from '@/lib/motion';
import type { DeskStarter } from '@/lib/context-desk-suggestions';
import { cn } from '@/lib/utils';

export interface TableRecord { key: string; type: string; label: string }

/** How many pinned records lie on the table; the rest are counted. */
const PINS_SHOWN = 6;
const TILTS = [-1.6, 1.2, -.8, 1.6, -1.2, .8];

/**
 * Ask Noesis: one question under a lamp in a dark room, and nothing beside it.
 * Records are looked up from a line under the card; everything you pin lies
 * below with a thread run to the question, so what will be read is always in
 * sight. An empty room offers places to begin: a question with its records
 * already chosen. Building a set with care is the Context Desk's job.
 */
export function AskReadingTable({
  question, onQuestionChange, suggestedQuestions, pinned, readsCount, onUnpin, onMore,
  query, onQueryChange, suggestions, onAddAllSuggestions, candidates, pinnedKeys, onToggle, typeLabel, ask, starters, onStart, onClear,
}: {
  question: string;
  onQuestionChange: (value: string) => void;
  suggestedQuestions: readonly string[];
  pinned: readonly TableRecord[];
  readsCount: number;
  onUnpin: (record: TableRecord) => void;
  /** Open the full desk, for a set bigger than the table shows. */
  onMore: () => void;
  query: string;
  onQueryChange: (value: string) => void;
  suggestions: readonly { record: TableRecord; why: string }[];
  onAddAllSuggestions: () => void;
  candidates: readonly TableRecord[];
  pinnedKeys: readonly string[];
  onToggle: (record: TableRecord) => void;
  typeLabel: (type: string) => string;
  starters: readonly DeskStarter[];
  onStart: (starter: DeskStarter) => void;
  onClear: () => void;
  /** The real ask control (the AI panel's trigger), dressed as the stamp. */
  ask: ReactNode;
}) {
  const arena = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [threads, setThreads] = useState<{ key: string; d: string }[]>([]);
  const [looking, setLooking] = useState(false);
  const shown = pinned.slice(0, PINS_SHOWN);
  const extra = pinned.length - shown.length;

  /* Threads run from each pin's head to the question card, sagging a little
     like real string. Measured from the page, so they follow any layout. */
  useLayoutEffect(() => {
    const box = arena.current;
    if (!box) return;
    const measure = () => {
      const area = box.getBoundingClientRect();
      const target = card.current?.getBoundingClientRect();
      if (!target || window.innerWidth < 1024) { setThreads([]); return; }
      const cx = target.left + target.width / 2 - area.left, cy = target.top + target.height / 2 - area.top;
      setThreads([...box.querySelectorAll<HTMLElement>('[data-pin]')].map((pin) => {
        const r = pin.getBoundingClientRect();
        const x1 = r.left + r.width / 2 - area.left, y1 = r.top - area.top + 2;
        const x2 = cx + (x1 - cx) * 0.55, y2 = cy + target.height / 2 - 3;
        return { key: pin.dataset.pin!, d: `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)} ${(Math.max(y1, y2) + 10).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}` };
      }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [pinned]);

  /* Picking up a suggested question: a copy of the card flies into the
     question card, then the question is set. Without motion it is set at once. */
  const pickQuestion = (text: string, from: HTMLElement) => {
    const to = card.current?.getBoundingClientRect();
    if (!to || !motionResponds() || typeof from.animate !== 'function') { onQuestionChange(text); return; }
    const start = from.getBoundingClientRect();
    const ghost = from.cloneNode(true) as HTMLElement;
    Object.assign(ghost.style, { position: 'fixed', left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, margin: '0', zIndex: '80', pointerEvents: 'none' });
    document.body.appendChild(ghost);
    const dx = to.left + to.width / 2 - (start.left + start.width / 2), dy = to.top + to.height / 2 - (start.top + start.height / 2);
    ghost.animate([
      { transform: getComputedStyle(from).transform === 'none' ? 'none' : getComputedStyle(from).transform, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(.45)`, opacity: 0 },
    ], { duration: 480, easing: 'cubic-bezier(.3,.7,.2,1)' }).onfinish = () => { ghost.remove(); onQuestionChange(text); };
  };

  const empty = !pinned.length;
  return (
    <div className="noesis-table noesis-table--ask">
      <div ref={arena} className="noesis-table__arena">
        <div className="noesis-table__lamp" aria-hidden="true" />
        <svg className="noesis-table__threads" aria-hidden="true">
          {threads.map(({ key, d }) => <path key={key} d={d} pathLength={1} />)}
        </svg>

        <div ref={card} className="noesis-table__question">
          <label htmlFor="ask-noesis" className="noesis-table__eyebrow">Your question</label>
          <textarea id="ask-noesis" value={question} onChange={(event) => onQuestionChange(event.target.value)}
            placeholder="What do you want to know about your own thinking?" rows={3} />
          <div className="noesis-table__question-foot">
            <span>{empty ? 'Pin at least one record to ask.' : `Noesis will read ${readsCount === pinned.length ? readsCount : `${readsCount} of ${pinned.length}`} ${pinned.length === 1 ? 'record' : 'records'}, and nothing else.`}</span>
            <span className="noesis-table__stamp">{ask}</span>
          </div>
        </div>

        <div className="noesis-table__find" onKeyDown={(event) => { if (event.key === 'Escape' && looking) { event.stopPropagation(); setLooking(false); } }}>
          <div className="noesis-table__search">
            <Search className="size-4" aria-hidden="true" />
            <input value={query} onChange={(event) => onQueryChange(event.target.value)} onFocus={() => setLooking(true)} placeholder="Add a record for Noesis to read" aria-label="Search your records" />
            {looking && <button type="button" aria-label="Close the list" onClick={() => { setLooking(false); onQueryChange(''); }}><X className="size-4" aria-hidden="true" /></button>}
          </div>
          {looking && <div id="ask-found" className="noesis-table__found" role="group" aria-label={query.trim() ? 'Matching records' : 'Recent records'}>
            {candidates.map((record) => {
              const on = pinnedKeys.includes(record.key);
              return (
                <button key={record.key} type="button" aria-pressed={on} className={cn('noesis-table__chip', on && 'noesis-table__chip--on')}
                  style={{ ['--k' as string]: `hsl(var(--kind-${record.type}))` }} onClick={() => onToggle(record)}
                  aria-label={`${on ? 'Unpin' : 'Pin'} ${record.label}, ${typeLabel(record.type)}`}>
                  <i aria-hidden="true" /><span>{record.label}<small>{typeLabel(record.type)}</small></span>{on ? <X className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
                </button>
              );
            })}
            {!candidates.length && <p>Nothing matches that search.</p>}
          </div>}
          {suggestions.length > 0 && !looking && (
            <div className="noesis-table__fits" role="group" aria-label="These fit your question">
              <h3>These fit your question <button type="button" onClick={onAddAllSuggestions}>Pin all {suggestions.length}</button></h3>
              <div>{suggestions.map(({ record, why }) => (
                <button key={record.key} type="button" className="noesis-table__chip noesis-table__chip--suggested" style={{ ['--k' as string]: `hsl(var(--kind-${record.type}))` }}
                  aria-label={`Pin ${record.label}. ${why}`} onClick={() => onToggle(record)}>
                  <i aria-hidden="true" /><span>{record.label}<small>{why}</small></span><Plus className="size-4" aria-hidden="true" />
                </button>
              ))}</div>
            </div>
          )}
        </div>

        {empty && !looking && !question.trim() && starters.length > 0 && (
          <section className="noesis-table__starts" aria-labelledby="ask-starts">
            <h2 id="ask-starts">Or begin from something of yours</h2>
            <div>
              {starters.map((starter) => (
                <button key={starter.keys[0]} type="button" className="noesis-table__card" style={{ ['--tab' as string]: `hsl(var(--kind-${starter.type}))` }} onClick={() => onStart(starter)}>
                  <small>{typeLabel(starter.type)}</small><b>{starter.about}</b><span>{starter.question}</span>
                  <em>Pins this and {starter.keys.length - 1} linked {starter.keys.length === 2 ? 'record' : 'records'}</em>
                </button>
              ))}
            </div>
          </section>
        )}

        {!empty && <>
          <ul className="noesis-table__pins" aria-label="Pinned for Noesis to read">
            {shown.map((record, index) => (
              <li key={record.key} data-pin={record.key} className="noesis-table__pin" style={{ ['--r' as string]: `${TILTS[index]}deg`, ['--k' as string]: `hsl(var(--kind-${record.type}))` }}>
                <small><i aria-hidden="true" />{typeLabel(record.type)}</small>
                <span>{record.label}</span>
                <button type="button" aria-label={`Unpin ${record.label}`} onClick={() => onUnpin(record)}><X className="size-4" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          <div className="noesis-table__under">
            {extra > 0 && <button type="button" onClick={onMore}>+{extra} more on the Context Desk</button>}
            <button type="button" onClick={onClear}>Clear the table</button>
          </div>
          <div className="noesis-table__asks" role="group" aria-label="Questions to ask of these records">
            <span>Ask of these</span>
            {suggestedQuestions.filter((text) => text !== question).slice(0, 4).map((text) => (
              <button key={text} type="button" onClick={(event) => pickQuestion(text, event.currentTarget)}>{text}</button>
            ))}
          </div>
        </>}
      </div>
    </div>
  );
}
