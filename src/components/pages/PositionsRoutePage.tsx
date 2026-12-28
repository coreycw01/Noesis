"use client";

import dynamic from 'next/dynamic';
import { BeliefVault } from '@/components/Vault/BeliefVault';
import type { SievePage } from '@/components/Exercises/SieveSheet';
import type {
  BeliefProfile,
  AiSettings,
  Concept,
  Draft,
  Media,
  PhilosophicalLink,
  Practice,
  Question,
  TimelineEvent,
  Unknown,
  VaultEntry,
} from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';

const PositionSieve = dynamic(() => import('@/components/Exercises/SieveSheet').then((module) => module.PositionSieve), { ssr: false });

export interface PositionsRoutePageProps {
  /** What the Sieve needs to open on a Position. */
  sieve?: SievePage;
  aiSettings: AiSettings;
  entries: VaultEntry[];
  media: Media[];
  drafts: Draft[];
  practices: Practice[];
  questions: Question[];
  timeline: TimelineEvent[];
  concepts: Concept[];
  links: PhilosophicalLink[];
  beliefProfiles: BeliefProfile[];
  unknowns: Unknown[];
  focusedEntryId?: string | null;
  showCrucible?: boolean;
  onAddEntry: (data: Partial<VaultEntry>) => void | Promise<unknown>;
  onUpdateEntry: (entry: VaultEntry, approval?: import('@/lib/position-ai-review').PositionReviewApproval) => void | Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onAddConcept: (data: Partial<Concept>) => void;
  onCreateLink: (data: Partial<PhilosophicalLink>) => void | Promise<unknown>;
  onAddDraft: (data: Partial<Draft>) => Promise<Draft>;
  onAddPractice: (data: Partial<Practice>) => Promise<Practice>;
  onAddQuestion: (data: Partial<Question>) => Promise<Question>;
  onUpdateQuestion: (question: Question) => void | Promise<void>;
  onUpdateLink: (link: PhilosophicalLink) => void;
  onNavigate: (view: NoesisView, options?: {
    questionId?: string | null;
    sourceId?: string | null;
    positionId?: string | null;
    workId?: string | null;
    practiceId?: string | null;
  }) => void;
}

export function PositionsRoutePage({
  sieve,
  aiSettings,
  entries,
  media,
  drafts,
  practices,
  questions,
  timeline,
  concepts,
  links,
  beliefProfiles,
  unknowns,
  focusedEntryId,
  showCrucible,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onAddConcept,
  onCreateLink,
  onAddDraft,
  onAddPractice,
  onAddQuestion,
  onUpdateQuestion,
  onUpdateLink,
  onNavigate,
}: PositionsRoutePageProps) {
  return (
    <BeliefVault
      sieveDoor={sieve && ((id) => <PositionSieve key={id} page={sieve} positionId={id} />)}
      aiSettings={aiSettings}
      entries={entries}
      media={media}
      drafts={drafts}
      practices={practices}
      questions={questions}
      timeline={timeline}
      concepts={concepts}
      links={links}
      beliefProfiles={beliefProfiles}
      unknowns={unknowns}
      onAddEntry={onAddEntry}
      onUpdateEntry={onUpdateEntry}
      onDeleteEntry={onDeleteEntry}
      onAddConcept={onAddConcept}
      onCreateLink={onCreateLink}
      onAddDraft={onAddDraft}
      onAddPractice={onAddPractice}
      onAddQuestion={onAddQuestion}
      onUpdateQuestion={onUpdateQuestion}
      onUpdateLink={onUpdateLink}
      onOpenSource={(id) => onNavigate('library', { sourceId: id })}
      onOpenQuestion={(id) => onNavigate('questions', { questionId: id })}
      onOpenPractice={(id) => onNavigate('labs', { practiceId: id })}
      onOpenWork={(id) => onNavigate('writing', { workId: id })}
      focusedEntryId={focusedEntryId}
      showCrucible={showCrucible}
      onOpenEntryRoute={(positionId) => onNavigate('vault', { positionId })}
    />
  );
}
