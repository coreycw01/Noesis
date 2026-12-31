'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { loopLatest, LOOP_STAGE_INVITE, LOOP_TODAY_TONE, type LoopDeed, type LoopReading, type LoopStageKey } from '@/lib/loop-today';
import { carSpeed, SECTION, sectionAt, trackLine, trackNameLine, trackPoint, TRACK_LENGTH } from '@/lib/loop-track';
import { motionLevel, motionResponds } from '@/lib/motion';
import { NOESIS_LOOP_LABELS } from '@/lib/noesis-page-definitions';

const LANE = 5.5, CRUISE = 34;

/**
 * The loop, read against today, as a slot-car track. Each stage is a length of
 * it, and the ones you worked in are switched on: their rails glow, and the
 * car picks up speed on them. Hold the controller to race it. Pointing at a
 * stage says what lit it, or offers a first step, and pressing it goes there.
 */
export function LoopToday({ readings, nameOf, onOpen }: {
  readings: LoopReading[];
  /** The record a deed was done to, or undefined when it is gone. */
  nameOf: (deed: LoopDeed) => string | undefined;
  onOpen: (stage: LoopStageKey, deed?: LoopDeed) => void;
}) {
  const id = useId();
  const [pointed, setPointed] = useState<LoopStageKey | null>(null);
  const [held, setHeld] = useState(false), [lap, setLap] = useState<number | null>(null);
  const face = useRef<HTMLDivElement>(null), car = useRef<SVGGElement>(null);
  const short = (text: string) => text.length > 46 ? `${text.slice(0, 44).trimEnd()}…` : text;
  const told = (deed: LoopDeed) => ({ did: deed.did, name: short(nameOf(deed) || 'a record since deleted') });
  const reading = readings.find((item) => item.stage === pointed);
  const latest = loopLatest(readings);
  const shown = reading ? reading.deeds[0] : latest;
  const more = reading ? reading.deeds.length - 1 : 0;
  const lights = readings.map(({ deeds }) => deeds.length ? '1' : '0').join('');
  const parked = (latest ? readings.findIndex(({ stage }) => stage === latest.stage) + .5 : .12) * SECTION;

  const drive = useRef({ far: parked, speed: 0, held: false, started: 0 });
  useEffect(() => {
    const run = drive.current, any = lights.includes('1');
    const place = () => { const { x, y, turn } = trackPoint(run.far, LANE); car.current?.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(turn * 180 / Math.PI).toFixed(1)})`); };
    if (!run.speed) run.far = parked;
    place();
    let frame = 0, last = 0, seen = true;
    const step = (now: number) => {
      const seconds = Math.min(.1, (now - (last || now)) / 1000); last = now;
      const cruise = motionLevel() === 'full' ? CRUISE : 0, go = run.held && motionResponds();
      run.speed = any ? carSpeed(run.speed, seconds, { lit: lights[sectionAt(run.far)] === '1', held: go, cruise }) : 0;
      if (run.speed < .5) run.speed = 0;
      const before = run.far % TRACK_LENGTH; run.far = (run.far + run.speed * seconds) % TRACK_LENGTH;
      // A lap counts from the line to the line with the controller held all the way.
      if (go && run.far < before) { if (run.started) setLap((now - run.started) / 1000); run.started = now; }
      place();
      if (seen && (run.speed || cruise || run.held)) frame = requestAnimationFrame(step); else frame = 0;
    };
    const wake = () => { if (!frame && seen && any) { last = 0; frame = requestAnimationFrame(step); } };
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); });
    if (face.current) watch.observe(face.current);
    const motion = new MutationObserver(wake);
    motion.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    if (held) wake();
    return () => { cancelAnimationFrame(frame); watch.disconnect(); motion.disconnect(); };
  }, [held, lights, parked]);
  const squeeze = (on: boolean) => { drive.current.held = on; if (on) setLap(null); drive.current.started = 0; setHeld(on); };

  const line = trackPoint(0), degrees = (turn: number) => turn * 180 / Math.PI;
  return (
    <section className="noesis-instrument noesis-loop-today" aria-labelledby="loop-today-heading">
      <h2 id="loop-today-heading" className="noesis-eyebrow font-bold">The loop today</h2>
      <div ref={face} className="noesis-loop-today__face" data-held={held || undefined}>
        <svg viewBox="-22 -2 382 300" className="noesis-loop-today__track" role="group" aria-label="The stages you worked in today">
          <path className="noesis-loop-today__kerb" d={trackLine(0, TRACK_LENGTH)} /><path className="noesis-loop-today__stripe" d={trackLine(0, TRACK_LENGTH)} /><path className="noesis-loop-today__base" d={trackLine(0, TRACK_LENGTH)} />
          {readings.map((item, index) => {
            const deed = item.deeds[0], from = index * SECTION + 1.5, to = (index + 1) * SECTION - 1.5;
            const open = () => onOpen(item.stage, deed);
            return (
              <g key={item.stage} className="noesis-loop-today__stage" data-stage-tone={LOOP_TODAY_TONE[item.stage]} data-touched={deed ? '' : undefined} style={{ ['--turn' as string]: index }}
                role="button" tabIndex={0} aria-label={`${NOESIS_LOOP_LABELS[item.stage]}: ${deed ? `${told(deed).did} ${told(deed).name}` : LOOP_STAGE_INVITE[item.stage]}`}
                onClick={open} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } }}
                onMouseEnter={() => setPointed(item.stage)} onMouseLeave={() => setPointed(null)} onFocus={() => setPointed(item.stage)} onBlur={() => setPointed(null)}>
                <path className="noesis-loop-today__hit" d={trackLine(from, to, 8)} />
                <path className="noesis-loop-today__road" d={trackLine(from, to)} />
                {[-LANE, LANE].map((lane) => <g key={lane}><path className="noesis-loop-today__rail" d={trackLine(from, to, lane)} /><path className="noesis-loop-today__slot" d={trackLine(from, to, lane)} /></g>)}
                <path id={`${id}-${index}`} d={trackNameLine(index)} fill="none" />
                <text className="noesis-loop-today__name"><textPath href={`#${id}-${index}`} startOffset="50%">{NOESIS_LOOP_LABELS[item.stage]}</textPath></text>
              </g>
            );
          })}
          <g aria-hidden="true" pointerEvents="none">
            <g transform={`translate(${line.x} ${line.y}) rotate(${degrees(line.turn)})`}>{Array.from({ length: 12 }, (_, i) => <rect key={i} x={i % 2 * 3 - 3} y={-11 + Math.floor(i / 2) * 3.7} width="3" height="3.7" fill={(i + Math.floor(i / 2)) % 2 ? '#f6f1e6' : '#1b1b1e'} />)}</g>
            <g ref={car} className="noesis-loop-today__car">
              <path className="noesis-loop-today__beam" d="M11 -3.4L34 -10V10L11 3.4Z" />
              <g transform="scale(1.18)"><path d="M-8.5-6.6h4v2h-4zM-8.5 4.6h4v2h-4zM4-6h3.6v1.8H4zM4 4.2h3.6V6H4z" fill="#111" /><path className="noesis-loop-today__body" d="M-11-5.2h2.4v.8L-3-5c4-.4 8.5-.2 11.5 1.5Q11-2.2 11.5 0 11 2.2 8.5 3.5C5.5 5.2 1 5.4-3 5l-5.6-.6v.8H-11Z" /><path d="M-2.5-3.2Q1.5-3.7 3.2-2.7 4 0 3.2 2.7 1.5 3.7-2.5 3.2-3.3 0-2.5-3.2Z" fill="#1d2430" /><path d="M-9 0h5.5M5 0h5.5" stroke="#fff" strokeWidth="1.3" opacity=".85" /></g>
            </g>
          </g>
        </svg>
        <p className="noesis-loop-today__says" data-stage-tone={reading ? LOOP_TODAY_TONE[reading.stage] : shown ? LOOP_TODAY_TONE[shown.stage] : undefined}>
          {held || (lap && !reading) ? <><small>{lap ? 'Last lap' : 'First lap'}</small><b>{lap ? `${lap.toFixed(1)} seconds` : 'Go'}</b><small>Every stage you light makes it faster.</small></>
            : shown ? <><small>{told(shown).did}</small><b>{told(shown).name}</b>{more > 0 ? <small>and {more} more</small> : !reading && <small>latest today</small>}</>
              : reading ? <><small>{NOESIS_LOOP_LABELS[reading.stage]}</small><b data-invite="">{LOOP_STAGE_INVITE[reading.stage]}</b></>
                : <><b data-invite="">The power is off</b><small>Make or change something and its stretch of track lights.</small></>}
        </p>
      </div>
      {latest && <button type="button" className="noesis-loop-today__trigger" aria-pressed={held}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); squeeze(true); }} onPointerUp={() => squeeze(false)} onPointerCancel={() => squeeze(false)} onBlur={() => { if (held) squeeze(false); }} onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) { event.preventDefault(); squeeze(true); } }} onKeyUp={(event) => { if (event.key === ' ' || event.key === 'Enter') squeeze(false); }}>
        <svg viewBox="0 0 26 26" aria-hidden="true"><path d="M7 3h10q3 0 3 3v4h-7v3l-2 10q-.4 1.6-2 1.6H6q-2 0-1.7-2L6 12V4q0-1 1-1Z" fill="currentColor" opacity=".85" /><path className="noesis-loop-today__finger" d="M13.5 12h4q.8 2.5-1 5l-3.5-1Z" fill="hsl(var(--accent))" /></svg>
        Hold to race
      </button>}
    </section>
  );
}
