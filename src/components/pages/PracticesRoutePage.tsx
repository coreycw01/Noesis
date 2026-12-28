"use client";

import { useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import type { FusePage } from '@/components/Exercises/FuseSheet';
import type { SievePage } from '@/components/Exercises/SieveSheet';
import type { ScalePage } from '@/components/Exercises/ScaleSheet';
import { usePersistentView } from '@/hooks/use-persistent-view';
import type { PraxisMethod } from '@/components/Practices/PraxisMethodPicker';
import { PracticesWorkspace } from '@/components/Practices/PracticesWorkspace';
import { practicePraxisMethod } from '@/lib/practice-state';
import type { AiSettings, Concept, Draft, Media, PhilosophicalLink, Practice, Question, VaultEntry } from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';

const ExperimentSieve = dynamic(() => import('@/components/Exercises/SieveSheet').then((module) => module.ExperimentSieve), { ssr: false });
const PracticeLoop = dynamic(() => import('@/components/Exercises/LoopSheet').then((module) => module.PracticeLoop), { ssr: false });
const PlanFuse = dynamic(() => import('@/components/Exercises/FuseSheet').then((module) => module.PlanFuse), { ssr: false });
const CommitmentScale = dynamic(() => import('@/components/Exercises/ScaleSheet').then((module) => module.CommitmentScale), { ssr: false });

export interface PracticesRoutePageProps {
  /** What the Sieve needs to open on an Experiment, and the Loop on a Practice. */
  sieve?: SievePage;
  /** What the Fuse Box needs to open on a Practice or an Experiment. */
  fuse?: FusePage;
  /** What the Scale needs to open on a Commitment. */
  scale?: ScalePage;
  aiSettings: AiSettings;
  renderCommitments: (pick: (method: 'practices' | 'experiments') => void) => ReactNode;
  practices: Practice[];
  concepts: Concept[];
  media: Media[];
  questions: Question[];
  positions: VaultEntry[];
  drafts: Draft[];
  links: PhilosophicalLink[];
  focusedPracticeId?: string | null;
  /** Show this tab whatever was last picked: a commitment's own address opens on Commitments. */
  forceMethod?: PraxisMethod;
  onAddPractice: (data: Partial<Practice>) => Promise<Practice>;
  onAddQuestion?: (data: Partial<Question>) => unknown;
  onUpdatePractice: (practice: Practice, approval?: import('@/lib/practice-ai-review').PracticeReviewApproval, checkInWrite?: import('@/lib/practice-observations').PracticeCheckInWrite) => void | Promise<Practice | void>;
  onDeletePractice: (id: string) => void;
  onAddConcept: (data: Partial<Concept>) => void;
  onCreateLink: (data: Partial<PhilosophicalLink>) => void;
  onNavigate: (view: NoesisView, options?: { practiceId?: string | null; questionId?: string | null; positionId?: string | null }) => void;
}

export function PracticesRoutePage({
  sieve,
  fuse,
  scale,
  aiSettings,
  renderCommitments,
  practices,
  concepts,
  media,
  questions,
  positions,
  drafts,
  links,
  focusedPracticeId,
  forceMethod,
  onAddPractice,
  onAddQuestion,
  onUpdatePractice,
  onDeletePractice,
  onAddConcept,
  onCreateLink,
  onNavigate,
}: PracticesRoutePageProps) {
  const [method, setMethod] = usePersistentView<PraxisMethod>('noesis:labs-tool', 'practices', ['practices', 'experiments', 'commitments']);
  // This page stays mounted when a commitment opens inside it. Leaving the
  // commitment re-reads the saved tab, so the nav's Practices button, which
  // saves Routines before it moves, still lands on Routines.
  const [forcedBefore, setForcedBefore] = useState(forceMethod);
  if (forcedBefore !== forceMethod) {
    setForcedBefore(forceMethod);
    if (forcedBefore && !forceMethod) {
      try {
        const saved = window.localStorage.getItem('noesis:labs-tool') as PraxisMethod | null;
        if (saved && saved !== method && ['practices', 'experiments', 'commitments'].includes(saved)) setMethod(saved);
      } catch { /* The saved tab is optional. */ }
    }
  }
  const focused = focusedPracticeId ? practices.find(item => item.id === focusedPracticeId) : undefined;
  const active = forceMethod ?? (focused ? practicePraxisMethod(focused.type) : method);
  if (active === 'commitments') return <>{renderCommitments(setMethod)}</>;
  return (
    <PracticesWorkspace
      loopDoor={sieve && ((id) => <PracticeLoop key={id} page={sieve} practiceId={id} />)}
      sieveDoor={sieve && ((id) => <ExperimentSieve key={id} page={sieve} practiceId={id} />)}
      fuseDoor={fuse && ((id) => <PlanFuse key={`fuse:${id}`} page={fuse} about={`practice:${id}`} />)}
      scaleDoor={scale && ((id) => <CommitmentScale key={`scale-${id}`} page={scale} type="practice" id={id} />)}
      labTool={active}
      onPickMethod={next => { setMethod(next); if (focusedPracticeId) onNavigate('labs'); }}
      aiSettings={aiSettings}
      practices={practices}
      concepts={concepts}
      media={media}
      questions={questions}
      positions={positions}
      drafts={drafts}
      links={links}
      onAddPractice={onAddPractice}
      onAddQuestion={onAddQuestion}
      onUpdatePractice={onUpdatePractice}
      onDeletePractice={onDeletePractice}
      onAddConcept={onAddConcept}
      onCreateLink={onCreateLink}
      focusedPracticeId={focusedPracticeId}
      onOpenPracticeRoute={(practiceId) => onNavigate('labs', { practiceId })}
      onNavigateTarget={(target) => onNavigate(target.view, {
        practiceId: target.view === 'labs' ? target.targetId : null,
        questionId: target.view === 'questions' ? target.targetId : null,
        positionId: target.view === 'vault' ? target.targetId : null,
      })}
    />
  );
}
