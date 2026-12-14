"use client";

import { History } from 'lucide-react';
import { AtlasSharePanel } from '@/components/Atlas/AtlasSharePanel';
import { Button } from '@/components/ui/button';
import { ConceptAtlas } from '@/components/Atlas/ConceptAtlas';
import type {
  AtlasMap,
  Concept,
  Draft,
  Insight,
  Media,
  PhilosophicalLink,
  Practice,
  Question,
  ThinkingEvent,
  TimelineEvent,
  Unknown,
  VaultEntry,
} from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';

export interface AtlasRoutePageProps {
  concepts: Concept[];
  media: Media[];
  insights: Insight[];
  vault: VaultEntry[];
  drafts: Draft[];
  practices: Practice[];
  commitments?: import('@/lib/types').GoalItem[];
  questions: Question[];
  timeline: TimelineEvent[];
  atlasMaps: AtlasMap[];
  links: PhilosophicalLink[];
  thinkingEvents: ThinkingEvent[];
  unknowns: Unknown[];
  uid: string;
  canPublish?: boolean;
  onAddConcept: (data: Partial<Concept>) => void;
  onUpdateConcept: (concept: Concept) => void;
  onCreateLink: (data: Partial<PhilosophicalLink>) => void | Promise<void>;
  onUpdateLink: (link: PhilosophicalLink) => void;
  onAddAtlasMap: (data: Partial<AtlasMap>) => Promise<string>;
  onUpdateAtlasMap: (map: AtlasMap, rethrow?: boolean) => void | Promise<void>;
  onMoveAtlasMapNode: (mapId: string, key: string, position: { x: number; y: number }) => Promise<void>;
  onDeleteAtlasMap: (id: string) => Promise<void>;
  onDeleteLink: (id: string, options?: { method?: string }) => Promise<void>;
  onInteractLink: (id: string) => void;
  onNavigate: (view: NoesisView, options?: {
    questionId?: string | null;
    sourceId?: string | null;
    positionId?: string | null;
  }) => void;
}

export function AtlasRoutePage({
  concepts,
  media,
  insights,
  vault,
  drafts,
  practices,
  commitments,
  questions,
  timeline,
  atlasMaps,
  links,
  thinkingEvents,
  unknowns,
  uid,
  canPublish = false,
  onAddConcept,
  onUpdateConcept,
  onCreateLink,
  onUpdateLink,
  onAddAtlasMap,
  onUpdateAtlasMap,
  onMoveAtlasMapNode,
  onDeleteAtlasMap,
  onDeleteLink,
  onInteractLink,
  onNavigate,
}: AtlasRoutePageProps) {
  return (
    <>
      <ConceptAtlas
        concepts={concepts}
        media={media}
        insights={insights}
        vault={vault}
        drafts={drafts}
        commitments={commitments}
        practices={practices}
        questions={questions}
        timeline={timeline}
        atlasMaps={atlasMaps}
        shareAction={(<>
          <Button type="button" variant="outline" size="sm" onClick={() => onNavigate('evolution')}>
            <History className="size-4" aria-hidden="true" /> Evolution
          </Button>
          <AtlasSharePanel
            concepts={concepts}
            media={media}
            vault={vault}
            practices={practices}
            questions={questions}
            drafts={drafts}
            links={links}
            timeline={timeline}
            thinkingEvents={thinkingEvents}
            canPublish={canPublish}
          />
        </>)}
        links={links}
        thinkingEvents={thinkingEvents}
        unknowns={unknowns}
        onAddConcept={onAddConcept}
        onUpdateConcept={onUpdateConcept}
        onCreateLink={onCreateLink}
        onUpdateLink={onUpdateLink}
        onAddAtlasMap={onAddAtlasMap}
        onUpdateAtlasMap={onUpdateAtlasMap}
        onMoveAtlasMapNode={onMoveAtlasMapNode}
        onDeleteAtlasMap={onDeleteAtlasMap}
        onDeleteLink={onDeleteLink}
        onInteractLink={onInteractLink}
        uid={uid}
        onOpenPosition={(id) => onNavigate('vault', { positionId: id })}
        onOpenQuestion={(id) => onNavigate('questions', { questionId: id })}
        onOpenSource={(id) => onNavigate('library', { sourceId: id })}
        onOpenWriting={() => onNavigate('writing')}
        onOpenPractices={() => onNavigate('labs')}
      />
    </>
  );
}
