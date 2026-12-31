'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Caliper, CALIPER_LEFT, CALIPER_WIDTH, caliperFrame, JAW_STOPS, jawAt, NARROW_JAW_STOPS, useJaw } from '@/components/shared/Caliper';
import { CALIPER_STEPS, countWords, foldShares, foldWords, LAST_STEP, stepName } from '@/lib/caliper-steps';

/** Type grows a little as the words get fewer. */
const SIZES = [1.2, 1.3, 1.45, 1.55, 1.75];

/**
 * A definition held in the caliper. Drag the jaw and the words between it
 * leave or come back one after another, until the wording kept at the next
 * stop is what's left. `texts` is what is said at each stop, '' where nothing
 * is written yet.
 */
export function CaliperJaws({ texts, at, onSettle, count, over, reach = LAST_STEP, field, missing }: {
  texts: readonly string[];
  at: number;
  /** The jaw was let go at a stop. Answers where it should come to rest. */
  onSettle: (step: number) => number;
  /** The count on the caliper while a field is open; otherwise it counts what shows. */
  count?: number;
  over?: boolean;
  /** The furthest stop that can be pressed. */
  reach?: number;
  /** A field to write in, in place of the words while the jaw is still. */
  field?: ReactNode;
  /** What to show at a stop with no words. */
  missing?: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const narrow = width > 0 && width < 540;
  const jaw = narrow ? 620 : 320, stops = narrow ? NARROW_JAW_STOPS : JAW_STOPS, frame = caliperFrame(jaw);
  const { place, held, moving, slider } = useJaw({ stops, at, onSettle });

  const step = Math.min(LAST_STEP - 1, Math.floor(place)), share = place - step;
  const wide = texts[step].trim(), close = texts[step + 1].trim();
  // Nothing written at one end: the words that are there fade with the jaw instead of being cut.
  const line = useMemo(() => wide && close ? foldWords(wide, close) : foldWords(wide || close, wide || close), [close, wide]);
  const shares = foldShares(line, share), faded = wide && close ? 1 : wide ? 1 - share : share;
  const shown = Math.round(shares.reduce((sum, part) => sum + part, 0) * (faded > .5 ? 1 : 0));
  // The longest word always fits between the jaws, down to a size that can still be read.
  const longest = Math.max(1, ...line.map(({ word }, index) => shares[index] > .5 ? word.length : 0)), room = width * (jawAt(stops, place) - 176) / CALIPER_WIDTH - 34;
  const size = Math.max(.85, Math.min((SIZES[step] + (SIZES[step + 1] - SIZES[step]) * share) * (narrow ? .8 : 1), width ? room / longest / .56 / 16 : 9));

  return <div ref={track} className="noesis-jaws__tool" data-step={at} data-over={over || undefined} data-narrow={narrow || undefined} data-held={held || undefined}
    style={{ ['--from' as string]: 168 - CALIPER_LEFT, ['--wide' as string]: CALIPER_WIDTH, ['--sheet-top' as string]: `${100 * (frame.sheetTop - frame.top) / frame.height}%`, ['--sheet-high' as string]: `${100 * frame.sheetHeight / frame.height}%` }}>
    <Caliper live jaw={jaw} at={jawAt(stops, place)} load={{ kind: 'sheet', count: moving || count === undefined ? shown : count }}>
      <div className="noesis-jaws__gap">
        {field && !moving ? field : !moving && !texts[at].trim() ? <div className="noesis-jaws__missing">{missing}</div>
          : <p className="noesis-jaws__words" style={{ fontSize: `${size.toFixed(3)}rem`, opacity: faded }}><span className="sr-only">{texts[at]}</span><span aria-hidden="true">
            {!share ? wide : share === 1 ? close : line.map(({ word, state }, index) => shares[index] > .01 && <span key={index} data-state={state} style={shares[index] < 1 ? { maxWidth: `${(word.length * .62 + .5) * shares[index]}em`, opacity: shares[index] } : undefined}>{word}{' '}</span>)}
          </span></p>}
      </div>
      <div {...slider} className="noesis-jaws__slide" aria-valuetext={`${stepName(at)}: ${texts[at].trim() || 'nothing written'}`} />
    </Caliper>
    <div className="noesis-jaws__stops" role="group" aria-label="How many words">
      {CALIPER_STEPS.map((limit, stop) => <button key={limit} type="button" aria-current={stop === Math.round(place) || undefined} data-written={countWords(texts[stop]) > 0 || undefined} aria-label={`Move the jaw to ${stepName(stop)}`}
        style={{ left: `${100 * (stops[stop] - CALIPER_LEFT) / CALIPER_WIDTH}%` }} disabled={stop > at && stop > reach} onClick={() => onSettle(stop)}>{limit}</button>)}
    </div>
  </div>;
}
