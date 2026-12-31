"use client";

import { useId, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import type { PhilosophicalLink, Practice, VaultEntry } from '@/lib/types';
import { flameState, resolvePositionGrounds } from '@/lib/position-grounds';
import { ConfidenceEmber } from '@/components/Vault/ConfidenceEmber';
import { PraxisDayStrip, praxisShapeFor } from '@/components/Practices/PraxisMethodShape';
import { practiceCheckInForDay, recordQuickPracticeCheckIn } from '@/lib/practice-observations';
import { practicePraxisMethod, practiceScheduleState } from '@/lib/practice-state';
import { practiceRunDates } from '@/lib/practice-runs';
import { noesisUserError } from '@/lib/user-facing-errors';
import { NOESIS_SOLID_DESK_ICONS, PRAXIS_METHOD_ICONS } from '@/lib/noesis-icons';
import { isRepeatablePractice } from '@/lib/workflow-integrity';
import { loopArcPath, loopClosed, loopNamePath, LOOP_TODAY_TONE, type LoopReading, type LoopStageKey } from '@/lib/loop-today';
import { NOESIS_LOOP_LABELS } from '@/lib/noesis-page-definitions';

export interface PositionHeat { position: VaultEntry; confidence: number; supports: number; challenges: number }

/** Positions with recorded challenges, without estimating warranted confidence. */
export function positionHeat(positions: VaultEntry[], links: PhilosophicalLink[]): PositionHeat[] {
  return positions
    .filter((position) => !['abandoned', 'rejected', 'replaced'].includes(position.status))
    .flatMap((position) => {
      const { supportCount, challengeCount } = resolvePositionGrounds(position, links);
      if (!challengeCount) return [];
      const confidence = Math.round(position.confidence || 0);
      return [{ position, confidence, supports: supportCount, challenges: challengeCount }];
    })
    .sort((a, b) => b.challenges - a.challenges);
}

export function PositionsUnderHeat({ rows, onOpen }: { rows: PositionHeat[]; onOpen: (id: string) => void }) {
  const heat = rows.slice(0, 5);
  return (
    <section className="noesis-instrument noesis-today-desk__tape" aria-labelledby="heat-heading">
      <h2 id="heat-heading" className="noesis-eyebrow flex items-center gap-2 font-bold">
        <span className="grid size-8 shrink-0 place-items-center text-tone" data-tone="position" aria-hidden="true"><NOESIS_SOLID_DESK_ICONS.position className="size-4" /></span>
        Positions under heat
      </h2>
      {heat.map(({ position, supports, challenges, confidence }) => {
        const flame = flameState(confidence, supports, challenges);
        return (
          <button key={position.id} type="button" onClick={() => onOpen(position.id)} className="noesis-heat-row noesis-heat-row--flame w-full min-w-0" data-flare={flame.flaring || undefined}>
            <ConfidenceEmber confidence={confidence} size={60} decorative flare={flame.flaring} />
            <span className="min-w-0">
              <span className="block break-words font-headline text-base font-semibold italic">{position.title}</span>
              <span className="block text-xs text-muted-foreground"><span className="sr-only">Confidence </span>{flame.line}</span>
            </span>
          </button>
        );
      })}
      {!heat.length && <p className="text-sm text-muted-foreground">No active positions have recorded challenges.</p>}
      {heat.length > 0 && <p className="text-xs text-muted-foreground">Does the strongest challenge change how you see the claim?</p>}
    </section>
  );
}

export function PraxisCheckIn({ practices, day, onOpen, onUpdate, showLabel = true }: { practices: Practice[]; day: string; onOpen: (id: string) => void; onUpdate: (practice: Practice) => void | Promise<Practice | void>; showLabel?: boolean }) {
  const { toast } = useToast();
  const locks = useRef(new Set<string>());
  const [pending, setPending] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState<Record<string, string>>({});
  const now = new Date(`${day}T12:00:00`);
  const shown = practices.filter(practice => isRepeatablePractice(practice.type) && practiceScheduleState(practice, now) === 'running');

  async function checkIn(practice: Practice) {
    const next = recordQuickPracticeCheckIn(practice, day);
    if (!next || locks.current.has(practice.id)) return;
    locks.current.add(practice.id);
    setPending(current => [...current, practice.id]);
    try {
      await onUpdate(next);
      setConfirmed(current => ({ ...current, [practice.id]: day }));
      toast({ title: 'Check-in saved', description: practice.title });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Check-in not saved', description: noesisUserError(error, 'Try checking in again.') });
    } finally {
      locks.current.delete(practice.id);
      setPending(current => current.filter(id => id !== practice.id));
    }
  }

  return (
    <section className="noesis-instrument" aria-labelledby="checkin-heading">
      <div id="checkin-heading" className={showLabel ? 'noesis-instrument__label' : 'sr-only'}>Practice check-in</div>
      <div className={shown.length > 5 ? 'max-h-[30rem] overflow-y-auto overscroll-contain' : undefined}>
      {shown.map((practice) => {
        const experiment = practicePraxisMethod(practice.type) === 'experiments';
        const method = praxisShapeFor(experiment ? 'experiment' : 'habit');
        const MethodIcon = PRAXIS_METHOD_ICONS[experiment ? 'experiment' : 'practice'];
        const { kept: keptDates, missed: missedDates } = practiceRunDates(practice);
        const recorded = keptDates.length + missedDates.length;
        const rate = recorded ? Math.round(100 * keptDates.length / recorded) : null;
        const checkInStatus = practiceCheckInForDay(practice, day) || (confirmed[practice.id] === day ? 'kept' : null);
        const isPending = pending.includes(practice.id);
        return (
          <div key={practice.id} className="noesis-checkin-row" data-stage-tone={method.tone}>
            <MethodIcon className="size-4 shrink-0 text-[hsl(var(--stage))]" aria-hidden="true" />
            <div className="min-w-0">
              <button type="button" onClick={() => onOpen(practice.id)} className="block min-h-8 max-w-full break-words text-left text-base hover:underline focus-visible:outline-2 focus-visible:outline-ring">{practice.title}</button>
              <span className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">{method.intent}{rate !== null ? ` · ${rate}% kept` : ''}</span>
            </div>
            <div className="text-right" aria-live="polite">
              {checkInStatus ? (
                <span className="text-xs text-muted-foreground">{checkInStatus === 'kept' ? 'Checked in' : 'Missed today'}</span>
              ) : (
                <Button type="button" variant="secondary" size="sm" className="min-h-11" disabled={isPending} aria-label={`Log today for ${practice.title}`} onClick={() => void checkIn(practice)}><Check aria-hidden="true" />{isPending ? 'Saving…' : 'Log today'}</Button>
              )}
            </div>
            <div className="noesis-checkin-calendar col-start-2 col-span-2 min-w-0">
              <PraxisDayStrip shape={method.shape} logDates={keptDates} missedDates={missedDates} days={practice.durationDays || 7} startDate={practice.startDate} today={now} rolling={!practice.endDate && !practice.runClosedOn} />
            </div>
          </div>
        );
      })}
      </div>
      {!shown.length && <p className="text-sm text-muted-foreground">No practices to check in on today.</p>}
    </section>
  );
}

/**
 * The loop, read against today: six arcs with each stage's name written along
 * its own arc. A stage touched today is solid in its colour, one that is not
 * is a faint rest. Pointing at a stage reads it out in the middle; pressing it
 * opens its page.
 */
export function LoopToday({ readings, onOpen }: {
  readings: LoopReading[];
  onOpen?: (stage: LoopStageKey) => void;
}) {
  const id = useId();
  const [pointed, setPointed] = useState<LoopStageKey | null>(null);
  const reading = readings.find((item) => item.stage === pointed);
  const says = (item: LoopReading) => item.touched ? 'touched today' : item.total ? `${item.total} waiting` : 'nothing here yet';
  const centre = 134, radius = 88;
  return (
    <section className="noesis-instrument noesis-loop-today" aria-labelledby="loop-today-heading">
      <h2 id="loop-today-heading" className="noesis-eyebrow font-bold">The loop today</h2>
      <svg viewBox="0 0 268 268" className="noesis-loop-today__ring" role="group" aria-label={`${loopClosed(readings)} of six stages of the loop touched today`}>
        {readings.map((item, index) => (
          <g key={item.stage} className="noesis-loop-today__stage" data-stage-tone={LOOP_TODAY_TONE[item.stage]} data-touched={item.touched || undefined}
            role="button" tabIndex={0} aria-label={`${NOESIS_LOOP_LABELS[item.stage]}: ${says(item)}`}
            onClick={() => onOpen?.(item.stage)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen?.(item.stage); } }}
            onMouseEnter={() => setPointed(item.stage)} onMouseLeave={() => setPointed(null)} onFocus={() => setPointed(item.stage)} onBlur={() => setPointed(null)}>
            <path className="noesis-loop-today__hit" d={loopArcPath(index, radius + 12, centre, centre)} />
            <path className="noesis-loop-today__rest" d={loopArcPath(index, radius, centre, centre)} />
            {item.touched && <path className="noesis-loop-today__arc" style={{ ['--arc-order' as string]: index }} d={loopArcPath(index, radius, centre, centre)} />}
            <path id={`${id}-${index}`} d={loopNamePath(index, radius, centre, centre)} fill="none" />
            <text className="noesis-loop-today__name"><textPath href={`#${id}-${index}`} startOffset="50%">{NOESIS_LOOP_LABELS[item.stage]}</textPath></text>
          </g>
        ))}
        <g aria-hidden="true">
          <text x={centre} y={centre + 6} className="noesis-loop-today__count">{reading ? reading.total : loopClosed(readings)}</text>
          <text x={centre} y={centre + 27} className="noesis-loop-today__of">{reading ? (reading.touched ? 'touched today' : reading.total ? 'waiting' : 'nothing yet') : 'of six today'}</text>
        </g>
      </svg>
    </section>
  );
}
