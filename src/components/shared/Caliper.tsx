'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react';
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
export function Caliper({ jaw, load, at, live, className, frameRef, children }: CaliperShape & { /** The page moves the jaw itself, so it is drawn where it is told at once. */ live?: boolean; className?: string; frameRef?: Ref<HTMLDivElement>; children?: ReactNode }) {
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
    if (from === null || from === at || live || !motionResponds()) { paint(at); return; }
    let frame = 0, start = 0;
    const step = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / 380);
      paint(from + (at - from) * t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [at, count, draw, height, jaw, kind, live, top, total]);

  return <div ref={frameRef} className={`noesis-caliper-tool ${className ?? ''}`} style={{ aspectRatio: `${CALIPER_WIDTH} / ${height}` }}>
    <div ref={holder} className="noesis-caliper-tool__drawing" aria-hidden="true" />
    {children}
  </div>;
}

/** Where the jaw stops along the beam for 40, 20, 10, 5 and 1 words. A phone's caliper has longer jaws set closer. */
export const JAW_STOPS = [806, 690, 580, 475, 380], NARROW_JAW_STOPS = [806, 750, 690, 630, 570];
/** A place between stops, 1.5 being halfway from the second to the third, as a place on the beam. */
export const jawAt = (stops: readonly number[], place: number) => { const step = Math.min(stops.length - 2, Math.max(0, Math.floor(place))); return stops[step] + (stops[step + 1] - stops[step]) * (place - step); };
const placeAt = (stops: readonly number[], beam: number) => {
  if (beam >= stops[0]) return 0;
  const step = stops.findIndex((stop, index) => index > 0 && beam >= stop);
  return step < 0 ? stops.length - 1 : step - 1 + (stops[step - 1] - beam) / (stops[step - 1] - stops[step]);
};

/**
 * A jaw you drag. It follows the pointer anywhere along the beam and, let go,
 * slides to the nearest stop; `onSettle` hears which. `place` is where it is
 * now, in fractions of a stop, so what lies between the jaws can move with it.
 */
export function useJaw({ stops, at, onSettle }: { stops: readonly number[]; at: number; /** Says where the jaw should come to rest. */ onSettle: (step: number) => number }) {
  const [place, setPlace] = useState(at), [held, setHeld] = useState(false);
  const now = useRef(at), frame = useRef(0), grip = useRef<number | null>(null);
  const put = useCallback((next: number) => { now.current = next; setPlace(next); }, []);
  const glide = useCallback((to: number) => {
    cancelAnimationFrame(frame.current);
    const from = now.current;
    if (from === to || !motionResponds()) { put(to); return; }
    const long = Math.min(620, 260 + 130 * Math.abs(to - from));
    let start = 0;
    const step = (time: number) => { start ||= time; const t = Math.min(1, (time - start) / long); put(from + (to - from) * (1 - (1 - t) ** 3)); if (t < 1) frame.current = requestAnimationFrame(step); };
    frame.current = requestAnimationFrame(step);
  }, [put]);
  useEffect(() => { if (grip.current === null) glide(at); }, [at, glide]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const beamAt = (event: PointerEvent<HTMLElement>) => { const box = event.currentTarget.parentElement!.getBoundingClientRect(); return CALIPER_LEFT + (event.clientX - box.left) / box.width * CALIPER_WIDTH; };
  const letGo = () => { if (grip.current === null) return; grip.current = null; setHeld(false); glide(onSettle(Math.round(now.current))); };
  return { place, held, moving: held || place !== at, slider: {
    role: 'slider', tabIndex: 0, 'aria-label': 'Sliding jaw', 'aria-valuemin': 0, 'aria-valuemax': stops.length - 1, 'aria-valuenow': at,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const step = { ArrowLeft: at + 1, ArrowDown: at + 1, ArrowRight: at - 1, ArrowUp: at - 1, Home: 0, End: stops.length - 1 }[event.key];
      if (step !== undefined) { event.preventDefault(); onSettle(Math.max(0, Math.min(stops.length - 1, step))); }
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => { if (event.button) return; cancelAnimationFrame(frame.current); event.currentTarget.setPointerCapture(event.pointerId); grip.current = beamAt(event) - jawAt(stops, now.current); setHeld(true); },
    onPointerMove: (event: PointerEvent<HTMLElement>) => { if (grip.current !== null) put(placeAt(stops, beamAt(event) - grip.current)); },
    onPointerUp: letGo, onPointerCancel: letGo,
  } as const };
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
