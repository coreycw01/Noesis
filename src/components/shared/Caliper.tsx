'use client';

import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { motionResponds } from '@/lib/motion';

type Master = (name: string, options: object) => string;
/** What sits between the jaws: a block for each word, or a sheet to write on. */
export type CaliperLoad = { kind: 'blocks'; count: number; total: number } | { kind: 'sheet'; count: number };
export interface CaliperShape { /** Length of the jaws. */ jaw: number; load: CaliperLoad; /** Where the jaw is: words kept, or a place along the beam for a sheet. */ at: number }

/** The drawing's own frame: how wide it is, where the beam lies and where the sheet sits. */
export const CALIPER_LEFT = 60, CALIPER_WIDTH = 910;
export function caliperFrame(jaw: number) {
  const beam = 550 + jaw / 2, sheet = jaw - 40;
  return { top: beam - 82 - jaw - 24, height: jaw + 200, sheetTop: beam - 82 - sheet, sheetHeight: sheet };
}

/**
 * The app's one caliper. Every page that measures words draws this: the
 * Thinking Room's own instrument, beam on the table and jaws up, from the
 * shared masters. The markup is made from numbers alone; nothing a person
 * writes goes into it. The jaw glides to a new place where motion is on.
 * While it moves, `--jaw` on the frame says where it is, so a page can lay a
 * field between the jaws.
 */
export function Caliper({ jaw, load, at, className, frameRef, children }: CaliperShape & { className?: string; frameRef?: Ref<HTMLDivElement>; children?: ReactNode }) {
  const holder = useRef<HTMLDivElement>(null);
  const shown = useRef<number | null>(null);
  const [draw, setDraw] = useState<Master | null>(null);
  const { kind, count } = load, total = load.kind === 'blocks' ? load.total : 0;
  const { top, height } = caliperFrame(jaw);

  useEffect(() => {
    let live = true;
    // The drawing is decoration: if it can't load, writing and saving still work.
    import('../../../prototypes/instruments/masters.js').then((loaded) => { if (live) setDraw(() => ((loaded.default ?? loaded) as unknown as { svg: Master }).svg); }, () => undefined);
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const node = holder.current;
    if (!node) return;
    const from = shown.current;
    const paint = (value: number) => {
      shown.current = value;
      node.parentElement?.style.setProperty('--jaw', String(value));
      if (draw) node.innerHTML = draw('caliper', {
        night: document.documentElement.classList.contains('dark'), way: 'up', jaw, uid: 'caliper',
        ...(kind === 'sheet' ? { say: { x: value, lines: [], count } } : { tally: { left: value, count, total: Math.max(total, count) } }),
      }).replace(/viewBox="[^"]*"/, `viewBox="${CALIPER_LEFT} ${top} ${CALIPER_WIDTH} ${height}"`);
    };
    if (from === null || from === at || !motionResponds()) { paint(at); return; }
    let frame = 0, start = 0;
    const step = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / 380);
      paint(from + (at - from) * t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [at, count, draw, height, jaw, kind, top, total]);

  return <div ref={frameRef} className={`noesis-caliper-tool ${className ?? ''}`} style={{ aspectRatio: `${CALIPER_WIDTH} / ${height}` }}>
    <div ref={holder} className="noesis-caliper-tool__drawing" aria-hidden="true" />
    {children}
  </div>;
}

/** The same caliper as a card's small mark: its words are the blocks between the jaws. */
export function CaliperMark({ words }: { words: number }) {
  const blocks = Math.min(20, words), jaw = 22 + blocks * 8 + 1;
  return (
    <svg className="noesis-concept-caliper" viewBox="0 0 226 34" aria-hidden="true">
      <path d="M8 27V8l12-6v25Z" />
      <rect x="8" y="23" width="212" height="8" rx="1.5" />
      {Array.from({ length: blocks }, (_, index) => <rect key={index} className="noesis-concept-caliper__word" x={22 + index * 8} y="11" width="6" height="10" rx="1.5" />)}
      <g className="noesis-concept-caliper__slider"><path d={`M${jaw} 27V2l12 6v19Z`} /><rect x={jaw - 2} y="20" width="22" height="13" rx="2" /></g>
    </svg>
  );
}
