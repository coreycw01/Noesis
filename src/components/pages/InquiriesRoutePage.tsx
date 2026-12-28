"use client";

import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { ChairsPage } from '@/components/Exercises/ChairsSheet';
import type { BridgePage } from '@/components/Exercises/BridgeSheet';
import type { ScalePage } from '@/components/Exercises/ScaleSheet';
import { QuestionsWorkspace } from '@/components/Questions/QuestionsWorkspace';
import { useRoomFindings } from '@/lib/use-room-findings';
import type { AiSettings, Concept, Draft, Media, Practice, Question, VaultEntry } from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';

const PageChairs = dynamic(() => import('@/components/Exercises/ChairsSheet').then((module) => module.PageChairs), { ssr: false });
const PageBridge = dynamic(() => import('@/components/Exercises/BridgeSheet').then((module) => module.PageBridge), { ssr: false });
const PageScale = dynamic(() => import('@/components/Exercises/ScaleSheet').then((module) => module.PageScale), { ssr: false });

export interface InquiriesRoutePageProps {
  /** What Two Chairs needs to open on an Inquiry. */
  chairs?: ChairsPage;
  /** What the Bridge needs to open on an Inquiry. */
  bridge?: BridgePage;
  /** What the Scale needs to open on an Inquiry. */
  scale?: ScalePage;
  uid: string;
  offline: boolean;
  aiSettings: AiSettings;
  questions: Question[];
  media: Media[];
  vault: VaultEntry[];
  drafts: Draft[];
  practices: Practice[];
  concepts: Concept[];
  focusedQuestionId?: string | null;
  onAddQuestion: (data: Partial<Question>) => Promise<Question>;
  onUpdateQuestion: (question: Question) => void | Promise<void>;
  onSaveAiReview: (inquiryId: string, review: import('@/lib/inquiry-ai-review').InquiryAiReview, content: string) => Promise<void>;
  onDeleteQuestion: (id: string) => void | Promise<void>;
  onAddVaultEntry: (data: Partial<VaultEntry>) => void;
  onAddDraft: (data: Partial<Draft>) => Promise<Draft>;
  onLinkItem: (inquiryId: string, type: 'work' | 'practice', itemId: string) => Promise<void>;
  onAddPractice: (data: Partial<Practice>) => Promise<Practice>;
  onFormPositionFromInquiry: (question: Question, position: { title: string; statement: string; description: string; confidence: number }, finalAnswer: string) => Promise<VaultEntry>;
  onNavigate: (view: NoesisView, options?: { questionId?: string | null; workId?: string | null; practiceId?: string | null; positionId?: string | null; annotationSourceId?: string; annotationId?: string }) => void;
}

export function InquiriesRoutePage({
  chairs,
  bridge,
  scale,
  uid,
  offline,
  aiSettings,
  questions,
  media,
  vault,
  drafts,
  practices,
  concepts,
  focusedQuestionId,
  onAddQuestion,
  onUpdateQuestion,
  onSaveAiReview,
  onDeleteQuestion,
  onAddVaultEntry,
  onAddDraft,
  onLinkItem,
  onAddPractice,
  onFormPositionFromInquiry,
  onNavigate,
}: InquiriesRoutePageProps) {
  /* What the person kept in the Thinking Room, so an inquiry can pull a
     finding in as evidence beside its annotations and practice results. */
  const { findings } = useRoomFindings(uid, offline);
  const [sitting, setSitting] = useState<string | null>(null);
  const [bridging, setBridging] = useState<string | null>(null);
  const [weighing, setWeighing] = useState<string | null>(null);
  return (
    <><QuestionsWorkspace
      onTakeChair={chairs && ((id) => setSitting(`inquiry:${id}`))}
      onBuildBridge={bridge && ((id) => setBridging(`inquiry:${id}`))}
      onWeigh={scale && ((id) => setWeighing(`inquiry:${id}`))}
      roomFindings={findings}
      aiSettings={aiSettings}
      questions={questions}
      media={media}
      vault={vault}
      drafts={drafts}
      practices={practices}
      concepts={concepts}
      onAddQuestion={onAddQuestion}
      onUpdateQuestion={onUpdateQuestion}
      onSaveAiReview={onSaveAiReview}
      onDeleteQuestion={onDeleteQuestion}
      onAddVaultEntry={onAddVaultEntry}
      onAddDraft={onAddDraft}
      onLinkItem={onLinkItem}
      onAddPractice={onAddPractice}
      onOpenWork={(workId) => onNavigate('writing', { workId })}
      onOpenPosition={(positionId) => onNavigate('vault', { positionId })}
      onOpenAnnotation={(annotationSourceId, annotationId) => onNavigate('annotations', { annotationSourceId, annotationId })}
      onOpenPractice={(practiceId) => onNavigate('labs', { practiceId })}
      onFormPositionFromInquiry={onFormPositionFromInquiry}
      focusedQuestionId={focusedQuestionId}
      onOpenQuestionRoute={(questionId) => onNavigate('questions', { questionId })}
    />
    {scale && weighing && <PageScale {...scale} startWith={weighing} onClose={() => setWeighing(null)} returnTo={() => document.getElementById('weigh-it-up')} />}
    {chairs && sitting && <PageChairs {...chairs} startWith={sitting} aiSettings={aiSettings} onClose={() => setSitting(null)} returnTo={() => document.getElementById('take-the-other-chair')} />}
    {bridge && bridging && <PageBridge {...bridge} startWith={bridging} onClose={() => setBridging(null)} returnTo={() => document.getElementById('build-a-bridge')} />}</>
  );
}
