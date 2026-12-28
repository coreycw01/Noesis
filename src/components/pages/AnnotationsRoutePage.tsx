"use client";

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { AnnotationsIndex } from '@/components/Library/AnnotationsIndex';
import type { AiSettings, Annotation, Concept, Media, PhilosophicalLink, Practice, Question, VaultEntry } from '@/lib/types';
import type { FieldGameApproval } from '@/lib/field-games';
import type { ChairsPage } from '@/components/Exercises/ChairsSheet';
import { annotationRecordKey, type PieceWorkspace } from '@/lib/record-pieces';
import type { NoesisView } from '@/lib/noesis-routes';
import type { AnnotationMarkTransfer } from '@/lib/collection-integrity';

const PageChairs = dynamic(() => import('@/components/Exercises/ChairsSheet').then((module) => module.PageChairs), { ssr: false });
const AnnotationLadder = dynamic(() => import('@/components/Exercises/LadderSheet').then((module) => module.AnnotationLadder), { ssr: false });

export interface AnnotationsRoutePageProps {
  /** What Two Chairs needs to open on a highlighted passage. */
  chairs?: ChairsPage;
  /** What the Ladder needs to open on a passage: who is asking, what they saved, and how to save. */
  ladder?: { uid: string; offline: boolean; reviewMode: boolean; workspace: PieceWorkspace; onApprove: (approval: FieldGameApproval) => Promise<void> };
  media: Media[];
  concepts: Concept[];
  positions: VaultEntry[];
  inquiries: Question[];
  onUpdateAnnotation: (sourceId: string, annotation: Annotation, approval?: import('@/lib/annotation-ai-review').AnnotationReviewApproval) => void | Promise<Annotation | void>;
  onDeleteAnnotation: (sourceId: string, annotationId: string) => Promise<void>;
  onCreatePosition: (data: {
    title: string;
    body: string;
    tags: string[];
    sourceIds: string[];
    sourceAnnotationId?: string;
    annotationRefs?: Array<{ sourceId: string; annotationId: string }>;
    annotationMarkTransfer?: AnnotationMarkTransfer;
    position?: { title: string; statement: string; description: string; confidence: number };
  }) => Promise<{ positionId: string; insightId: string; title: string }>;
  onCreateInquiry: (data: Partial<Question> & { text: string; conceptIds: string[]; sourceIds: string[]; evidenceIds: string[]; type: 'annotation'; sourceAnnotationId?: string; annotationRefs?: Array<{ sourceId: string; annotationId: string }>; annotationMarkTransfer?: AnnotationMarkTransfer }) => Promise<Question>;
  onAddConcept: (data: Partial<Concept>) => void;
  onCreateLink: (data: Partial<PhilosophicalLink>) => void;
  onAddPractice?: (data: Partial<Practice> & { annotationMarkTransfer?: AnnotationMarkTransfer }) => Promise<Practice>;
  onNavigate: (view: NoesisView, options?: {
    questionId?: string | null;
    sourceId?: string | null;
    positionId?: string | null;
    practiceId?: string | null;
    conceptId?: string | null;
    annotationSourceId?: string | null;
    annotationId?: string | null;
  }) => void;
  aiSettings?: AiSettings;
  focusedAnnotationSourceId?: string | null;
  focusedAnnotationId?: string | null;
}

export function AnnotationsRoutePage({
  ladder,
  chairs,
  media,
  concepts,
  positions,
  inquiries,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onCreatePosition,
  onCreateInquiry,
  onAddConcept,
  onCreateLink,
  onAddPractice,
  onNavigate,
  aiSettings,
  focusedAnnotationSourceId,
  focusedAnnotationId,
}: AnnotationsRoutePageProps) {
  const [sitting, setSitting] = useState<string | null>(null);
  const [reading, setReading] = useState<{ sourceId: string; id: string } | null>(null);
  return (
    <><AnnotationsIndex
      onTakeChair={chairs && ((sourceId, id) => setSitting(annotationRecordKey(sourceId, id)))}
      onCheckReading={ladder && ((sourceId, id) => setReading({ sourceId, id }))}
      media={media}
      concepts={concepts}
      positions={positions}
      inquiries={inquiries}
      onUpdateAnnotation={onUpdateAnnotation}
      onDeleteAnnotation={onDeleteAnnotation}
      onOpenSource={(sourceId) => onNavigate('library', { sourceId })}
      onCreatePosition={onCreatePosition}
      onCreateInquiry={onCreateInquiry}
      onAddConcept={onAddConcept}
      onCreateLink={onCreateLink}
      onAddPractice={onAddPractice}
      focusedAnnotationSourceId={focusedAnnotationSourceId}
      focusedAnnotationId={focusedAnnotationId}
      onOpenAnnotation={(sourceId, annotationId) => onNavigate('annotations', { annotationSourceId: sourceId, annotationId })}
      onCloseAnnotation={() => onNavigate('annotations')}
      onNavigate={(nextView, targetId) => {
        onNavigate(nextView as NoesisView, {
          positionId: nextView === 'vault' ? targetId : null,
          questionId: nextView === 'questions' ? targetId : null,
          practiceId: nextView === 'labs' ? targetId : null,
          conceptId: nextView === 'concepts' ? targetId : null,
          sourceId: nextView === 'library' ? targetId : null,
        });
      }}
      aiSettings={aiSettings}
    />
    {chairs && sitting && <PageChairs {...chairs} startWith={sitting} aiSettings={aiSettings} onClose={() => setSitting(null)} returnTo={() => document.getElementById('take-their-chair')} />}
    {ladder && reading && <AnnotationLadder {...ladder} annotation={reading} aiSettings={aiSettings} onClose={() => setReading(null)} returnTo={() => document.getElementById('check-my-reading')} />}</>
  );
}
