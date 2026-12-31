"use client";

import { changeMindApproval } from '@/lib/field-games';
import { goalCategories, goalItems } from '@/lib/goal-progress';
import type { User } from 'firebase/auth';
import type { RefObject } from 'react';
import type { SettingsDraftCache } from '@/components/Settings/SettingsPage';
import dynamic from 'next/dynamic';
import { useContext, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { viewToPath } from '@/lib/noesis-routes';
import { NoesisWorkspaceKeyContext, useNoesisRoute } from '@/lib/noesis-route-context';
import { recordRecentlyOpened } from '@/lib/recently-opened';
import type {
  AccountSettings,
  AiSettings,
  Annotation,
  AppearanceSettings,
  AtlasMap,
  AtlasSettings,
  BeliefProfile,
  Concept,
  DataSettings,
  DeveloperSettings,
  Draft,
  GoalPreferenceSettings,
  GoalSettings,
  Insight,
  Media,
  MediaType,
  MetacognitionSettings,
  NotificationSettings,
  PhilosophicalLink,
  Practice,
  PrivacySettings,
  ProfileMetacognitionSummary,
  ProfilePrivacySettings,
  PublicProfileSnapshot,
  Question,
  SourceIntakeSettings,
  ThinkingEvent,
  ThinkingMetrics,
  ThinkingPattern,
  TimelineEvent,
  Unknown,
  UserPreferences,
  UserProfile,
  VaultEntry,
  WorksSettings,
  WorkspacePreferenceSettings,
  WorkspaceSettings,
} from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';
import type { WorkVersion } from '@/lib/work-recovery';
import type { ContextDeskWorkOrigin } from '@/lib/context-desk-work';
import type { ProfileReviewApproval } from '@/lib/profile-edit';
import { allQuestions } from '@/lib/readex';

const PlanFuse = dynamic(() => import('@/components/Exercises/FuseSheet').then((module) => module.PlanFuse), { ssr: false });
const HomeRoutePage = dynamic(() => import('./HomeRoutePage').then((module) => module.HomeRoutePage));
const AtlasRoutePage = dynamic(() => import('./AtlasRoutePage').then((module) => module.AtlasRoutePage), { ssr: false });
const ArtifactsRoutePage = dynamic(() => import('./ArtifactsRoutePage').then((module) => module.ArtifactsRoutePage), { ssr: false });
const WorldsRoutePage = dynamic(() => import('./WorldsRoutePage').then((module) => module.WorldsRoutePage), { ssr: false });
const ConceptsRoutePage = dynamic(() => import('./ConceptsRoutePage').then((module) => module.ConceptsRoutePage));
const LibraryRoutePage = dynamic(() => import('./LibraryRoutePage').then((module) => module.LibraryRoutePage));
const SourceIndexRoutePage = dynamic(() => import('./SourceIndexRoutePage').then((module) => module.SourceIndexRoutePage));
const AnnotationsRoutePage = dynamic(() => import('./AnnotationsRoutePage').then((module) => module.AnnotationsRoutePage));
const ExercisesTable = dynamic(() => import('@/components/Exercises/ExercisesTable').then((module) => module.ExercisesTable));
const CruciblePage = dynamic(() => import('@/components/Exercises/CruciblePage').then((module) => module.CruciblePage), { ssr: false });
const ForgeContext = dynamic(() => import('@/components/Exercises/ForgeContext').then((module) => module.ForgeContext), { ssr: false });
const GoalsRoutePage = dynamic(() => import('./GoalsRoutePage').then((module) => module.GoalsRoutePage));
const ProfileRoutePage = dynamic(() => import('./ProfileRoutePage').then((module) => module.ProfileRoutePage));
const InquiriesRoutePage = dynamic(() => import('./InquiriesRoutePage').then((module) => module.InquiriesRoutePage));
const PracticesRoutePage = dynamic(() => import('./PracticesRoutePage').then((module) => module.PracticesRoutePage));
const EvolutionRoutePage = dynamic(() => import('./EvolutionRoutePage').then((module) => module.EvolutionRoutePage));
const SettingsRoutePage = dynamic(() => import('./SettingsRoutePage').then((module) => module.SettingsRoutePage));
const PositionsRoutePage = dynamic(() => import('./PositionsRoutePage').then((module) => module.PositionsRoutePage));
const WorksRoutePage = dynamic(() => import('./WorksRoutePage').then((module) => module.WorksRoutePage), { ssr: false });
const ContextDeskRoutePage = dynamic(() => import('./ContextDeskRoutePage').then((module) => module.ContextDeskRoutePage));

export interface NoesisRouteContentProps {
  activeView: NoesisView;
  user: User | null;
  effectiveUid: string;
  isReviewWorkspace: boolean;
  isOfflineReviewPreview: boolean;
  media: Media[];
  concepts: Concept[];
  insights: Insight[];
  questions: Question[];
  vault: VaultEntry[];
  drafts: Draft[];
  practices: Practice[];
  timeline: TimelineEvent[];
  atlasMaps: AtlasMap[];
  links: PhilosophicalLink[];
  thinkingEvents: ThinkingEvent[];
  thinkingEventsHasMore: boolean;
  loadMoreThinkingEvents: () => void;
  historyLoadingOlder: boolean;
  historyOlderError: boolean;
  beliefProfiles: BeliefProfile[];
  unknowns: Unknown[];
  thinkingPatterns: ThinkingPattern[];
  thinkingMetrics: ThinkingMetrics;
  profile: UserProfile;
  profilePrivacy: ProfilePrivacySettings;
  profileMetacognitionSummary: ProfileMetacognitionSummary;
  preferences: UserPreferences;
  workspace: WorkspaceSettings;
  accountSettings: AccountSettings;
  appearanceSettings: AppearanceSettings;
  workspacePreferences: WorkspacePreferenceSettings;
  aiSettings: AiSettings;
  metacognitionSettings: MetacognitionSettings;
  privacySettings: PrivacySettings;
  dataSettings: DataSettings;
  sourceIntakeSettings: SourceIntakeSettings;
  worksSettings: WorksSettings;
  atlasSettings: AtlasSettings;
  notificationSettings: NotificationSettings;
  goalPreferenceSettings: GoalPreferenceSettings;
  developerSettings: DeveloperSettings;
  goalState: GoalSettings;
  goalProgress: Record<MediaType, number>;
  focusedConceptId: string | null;
  focusedSourceId: string | null;
  focusedPositionId: string | null;
  focusedQuestionId: string | null;
  focusedWorkId: string | null;
  focusedPracticeId: string | null;
  focusedGoalId: string | null;
  focusedAnnotationSourceId: string | null;
  focusedAnnotationId: string | null;
  refreshingDemoWorkspace: boolean;
  navigateToView: (view: NoesisView, options?: {
    conceptId?: string | null;
    questionId?: string | null;
    sourceId?: string | null;
    positionId?: string | null;
    workId?: string | null;
    practiceId?: string | null;
    goalId?: string | null;
    annotationSourceId?: string | null;
    annotationId?: string | null;
  }) => void;
  addQuestion: (data: Partial<Question> & { annotationRefs?: Array<{ sourceId: string; annotationId: string }>; annotationMarkTransfer?: import('@/lib/collection-integrity').AnnotationMarkTransfer }) => Promise<Question>;
  updateQuestion: (question: Question) => void | Promise<void>;
  saveInquiryAiReview: (inquiryId: string, review: import('@/lib/inquiry-ai-review').InquiryAiReview, content: string) => Promise<void>;
  deleteQuestion: (id: string) => void | Promise<void>;
  formPositionFromInquiry: (question: Question, position: { title: string; statement: string; description: string; confidence: number }, finalAnswer: string) => Promise<VaultEntry>;
  addConcept: (data: Partial<Concept>) => Promise<boolean>;
  updateConcept: (concept: Concept, approval?: import('@/lib/concept-ai-review').ConceptReviewApproval) => void | Promise<void>;
  deleteConcept: (id: string) => void;
  addMedia: (data: Partial<Media>) => Media | void | Promise<void>;
  updateMedia: (media: Media, base?: Pick<Partial<Media>, 'dateUpdated'>, approval?: import('@/lib/source-ai-review').SourceReviewApproval) => void | Promise<unknown>;
  attachSourcePhoto: (sourceId: string, photo: import('@/lib/types').StoredAsset) => Promise<void>;
  deleteMedia: (id: string) => void;
  updateAnnotation: (sourceId: string, annotation: Annotation, approval?: import('@/lib/annotation-ai-review').AnnotationReviewApproval) => void | Promise<Annotation | void>;
  saveAnnotationGameApproval: (approval: import('@/lib/annotation-game').AnnotationGameApproval) => Promise<void>;
  saveFieldGameApproval: (approval: import('@/lib/field-games').FieldGameApproval) => Promise<void>;
  deleteAnnotation: (sourceId: string, annotationId: string) => Promise<void>;
  createIdea: (data: {
    title: string;
    body: string;
    tags: string[];
    sourceIds: string[];
    sourceAnnotationId?: string;
    position?: {
      title: string;
      statement: string;
      description: string;
      confidence: number;
    };
  }) => Promise<{ positionId: string; insightId: string; title: string }>;
  addPhilosophicalLink: (data: Partial<PhilosophicalLink>, options?: { creationMethod?: string; rethrow?: boolean }) => void | Promise<unknown>;
  addAtlasQuickLink: (data: Partial<PhilosophicalLink>) => void | Promise<void>;
  updatePhilosophicalLink: (link: PhilosophicalLink) => void;
  deletePhilosophicalLink: (id: string, options?: { method?: string }) => Promise<void>;
  markPhilosophicalLinkInteraction: (id: string) => void;
  addAtlasMap: (data: Partial<AtlasMap>) => Promise<string>;
  updateAtlasMap: (map: AtlasMap, rethrow?: boolean) => void | Promise<void>;
  moveAtlasMapNode: (mapId: string, key: string, position: { x: number; y: number }) => Promise<void>;
  deleteAtlasMap: (id: string) => Promise<void>;
  addVaultEntry: (data: Partial<VaultEntry> & { annotationRefs?: Array<{ sourceId: string; annotationId: string }>; annotationMarkTransfer?: import('@/lib/collection-integrity').AnnotationMarkTransfer }) => Promise<VaultEntry>;
  updateVaultEntry: (entry: VaultEntry, approval?: import('@/lib/position-ai-review').PositionReviewApproval) => void | Promise<void>;
  deleteVaultEntry: (id: string) => Promise<void>;
  addDraft: (data: Partial<Draft>, origin?: ContextDeskWorkOrigin) => Promise<Draft>;
  linkInquiryItem: (inquiryId: string, type: 'work' | 'practice', itemId: string) => Promise<void>;
  updateDraft: (draft: Draft, expectedVersion?: WorkVersion) => Promise<Draft>;
  markDraftOpened: (draft: Draft) => void | Promise<void>;
  deleteDraft: (id: string) => void;
  addPractice: (data: Partial<Practice> & { annotationMarkTransfer?: import('@/lib/collection-integrity').AnnotationMarkTransfer }) => Promise<Practice>;
  updatePractice: (practice: Practice, approval?: import('@/lib/practice-ai-review').PracticeReviewApproval) => void | Promise<Practice | void>;
  deletePractice: (id: string) => void;
  addUnknown: (data: Partial<Unknown>) => Unknown;
  updateUnknown: (unknown: Unknown) => void;
  updateThinkingPattern: (pattern: ThinkingPattern) => void;
  addTimelineEvent: (event: TimelineEvent, result?: import('@/lib/contextual-ai').AiReviewResult, eventIds?: readonly string[]) => void | Promise<void>;
  saveGoal: import('@/lib/goal-persistence').SaveGoalPlan;
  saveGoalCheckIn: import('@/lib/goal-persistence').SaveGoalCheckIn;
  saveContextDeskFinding: React.ComponentProps<typeof ContextDeskRoutePage>['onSaveFinding'];
  saveProfile: (profile: Partial<UserProfile>, approval?: ProfileReviewApproval) => Promise<void>;
  saveProfilePrivacy: (privacy: ProfilePrivacySettings, snapshot: PublicProfileSnapshot, expectedVersion: { dateUpdated?: string }) => Promise<ProfilePrivacySettings>;
  saveSettingsSection: (
    section: 'account' | 'appearance' | 'workspace' | 'ai' | 'metacognition' | 'privacy' | 'data' | 'sourceIntake' | 'works' | 'atlas' | 'notifications' | 'goals' | 'developer',
    data: unknown,
  ) => Promise<void>;
  exportWorkspaceData: (format?: 'json' | 'mindmap') => Promise<void>;
  settingsDraftCache: RefObject<SettingsDraftCache | null>;
  seedReviewWorkspace: (options?: { force?: boolean; preserveUserCreated?: boolean }) => void | Promise<void>;
  restoreDeletedItem: (event: ThinkingEvent) => Promise<void>;
  recentDeletedItems: ThinkingEvent[];
  recentDeletedLoading: boolean;
  recentDeletedError: boolean;
  onRecoveryPanelChange: (active: boolean) => void;
  onRetryDeletedItems: () => void;
}

/** The Crucible's old page under Positions. It is a thinking tool now, so its address opens the room. */
function ToThinkingRoom({ reviewMode }: { reviewMode: boolean }) {
  const router = useRouter();
  useEffect(() => { router.replace(viewToPath('exercises', { reviewMode })); }, [reviewMode, router]);
  return null;
}

export function NoesisRouteContent({
  activeView,
  user,
  effectiveUid,
  isReviewWorkspace,
  isOfflineReviewPreview,
  media,
  concepts,
  insights,
  questions,
  vault,
  drafts,
  practices,
  timeline,
  atlasMaps,
  links,
  thinkingEvents,
  thinkingEventsHasMore,
  loadMoreThinkingEvents,
  historyLoadingOlder,
  historyOlderError,
  beliefProfiles,
  unknowns,
  thinkingPatterns,
  thinkingMetrics,
  profile,
  profilePrivacy,
  profileMetacognitionSummary,
  preferences,
  workspace,
  accountSettings,
  appearanceSettings,
  workspacePreferences,
  aiSettings,
  metacognitionSettings,
  privacySettings,
  dataSettings,
  sourceIntakeSettings,
  worksSettings,
  atlasSettings,
  notificationSettings,
  goalPreferenceSettings,
  developerSettings,
  goalState,
  goalProgress,
  focusedConceptId,
  focusedSourceId,
  focusedPositionId,
  focusedQuestionId,
  focusedWorkId,
  focusedPracticeId,
  focusedGoalId,
  focusedAnnotationSourceId,
  focusedAnnotationId,
  refreshingDemoWorkspace,
  navigateToView,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  formPositionFromInquiry,
  addConcept,
  updateConcept,
  deleteConcept,
  addMedia,
  updateMedia,
  attachSourcePhoto,
  deleteMedia,
  updateAnnotation,
  saveAnnotationGameApproval,
  saveFieldGameApproval,
  deleteAnnotation,
  createIdea,
  addPhilosophicalLink,
  addAtlasQuickLink,
  updatePhilosophicalLink,
  deletePhilosophicalLink,
  markPhilosophicalLinkInteraction,
  addAtlasMap,
  updateAtlasMap,
  moveAtlasMapNode,
  deleteAtlasMap,
  addVaultEntry,
  updateVaultEntry,
  deleteVaultEntry,
  addDraft,
  linkInquiryItem,
  saveInquiryAiReview,
  updateDraft,
  markDraftOpened,
  deleteDraft,
  addPractice,
  updatePractice,
  deletePractice,
  addUnknown,
  updateUnknown,
  updateThinkingPattern,
  addTimelineEvent,
  saveGoal,
  saveGoalCheckIn,
  saveContextDeskFinding,
  saveProfile,
  saveProfilePrivacy,
  saveSettingsSection,
  exportWorkspaceData,
  settingsDraftCache,
  seedReviewWorkspace,
  restoreDeletedItem,
  recentDeletedItems,
  recentDeletedLoading,
  recentDeletedError,
  onRecoveryPanelChange,
  onRetryDeletedItems,
}: NoesisRouteContentProps) {
  const canonicalInquiries = allQuestions(media, questions);
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const chairs = { uid: effectiveUid, offline: isOfflineReviewPreview, reviewMode: isReviewWorkspace, onUpdateInquiry: updateQuestion,
    workspace: { positions: vault, inquiries: questions, media, concepts, practices, works: drafts } };
  const sieve = { uid: effectiveUid, offline: isOfflineReviewPreview, reviewMode: isReviewWorkspace, aiSettings, onUpdatePosition: updateVaultEntry, workspace: chairs.workspace };
  const fuse = { uid: effectiveUid, offline: isOfflineReviewPreview, reviewMode: isReviewWorkspace, aiSettings, workspace: chairs.workspace };
  const bridge = { ...chairs, links, aiSettings, onUpdateWork: updateDraft, onCreateLink: addPhilosophicalLink };
  const scale = { ...chairs, aiSettings, commitments: goalState.goals };
  const { routeState: { cruciblePositionId, crucibleIndex, forgeSource } } = useNoesisRoute();
  // Remember what was opened, on this device, for the "Recently opened" strip.
  const openedLabel = (() => {
    if (focusedConceptId) return { type: 'concept' as const, id: focusedConceptId, label: concepts.find((item) => item.id === focusedConceptId)?.name };
    if (focusedQuestionId) return { type: 'inquiry' as const, id: focusedQuestionId, label: canonicalInquiries.find((item) => item.id === focusedQuestionId)?.text };
    if (focusedPositionId) return { type: 'position' as const, id: focusedPositionId, label: vault.find((item) => item.id === focusedPositionId)?.title };
    if (focusedSourceId) return { type: 'source' as const, id: focusedSourceId, label: media.find((item) => item.id === focusedSourceId)?.title };
    if (focusedPracticeId) return { type: 'practice' as const, id: focusedPracticeId, label: practices.find((item) => item.id === focusedPracticeId)?.title };
    if (focusedWorkId) return { type: 'work' as const, id: focusedWorkId, label: drafts.find((item) => item.id === focusedWorkId)?.title };
    return null;
  })();
  const openedSignature = openedLabel?.label ? `${openedLabel.type}:${openedLabel.id}:${openedLabel.label}` : '';
  useEffect(() => {
    if (!openedLabel?.label) return;
    recordRecentlyOpened(workspaceKey, { type: openedLabel.type, id: openedLabel.id, label: openedLabel.label });
    // Record once per opened record; the label rides along in the signature.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedSignature, workspaceKey]);
  switch (activeView) {
    case 'artifacts':
      return <ArtifactsRoutePage uid={effectiveUid} offline={isOfflineReviewPreview} reviewMode={isReviewWorkspace} canPublish={!isOfflineReviewPreview} onNavigate={navigateToView} concepts={concepts} questions={questions} vault={vault} drafts={drafts} practices={practices} media={media} links={links} />;
    case 'worlds':
      return <WorldsRoutePage uid={effectiveUid} offline={isOfflineReviewPreview} reviewMode={isReviewWorkspace} />;
    case 'home':
      return (
        <HomeRoutePage
          thinkingEvents={thinkingEvents}
          aiEnabled={aiSettings.aiAssistanceEnabled}
          profile={profile}
          concepts={concepts}
          media={media}
          inquiries={canonicalInquiries}
          positions={vault}
          works={drafts}
          practices={practices}
          unknowns={unknowns}
          links={links}
          goal={goalState}
          showCommitments={goalPreferenceSettings.showGoalsOnDashboard}
          goalProgress={goalProgress}
          onCreateInquiry={addQuestion}
          onCreateWork={addDraft}
          onCreatePosition={addVaultEntry}
          onCreateConcept={addConcept}
          onCreatePractice={addPractice}
          onUpdatePractice={updatePractice}
          onNavigate={navigateToView}
        />
      );
    case 'atlas':
      return (
        <AtlasRoutePage
          concepts={concepts}
          media={media}
          insights={insights}
          vault={vault}
          drafts={drafts}
          practices={practices}
          commitments={goalItems(goalState, goalCategories(goalState))}
          questions={questions}
          timeline={timeline}
          atlasMaps={atlasMaps}
          links={links}
          thinkingEvents={thinkingEvents}
          unknowns={unknowns}
          onAddConcept={addConcept}
          onUpdateConcept={updateConcept}
          onCreateLink={addAtlasQuickLink}
          onUpdateLink={updatePhilosophicalLink}
          onAddAtlasMap={addAtlasMap}
          onUpdateAtlasMap={updateAtlasMap}
          onMoveAtlasMapNode={moveAtlasMapNode}
          onDeleteAtlasMap={deleteAtlasMap}
          onDeleteLink={deletePhilosophicalLink}
          onInteractLink={markPhilosophicalLinkInteraction}
          uid={effectiveUid}
          canPublish={!isOfflineReviewPreview}
          onNavigate={navigateToView}
        />
      );
    case 'concepts':
      return (
        <ConceptsRoutePage
          bridge={bridge}
          caliper={{ uid: effectiveUid, offline: isOfflineReviewPreview, reviewMode: isReviewWorkspace,
            workspace: { positions: vault, inquiries: questions, media, practices, works: drafts } }}
          aiSettings={aiSettings}
          concepts={concepts}
          media={media}
          insights={insights}
          vault={vault}
          drafts={drafts}
          practices={practices}
          questions={questions}
          timeline={timeline}
          onAddConcept={addConcept}
          onUpdateConcept={updateConcept}
          onDeleteConcept={deleteConcept}
          onCreateIdea={createIdea}
          onCreateLink={addPhilosophicalLink}
          focusedConceptId={focusedConceptId}
          onNavigate={navigateToView}
        />
      );
    case 'library':
      return (
        <LibraryRoutePage
          aiSettings={aiSettings}
          media={media}
          concepts={concepts}
          vault={vault}
          drafts={drafts}
          practices={practices}
          questions={questions}
          timeline={timeline}
          onAddMedia={addMedia}
          onUpdateMedia={updateMedia}
          onAttachSourcePhoto={attachSourcePhoto}
          onDeleteMedia={deleteMedia}
          onAddConcept={addConcept}
          onDeleteVaultEntry={deleteVaultEntry}
          focusedSourceId={focusedSourceId}
          onNavigate={navigateToView}
        />
      );
    case 'annotations':
      return (
        <AnnotationsRoutePage
          chairs={chairs}
          ladder={{ uid: effectiveUid, offline: isOfflineReviewPreview, reviewMode: isReviewWorkspace, onApprove: saveFieldGameApproval,
            workspace: { positions: vault, inquiries: questions, media, concepts, practices, works: drafts } }}
          aiSettings={aiSettings}
          media={media}
          concepts={concepts}
          positions={vault}
          inquiries={questions}
          onUpdateAnnotation={updateAnnotation}
          onDeleteAnnotation={deleteAnnotation}
          onCreatePosition={async (data) => {
            const created = await addVaultEntry({
              title: data.position?.title || data.title,
              statement: data.position?.statement || data.title,
              description: data.position?.description || data.body,
              confidence: data.position?.confidence ?? 60,
              status: 'developing',
              tags: data.tags,
              sourceIds: data.sourceIds,
              sourceAnnotationId: data.sourceAnnotationId,
              annotationRefs: data.annotationRefs,
              annotationMarkTransfer: data.annotationMarkTransfer,
              createdFrom: 'annotation',
            });
            return { positionId: created.id, insightId: '', title: created.title };
          }}
          onAddPractice={addPractice}
          onCreateInquiry={addQuestion}
          onAddConcept={addConcept}
          onCreateLink={addPhilosophicalLink}
          focusedAnnotationSourceId={focusedAnnotationSourceId}
          focusedAnnotationId={focusedAnnotationId}
          onNavigate={navigateToView}
        />
      );
    case 'source-index':
      return <SourceIndexRoutePage media={media} vault={vault} drafts={drafts} practices={practices} questions={questions} onNavigate={navigateToView} />;
    case 'exercises':
      if (forgeSource) {
        const held = forgeSource.type === 'concept' ? concepts.find(({ id }) => id === forgeSource.id)?.name
          : forgeSource.type === 'inquiry' ? questions.find(({ id }) => id === forgeSource.id)?.text
          : practices.find(({ id }) => id === forgeSource.id)?.title;
        if (held) {
          return <ForgeContext key={`${forgeSource.type}:${forgeSource.id}`} uid={effectiveUid} demo={isOfflineReviewPreview}
            type={forgeSource.type} id={forgeSource.id} title={held} onBack={() => navigateToView('exercises')} />;
        }
      }
      return <ExercisesTable uid={effectiveUid} offline={isOfflineReviewPreview} concepts={concepts} inquiries={questions} positions={vault} media={media} practices={practices} links={links} drafts={drafts} aiSettings={aiSettings} reviewMode={isReviewWorkspace} saveAnnotationGameApproval={saveAnnotationGameApproval} saveFieldGameApproval={saveFieldGameApproval} updateInquiry={updateQuestion} updatePosition={updateVaultEntry} updateConcept={updateConcept} updateWork={updateDraft} createLink={addPhilosophicalLink} commitments={goalState.goals} />;
    case 'goals':
    case 'labs': {
      /* Commitments live under Practices. A commitment's page used to be its
         own route, so opening one tore the Practices page down and built a
         different one, where a routine only changes the record on show. Both
         addresses now render this one tree, so React keeps the page and opening
         a commitment is as quick as opening a routine. */
      const onCommitment = activeView === 'goals';
      return <PracticesRoutePage sieve={sieve} fuse={fuse} scale={scale} forceMethod={onCommitment ? 'commitments' : undefined} renderCommitments={onOpenPraxis => <GoalsRoutePage scale={scale}
        goal={goalState} goalProgress={goalProgress} concepts={concepts} inquiries={questions} sources={media}
        positions={vault} works={drafts} practices={practices} profile={profile} onSaveGoal={saveGoal}
        onSaveCheckIn={saveGoalCheckIn} focusedGoalId={onCommitment ? focusedGoalId : null} onOpenCommitment={(goalId) => navigateToView('goals', { goalId })}
        onOpenPraxis={(method) => {
          try { window.localStorage.setItem('noesis:labs-tool', method); } catch { /* Optional view preference. */ }
          onOpenPraxis(method);
          if (onCommitment) navigateToView('labs');
        }} withinPraxis fuseDoor={(item) => <PlanFuse key={`fuse:${item.id}`} page={fuse} about={`goal:${item.id}`} commitment={item} />}
      />} aiSettings={aiSettings} onAddQuestion={addQuestion} practices={practices} concepts={concepts} media={media} questions={questions} positions={vault} drafts={drafts} links={links} onAddPractice={addPractice} onUpdatePractice={updatePractice} onDeletePractice={deletePractice} onAddConcept={addConcept} onCreateLink={addPhilosophicalLink} focusedPracticeId={onCommitment ? null : focusedPracticeId} onNavigate={navigateToView} />;
    }
    case 'profile':
      return (
        <ProfileRoutePage
          user={user}
          reviewMode={isReviewWorkspace}
          profile={profile}
          aiSettings={aiSettings}
          privacy={profilePrivacy}
          concepts={concepts}
          inquiries={questions}
          positions={vault}
          sources={media}
          works={drafts}
          practices={practices}
          thinkingEvents={thinkingEvents}
          beliefProfiles={beliefProfiles}
          unknowns={unknowns}
          thinkingPatterns={thinkingPatterns}
          thinkingMetrics={thinkingMetrics}
          onSaveProfile={saveProfile}
          onSavePrivacy={saveProfilePrivacy}
          onUpdateUnknown={updateUnknown}
          onUpdateThinkingPattern={updateThinkingPattern}
          onNavigate={navigateToView}
        />
      );
    case 'vault':
      if (crucibleIndex) {
        return <ToThinkingRoom reviewMode={isReviewWorkspace} />;
      }
      if (cruciblePositionId) {
        return <CruciblePage key={cruciblePositionId} uid={effectiveUid} offline={isOfflineReviewPreview} reviewMode={isReviewWorkspace} positionId={cruciblePositionId}
          position={vault.find(({ id }) => id === cruciblePositionId)} aiSettings={aiSettings}
          workspace={{ positions: vault, inquiries: questions, media, concepts, practices, works: drafts }}
          onSavePosition={(id, text, blank) => saveFieldGameApproval(changeMindApproval(vault, id, text, blank))} />;
      }
      return (
        <PositionsRoutePage
          sieve={sieve}
          aiSettings={aiSettings}
          entries={vault}
          media={media}
          drafts={drafts}
          practices={practices}
          questions={questions}
          timeline={timeline}
          concepts={concepts}
          links={links}
          beliefProfiles={beliefProfiles}
          unknowns={unknowns}
          onAddEntry={addVaultEntry}
          onUpdateEntry={updateVaultEntry}
          onDeleteEntry={deleteVaultEntry}
          onAddConcept={addConcept}
          onCreateLink={data => addPhilosophicalLink(data, { creationMethod: 'position_record_link', rethrow: true })}
          onAddDraft={addDraft}
          onAddPractice={addPractice}
          onAddQuestion={addQuestion}
          onUpdateQuestion={updateQuestion}
          onUpdateLink={updatePhilosophicalLink}
          focusedEntryId={focusedPositionId}
          onNavigate={navigateToView}
        />
      );
    case 'questions':
      return <InquiriesRoutePage chairs={chairs} bridge={bridge} scale={scale} uid={effectiveUid} offline={isOfflineReviewPreview} aiSettings={aiSettings} questions={questions} media={media} vault={vault} drafts={drafts} practices={practices} concepts={concepts} onAddQuestion={addQuestion} onUpdateQuestion={updateQuestion} onSaveAiReview={saveInquiryAiReview} onDeleteQuestion={deleteQuestion} onAddVaultEntry={addVaultEntry} onAddDraft={addDraft} onLinkItem={linkInquiryItem} onAddPractice={addPractice} onFormPositionFromInquiry={formPositionFromInquiry} focusedQuestionId={focusedQuestionId} onNavigate={navigateToView} />;
    case 'writing':
      return <WorksRoutePage chairs={chairs} fuse={fuse} bridge={bridge} scale={scale} uid={effectiveUid} aiSettings={aiSettings} isReviewWorkspace={isOfflineReviewPreview} drafts={drafts} media={media} vault={vault} questions={questions} concepts={concepts} writingDefaults={preferences.writingDefaults} onAddDraft={addDraft} onUpdateDraft={updateDraft} onMarkDraftOpened={markDraftOpened} onDeleteDraft={deleteDraft} onAddConcept={addConcept} focusedDraftId={focusedWorkId} onNavigate={navigateToView} />;
    case 'context-desk':
      return (
        <ContextDeskRoutePage
          savedDeskOwner={isOfflineReviewPreview || (!isReviewWorkspace && user?.uid === effectiveUid) ? effectiveUid : undefined}
          aiSettings={aiSettings}
          media={media}
          concepts={concepts}
          questions={questions}
          positions={vault}
          works={drafts}
          practices={practices}
          onAddDraft={addDraft}
          onSaveFinding={saveContextDeskFinding}
          onNavigate={(view, targetId, annotationSourceId) => navigateToView(view as NoesisView, {
            annotationId: view === 'annotations' ? targetId : null,
            annotationSourceId: view === 'annotations' ? annotationSourceId : null,
            conceptId: view === 'concepts' ? targetId : null,
            questionId: view === 'questions' ? targetId : null,
            sourceId: view === 'library' ? targetId : null,
            positionId: view === 'vault' ? targetId : null,
            workId: view === 'writing' ? targetId : null,
            practiceId: view === 'labs' ? targetId : null,
          })}
        />
      );
    case 'evolution':
      return <EvolutionRoutePage aiSettings={aiSettings} events={timeline} media={media} thinkingEvents={thinkingEvents} thinkingEventsHasMore={thinkingEventsHasMore} loadMoreThinkingEvents={loadMoreThinkingEvents} historyLoadingOlder={historyLoadingOlder} historyOlderError={historyOlderError} unknowns={unknowns} thinkingPatterns={thinkingPatterns} onSaveSynthesis={addTimelineEvent} positions={vault} onOpenPosition={(id) => navigateToView('vault', { positionId: id })} productWorkspace={{ uid: effectiveUid, offline: isOfflineReviewPreview }} />;
    case 'settings':
      return (
        <SettingsRoutePage
          user={user}
          draftCache={settingsDraftCache}
          settings={{
            account: accountSettings,
            appearance: appearanceSettings,
            workspace: workspacePreferences,
            ai: aiSettings,
            metacognition: metacognitionSettings,
            privacy: privacySettings,
            data: dataSettings,
            sourceIntake: sourceIntakeSettings,
            works: worksSettings,
            atlas: atlasSettings,
            notifications: notificationSettings,
            goals: goalPreferenceSettings,
            developer: developerSettings,
          }}
          reviewMode={isReviewWorkspace}
          onSaveSection={saveSettingsSection}
          onExportWorkspace={exportWorkspaceData}
          onOpenProfile={() => navigateToView('profile')}
          recentDeletedItems={recentDeletedItems}
          recentDeletedLoading={recentDeletedLoading}
          recentDeletedError={recentDeletedError}
          onRecoveryPanelChange={onRecoveryPanelChange}
          onRetryDeletedItems={onRetryDeletedItems}
          onRestoreDeletedItem={restoreDeletedItem}
          onRefreshDemoWorkspace={() => Promise.resolve(seedReviewWorkspace({ force: true }))}
          refreshingDemoWorkspace={refreshingDemoWorkspace}
          profileSummary={{
            displayName: profile.displayName,
            email: profile.email,
            role: profile.role,
            bio: profile.bio,
            workspaceMode: workspace.workspaceMode,
          }}
        />
      );
    default:
      return null;
  }
}
