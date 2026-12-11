"use client";

import { useState } from 'react';
import { CapsulesPanel, EchoesPanel } from '@/components/Evolution/EvolutionExtras';
import { EvolutionTimeline } from '@/components/Evolution/EvolutionTimeline';
import { PageHeader } from '@/components/shared/PageHeader';
import { WorkspaceTabs } from '@/components/shared/WorkspaceTabs';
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
  uid: string;
  demo: boolean;
}

const EVOLUTION_DESCRIPTION = 'Trace meaningful changes in positions, concepts, inquiries, practices, unknowns, and thinking patterns over time.';

/* Evolution holds three readings of the same history: what was recorded, a
   past entry chosen to be read again, and a letter waiting for its date.
   All five tabs sit in the page header's own strip, so there is never a
   second row of tabs above the title. */
const extraViews = [{ id: 'echoes', label: 'Echoes' }, { id: 'capsules', label: 'Capsules' }] as const;
const timelineView = { id: 'timeline', label: 'Timeline' };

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
  uid,
  demo,
}: EvolutionRoutePageProps) {
  const [view, setView] = useState<'timeline' | 'echoes' | 'capsules'>('timeline');
  if (view !== 'timeline') {
    return (
      <div className="noesis-page noesis-evolution-page" data-noesis-identity="chronology">
        <PageHeader
          title="Evolution"
          description={EVOLUTION_DESCRIPTION}
          tabs={(
            <WorkspaceTabs
              value={view}
              onChange={(next) => setView(next === 'echoes' || next === 'capsules' ? next : 'timeline')}
              label="Evolution views"
              variant="segmented"
              tone="integrate"
              className="noesis-praxis-methods"
              items={[timelineView, ...extraViews]}
            />
          )}
        />
        {demo
          ? view === 'echoes' ? <EchoesPanel uid={uid} events={thinkingEvents} /> : <CapsulesPanel uid={uid} />
          : <p className="text-sm text-muted-foreground">Open the local demo to try {view === 'echoes' ? 'Echoes' : 'Capsules'}.</p>}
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
      onExtraView={(next) => setView(next === 'capsules' ? 'capsules' : 'echoes')}
    />
  );
}
