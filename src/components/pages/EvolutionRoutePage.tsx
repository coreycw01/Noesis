"use client";

import { useMemo, useState } from 'react';
import { CapsulesPanel, EchoesPanel } from '@/components/Evolution/EvolutionExtras';
import { EvolutionTimeline } from '@/components/Evolution/EvolutionTimeline';
import { capsules as capsuleResource, echoes as echoResource, useHistoryRecords, type CapsuleSummary, type EchoSummary } from '@/components/Evolution/use-history-records';
import type { DemoCapsule, DemoEcho } from '@/lib/demo-product-client';
import { PageHeader } from '@/components/shared/PageHeader';
import { WorkspaceTabs } from '@/components/shared/WorkspaceTabs';
import { NOESIS_ICONS } from '@/lib/noesis-icons';
import type { AiSettings, VaultEntry, Media, ThinkingEvent, ThinkingPattern, TimelineEvent, Unknown } from '@/lib/types';

export interface EvolutionRoutePageProps {
  aiSettings: AiSettings;
  events: TimelineEvent[];
  media: Media[];
  thinkingEvents: ThinkingEvent[];
  thinkingEventsHasMore: boolean;
  loadMoreThinkingEvents: () => void;
  historyLoadingOlder: boolean;
  historyOlderError: boolean;
  unknowns: Unknown[];
  thinkingPatterns: ThinkingPattern[];
  onSaveSynthesis: (event: TimelineEvent, result?: import('@/lib/contextual-ai').AiReviewResult, eventIds?: readonly string[]) => void | Promise<void>;
  positions: VaultEntry[];
  onOpenPosition: (id: string) => void;
  productWorkspace: { uid: string; offline: boolean };
}

const EVOLUTION_DESCRIPTION = 'Trace meaningful changes in positions, concepts, inquiries, practices, unknowns, and thinking patterns over time.';

/* Evolution holds three readings of the same history: what was recorded, a
   past entry chosen to be read again, and a letter waiting for its date.
   All five tabs sit in the page header's own strip, so there is never a
   second row of tabs above the title. */
const extraViews = [{ id: 'echoes', label: 'Echoes' }, { id: 'capsules', label: 'Time Capsules' }] as const;
/* Past, present, future, read left to right: what you chose to hear again,
   what is happening, what is waiting for its date. The Timeline is the middle
   one and the one the page opens on. */
/* Each tab carries its own mark, drawn on the same grid as the rest of the
   glyphs: rings going out from a struck point, a rule with what changed on it,
   and a closed capsule with its seam. */
const EVOLUTION_VIEWS = [
  { id: 'echoes', label: 'Echoes', icon: NOESIS_ICONS.echo },
  { id: 'timeline', label: 'Timeline', icon: NOESIS_ICONS.timeline },
  { id: 'capsules', label: 'Time Capsules', icon: NOESIS_ICONS.capsule },
];

export function EvolutionRoutePage({
  aiSettings,
  events,
  media,
  thinkingEvents,
  thinkingEventsHasMore,
  loadMoreThinkingEvents,
  historyLoadingOlder,
  historyOlderError,
  unknowns,
  thinkingPatterns,
  onSaveSynthesis,
  positions,
  onOpenPosition,
  productWorkspace,
}: EvolutionRoutePageProps) {
  const [view, setView] = useState<'timeline' | 'echoes' | 'capsules'>('timeline');
  /* The rail needs both of the other two readings: an echo rings on the line
     at the day it was answered, a capsule is buried below the ground at the
     day it was sealed. Reading them here keeps one fetch for the page. */
  /* Coming back to the Timeline is the moment to look again: an echo or a
     capsule made on the other two tabs belongs on the rail straight away. */
  const [railRead, setRailRead] = useState(0);
  const echoRecords = useHistoryRecords<EchoSummary, DemoEcho>(productWorkspace, echoResource, railRead);
  const capsuleRecords = useHistoryRecords<CapsuleSummary, DemoCapsule>(productWorkspace, capsuleResource, railRead);
  const railEchoes = useMemo(
    () => echoRecords.records.map((echo) => ({
      id: echo.id, summary: echo.summary, occurredAt: echo.occurredAt, answeredAt: echo.dateCreated,
    })),
    [echoRecords.records],
  );
  const railCapsules = useMemo(
    () => capsuleRecords.records.map((capsule) => ({
      id: capsule.id, title: capsule.title, sealedAt: capsule.dateCreated, opensAt: capsule.revisitDate,
    })),
    [capsuleRecords.records],
  );
  if (view !== 'timeline') {
    return (
      <div className="noesis-page noesis-evolution-page" data-noesis-identity="chronology">
        <PageHeader
          title="Evolution"
          description={EVOLUTION_DESCRIPTION}
          tabs={(
            <WorkspaceTabs
              value={view}
              onChange={(next) => { if (next !== 'echoes' && next !== 'capsules') setRailRead((count) => count + 1); setView(next === 'echoes' || next === 'capsules' ? next : 'timeline'); }}
              label="Evolution views"
              variant="segmented"
              tone="integrate"
              className="noesis-praxis-methods"
              items={EVOLUTION_VIEWS}
            />
          )}
        />
        {view === 'echoes' ? <EchoesPanel {...productWorkspace} events={thinkingEvents} /> : <CapsulesPanel {...productWorkspace} />}
      </div>
    );
  }
  return (
    <EvolutionTimeline
      aiSettings={aiSettings}
      events={events}
      media={media}
      thinkingEvents={thinkingEvents}
      thinkingEventsHasMore={thinkingEventsHasMore}
      loadMoreThinkingEvents={loadMoreThinkingEvents}
      historyLoadingOlder={historyLoadingOlder}
      historyOlderError={historyOlderError}
      unknowns={unknowns}
      thinkingPatterns={thinkingPatterns}
      onSaveSynthesis={onSaveSynthesis}
      positions={positions}
      onOpenPosition={onOpenPosition}
      extraViews={extraViews}
      views={EVOLUTION_VIEWS}
      onExtraView={(next) => setView(next === 'capsules' ? 'capsules' : 'echoes')}
      railEchoes={railEchoes}
      railCapsules={railCapsules}
      railLoading={echoRecords.loading || capsuleRecords.loading}
    />
  );
}
