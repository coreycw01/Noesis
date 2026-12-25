'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { motionResponds } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface TableRecord { key: string; type: string; label: string }

/** Where pinned records sit around the question on a wide table, as % of the table. */
const PIN_SPOTS = [[25, 9, -4], [58, 8, 3], [24, 68, 3], [58, 68, -3], [42, 1, 1], [42, 79, -2]] as const;
const CARD_SPOTS = [[2.5, 5, -6], [80, 4, 5], [2.5, 52, 4], [80, 50, -5]] as const;
const CARD_TABS = ['--stage-claim', '--stage-encounter', '--stage-examine', '--stage-act'];

/**
 * Ask Noesis as a reading table: the question is the lit index card in the
 * middle, suggested questions are cards you pick up, and every record it will
 * read is pinned beside it with a thread run to the question. The shelf along
 * the bottom is where records come from: Noesis's suggestions for the
 * question first, then search or recent work.
 */
export function AskReadingTable({
  question, onQuestionChange, suggestedQuestions, pinned, readsCount, onUnpin, onMore,
  query, onQueryChange, suggestions, onAddAllSuggestions, candidates, pinnedKeys, onToggle, typeLabel, ask,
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
  /** The real ask control (the AI panel's trigger), dressed as the stamp. */
  ask: ReactNode;
}) {
  const arena = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [threads, setThreads] = useState<{ key: string; d: string }[]>([]);
  const shown = pinned.slice(0, PIN_SPOTS.length);
  const extra = pinned.length - shown.length;

  /* Threads run from each pin's head to the question card, sagging a little
     like real string. Measured from the page, so they follow any layout. */
  useLayoutEffect(() => {
    const box = arena.current;
    if (!box) return;
    const measure = () => {
      const area = box.getBoundingClientRect();
      const target = card.current?.getBoundingClientRect();
      if (!target || getComputedStyle(box).getPropertyValue('--threads').trim() === 'off') { setThreads([]); return; }
      const cx = target.left + target.width / 2 - area.left, cy = target.top + target.height / 2 - area.top;
      setThreads([...box.querySelectorAll<HTMLElement>('[data-pin]')].map((pin) => {
        const r = pin.getBoundingClientRect();
        const x1 = r.left + r.width / 2 - area.left, y1 = r.top - area.top + 2;
        const x2 = cx + (x1 - cx) * 0.3, y2 = cy + (y1 < cy ? -target.height * 0.32 : target.height * 0.32);
        return { key: pin.dataset.pin!, d: `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)} ${(Math.max(y1, y2) + 36).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}` };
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

  return (
    <div className="noesis-table">
      <div ref={arena} className="noesis-table__arena">
        <div className="noesis-table__lamp" aria-hidden="true" />
        <svg className="noesis-table__threads" aria-hidden="true">
          {threads.map(({ key, d }) => <path key={key} d={d} pathLength={1} />)}
        </svg>

        <div ref={card} className="noesis-table__question">
          <label htmlFor="ask-noesis" className="noesis-table__eyebrow">The question</label>
          <textarea id="ask-noesis" value={question} onChange={(event) => onQuestionChange(event.target.value)}
            placeholder="What should Noesis look at?" rows={3} />
          <div className="noesis-table__question-foot">
            <span>{pinned.length ? `Reads ${readsCount} of ${pinned.length} pinned` : 'Pin a record to read'}</span>
            <span className="noesis-table__stamp">{ask}</span>
          </div>
        </div>

        <div className="noesis-table__cards" aria-label="Suggested questions" role="group">
          {suggestedQuestions.slice(0, CARD_SPOTS.length).map((text, index) => (
            <button key={text} type="button" className="noesis-table__card" aria-pressed={question === text}
              style={{ left: `${CARD_SPOTS[index][0]}%`, top: `${CARD_SPOTS[index][1]}%`, ['--r' as string]: `${CARD_SPOTS[index][2]}deg`, ['--tab' as string]: `hsl(var(${CARD_TABS[index]}))` }}
              onClick={(event) => pickQuestion(text, event.currentTarget)}>
              <span>Suggested question</span>{text}
            </button>
          ))}
        </div>

        <ul className="noesis-table__pins" aria-label="Pinned for Noesis to read">
          {shown.map((record, index) => (
            <li key={record.key} data-pin={record.key} className="noesis-table__pin"
              style={{ left: `${PIN_SPOTS[index][0]}%`, top: `${PIN_SPOTS[index][1]}%`, ['--r' as string]: `${PIN_SPOTS[index][2]}deg`, ['--k' as string]: `hsl(var(--kind-${record.type}))` }}>
              <small><i aria-hidden="true" />{typeLabel(record.type)}</small>
              <span>{record.label}</span>
              <button type="button" aria-label={`Unpin ${record.label}`} onClick={() => onUnpin(record)}><X className="size-3.5" aria-hidden="true" /></button>
            </li>
          ))}
          {extra > 0 && (
            <li className="noesis-table__pin noesis-table__pin--more" style={{ left: '79%', top: '86%', ['--r' as string]: '2deg' }}>
              <button type="button" onClick={onMore}>+{extra} more on the desk</button>
            </li>
          )}
        </ul>
      </div>

      <div className="noesis-table__shelf">
        <div className="noesis-table__search">
          <Search className="size-4" aria-hidden="true" />
          <input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Find a record to pin" aria-label="Search your records" />
        </div>
        {suggestions.length > 0 && (
          <div className="noesis-table__row" role="group" aria-label="Noesis suggests for this question">
            <span className="noesis-table__row-label">Noesis suggests</span>
            {suggestions.map(({ record, why }) => (
              <button key={record.key} type="button" className="noesis-table__chip noesis-table__chip--suggested" style={{ ['--k' as string]: `hsl(var(--kind-${record.type}))` }}
                title={why} aria-label={`Pin ${record.label}. ${why}`} onClick={() => onToggle(record)}>
                <i aria-hidden="true" /><span>{record.label}</span><Plus className="size-3.5" aria-hidden="true" />
              </button>
            ))}
            <button type="button" className="noesis-table__chip noesis-table__chip--all" onClick={onAddAllSuggestions}>Pin all {suggestions.length}</button>
          </div>
        )}
        <div className="noesis-table__row" role="group" aria-label={query.trim() ? 'Matching records' : 'Recent records'}>
          <span className="noesis-table__row-label">{query.trim() ? 'Matching' : suggestions.length ? 'Or recent' : 'Recent'}</span>
          {candidates.map((record) => {
            const on = pinnedKeys.includes(record.key);
            return (
              <button key={record.key} type="button" aria-pressed={on} className={cn('noesis-table__chip', on && 'noesis-table__chip--on')}
                style={{ ['--k' as string]: `hsl(var(--kind-${record.type}))` }} onClick={() => onToggle(record)}
                aria-label={`${on ? 'Unpin' : 'Pin'} ${record.label}, ${typeLabel(record.type)}`}>
                <i aria-hidden="true" /><span>{record.label}</span>
              </button>
            );
          })}
          {!candidates.length && <span className="noesis-table__empty">Nothing matches that search.</span>}
        </div>
      </div>
    </div>
  );
}
