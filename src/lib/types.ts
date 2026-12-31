
export type MediaStatus = 'Want to Read' | 'Consuming' | 'Finished' | 'Paused' | 'Abandoned';
export type MediaType = 'book' | 'audiobook' | 'podcast' | 'video' | 'movie' | 'article' | 'course' | 'lecture' | 'documentary' | 'interview' | 'conversation' | 'paper' | 'other';
export type AnnotationType = 'highlight' | 'thought' | 'question' | 'connection' | 'claim' | 'objection' | 'definition' | 'example' | 'personal_reflection' | 'observation' | 'excerpt' | 'voice_note' | 'drawing' | 'image';
export type VaultType = 'belief' | 'principle' | 'mental_model' | 'life_rule' | 'worldview';
export type EventType = 'created' | 'refined' | 'challenged' | 'revised' | 'expanded' | 'abandoned';
export type QuestionStatus =
  | 'captured'
  | 'clarifying'
  | 'open'
  | 'investigating'
  | 'gathering_evidence'
  | 'comparing_answers'
  | 'under_tension'
  | 'partially_answered'
  | 'provisionally_answered'
  | 'answered'
  | 'resolved'
  | 'reopened'
  | 'suspended'
  | 'enduring'
  | 'converted'
  | 'archived'
  | 'no_longer_meaningful';
export type DraftType = 'essay' | 'script' | 'field_note' | 'manuscript' | 'reflection' | 'argument' | 'source_analysis' | 'text_note' | 'voice_note' | 'talk_to_text' | 'drawing_note' | 'drawing' | 'recording';
export type DraftStatus = 'idea' | 'rough' | 'seed' | 'drafting' | 'developing' | 'revising' | 'revised' | 'complete' | 'final' | 'published' | 'archived' | 'abandoned';
export type WorkCategory = 'writing' | 'notes' | 'drawing' | 'recording';
export type WorkMode = 'draft' | 'final';
export type WorkPurpose = 'explore' | 'explain' | 'persuade' | 'synthesize' | 'reflect' | 'document' | 'teach' | 'challenge' | 'imagine';
export type DrawingTool = 'pen' | 'calligraphy' | 'pencil' | 'marker' | 'highlighter' | 'eraser' | 'line' | 'rectangle' | 'ellipse' | 'arrow' | 'text';
export interface DrawingStroke {
  id: string;
  tool: DrawingTool;
  color: string;
  gradientColor?: string;
  opacity: number;
  width: number;
  nibAngle?: number;
  edgeSoftness?: number;
  pressureResponse?: boolean;
  coordinateSpace?: 'pixels' | 'normalized';
  points: Array<{ x: number; y: number; pressure?: number }>;
  text?: string;
}
export interface DrawingLayer {
  id: string;
  name: string;
  visible: boolean;
  strokes: DrawingStroke[];
}
export interface DrawingDocumentState {
  version: 1;
  width: number;
  height: number;
  background: string;
  activeLayerId: string;
  layers: DrawingLayer[];
}
export interface WorkTimelineEntry {
  id: string;
  date: string;
  branch?: string;
  title: string;
  detail: string;
}

export interface WorkMindMapNode {
  id: string;
  label: string;
  parentId: string | null;
}

export type WorkToolKind =
  | 'bar_chart'
  | 'visual_table'
  | 'cornell_notes'
  | 'two_column_debate'
  | 'dialectic'
  | 'belief_audit'
  | 'source_analysis'
  | 'mind_map'
  | 'timeline'
  | 'venn_diagram'
  | 'comparison_matrix'
  | 'causal_chain'
  | 'argument_spine';

export interface WorkToolData {
  fields: Record<string, string>;
  branches?: string[];
  mindMapNodes?: WorkMindMapNode[];
  timeline?: WorkTimelineEntry[];
}

export interface WorkToolSection {
  id: string;
  tool: WorkToolKind;
  /** The document page containing this inline tool. Older tools default to the main page. */
  pageId?: string;
  createdAt?: string;
  /** Width of the inline object within its document page. */
  widthPercent?: number;
  /** Persisted desktop-window geometry. Missing values are derived for legacy inline tools. */
  window?: {
    x: number;
    y: number;
    width: number;
    height: number;
    minimized?: boolean;
    zIndex?: number;
    background?: { color?: string; opacity?: number };
    /** How the tool participates in the writing page. */
    placement?: 'overlay' | 'wrap' | 'break';
    /** Set once the writer chooses a layer, so focusing the tool no longer raises it. */
    layerLocked?: boolean;
  };
  data: WorkToolData;
}

export interface WorkDocumentPage {
  id: string;
  title: string;
  content: string;
  overlayData?: string;
  overlayStrokes?: DrawingStroke[];
  createdAt?: string;
}

/**
 * Work tools keep their structured fields separate from the prose body. A work
 * remains a normal document; timelines, debates, and note systems are optional
 * sections that can be added wherever they help the thinking.
 */
export interface WorkTemplateData extends WorkToolData {
  version: 1;
  sections?: WorkToolSection[];
}
export type DocumentViewMode = 'vertical-continuous' | 'vertical-single' | 'horizontal-single';
export type DocumentPageSize = 'letter' | 'a4';
export type DocumentPaperColor = 'blank' | 'warm' | 'sepia' | 'dark';
export type DocumentPaperPattern = 'none' | 'notebook' | 'grid' | 'dotted' | 'dotted_grid';
export interface DocumentSettings {
  viewMode: DocumentViewMode;
  pageSize: DocumentPageSize;
  paperColor: DocumentPaperColor;
  paperPattern: DocumentPaperPattern;
}
export type DocumentPageSettings = Partial<Pick<DocumentSettings, 'pageSize' | 'paperColor' | 'paperPattern'>>;
export type RecordingType = 'video' | 'audio' | 'screen';
export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentTheme = 'violet' | 'sage' | 'blue' | 'amber' | 'rose' | 'mono';
export type HeaderFont = 'editorial' | 'literary' | 'classic' | 'modern' | 'mono';
/** Noesis: ink plates, ruled leaves, sky behind the page. Study: plain paper, square corners, a thin coloured line. */
export type AppearanceLook = 'noesis' | 'study';
/** How far the chosen accent reaches. Charts and record kinds always keep the page's own colour. */
/** How much moves: everything; nothing on its own; only under the pointer; nothing. */
export type MotionLevel = 'full' | 'calm' | 'hover' | 'off';
export type AccentStrength = 'default' | 'minor' | 'moderate' | 'intense';
export type WritingStyle = 'blank_paper' | 'ruled_notebook' | 'manuscript' | 'cornell_notes' | 'two_column_debate' | 'dialectic' | 'belief_audit' | 'source_analysis' | 'mind_map' | 'timeline';
export type ExternalDocProvider = 'google_docs' | 'notion' | 'dropbox_paper' | 'microsoft_word' | 'markdown' | 'other';
export type ExternalDocSyncStatus = 'connected' | 'syncing' | 'synced' | 'error';
export type UserRole = 'user' | 'tester' | 'demo' | 'admin';
export type WorkspaceMode = 'standard' | 'review';
export type VisibilitySetting = 'private' | 'shared_link' | 'public';
export type PracticeType = 'habit' | 'experiment' | 'discipline' | 'reflection_prompt' | 'commitment' | 'observation' | 'rule' | 'challenge' | 'dialogue' | 'reflection' | 'restraint' | 'exposure' | 'decision_rule' | 'ritual';
export type PracticeStatus = 'proposed' | 'designed' | 'planned' | 'active' | 'completed' | 'concluded' | 'failed' | 'failed_productively' | 'integrated' | 'paused' | 'abandoned';
export type AnnotationPhilosophyStatus = 'raw' | 'reviewed' | 'connected' | 'questioned' | 'used_in_position' | 'promoted' | 'reference_only' | 'dismissed' | 'archived';
export type ConceptPhilosophyStatus = 'undefined' | 'emerging' | 'developed' | 'contested' | 'core';
export type PositionPhilosophyStatus = 'draft' | 'tentative' | 'developing' | 'defended' | 'active' | 'contested' | 'unstable' | 'uncertain' | 'challenged' | 'suspended' | 'revised' | 'split' | 'abandoned' | 'replaced' | 'rejected';
export type PositionKind = 'descriptive' | 'normative' | 'interpretive' | 'methodological' | 'personal_principle' | 'worldview_claim' | 'predictive' | 'practical';
export type PhilosophicalObjectType = 'source' | 'annotation' | 'concept' | 'inquiry' | 'position' | 'work' | 'practice' | 'evolution';
export type NoesisStage = 'encounter' | 'question' | 'claim' | 'test' | 'revise';
export type NoesisCondition = 'needs_evidence' | 'under_challenge' | 'stalled' | 'ready_for_review';
export interface AiAssistedHistoryEntry {
  id: string;
  action: string;
  title: string;
  content: string;
  date: string;
}
export interface NoesisStageState {
  stage?: NoesisStage;
  condition?: NoesisCondition;
  legacyStatus?: string;
  aiReviewHistory?: AiAssistedHistoryEntry[];
}
export type PhilosophicalLinkType = 'supports' | 'challenges' | 'coheres' | 'defines' | 'refines' | 'contradicts' | 'exemplifies' | 'inspired_by' | 'tested_by' | 'expressed_in' | 'changed_by' | 'depends_on' | 'explains' | 'explained_by' | 'derived_from' | 'references' | 'replaces' | 'questions' | 'expands' | 'weakens' | 'strengthens';
export type AtlasMapLinkType = PhilosophicalLinkType | 'examples' | 'causes' | 'questions' | 'practices' | 'relates' | 'custom';
export type AtlasMapLineMode = 'default' | 'singleColor' | 'strengthColor' | 'relationshipCategoryColor';
export type AtlasMapBackgroundType = 'default' | 'color' | 'preset' | 'uploaded';
export type AtlasMapBackgroundPreset = 'dark' | 'light' | 'paper' | 'grid' | 'blank';
export type AtlasMapFontFamily = 'system' | 'serif' | 'mono' | 'rounded' | 'condensed';
export type AtlasMapNodeStyle = 'default' | 'compact' | 'pill' | 'card';
export type AtlasMapMode = 'core' | 'conflict' | 'evidence' | 'practice' | 'evolution' | 'full' | 'custom';
export type SourceProvider = 'google_books' | 'open_library' | 'openalex' | 'tmdb' | 'itunes' | 'crossref' | 'internet_archive' | 'youtube' | 'url_metadata' | 'manual';
export type ThinkingEventType = 'created' | 'edited' | 'revised' | 'challenged' | 'supported' | 'abandoned' | 'deleted' | 'restored' | 'resolved' | 'linked' | 'unlinked' | 'link_removed' | 'tested' | 'synthesized' | 'confidence_changed' | 'evidence_added' | 'evidence_removed' | 'contradiction_detected' | 'contradiction_resolved' | 'unknown_created' | 'unknown_resolved' | 'question_created' | 'question_resolved' | 'position_formed' | 'practice_created' | 'source_distilled' | 'annotation_created' | 'ai_suggestion_generated' | 'ai_suggestion_accepted' | 'ai_suggestion_rejected' | 'position_created' | 'position_revised' | 'position_replaced' | 'position_abandoned' | 'question_promoted' | 'link_created' | 'suggestion_created' | 'suggestion_accepted' | 'suggestion_dismissed' | 'thinking_pattern_inferred' | 'thinking_pattern_acknowledged' | 'thinking_pattern_dismissed' | 'stress_test_generated' | 'stress_test_answered' | 'assumption_added' | 'assumption_challenged' | 'challenge_added' | 'source_created' | 'source_abandoned' | 'concept_defined' | 'concept_redefined' | 'concept_abandoned' | 'work_created' | 'work_revised' | 'work_abandoned' | 'practice_logged' | 'practice_concluded' | 'practice_abandoned';
export type ThinkingPatternType = 'evidence_style' | 'reasoning_style' | 'questioning_style' | 'source_bias' | 'conceptual_gap' | 'revision_pattern' | 'contradiction_pattern' | 'certainty_pattern';
export type ThinkingPatternStatus = 'pending' | 'acknowledged' | 'dismissed' | 'outdated';
export type ThinkingPatternUserResponse = 'confirmed' | 'partially_agree' | 'rejected' | 'needs_more_evidence' | 'alternative_explanation' | 'outdated';
export type UnknownStatus = 'active' | 'exploring' | 'resolved' | 'archived';
export type UnknownImportance = 'low' | 'medium' | 'high';
export type BeliefProfileReviewStatus = 'current' | 'needs_review' | 'outdated' | 'abandoned';
export type ThinkingEventEntityType = 'source' | 'annotation' | 'concept' | 'inquiry' | 'position' | 'work' | 'practice' | 'insight' | 'atlasMap' | 'link' | 'unknown' | 'beliefProfile' | 'thinkingPattern' | 'metric' | 'suggestion' | 'evolution' | 'profile';
export type ThinkingEventOrigin = 'user' | 'ai-assisted' | 'ai' | 'system';
export type ThinkingEventEpistemicStatus = 'raw_capture' | 'uncertain' | 'emerging' | 'working_belief' | 'strong_belief' | 'challenged' | 'abandoned' | 'resolved';
export type ThinkingEventImportance = 'low' | 'medium' | 'high' | 'major';

export interface SecurityRuleContext {
  operation: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';
}

/**
 * A part of an annotation's passage marked as one kind of thing. The kind is
 * the destination: a claim goes to Positions, a question to Inquiries, a
 * definition to Concepts, an action to Praxis. A reference stays where it is.
 * Marks can nest, so the whole passage can be a question with one sentence
 * inside it marked as a reference.
 */
export type AnnotationMarkKind = 'claim' | 'question' | 'definition' | 'action' | 'reference';

export interface AnnotationMark {
  id: string;
  /** Character offsets into the annotation's text. */
  start: number;
  end: number;
  kind: AnnotationMarkKind;
  /** The marked words, kept so the mark survives an edit to the passage. */
  text: string;
  /** Where it was sent, once it has been. The annotation itself does not move. */
  movedTo?: 'position' | 'inquiry' | 'concept' | 'practice';
  movedId?: string;
  movedText?: string;
  date: string;
}

export interface Annotation extends NoesisStageState {
  marks?: AnnotationMark[];
  textProvenance?: import('./ai-provenance').ProvenanceRef;
  effectProvenance?: import('./ai-provenance').ProvenanceRef;
  id: string;
  text: string;
  type: AnnotationType;
  context?: string;
  savedReason?: string;
  date: string;
  answer?: string;
  conceptTags?: string[];
  philosophyStatus?: AnnotationPhilosophyStatus;
  consequenceNote?: string;
  aiEffectReview?: string;
  consequenceKind?: 'evidence' | 'interpretation' | 'reaction' | 'question' | 'definition' | 'objection' | 'claim';
  mattersBeyondSource?: boolean;
  createdPositionId?: string;
  createdInquiryId?: string;
  linkedPositionIds?: string[];
}

/** First-class annotation record used during the nested-annotation migration. */
export interface AnnotationRecord extends Annotation {
  sourceId: string;
  userId?: string;
  dateUpdated?: string;
}

export interface ReadingSession {
  id: string;
  userId?: string;
  sourceId?: string;
  startedAt?: string;
  endedAt?: string;
  date?: string;
  durationSeconds?: number;
  totalElapsedSeconds?: number;
  countdownTargetSeconds?: number;
  section?: string;
  intent?: string;
  notes?: string;
  reflection?: {
    takeaway?: string;
    effect?: string;
    openQuestion?: string;
  };
  status?: 'active' | 'paused' | 'completed' | 'abandoned';
  pauseStartedAt?: string;
  totalPausedSeconds?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MediaCapture {
  before?: {
    priorBeliefs?: string;
    expectation?: string;
    openQuestion?: string;
    openAnswer?: string;
    reasonForAdding?: string;
    affectedPosition?: string;
    worthwhileIf?: string;
  };
  after?: {
    coreArgument?: string;
    strongestArgument?: string;
    weakestArgument?: string;
    mostImportantConcept?: string;
    heldUp?: string;
    didntHold?: string;
    lasting?: string;
    beliefChange?: string;
    whatIReject?: string;
    remainsUnanswered?: string;
    implications?: string;
    nextAction?: string;
    crossRefs?: string;
    aiSummary?: string;
    aiReflection?: string;
  };
  sessions: ReadingSession[];
}

export interface Media extends NoesisStageState {
  pagePhotos?: StoredAsset[];
  summaryProvenance?: import('./ai-provenance').ProvenanceRef;
  reflectionProvenance?: import('./ai-provenance').ProvenanceRef;
  id: string;
  title: string;
  creator: string;
  creators?: string[];
  type: MediaType;
  status: MediaStatus;
  year?: string;
  genre?: string;
  description?: string;
  /** Short factual summary derived from provider metadata, never from user notes. */
  catalogSummary?: string;
  /** Private user-authored source notes kept separate from provider descriptions. */
  sourceNotes?: string;
  url?: string;
  thumbnailUrl?: string;
  publisher?: string;
  isbn?: string;
  doi?: string;
  platform?: string;
  sourceProvider?: SourceProvider;
  externalIds?: {
    googleBooksId?: string;
    openLibraryId?: string;
    openAlexId?: string;
    tmdbId?: string;
    itunesId?: string;
    crossrefId?: string;
    internetArchiveId?: string;
    youtubeId?: string;
    isbn?: string;
    doi?: string;
    url?: string;
  };
  tags: string[];
  /** Stable concept identities; tags remain as user-facing labels. */
  conceptIds?: string[];
  annotations: Annotation[];
  capture: MediaCapture;
  dateAdded: string;
  dateUpdated?: string;
}

export interface VaultVersion {
  description: string;
  reason?: string;
  eventType?: EventType;
  date: string;
  confidence?: number;
}

export interface PositionVersionRecord extends VaultVersion {
  id: string;
  positionId: string;
  userId?: string;
}

export interface PositionComparisonReview {
  positionId: string;
  positionTitle: string;
  content: string;
  date: string;
}

export interface VaultEntry extends NoesisStageState {
  contextDeskFindings?: import('./context-desk-handoff').DeskFinding[];
  id: string;
  title: string;
  type: VaultType;
  statement: string;
  description: string;
  rationale?: string;
  confidence: number;
  status: PositionPhilosophyStatus | 'questioning' | 'abandoned';
  positionKind?: PositionKind;
  confidenceReasoning?: string;
  assumptions?: string[];
  falsification?: string;
  scopeCheck?: import('./position-scope-check').PositionScopeCheck;
  consequences?: string[];
  applications?: string[];
  tags: string[];
  conceptIds?: string[];
  sourceIds: string[];
  insightIds?: string[];
  evidenceFor?: string[];
  evidenceAgainst?: string[];
  missingEvidence?: string[];
  comparisonReviews?: PositionComparisonReview[];
  versionHistory?: VaultVersion[];
  createdFrom?: 'manual' | 'idea' | 'inquiry' | 'annotation' | 'work';
  sourceInquiryId?: string;
  sourceAnnotationId?: string;
  annotationOrigins?: import('./ai-provenance').AnnotationOrigin[];
  sourceWorkId?: string;
  sourceDocumentId?: string;
  confidenceScore?: number;
  evidenceQuality?: 'low' | 'moderate' | 'high';
  lastChallengedAt?: string;
  testingCount?: number;
  lastRevisedAt?: string;
  beliefProfileId?: string;
  dateCreated: string;
  dateUpdated: string;
}

export interface Insight {
  id: string;
  title: string;
  body: string;
  sourceIds: string[];
  tags: string[];
  conceptIds?: string[];
  categories?: string[];
  connections?: string[];
  beliefId?: string;
  dateCreated: string;
  dateUpdated: string;
}

export interface Concept extends NoesisStageState {
  definitionProvenance?: import('./ai-provenance').ProvenanceRef;
  boundaryProvenance?: import('./ai-provenance').ProvenanceRef;
  id: string;
  name: string;
  /** The working definition: the short one everything else in the app reads. */
  description: string;
  /** The longer version, in the person's own words. Optional; never stands in for the working definition. */
  broaderDefinition?: string;
  /** The definition at other lengths, for 40, 20, 10, 5 and 1 words. '' where nothing is written; `description` stays the one in use. */
  definitionLengths?: string[];
  aliases?: string[];
  notSameAs?: string[];
  /** Concepts this one stands against: opposites and rivals. */
  opposedTo?: string[];
  examples?: string[];
  counterexamples?: string[];
  /** Cases at the edge of the concept: neither clearly in nor clearly out. */
  edgeCases?: string[];
  /** Why a case was moved into or out of "fits", keyed by the case text. */
  caseReasons?: Record<string, string>;
  /**
   * What the definition would need to say before it could decide a case, keyed
   * by the case text. Written by the test bench when the person answers "my
   * definition doesn't say", and cleared when a later verdict decides it.
   */
  definitionGaps?: Record<string, string>;
  boundaryCaseNumbers?: { text: string; number: number }[];
  boundaryNextNumber?: number;
  boundaryReview?: string;
  links: string[];
  sourceIds: string[];
  dateCreated: string;
  dateUpdated?: string;
  x: number;
  y: number;
  createdFrom?: 'manual' | 'tag' | 'idea' | 'fallback';
  philosophyStatus?: ConceptPhilosophyStatus;
  atlasReviewStatus?: 'new' | 'confirmed' | 'rejected' | 'deferred';
}

export interface InquiryEvidence {
  id: string;
  claim: string;
  type: 'source excerpt' | 'personal observation' | 'counterexample' | 'unknown';
  direction: 'supports' | 'challenges' | 'contextualizes';
  strength: 'weak' | 'moderate' | 'strong';
  reliability: 'low' | 'moderate' | 'high';
  candidateId: string;
  origin: string;
  notes: string;
  date: string;
}

export interface Question extends NoesisStageState {
  contextDeskFindings?: import('./context-desk-handoff').DeskFinding[];
  id: string;
  text: string;
  status: QuestionStatus | 'gathering_evidence' | 'under_tension' | 'partially_answered' | 'resolved' | 'reopened';
  answer?: string;
  whyItMatters?: string;
  currentIntuition?: string;
  uncertainty?: string;
  checkpointSkips?: Array<{ id: string; transition: string; reason: string; date: string }>;
  investigationNotes?: Array<{
    id: string;
    title?: string;
    text: string;
    origin: 'user' | 'ai-assisted';
    date: string;
    provenance?: import('./ai-provenance').ProvenanceRef;
  }>;
  assumptions?: string[];
  candidateAnswers?: Array<{
    id: string;
    statement: string;
    confidence?: number;
    support?: string;
    objection?: string;
    consequence?: string;
  }>;
  resolutionSummary?: string;
  evidenceIds: string[];
  evidenceRecords?: InquiryEvidence[];
  conceptIds: string[];
  sourceIds?: string[];
  beliefIds?: string[];
  draftIds?: string[];
  practiceIds?: string[];
  manualConnectionKeys?: Array<`${'work' | 'practice'}:${string}`>;
  type?: 'open' | 'annotation' | 'manual';
  sourceAnnotationId?: string;
  annotationOrigins?: import('./ai-provenance').AnnotationOrigin[];
  sourceWorkId?: string;
  sourceDocumentId?: string;
  annotationHandoffNote?: string;
  dateCreated: string;
  dateUpdated?: string;
}

export interface TimelineEvent {
  synthesisProvenance?: import('./ai-provenance').ProvenanceRef;
  id: string;
  entityId: string;
  entityType: 'media' | 'vault' | 'concept' | 'question' | 'draft' | 'insight' | string;
  entityTitle: string;
  eventType: EventType;
  reason: string;
  influencedBy?: string[];
  date: string;
}

/** A passage the writer marked in a Work, distinct from highlighting its text. */
export interface WorkMark {
  note?: string;
  id: string;
  text: string;
  kind: 'claim' | 'question' | 'evidence' | 'definition' | 'revisit';
  date: string;
}

export interface Draft extends NoesisStageState {
  marks?: WorkMark[];
  bodyProvenance?: import('./ai-provenance').ProvenanceRef;
  id: string;
  title: string;
  body: string;
  type: DraftType;
  status: DraftStatus;
  label?: string;
  workCategory?: WorkCategory;
  workPurpose?: WorkPurpose;
  purposeNote?: string;
  atlasRegion?: string;
  argumentSkeleton?: {
    centralClaim?: string;
    supportingClaims?: string[];
    evidence?: string[];
    objections?: string[];
    responses?: string[];
    examples?: string[];
    implications?: string[];
    conclusion?: string;
  };
  completionReflection?: {
    clarified?: string;
    positionChanged?: string;
    unresolved?: string;
    nextExploration?: string;
  };
  paperType?: WritingStyle;
  draftContent?: string;
  finalContent?: string;
  activeMode?: WorkMode;
  activeRibbon?: 'writing' | 'drawing';
  recordingType?: RecordingType;
  durationSeconds?: number;
  fileUrl?: string;
  storagePath?: string;
  asset?: StoredAsset;
  thumbnailUrl?: string;
  canvasData?: string;
  canvasAsset?: StoredAsset;
  inlineAssets?: StoredAsset[];
  drawingState?: DrawingDocumentState;
  templateData?: WorkTemplateData;
  /** Prose pages after the primary `body` page, in document order. */
  documentPages?: WorkDocumentPage[];
  documentSettings?: DocumentSettings;
  /** Per-page appearance overrides. `main` identifies the primary writing page; tool section IDs identify inserted pages. */
  pageSettings?: Record<string, DocumentPageSettings>;
  writingOverlayData?: string;
  writingOverlayStrokes?: DrawingStroke[];
  overlayAsset?: StoredAsset;
  writingStyle?: WritingStyle;
  externalDoc?: ExternalDraftDocument | null;
  conceptTags: string[];
  /** Stable concept identities; conceptTags remain as user-facing labels. */
  conceptIds?: string[];
  sourceIds: string[];
  questionIds: string[];
  beliefIds: string[];
  dateCreated: string;
  dateUpdated: string;
  lastOpenedAt?: string;
  versionHistory?: DraftRevision[];
  revision?: number;
  clientMutationId?: string;
  serverUpdatedAt?: unknown;
}

export interface StoredAsset {
  storagePath: string;
  contentType: string;
  size: number;
  createdAt: string;
  durationSeconds?: number;
  originalName?: string;
}

export interface ExternalDraftDocument {
  provider: ExternalDocProvider;
  title: string;
  url: string;
  documentId?: string;
  autoSync: boolean;
  lastSyncedAt?: string;
  syncStatus: ExternalDocSyncStatus;
  syncError?: string;
}

export interface Practice extends NoesisStageState {
  contextDeskFindings?: import('./context-desk-handoff').DeskFinding[];
  id: string;
  title: string;
  description: string;
  type: PracticeType;
  status: PracticeStatus;
  durationDays: number;
  startDate: string;
  endDate: string;
  runClosedOn?: string;
  pastRuns?: PracticeRun[];
  intellectualBasis?: string;
  hypothesis?: string;
  action?: string;
  context?: string;
  durationMode?: 'one_time' | 'repeated' | 'open_ended';
  observationMethod?: string;
  expectedOutcome?: string;
  observedOutcome?: string;
  interpretation?: string;
  effectOnPosition?: string;
  alternativeExplanation?: string;
  aiOutcomeReview?: string;
  outcomeProvenance?: import('./ai-provenance').ProvenanceRef | null;
  creationProvenance?: import('./ai-provenance').ProvenanceRef;
  conclusion?: {
    performedAsIntended?: string;
    whatHappened?: string;
    hypothesisSupported?: string;
    alternativeExplanation?: string;
    intellectualChange?: string;
    shouldContinue?: string;
  };
  conceptTags: string[];
  /** Stable concept identities; conceptTags remain as user-facing labels. */
  conceptIds?: string[];
  sourceIds: string[];
  questionIds: string[];
  positionIds: string[];
  draftIds: string[];
  notes: string;
  logs?: PracticeLog[];
  logDates?: string[];
  dateCreated: string;
  dateUpdated: string;
}

export interface PracticeRun {
  startDate: string;
  endDate: string;
  endDateInferred?: boolean;
  status: PracticeStatus;
  action?: string;
  hypothesis?: string;
  observationMethod?: string;
  expectedOutcome?: string;
  outcome?: string;
  interpretation?: string;
  effectOnPosition?: string;
  alternativeExplanation?: string;
  conclusion?: Practice['conclusion'];
  aiOutcomeReview?: string;
  outcomeProvenance?: Practice['outcomeProvenance'];
}

export interface DraftRevision {
  id: string;
  title: string;
  body: string;
  draftContent?: string;
  finalContent?: string;
  activeMode?: WorkMode;
  templateData?: WorkTemplateData;
  documentPages?: WorkDocumentPage[];
  createdAt: string;
}

export interface WorkRevisionRecord extends DraftRevision {
  revisionId: string;
  workId: string;
  userId?: string;
}

export interface PracticeLog {
  id: string;
  date: string;
  actionCompleted: boolean;
  context?: string;
  outcome?: string;
  observations?: string;
  unexpectedResult?: string;
  confidence?: number;
  mediaIds?: string[];
}

export interface PracticeLogRecord extends PracticeLog {
  logId: string;
  practiceId: string;
  userId?: string;
}

export interface PhilosophicalLink {
  id: string;
  fromType: PhilosophicalObjectType;
  fromId: string;
  fromLabel?: string;
  toType: PhilosophicalObjectType;
  toId: string;
  toLabel?: string;
  type: PhilosophicalLinkType;
  note?: string;
  createdFrom: 'manual' | 'suggestion' | 'system';
  acceptedByUser?: boolean;
  connectionScore?: number;
  connectionStrength?: 'strong' | 'moderate' | 'weak';
  lastInteractedAt?: string;
  interactionCount?: number;
  mapModes?: Array<'core' | 'conflict' | 'evidence' | 'practice' | 'evolution' | 'full'>;
  dateCreated: string;
  dateUpdated: string;
}

export interface ThinkingEvent {
  id: string;
  eventId: string;
  userId: string;
  schemaVersion?: number;
  actorId?: string;
  eventType: ThinkingEventType;
  actionType?: ThinkingEventType;
  entityType: ThinkingEventEntityType;
  entityId: string;
  relatedEntityIds?: {
    sourceIds?: string[];
    annotationIds?: string[];
    conceptIds?: string[];
    inquiryIds?: string[];
    positionIds?: string[];
    workIds?: string[];
    practiceIds?: string[];
    unknownIds?: string[];
    linkIds?: string[];
    suggestionIds?: string[];
  };
  before?: Record<string, any> | null;
  after?: Record<string, any> | null;
  diff?: Record<string, any> | null;
  changedFields?: string[];
  targetType: PhilosophicalObjectType | 'unknown' | 'suggestion' | 'thinking_pattern';
  targetId: string;
  relatedTargetType?: PhilosophicalObjectType | 'unknown' | 'suggestion' | 'thinking_pattern';
  relatedTargetId?: string;
  sourceType: ThinkingEventOrigin;
  summary: string;
  userReason?: string | null;
  aiReason?: string | null;
  systemReason?: string | null;
  origin: ThinkingEventOrigin;
  confidenceBefore?: number | null;
  confidenceAfter?: number | null;
  epistemicStatus?: ThinkingEventEpistemicStatus | null;
  importance?: ThinkingEventImportance;
  sourceActionId?: string | null;
  idempotencyKey?: string | null;
  visibility?: 'private' | 'public_preview';
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt?: string;
}

export interface BeliefProfile {
  positionId: string;
  createdAt: string;
  createdFrom?: string;
  originSummary: string;
  strengthenedBy: string[];
  challengedBy: string[];
  weakenedBy: string[];
  replacedByPositionId?: string;
  abandonedAt?: string;
  lastChallengedAt?: string;
  lastRevisedAt?: string;
  confidenceScore?: number;
  certaintyLevel?: number;
  evidenceQuality?: 'low' | 'moderate' | 'high';
  testingCount?: number;
  reviewStatus: BeliefProfileReviewStatus;
  updatedAt: string;
}

export interface Unknown {
  unknownId: string;
  title: string;
  description: string;
  domain: string;
  sourceIds: string[];
  positionIds: string[];
  inquiryIds: string[];
  conceptTags: string[];
  questionIds: string[];
  status: UnknownStatus;
  importance: UnknownImportance;
  createdFrom: 'manual' | 'ai' | 'system';
  dateCreated: string;
  dateUpdated: string;
  resolvedAt?: string;
  resolutionSummary?: string;
}

export interface ThinkingPattern {
  patternId: string;
  patternType: ThinkingPatternType;
  label: string;
  description: string;
  evidence: string[];
  confidence: number;
  timespan: string;
  trendDirection: 'increasing' | 'decreasing' | 'stable' | 'unclear';
  status: ThinkingPatternStatus;
  userResponse?: ThinkingPatternUserResponse;
  userResponseNote?: string;
  userRespondedAt?: string;
  createdFrom: 'ai' | 'system';
  dateCreated: string;
  dateUpdated: string;
}

export interface ThinkingMetrics {
  questionsAsked: number;
  assumptionsChallenged: number;
  beliefsCreated: number;
  beliefsRevised: number;
  beliefsAbandoned: number;
  contradictionsDetected: number;
  contradictionsResolved: number;
  connectionsCreated: number;
  sourcesStudied: number;
  ideasSynthesized: number;
  unknownsCreated: number;
  unknownsResolved: number;
  positionsStressTested: number;
  lastComputedAt: string;
}

export interface GoalSettings {
  id?: string;
  label: string;
  types: MediaType[];
  targets: Partial<Record<MediaType, number>>;
  goalTypes?: GoalType[];
  goals?: GoalItem[];
}

export interface GoalType {
  id: string;
  userId?: string;
  name: string;
  icon?: string;
  color?: string;
  mediaTypes?: MediaType[];
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

export type IntellectualGoalKind = 'consumption' | 'understanding' | 'inquiry' | 'position' | 'expression' | 'practice' | 'transformation' | 'reflection' | 'custom';
export type IntellectualGoalStatus = 'planned' | 'active' | 'stalled' | 'under_review' | 'completed' | 'abandoned' | 'transformed' | 'archived';
export type SourceGoalMeasure = 'finished' | 'fully_reflected';
export type InquiryGoalMeasure = 'active' | 'provisional' | 'answered' | 'resolved';
export type PositionGoalMeasure = 'reviewed' | 'revised' | 'confident';
export type PracticeGoalMeasure = 'completed' | 'logged_days' | 'log_streak';
export type WorkGoalMeasure = 'completed' | 'published';
export type CommitmentFrequency = 'daily' | 'weekly' | 'monthly' | 'custom';

export interface CommitmentCheckIn {
  id: string;
  date: string;
  day?: string;
  status: 'completed' | 'skipped';
  note?: string;
}

export type CommitmentTracking = 'automatic' | 'manual';

export interface GoalItem {
  id: string;
  title: string;
  typeId: string;
  goalKind?: IntellectualGoalKind;
  currentProgress: number;
  targetProgress: number;
  sourceType?: MediaType;
  sourceMeasure?: SourceGoalMeasure;
  inquiryMeasure?: InquiryGoalMeasure;
  positionMeasure?: PositionGoalMeasure;
  practiceMeasure?: PracticeGoalMeasure;
  workMeasure?: WorkGoalMeasure;
  commitmentAction?: string;
  commitmentTracking?: CommitmentTracking;
  commitmentPositionId?: string | null;
  commitmentInquiryId?: string | null;
  commitmentFrequency?: CommitmentFrequency;
  commitmentReviewDate?: string;
  commitmentCheckIns?: CommitmentCheckIn[];
  sortOrder: number;
  status: IntellectualGoalStatus;
  purpose?: string;
  reason?: string;
  evidenceOfProgress?: string;
  evidence?: string;
  completionCriteria?: string;
  milestones?: string[];
  obstacles?: string;
  reviewCadence?: 'weekly' | 'monthly' | 'seasonal' | 'custom';
  reviewNotes?: string[];
  lastReviewAt?: string;
  linkedObjectLabels?: string[];
  relatedObjectIds?: {
    sourceIds?: string[];
    conceptIds?: string[];
    inquiryIds?: string[];
    positionIds?: string[];
    workIds?: string[];
    practiceIds?: string[];
  };
  createdAt: string;
  updatedAt: string;
}

export interface WritingDefaults {
  type: DraftType;
  status: DraftStatus;
  writingStyle: WritingStyle;
  editorFeel: 'focused' | 'spacious' | 'dense';
}

export interface UserPreferences {
  id?: string;
  themeMode: ThemeMode;
  accentTheme: AccentTheme;
  writingDefaults: WritingDefaults;
  dateUpdated?: string;
}

export interface UserProfile {
  philosophyStatementProvenance?: import('./ai-provenance').ProvenanceRef;
  id?: string;
  displayName: string;
  email: string;
  photoURL?: string;
  avatarUrl?: string;
  bio?: string;
  philosophyName?: string;
  philosophyNameStatus?: 'working' | 'established';
  philosophyStatement?: string;
  philosophySynthesisReview?: string;
  philosophySynthesisReviewedAt?: string;
  aiReviewHistory?: AiAssistedHistoryEntry[];
  intellectualFocus?: string[];
  currentThemes?: string[];
  disciplines?: string[];
  learningSeason?: string;
  publicProfileEnabled?: boolean;
  shareSlug?: string;
  role?: UserRole;
  dailyActivityDates?: string[];
  lastActiveDate?: string;
  createdAt?: string;
  dateUpdated?: string;
}

export interface WorkspaceSettings {
  id?: string;
  role: UserRole;
  workspaceMode: WorkspaceMode;
  seedSource?: 'system-demo' | 'manual' | 'none';
  demoWorkspace?: boolean;
  reviewReady?: boolean;
  stageModelVersion?: number;
  featureFlags: Record<string, boolean>;
  dateUpdated?: string;
}

export interface WorkspaceSummary {
  id?: string;
  counts: {
    media: number;
    concepts: number;
    questions: number;
    annotations: number;
    vault: number;
    drafts: number;
    practices: number;
    timeline: number;
  };
  dateUpdated: string;
}

export interface ProfilePrivacySettings {
  id?: string;
  defaultVisibility: VisibilitySetting;
  publicProfileEnabled: boolean;
  publicAvatarEnabled?: boolean;
  publicBioEnabled?: boolean;
  publicPhilosophyEnabled?: boolean;
  publicSeasonEnabled?: boolean;
  publicThemesEnabled?: boolean;
  publicThemeAccent?: string;
  publicThemeHeading?: string;
  publicConceptsEnabled: boolean;
  publicPositionsEnabled: boolean;
  publicWorksEnabled: boolean;
  publicPracticesEnabled: boolean;
  publicSourcesEnabled: boolean;
  publicBeliefBiographyEnabled: boolean;
  publicConceptIds?: string[];
  publicPositionIds?: string[];
  publicWorkIds?: string[];
  publicPracticeIds?: string[];
  publicSourceIds?: string[];
  publicBeliefHistoryIds?: string[];
  hidePrivateNotesFromSharedViews: boolean;
  hideAnnotationsFromSharedViews: boolean;
  hideMetacognitionFromSharedViews: boolean;
  requireConfirmationBeforePublic: boolean;
  shareSlug?: string;
  dateUpdated?: string;
}

export interface PublicProfileSnapshot {
  id?: string;
  ownerId?: string;
  shareSlug: string;
  enabled: boolean;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  philosophyName?: string;
  philosophyNameStatus?: 'working' | 'established';
  philosophyStatement?: string;
  currentSeason: string;
  themes: string[];
  themeAccent?: string;
  themeHeading?: string;
  concepts: Array<{ id: string; name: string; description?: string }>;
  positions: Array<{ id: string; statement: string; confidence: number }>;
  works: Array<{ id: string; title: string; type: DraftType }>;
  practices: Array<{ id: string; title: string; type: PracticeType }>;
  sources: Array<{ id: string; title: string; creator?: string; type: MediaType }>;
  beliefHistory: Array<{ id: string; summary: string; date: string }>;
  updatedAt?: string;
}

export interface ProfileMetacognitionSummary {
  id?: string;
  topThinkingPatterns: string[];
  unresolvedTensions: string[];
  currentUnknowns: string[];
  strongestBeliefs: string[];
  weakestBeliefs: string[];
  lastComputedAt?: string;
}

export interface AccountSettings {
  id?: string;
  authEmail: string;
  connectedLoginMethods: string[];
  accountCreatedAt?: string;
  allowDeleteAccount: boolean;
  dateUpdated?: string;
}

export interface AppearanceSettings {
  id?: string;
  themeMode: ThemeMode;
  accentTheme: AccentTheme;
  headerFont: HeaderFont;
  fontSize: 'sm' | 'md' | 'lg';
  interfaceShape: 'pills' | 'square';
  /** Missing on older saved settings; read as 'noesis'. */
  look?: AppearanceLook;
  /** Missing on older saved settings; read as 'minor', which is how the app coloured pages before. */
  accentStrength?: AccentStrength;
  defaultCollectionView: 'cards' | 'table';
  reducedMotion: boolean;
  /** Missing on older saved settings; read from reducedMotion ('off' or 'full'). */
  motionLevel?: MotionLevel;
  /** Whether little figures, like the walker on a practice's path, are drawn. Missing means shown. */
  characters?: 'shown' | 'hidden';
  highContrastMode: boolean;
  /** Optional colour per loop stage (hex), overriding the theme's stage colour on its pages. */
  stageColors?: Partial<Record<StageColorKey, string>>;
  dateUpdated?: string;
}

export type StageColorKey = 'encounter' | 'outline' | 'examine' | 'claim' | 'act' | 'integrate' | 'more';

export interface WorkspacePreferenceSettings {
  id?: string;
  defaultLandingPage: string;
  defaultAfterSourcePage: string;
  defaultSourceStatus: MediaStatus;
  defaultWorkType: DraftType;
  defaultWritingStyle: WritingStyle;
  defaultNoteMode: 'text_note' | 'voice_note' | 'drawing_note';
  defaultLibraryView: 'grid' | 'list';
  defaultAtlasView: 'map' | 'focus' | 'custom';
  defaultSortOrder: 'recent' | 'updated' | 'alphabetical';
  autoSaveBehavior: 'instant' | 'debounced' | 'manual_prompt';
  confirmBeforeDeletingObjects: boolean;
  enableReviewPromptsAfterMajorEdits: boolean;
  dateUpdated?: string;
}

export type AiDepthPage = 'library' | 'annotations' | 'concepts' | 'inquiries' | 'positions' | 'praxis' | 'works' | 'evolution' | 'profile' | 'context-desk';

export interface AiSettings {
  id?: string;
  aiAssistanceEnabled: boolean;
  showContextBeforeSending: boolean;
  defaultReasoningDepth: 'light' | 'standard' | 'deep';
  /** Optional default depth per page; pages without one use defaultReasoningDepth. */
  depthByPage?: Partial<Record<AiDepthPage, 'light' | 'standard' | 'deep'>>;
  /** Legacy stored preference. Reviewed saves always retain their origin. */
  retainAcceptedAiProvenance: boolean;
  dateUpdated?: string;
}

export interface MetacognitionSettings {
  id?: string;
  enableMetacognitionFeatures: boolean;
  enableThinkingEventsLogging: boolean;
  enableBeliefBiographies: boolean;
  enableThinkingPatternDetection: boolean;
  enableUnknownsTracking: boolean;
  enableCognitionMetrics: boolean;
  enableMissingPerspectivesDetection: boolean;
  enableBlindSpotObservations: boolean;
  showMetacognitionPanelsOnProfile: boolean;
  showMetacognitionPanelsOnObjectPages: boolean;
  recomputeMetacognitionAutomatically: boolean;
  lastComputedAt?: string;
  dateUpdated?: string;
}

export interface PrivacySettings {
  id?: string;
  defaultObjectVisibility: VisibilitySetting;
  publicSharingEnabled: boolean;
  allowPublicWorks: boolean;
  allowPublicPositions: boolean;
  allowPublicConcepts: boolean;
  allowPublicPractices: boolean;
  allowPublicSourceList: boolean;
  hidePrivateNotesFromSharedViews: boolean;
  hideAnnotationsFromSharedViews: boolean;
  hideMetacognitionFromSharedViews: boolean;
  requireConfirmationBeforePublic: boolean;
  shareableProfileLink?: string;
  dateUpdated?: string;
}

export interface DataSettings {
  id?: string;
  lastExportedAt?: string;
  allowImport: boolean;
  allowWorkspaceReset: boolean;
  allowClearDemoData: boolean;
  storageUsageNote?: string;
  dateUpdated?: string;
}

export interface SourceIntakeSettings {
  id?: string;
  defaultMediaType: MediaType;
  defaultSourceStatus: MediaStatus;
  enableIsbnLookup: boolean;
  enableDoiLookup: boolean;
  enableYouTubeMetadataFetch: boolean;
  enableArticleMetadataFetch: boolean;
  enableFileUpload: boolean;
  enableOcr: boolean;
  defaultAnnotationType: AnnotationType;
  autoCreateConceptsFromAnnotations: boolean;
  autoCreateInquiriesFromQuestions: boolean;
  requireConfirmationBeforeCreatingExtractedObjects: boolean;
  dateUpdated?: string;
}

export interface WorksSettings {
  id?: string;
  defaultWorkType: DraftType;
  defaultDraftStatus: DraftStatus;
  defaultPaperStyle: WritingStyle;
  defaultEditorMode: WritingDefaults['editorFeel'];
  autoSaveIntervalSeconds: number;
  externalDocSyncEnabled: boolean;
  defaultExportFormat: 'pdf' | 'docx' | 'md' | 'txt';
  showWordCount: boolean;
  showLinkedConcepts: boolean;
  showLinkedPositions: boolean;
  showAiPanel: boolean;
  recordingStorageSetting: 'local' | 'cloud';
  drawingCanvasDefault: 'freeform' | 'notebook';
  dateUpdated?: string;
}

export interface AtlasSettings {
  id?: string;
  defaultMapId?: string;
  defaultNodeTypesVisible: string[];
  defaultLinkTypesVisible: PhilosophicalLinkType[];
  showLabelsByDefault: boolean;
  showEvidenceStrength: boolean;
  showContradictionLinks: boolean;
  showPracticeLinks: boolean;
  showSourceLinks: boolean;
  layoutMode: 'force_graph' | 'radial' | 'hierarchical' | 'timeline';
  nodeSizeBasedOn: 'link_count' | 'recent_activity' | 'confidence' | 'evidence_strength';
  dateUpdated?: string;
}

export interface NotificationSettings {
  id?: string;
  dailyReviewReminders: boolean;
  weeklyEvolutionSummary: boolean;
  sourceGoalReminders: boolean;
  practiceReminders: boolean;
  unresolvedTensionReminders: boolean;
  unknownFollowUpReminders: boolean;
  positionReviewReminders: boolean;
  staleBeliefReviewReminders: boolean;
  emailNotifications: boolean;
  inAppNotifications: boolean;
  dateUpdated?: string;
}

export interface GoalPreferenceSettings {
  id?: string;
  goalReminderFrequency: 'off' | 'daily' | 'weekly' | 'monthly';
  defaultGoalCategories: string[];
  defaultMonthlySourceTarget: number;
  includeAudiobooksInReadingGoals: boolean;
  includePodcastsInLearningGoals: boolean;
  includeVideosInSourceGoals: boolean;
  showGoalsOnDashboard: boolean;
  dateUpdated?: string;
}

export interface DeveloperSettings {
  id?: string;
  reviewModeStatus: boolean;
  demoWorkspaceSeedStatus: boolean;
  currentUserPath?: string;
  themeCompatibilityTestedAt?: string;
  dateUpdated?: string;
}

export interface AtlasViewSettings {
  id?: string;
  x: number;
  y: number;
  scale: number;
}

export interface AtlasNodePosition {
  id?: string;
  name: string;
  x: number;
  y: number;
}

export interface AtlasMapNodePosition {
  x: number;
  y: number;
}

export interface AtlasAutoLinkFilters {
  sharedSources: boolean;
  sharedPositions: boolean;
  sharedInquiries: boolean;
  sharedWorks: boolean;
  sharedPractices: boolean;
  conceptLinks: boolean;
}

export interface AtlasMapLink {
  id: string;
  from: string;
  to: string;
  type: AtlasMapLinkType;
  label: string;
  note?: string;
  dateCreated: string;
}

export interface AtlasMapBackground {
  type: AtlasMapBackgroundType;
  color?: string;
  preset?: AtlasMapBackgroundPreset;
  imageUrl?: string;
  opacity?: number;
  blur?: number;
  storagePath?: string;
}

export interface AtlasMapStyle {
  lineMode: AtlasMapLineMode;
  customLineColor?: string;
  background: AtlasMapBackground;
  fontFamily: AtlasMapFontFamily;
  nodeStyle?: AtlasMapNodeStyle;
  showWeakLinks?: boolean;
}

export interface AtlasMap {
  id: string;
  title: string;
  mode: AtlasMapMode;
  description: string;
  nodeNames: string[];
  nodeIds?: string[];
  nodePositions: Record<string, AtlasMapNodePosition>;
  manualLinks: AtlasMapLink[];
  nodeColors?: Record<string, string>;
  linkColors?: Record<string, string>;
  linkIds?: string[];
  autoLinkFilters: AtlasAutoLinkFilters;
  style?: AtlasMapStyle;
  dateCreated: string;
  dateUpdated: string;
}
