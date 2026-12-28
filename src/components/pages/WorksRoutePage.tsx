"use client";

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { ChairsPage } from '@/components/Exercises/ChairsSheet';
import type { FusePage, WorkOnBoard } from '@/components/Exercises/FuseSheet';
import type { BridgePage, OpenWork } from '@/components/Exercises/BridgeSheet';
import type { ScalePage } from '@/components/Exercises/ScaleSheet';
import { WorksHub } from '@/components/Writing/WorksHub';
import { PageLoadingState } from '@/components/shared/PageState';
import type { AiSettings, Concept, Draft, Media, Question, UserPreferences, VaultEntry } from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';
import type { WorkVersion } from '@/lib/work-recovery';

const Atelier = dynamic(() => import('@/components/Writing/Atelier').then((module) => module.Atelier), {
  loading: () => <PageLoadingState title="Opening your work" loadingLayout="studio" />,
});

const PageChairs = dynamic(() => import('@/components/Exercises/ChairsSheet').then((module) => module.PageChairs), { ssr: false });
const PageFuse = dynamic(() => import('@/components/Exercises/FuseSheet').then((module) => module.PageFuse), { ssr: false });
const PageBridge = dynamic(() => import('@/components/Exercises/BridgeSheet').then((module) => module.PageBridge), { ssr: false });
const WorkScale = dynamic(() => import('@/components/Exercises/ScaleSheet').then((module) => module.WorkScale), { ssr: false });

export interface WorksRoutePageProps {
  /** What Two Chairs needs to open on a Work. */
  chairs?: ChairsPage;
  /** What the Fuse Box needs to open on a Work. */
  fuse?: FusePage;
  /** What the Bridge needs to open on a Work. */
  bridge?: BridgePage;
  /** What the Scale needs to open on a Work. */
  scale?: ScalePage;
  uid: string;
  isReviewWorkspace?: boolean;
  drafts: Draft[];
  media: Media[];
  vault: VaultEntry[];
  questions: Question[];
  concepts: Concept[];
  writingDefaults: UserPreferences['writingDefaults'];
  aiSettings?: AiSettings;
  focusedDraftId?: string | null;
  onAddDraft: (data: Partial<Draft>) => Promise<Draft>;
  onUpdateDraft: (draft: Draft, expectedVersion?: WorkVersion) => Promise<Draft>;
  onDeleteDraft: (id: string) => void;
  onMarkDraftOpened: (draft: Draft) => void | Promise<void>;
  onAddConcept: (data: Partial<Concept>) => void;
  onNavigate: (view: NoesisView, options?: { workId?: string | null }) => void;
}

export function WorksRoutePage({
  chairs,
  fuse,
  bridge,
  scale,
  uid,
  isReviewWorkspace = false,
  drafts,
  media,
  vault,
  questions,
  concepts,
  writingDefaults,
  aiSettings,
  focusedDraftId,
  onAddDraft,
  onUpdateDraft,
  onDeleteDraft,
  onMarkDraftOpened,
  onAddConcept,
  onNavigate,
}: WorksRoutePageProps) {
  const [testing, setTesting] = useState<WorkOnBoard | null>(null);
  const [sitting, setSitting] = useState<string | null>(null);
  const [bridging, setBridging] = useState<OpenWork | null>(null);
  const [weighing, setWeighing] = useState<string | null>(null);
  const openedKey = useRef<string | null>(null);
  const activeDraft = focusedDraftId ? drafts.find((draft) => draft.id === focusedDraftId) : undefined;
  useEffect(() => {
    if (!activeDraft) {
      openedKey.current = null;
      return;
    }
    const key = JSON.stringify([uid, activeDraft.id]);
    if (openedKey.current === key) return;
    openedKey.current = key;
    // Opening a document must not depend on recording its recency.
    void Promise.resolve().then(() => onMarkDraftOpened(activeDraft)).catch(() => {});
  }, [activeDraft, onMarkDraftOpened, uid]);

  if (!focusedDraftId) {
    return (
      <WorksHub
        drafts={drafts}
        media={media}
        vault={vault}
        questions={questions}
        writingDefaults={writingDefaults}
        onAddDraft={onAddDraft}
        onDeleteDraft={onDeleteDraft}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <>{scale && <WorkScale key={`scale-${focusedDraftId}`} page={scale} id={focusedDraftId} open={weighing === `work:${focusedDraftId}`} onOpen={() => setWeighing(`work:${focusedDraftId}`)} onClose={() => setWeighing(null)} returnTo={() => document.getElementById('work-actions')} />}
    <Atelier
      onTestPlan={fuse && ((work, addMark) => setTesting({ work, addMark }))}
      onTakeChair={chairs && ((id) => setSitting(`work:${id}`))}
      onBuildBridge={bridge && setBridging}
      onWeigh={scale && ((id) => setWeighing(`work:${id}`))}
      uid={uid}
      isReviewWorkspace={isReviewWorkspace}
      drafts={drafts}
      media={media}
      vault={vault}
      questions={questions}
      concepts={concepts}
      writingDefaults={writingDefaults}
      aiSettings={aiSettings}
      onAddDraft={onAddDraft}
      onUpdateDraft={onUpdateDraft}
      onDeleteDraft={onDeleteDraft}
      onAddConcept={onAddConcept}
      focusedDraftId={focusedDraftId}
      onOpenDraftRoute={(workId) => onNavigate('writing', { workId })}
    />
    {chairs && sitting && <PageChairs {...chairs} startWith={sitting} aiSettings={aiSettings} onClose={() => setSitting(null)} returnTo={() => document.getElementById('work-actions')} />}
    {fuse && testing && <PageFuse page={fuse} open={testing} onClose={() => setTesting(null)} returnTo={() => document.getElementById('work-actions')} />}
    {bridge && bridging && <PageBridge {...bridge} openWork={bridging} startWith={`work:${bridging.work.id}`} onClose={() => setBridging(null)} returnTo={() => document.getElementById('work-actions')} />}</>
  );
}
