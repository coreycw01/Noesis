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
import type { PieceWorkspace } from '@/lib/record-pieces';

const ConceptCaliperSheet = dynamic(() => import('@/components/Exercises/CaliperSheet').then((module) => module.ConceptCaliperSheet), { ssr: false });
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
  /** What the Caliper needs to open on a Concept: who is asking, and what they saved. */
  caliper?: { uid: string; offline: boolean; reviewMode: boolean; workspace: PieceWorkspace };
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
  caliper,
  bridge,
}: ConceptsRoutePageProps) {
  const [measuring, setMeasuring] = useState<string | null>(null);
  const [bridging, setBridging] = useState<string | null>(null);
  return (<>
    <ConceptEncyclopedia
      onMeasure={caliper && setMeasuring}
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
    {caliper && measuring && <ConceptCaliperSheet {...caliper} concepts={concepts} conceptId={measuring} aiSettings={aiSettings} onUpdateConcept={onUpdateConcept} onClose={() => setMeasuring(null)} returnTo={() => document.getElementById('test-my-wording')} />}
    {bridge && bridging && <PageBridge {...bridge} startWith={`concept:${bridging}`} onClose={() => setBridging(null)} returnTo={() => document.getElementById('build-a-bridge')} />}
  </>);
}
