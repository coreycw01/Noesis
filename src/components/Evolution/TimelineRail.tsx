"use client";

import React, { useId, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/* The rail is the one reading of history that holds the future. The change
   feed below it answers "what changed"; it can never answer "when", or how far
   apart two things were, or that a letter is waiting six months out. Three
   bands carry that, and the band is the meaning:

   above the line  every record, as the glyph of its own kind, packed into lanes
   on the line     an echo, ringing at the day it was answered, with an arc
                   dipping back to the thing it answered
   below the ground a capsule, buried at the day it was sealed, with a thread
                   running right to the day it opens

   A capsule has a date you chose. An echo has a date you did not. That is the
   whole difference between them, and the two bands say it without a word. */

export type RailRecord = { id: string; title: string; date: string; tone: string; kindLabel: string };
export type RailEcho = { id: string; summary: string; occurredAt: string; answeredAt: string };
export type RailCapsule = { id: string; title: string; sealedAt: string; opensAt: string };

type Orientation = 'across' | 'upright';
type Drawer = 'none' | 'echoes' | 'capsules';
type Selected =
  | { band: 'record'; item: RailRecord }
  | { band: 'echo'; item: RailEcho }
  | { band: 'capsule'; item: RailCapsule }
  | null;

const TONE_LABEL: Record<string, string> = {
  claim: 'Position', outline: 'Concept', examine: 'Inquiry',
  encounter: 'Source', act: 'Practice', more: 'Work', integrate: 'Change',
};

/* Geometry. One set of numbers per orientation, and every point goes through
   XY() below, so one renderer draws both. */
const ACROSS = { w: 1100, h: 330, axis: 196, from: 56, to: 1044, lanes: [-46, -78, -110], tick: 18, ground: 72, buried: 90 };
const UPRIGHT = { w: 460, h: 900, axis: 240, from: 54, to: 846, lanes: [-50, -84, -118], tick: 20, ground: 76, buried: 94 };

const DAY = 86_400_000;

function at(value: string) {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

function dayLabel(value: string) {
  const time = at(value);
  if (time == null) return 'undated';
  return new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/* Past and future are scaled apart, so each picks its own grain: months when
   the stretch is long enough to carry them, weeks when it is three weeks of
   records that would otherwise go unlabelled. */
function segmentTicks(start: number, end: number) {
  const ticks: Array<{ time: number; label: string }> = [];
  if (end <= start) return ticks;
  const byMonth = end - start >= 70 * DAY;
  const cursor = new Date(start);
  if (byMonth) {
    cursor.setDate(1);
    cursor.setHours(0, 0, 0, 0);
  } else {
    cursor.setHours(0, 0, 0, 0);
    cursor.setDate(cursor.getDate() - cursor.getDay());
  }
  while (cursor.getTime() <= end && ticks.length < 300) {
    const time = cursor.getTime();
    if (time >= start) {
      ticks.push({
        time,
        label: new Date(time).toLocaleDateString(undefined, byMonth ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }),
      });
    }
    if (byMonth) cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + 7);
  }
  return ticks;
}

/* The kind's own mark, drawn on one grid so no two kinds read alike at 9px.
   Colour alone would not carry this: the shapes do, and the colour agrees. */
function Glyph({ tone }: { tone: string }) {
  if (tone === 'claim') return <path d="M0 -8 L2.3 -2.4 L8 -2.4 L3.4 1.2 L5.2 7 L0 3.6 L-5.2 7 L-3.4 1.2 L-8 -2.4 L-2.3 -2.4 Z" />;
  if (tone === 'outline') return <><circle r="7.4" fill="none" strokeWidth="1.6" /><path d="M0 -3.6 L3.6 0 L0 3.6 L-3.6 0 Z" /></>;
  if (tone === 'examine') return <><ellipse rx="8" ry="4.6" fill="none" strokeWidth="1.6" /><circle r="2" /></>;
  if (tone === 'encounter') return <path d="M-7.5 4.5 A 7.5 7.5 0 0 1 7.5 4.5" fill="none" strokeWidth="1.8" />;
  if (tone === 'act') return <rect x="-6" y="-6" width="12" height="12" rx="2" fill="none" strokeWidth="1.8" />;
  if (tone === 'more') return <path d="M0 -7.5 L7 5 L-7 5 Z" fill="none" strokeWidth="1.8" />;
  return <circle r="5.4" fill="none" strokeWidth="1.8" />;
}

export function TimelineRail({
  records, echoes, capsules, loading, onOpenRecord, className,
}: {
  records: RailRecord[];
  echoes: RailEcho[];
  capsules: RailCapsule[];
  loading?: boolean;
  onOpenRecord?: (record: RailRecord) => void;
  className?: string;
}) {
  const [orientation, setOrientation] = useState<Orientation>('across');
  const [drawer, setDrawer] = useState<Drawer>('none');
  const [selected, setSelected] = useState<Selected>(null);
  const [pulse, setPulse] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const headingId = useId();

  const plan = useMemo(() => {
    const marks = records
      .map((record) => ({ record, time: at(record.date) }))
      .filter((entry): entry is { record: RailRecord; time: number } => entry.time != null)
      .sort((a, b) => a.time - b.time);
    const echoMarks = echoes
      .map((echo) => ({ echo, time: at(echo.answeredAt), back: at(echo.occurredAt) }))
      .filter((entry): entry is { echo: RailEcho; time: number; back: number | null } => entry.time != null)
      .sort((a, b) => a.time - b.time);
    const capsuleMarks = capsules
      .map((capsule) => ({ capsule, time: at(capsule.sealedAt), opens: at(capsule.opensAt) }))
      .filter((entry): entry is { capsule: RailCapsule; time: number; opens: number | null } => entry.time != null)
      .sort((a, b) => a.time - b.time);

    const now = Date.now();
    const times = [
      ...marks.map((entry) => entry.time),
      ...echoMarks.flatMap((entry) => [entry.time, entry.back ?? entry.time]),
      ...capsuleMarks.map((entry) => entry.time),
    ];
    /* The future is part of the picture even when nothing is in it: without a
       span past today a sealed capsule has nowhere to wait. */
    const futures = capsuleMarks.map((entry) => entry.opens ?? entry.time);
    const start = Math.min(now - 14 * DAY, ...(times.length ? times : [now]));
    /* Only as much future as something is waiting in: an empty right-hand
       third would say a span is covered that nothing is in. */
    const end = Math.max(now + 14 * DAY, ...futures);
    return {
      marks, echoMarks, capsuleMarks, now, start,
      end: Math.max(end, start + 30 * DAY),
      /* Past and future share the rail on fixed terms, with today as the seam.
         One linear scale over both lets a capsule nine months out crush three
         weeks of records into nothing, which is the one thing this picture
         exists to show. */
      futureShare: futures.length ? 0.38 : 0.12,
    };
  }, [records, echoes, capsules]);

  const G = orientation === 'across' ? ACROSS : UPRIGHT;
  const span = G.to - G.from;
  const futureSpan = span * plan.futureShare;
  const pastSpan = span - futureSpan;
  const pos = (time: number) => {
    const at = Math.min(Math.max(time, plan.start), plan.end);
    if (at <= plan.now) return G.from + ((at - plan.start) / Math.max(1, plan.now - plan.start)) * pastSpan;
    return G.from + pastSpan + ((at - plan.now) / Math.max(1, plan.end - plan.now)) * futureSpan;
  };
  const X = (time: number, off: number) => (orientation === 'across' ? pos(time) : G.axis + off);
  const Y = (time: number, off: number) => (orientation === 'across' ? G.axis + off : pos(time));

  const todayAt = pos(plan.now);

  /* Only the kinds actually on the rail, so the key never names a shape that
     is not there. A glyph has to be readable without its colour. */
  const legend = useMemo(() => {
    const seen = new Map<string, string>();
    plan.marks.forEach(({ record }) => { if (!seen.has(record.tone)) seen.set(record.tone, record.kindLabel); });
    return [...seen.entries()];
  }, [plan.marks]);

  /* Lanes: a record takes the first lane whose last mark is far enough back,
     so a busy week stacks instead of overprinting. */
  const laneOf = useMemo(() => {
    const last = G.lanes.map(() => -Infinity);
    const assigned = new Map<string, number>();
    plan.marks.forEach(({ record, time }) => {
      const where = pos(time);
      let lane = last.findIndex((end) => where - end >= 21);
      if (lane < 0) lane = last.reduce((low, value, index) => (value < last[low] ? index : low), 0);
      last[lane] = where;
      assigned.set(record.id, lane);
    });
    return assigned;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, orientation, G]);

  const ticks = useMemo(() => {
    const all = [...segmentTicks(plan.start, plan.now), ...segmentTicks(plan.now, plan.end)]
      .sort((a, b) => a.time - b.time);
    /* The two halves are scaled differently, so spacing is decided in pixels,
       not in months: otherwise the compressed half prints its labels on top
       of each other. */
    const kept: Array<{ time: number; label: string }> = [];
    let last = -Infinity;
    all.forEach((tick) => {
      const where = pos(tick.time);
      if (where - last < 78 || Math.abs(where - todayAt) < 46) return;
      kept.push(tick);
      last = where;
    });
    return kept;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, orientation, G, span]);

  function choose(next: Selected, id: string) {
    setSelected(next);
    setPulse(id);
    window.setTimeout(() => setPulse((current) => (current === id ? '' : current)), 1400);
  }

  function jump(next: Selected, id: string) {
    choose(next, id);
    const svg = svgRef.current;
    const mark = svg?.querySelector<SVGGElement>(`[data-mark-id="${CSS.escape(id)}"]`);
    mark?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    mark?.focus({ preventScroll: true });
  }

  const nothing = !plan.marks.length && !plan.echoMarks.length && !plan.capsuleMarks.length;

  return (
    <section className={cn('noesis-rail', className)} aria-labelledby={headingId} data-orientation={orientation}>
      <div className="noesis-rail__head">
        <div>
          <div className="noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground" id={headingId}>The rail</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything you have recorded, left to right, with the echoes you answered and the capsules still waiting for their date.
          </p>
        </div>
        <div className="noesis-rail__controls">
          <div className="noesis-rail__segmented" role="group" aria-label="Rail direction">
            {(['across', 'upright'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={orientation === value}
                onClick={() => setOrientation(value)}
                className="noesis-rail__segment"
              >
                {value === 'across' ? 'Across' : 'Upright'}
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant={drawer === 'echoes' ? 'secondary' : 'outline'}
            aria-pressed={drawer === 'echoes'}
            onClick={() => setDrawer((current) => (current === 'echoes' ? 'none' : 'echoes'))}
          >
            Echoes <span className="noesis-rail__count">{plan.echoMarks.length}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={drawer === 'capsules' ? 'secondary' : 'outline'}
            aria-pressed={drawer === 'capsules'}
            onClick={() => setDrawer((current) => (current === 'capsules' ? 'none' : 'capsules'))}
          >
            Capsules <span className="noesis-rail__count">{plan.capsuleMarks.length}</span>
          </Button>
        </div>
      </div>

      {nothing ? (
        <p className="noesis-rail__empty" role="status">
          {loading ? 'Reading your history.' : 'Nothing is on the rail yet. It fills as you record, answer an echo, or seal a capsule.'}
        </p>
      ) : (
        <div className={cn('noesis-rail__stage', drawer !== 'none' && 'noesis-rail__stage--shrunk')}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${G.w} ${G.h}`}
            className="noesis-rail__svg"
            role="group"
            aria-label={`${plan.marks.length} records, ${plan.echoMarks.length} echoes and ${plan.capsuleMarks.length} capsules, from ${dayLabel(new Date(plan.start).toISOString())} to ${dayLabel(new Date(plan.end).toISOString())}`}
          >
            {/* the ground: everything below it is buried */}
            <line
              className="noesis-rail__ground"
              x1={X(plan.start, G.ground)} y1={Y(plan.start, G.ground)}
              x2={X(plan.end, G.ground)} y2={Y(plan.end, G.ground)}
            />
            {/* the rail itself */}
            <line
              className="noesis-rail__line"
              x1={X(plan.start, 0)} y1={Y(plan.start, 0)}
              x2={X(plan.end, 0)} y2={Y(plan.end, 0)}
            />
            {/* today, and the only part of the rail that moves on its own */}
            <line
              className="noesis-rail__today"
              x1={orientation === 'across' ? todayAt : G.axis - 134} y1={orientation === 'across' ? G.axis - 134 : todayAt}
              x2={orientation === 'across' ? todayAt : G.axis + G.buried + 16} y2={orientation === 'across' ? G.axis + G.buried + 16 : todayAt}
            />
            <text
              className="noesis-rail__todaytext"
              x={orientation === 'across' ? todayAt : G.axis - 138}
              y={orientation === 'across' ? G.axis - 142 : todayAt - 8}
              textAnchor={orientation === 'across' ? 'middle' : 'end'}
            >Today</text>

            {ticks.map(({ time, label }) => (
              <text
                key={time}
                className="noesis-rail__tick"
                x={X(time, G.tick)}
                y={Y(time, G.tick)}
                textAnchor={orientation === 'across' ? 'middle' : 'start'}
              >{label}</text>
            ))}

            {/* echoes: an arc back to what was answered, then the rings */}
            {plan.echoMarks.map(({ echo, time, back }, index) => {
              /* A quadratic reaches half its control offset, so the control is
                 doubled to put the arc's belly below the date row instead of
                 through it, and stepped so two arcs never trace each other. */
              const reach = Math.max(44, G.ground - 16) * 2 * (1 - 0.1 * (index % 3));
              /* Always on the far side from the records: below the line when
                 the rail runs across, to its right when it runs upright. */
              const bulge = reach;
              const label = `Echo answered ${dayLabel(echo.answeredAt)}, raised from ${dayLabel(echo.occurredAt)}. ${echo.summary}`;
              return (
                <g key={echo.id} className="noesis-rail__echo">
                  {back != null && (
                    <path
                      className="noesis-rail__arc"
                      d={`M ${X(back, 0)} ${Y(back, 0)} Q ${(X(back, bulge) + X(time, bulge)) / 2} ${(Y(back, bulge) + Y(time, bulge)) / 2} ${X(time, 0)} ${Y(time, 0)}`}
                    />
                  )}
                  <g
                    className={cn('noesis-rail__mark noesis-rail__mark--echo', pulse === echo.id && 'is-pulsing', selected?.item.id === echo.id && 'is-selected')}
                    data-mark-id={echo.id}
                    transform={`translate(${X(time, 0)} ${Y(time, 0)})`}
                    role="button"
                    tabIndex={0}
                    aria-label={label}
                    onClick={() => choose({ band: 'echo', item: echo }, echo.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose({ band: 'echo', item: echo }, echo.id); }
                    }}
                  >
                    <circle className="noesis-rail__focus" r="15" />
                    <circle className="noesis-rail__hit" r="14" />
                    <circle r="4" /><circle r="7.5" fill="none" strokeWidth="1.4" /><circle r="11" fill="none" strokeWidth="1" />
                  </g>
                </g>
              );
            })}

            {/* capsules: buried where they were sealed, threaded to the day they open */}
            {plan.capsuleMarks.map(({ capsule, time, opens }) => {
              const ready = opens != null && opens <= plan.now;
              const label = `Capsule sealed ${dayLabel(capsule.sealedAt)}, ${ready ? 'ready to open' : `opens ${dayLabel(capsule.opensAt)}`}. ${capsule.title}`;
              return (
                <g key={capsule.id} className="noesis-rail__capsule" data-ready={ready ? 'true' : undefined}>
                  <line
                    className="noesis-rail__shaft"
                    x1={X(time, 0)} y1={Y(time, 0)} x2={X(time, G.buried)} y2={Y(time, G.buried)}
                  />
                  {opens != null && (
                    <>
                      <line
                        className="noesis-rail__thread"
                        x1={X(time, G.buried)} y1={Y(time, G.buried)} x2={X(opens, G.buried)} y2={Y(opens, G.buried)}
                      />
                      <path
                        className="noesis-rail__opening"
                        d={orientation === 'across'
                          ? `M ${pos(opens)} ${G.axis + G.buried - 7} L ${pos(opens) + 7} ${G.axis + G.buried} L ${pos(opens)} ${G.axis + G.buried + 7} L ${pos(opens) - 7} ${G.axis + G.buried} Z`
                          : `M ${G.axis + G.buried} ${pos(opens) - 7} L ${G.axis + G.buried + 7} ${pos(opens)} L ${G.axis + G.buried} ${pos(opens) + 7} L ${G.axis + G.buried - 7} ${pos(opens)} Z`}
                      />
                    </>
                  )}
                  <g
                    className={cn('noesis-rail__mark noesis-rail__mark--capsule', pulse === capsule.id && 'is-pulsing', selected?.item.id === capsule.id && 'is-selected')}
                    data-mark-id={capsule.id}
                    transform={`translate(${X(time, G.buried)} ${Y(time, G.buried)})`}
                    role="button"
                    tabIndex={0}
                    aria-label={label}
                    onClick={() => choose({ band: 'capsule', item: capsule }, capsule.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose({ band: 'capsule', item: capsule }, capsule.id); }
                    }}
                  >
                    <circle className="noesis-rail__focus" r="14" />
                    <circle className="noesis-rail__hit" r="13" />
                    <rect x="-4.5" y="-7.5" width="9" height="15" rx="4.5" fill="none" strokeWidth="1.6" />
                    <line x1="-4.5" y1="0" x2="4.5" y2="0" strokeWidth="1.3" />
                  </g>
                </g>
              );
            })}

            {/* the records themselves, each as the glyph of its own kind */}
            {plan.marks.map(({ record, time }) => {
              const lane = G.lanes[laneOf.get(record.id) ?? 0];
              const label = `${record.kindLabel}: ${record.title}. ${dayLabel(record.date)}`;
              return (
                <g key={record.id} className="noesis-rail__record" data-stage-tone={record.tone}>
                  <line className="noesis-rail__stem" x1={X(time, 0)} y1={Y(time, 0)} x2={X(time, lane)} y2={Y(time, lane)} />
                  <g
                    className={cn('noesis-rail__mark noesis-rail__mark--record', pulse === record.id && 'is-pulsing', selected?.item.id === record.id && 'is-selected')}
                    data-mark-id={record.id}
                    transform={`translate(${X(time, lane)} ${Y(time, lane)})`}
                    role="button"
                    tabIndex={0}
                    aria-label={label}
                    onClick={() => choose({ band: 'record', item: record }, record.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose({ band: 'record', item: record }, record.id); }
                    }}
                  >
                    <circle className="noesis-rail__focus" r="14" />
                    <circle className="noesis-rail__hit" r="13" />
                    <Glyph tone={record.tone} />
                  </g>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {legend.length > 0 && (
        <ul className="noesis-rail__legend" aria-label="What each mark means">
          {legend.map(([tone, label]) => (
            <li key={tone} data-stage-tone={tone}>
              <svg viewBox="-12 -12 24 24" aria-hidden="true" focusable="false"><g className="noesis-rail__legendmark"><Glyph tone={tone} /></g></svg>
              {label}
            </li>
          ))}
          <li className="noesis-rail__legend--plain">
            <svg viewBox="-12 -12 24 24" aria-hidden="true" focusable="false"><g className="noesis-rail__legendmark noesis-rail__mark--echo"><circle r="3" /><circle r="6" fill="none" strokeWidth="1.3" /><circle r="9" fill="none" strokeWidth="1" /></g></svg>
            Echo
          </li>
          <li className="noesis-rail__legend--plain">
            <svg viewBox="-12 -12 24 24" aria-hidden="true" focusable="false"><g className="noesis-rail__legendmark noesis-rail__mark--capsule"><rect x="-4" y="-7" width="8" height="14" rx="4" fill="none" strokeWidth="1.5" /><line x1="-4" y1="0" x2="4" y2="0" strokeWidth="1.2" /></g></svg>
            Capsule
          </li>
        </ul>
      )}

      <div className="noesis-rail__readout" role="status">
        {selected === null ? (
          <span className="text-muted-foreground">Choose a mark to read it. Above the line is what you recorded, on the line an echo you answered, below the ground a capsule waiting for its date.</span>
        ) : selected.band === 'record' ? (
          <>
            <strong>{selected.item.title}</strong>
            <span className="noesis-rail__meta">{selected.item.kindLabel} · {dayLabel(selected.item.date)}</span>
            {onOpenRecord && <Button type="button" size="sm" variant="ghost" onClick={() => onOpenRecord(selected.item)}>Open</Button>}
          </>
        ) : selected.band === 'echo' ? (
          <>
            <strong>{selected.item.summary || 'An echo you answered'}</strong>
            <span className="noesis-rail__meta">Raised from {dayLabel(selected.item.occurredAt)} · answered {dayLabel(selected.item.answeredAt)}</span>
          </>
        ) : (
          <>
            <strong>{selected.item.title}</strong>
            <span className="noesis-rail__meta">
              Sealed {dayLabel(selected.item.sealedAt)} · {at(selected.item.opensAt) != null && at(selected.item.opensAt)! <= plan.now ? 'ready to open' : `opens ${dayLabel(selected.item.opensAt)}`}
            </span>
          </>
        )}
      </div>

      {drawer !== 'none' && (
        <div className="noesis-rail__drawer">
          <div className="noesis-rail__drawerhead">
            {drawer === 'echoes' ? 'Every echo you have answered' : 'Every capsule you have sealed'}
            <Button type="button" size="sm" variant="ghost" onClick={() => setDrawer('none')}>Close</Button>
          </div>
          {drawer === 'echoes' ? (
            plan.echoMarks.length ? (
              <ul className="noesis-rail__list">
                {plan.echoMarks.slice().reverse().map(({ echo }) => (
                  <li key={echo.id}>
                    <span className="noesis-rail__listtitle">{echo.summary || 'An echo you answered'}</span>
                    <span className="noesis-rail__meta">Raised from {dayLabel(echo.occurredAt)} · answered {dayLabel(echo.answeredAt)}</span>
                    <Button type="button" size="sm" variant="ghost" onClick={() => jump({ band: 'echo', item: echo }, echo.id)}>Find on the rail</Button>
                  </li>
                ))}
              </ul>
            ) : <p className="noesis-rail__empty">No echo has been answered yet. Noesis raises one from what you already wrote; what you owe it is a reply.</p>
          ) : (
            plan.capsuleMarks.length ? (
              <ul className="noesis-rail__list">
                {plan.capsuleMarks.slice().reverse().map(({ capsule, opens }) => (
                  <li key={capsule.id}>
                    <span className="noesis-rail__listtitle">{capsule.title}</span>
                    <span className="noesis-rail__meta">
                      Sealed {dayLabel(capsule.sealedAt)} · {opens != null && opens <= plan.now ? 'ready to open' : `opens ${dayLabel(capsule.opensAt)}`}
                    </span>
                    <Button type="button" size="sm" variant="ghost" onClick={() => jump({ band: 'capsule', item: capsule }, capsule.id)}>Find on the rail</Button>
                  </li>
                ))}
              </ul>
            ) : <p className="noesis-rail__empty">No capsule is buried yet. A capsule is written to a self you have not met, and sealed until the date you chose.</p>
          )}
        </div>
      )}
    </section>
  );
}

export { TONE_LABEL as RAIL_TONE_LABEL };
