"use client";

import type { Media, Practice, VaultEntry } from '@/lib/types';
import { evidenceBalance, positionEvidenceCounts } from '@/lib/position-card-summary';
import { normalizePositionConfidence } from '@/lib/workflow-integrity';
import { isLivePosition } from '@/lib/position-state';
import { PraxisDayStrip, PraxisMethodShape, praxisShapeFor } from '@/components/Practices/PraxisMethodShape';

export function PositionComparison({ positions, sources, onOpen }: { positions: VaultEntry[]; sources: Media[]; onOpen: (id: string) => void }) {
  const sourceIds = new Set(sources.map(source => source.id));
  const comparisons = positions.filter(isLivePosition).flatMap(position => {
    const { supportCount, challengeCount } = positionEvidenceCounts(position, sourceIds);
    const balance = evidenceBalance(supportCount, challengeCount);
    if (!supportCount || !challengeCount || balance === null) return [];
    const confidence = normalizePositionConfidence(position.confidence);
    return [{ position, confidence, balance, gap: Math.abs(confidence - balance) }];
  }).sort((a, b) => b.gap - a.gap).slice(0, 5);

  return (
    <section className="noesis-instrument" aria-labelledby="comparison-heading">
      <div id="comparison-heading" className="noesis-instrument__label">Confidence and evidence</div>
      {comparisons.map(({ position, confidence, balance }) => (
        <button key={position.id} type="button" onClick={() => onOpen(position.id)} className="noesis-heat-row">
          <span className="min-w-0 truncate font-headline text-base font-semibold italic">{position.title || position.statement}</span>
          <span className="grid text-right text-xs tabular-nums text-muted-foreground">
            <span>{confidence}% confident</span>
            <span>{balance}% in support</span>
          </span>
        </button>
      ))}
      <p className="text-xs text-muted-foreground">{comparisons.length
        ? 'Compare your confidence with the share of recorded evidence in support.'
        : 'A comparison appears once a position has both support and a challenge.'}</p>
    </section>
  );
}

function keptRate(practice: Practice) {
  const logs = practice.logs || [];
  if (logs.length) return Math.round((logs.filter((log) => log.actionCompleted !== false).length / logs.length) * 100);
  const dates = practice.logDates || [];
  return practice.durationDays ? Math.round((Math.min(dates.length, practice.durationDays) / practice.durationDays) * 100) : null;
}

export function PraxisCheckIn({ practices, onOpen }: { practices: Practice[]; onOpen: (id: string) => void }) {
  const live = practices.filter((practice) => ['active', 'in_progress', 'running'].includes(String(practice.status)) || !practice.status).slice(0, 5);
  const shown = live.length ? live : practices.slice(0, 4);
  return (
    <section className="noesis-instrument" aria-labelledby="checkin-heading">
      <div id="checkin-heading" className="noesis-instrument__label">Praxis check-in</div>
      {shown.map((practice) => {
        const method = praxisShapeFor(practice.type);
        const rate = keptRate(practice);
        return (
          <button key={practice.id} type="button" onClick={() => onOpen(practice.id)} className="noesis-checkin-row" data-stage-tone={method.tone}>
            <PraxisMethodShape shape={method.shape} size={16} />
            <span className="min-w-0">
              <span className="block truncate text-[.95rem]">{practice.title}</span>
              <span className="font-code text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">{method.intent}{rate !== null ? ` · ${rate}% kept` : ''}</span>
            </span>
            <PraxisDayStrip shape={method.shape} logDates={(practice.logDates || []).concat((practice.logs || []).map((log) => log.date))} days={practice.durationDays || 7} startDate={practice.startDate} />
          </button>
        );
      })}
      {!shown.length && <p className="text-sm text-muted-foreground">Start a practice to see its days here.</p>}
    </section>
  );
}
