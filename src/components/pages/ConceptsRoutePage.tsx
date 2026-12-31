"use client";

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { ConceptEncyclopedia } from '@/components/Concepts/ConceptEncyclopedia';
import type { BridgePage } from '@/components/Exercises/BridgeSheet';
import type {
  AiSettings,
  Concept,
  Draft,
  Insight,
  Media,
  PhilosophicalLink,
  Practice,
  Question,
  TimelineEvent,
  VaultEntry,
} from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';

const PageBridge = dynamic(() => import('@/components/Exercises/BridgeSheet').then((module) => module.PageBridge), { ssr: false });

export interface ConceptsRoutePageProps {
  concepts: Concept[];
  media: Media[];
  insights: Insight[];
  vault: VaultEntry[];
  drafts: Draft[];
  practices: Practice[];
  questions: Question[];
  timeline: TimelineEvent[];
  focusedConceptId?: string | null;
  onAddConcept: (data: Partial<Concept>) => void;
  onUpdateConcept: (concept: Concept, approval?: import('@/lib/concept-ai-review').ConceptReviewApproval) => void | Promise<void>;
  onDeleteConcept: (id: string) => void;
  onCreateIdea: (data: { title: string; body: string; tags: string[]; sourceIds: string[] }) => void;
  onCreateLink: (data: Partial<PhilosophicalLink>, options?: { creationMethod?: string }) => void;
  onNavigate: (view: NoesisView, options?: { conceptId?: string | null }) => void;
  aiSettings?: AiSettings;
  /** What the Bridge needs to open on a Concept. */
  bridge?: BridgePage;
}

export function ConceptsRoutePage({
  concepts,
  media,
  insights,
  vault,
  drafts,
  practices,
  questions,
  timeline,
  focusedConceptId,
  onAddConcept,
  onUpdateConcept,
  onDeleteConcept,
  onCreateIdea,
  onCreateLink,
  onNavigate,
  aiSettings,
  bridge,
}: ConceptsRoutePageProps) {
  const [bridging, setBridging] = useState<string | null>(null);
  return (<>
    <ConceptEncyclopedia
      onBuildBridge={bridge && setBridging}
      concepts={concepts}
      media={media}
      insights={insights}
      vault={vault}
      drafts={drafts}
      practices={practices}
      questions={questions}
      timeline={timeline}
      onAddConcept={onAddConcept}
      onUpdateConcept={onUpdateConcept}
      onDeleteConcept={onDeleteConcept}
      onCreateIdea={onCreateIdea}
      onCreateLink={onCreateLink}
      focusedConceptId={focusedConceptId}
      onOpenConceptRoute={(conceptId) => onNavigate('concepts', { conceptId })}
      aiSettings={aiSettings}
    />
    {bridge && bridging && <PageBridge {...bridge} startWith={`concept:${bridging}`} onClose={() => setBridging(null)} returnTo={() => document.getElementById('build-a-bridge')} />}
  </>);
}
