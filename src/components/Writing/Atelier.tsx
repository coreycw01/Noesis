"use client";

import type { OpenWork } from '@/components/Exercises/BridgeSheet';
import { withMark } from '@/lib/bridge-round';
import { workspaceScrollBehavior } from '@/lib/appearance';
import { COLLECTION_GRID } from '@/components/shared/collection-grid';

import './work-tool-window.css';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  Circle,
  CirclePause,
  CirclePlay,
  Cloud,
  CloudAlert,
  Download,
  Eraser,
  ExternalLink,
  FilePlus2,
  FileText,
  ImageIcon,
  Focus,
  Maximize2,
  Minimize2,
  Grid3X3,
  Armchair,
  Zap,
  Spline,
  Scale,
  History,
  Link2,
  ListTree,
  Mic,
  Minus,
  MoreHorizontal,
  MoveUpRight,
  NotebookPen,
  PencilLine,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  Redo2,
  Save,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlink,
  Video,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { iconForNoesisView } from '@/lib/noesis-icons';
import { MarkupVoice } from '@/components/shared/MarkupVoice';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card } from '@/components/ui/card';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Pill } from '@/components/ui/pill';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ConceptTagPicker } from '@/components/ConceptTagPicker';
import { FormattingToolbar } from './FormattingToolbar';
import { WorkPhotoTextDialog } from './WorkPhotoTextDialog';
import { DocumentCanvas } from './DocumentCanvas';
import { DocsPage } from './DocsPage';
import { DrawingOverlayToolbar } from './DrawingOverlayToolbar';
import { FloatingWorkToolWindow } from './FloatingWorkToolWindow';
import { AiAssistedHistory } from '@/components/ai/AiAssistedHistory';
import { AiProvenanceBadge } from '@/components/ai/AiProvenanceBadge';
import { AiCreationHistory } from '@/components/ai/AiCreationHistory';
import { contextDeskWorkTarget } from '@/lib/context-desk-work';
import { ContextualAiPanel } from '@/components/ai/ContextualAiPanel';
import { aiDepthFor } from '@/lib/ai-depth';
import { appendAiHistoryEntry } from '@/lib/contextual-ai';
import type { AiSettings } from '@/lib/types';
import { PageSettingsControl, PageViewControls } from './PageViewControls';
import { isStructuredWorkStyle, StructuredWorkSurface, workToolLabel, type StructuredWorkStyle } from './StructuredWorkSurface';
import type { Annotation, Concept, DocumentPageSettings, DocumentPageSize, DocumentPaperColor, DocumentPaperPattern, DocumentSettings, DocumentViewMode, Draft, DraftStatus, DraftType, DrawingDocumentState, DrawingStroke, DrawingTool, ExternalDocProvider, Media, Question, UserPreferences, VaultEntry, WorkDocumentPage, WorkMark, WorkTemplateData, WorkToolSection, WritingStyle } from '@/lib/types';
import { saveFile } from '@/lib/save-file';
import { DRAFT_LABELS, WORK_CATEGORY_LABELS, WRITING_STYLE_DESCRIPTIONS, WRITING_STYLE_LABELS, normalizeConceptTags, today, workCategoryForDraft } from '@/lib/readex';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { escapeTextAsHtml, sanitizeHtml } from '@/lib/sanitize';
import { PageHeader } from '@/components/shared/PageHeader';
import { FilterToolbar, SortPill } from '@/components/shared/FilterToolbar';
import { COLLECTION_SORT_OPTIONS, sortCollection, type CollectionOrder } from '@/lib/collection-sort';
import { PageEmptyState } from '@/components/shared/PageState';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { searchMatches } from '@/lib/search';
import { authenticatedFetch } from '@/lib/authenticated-fetch';
import { cleanupReplacedDraftAssets, persistInlineDraftAssets, privateAssetDownloadUrl, uploadPrivateAsset, validateAssetBlob } from '@/lib/storage-assets';
import { saveDemoRecording } from '@/lib/demo-assets';
import { usePrivateAssetUrl } from '@/hooks/use-private-asset-url';
import { reportSlowAcknowledgement, requireWorkspaceConnection, WorkspaceOfflineError } from '@/lib/workspace-connectivity';
import { canApplyWorkRecovery, isNewerWorkVersion, makeWorkRecovery, readWorkRecovery, removeWorkRecovery, tabRecoveryStorage, writeWorkRecovery, type WorkRecovery, type WorkVersion } from '@/lib/work-recovery';
import type { LeaveRequest } from '@/lib/leave-guard';
import { WorkspaceRecordChangedError } from '@/lib/workspace-mutations';
import { removeDocumentPageSettings, resolveDocumentPageSettings, updateDocumentPageSettings } from '@/lib/work-page-settings';
import { serializeWorkToolMarkdown } from '@/lib/work-tool-markdown';

export type PageViewMode = DocumentViewMode;
export type PageSize = DocumentPageSize;
export type PaperColor = DocumentPaperColor;
export type PaperPattern = DocumentPaperPattern;
type WorkRailAnnotation = Annotation & { sourceTitle: string; sourceId: string };
type WorkFilter = 'all' | DraftType | DraftStatus | 'awaiting_revision' | 'external_docs';
type BrowserSpeechRecognitionCtor = new () => {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

interface AtelierProps {
  uid: string;
  isReviewWorkspace?: boolean;
  drafts: Draft[];
  media: Media[];
  vault: VaultEntry[];
  questions: Question[];
  concepts: Concept[];
  writingDefaults: UserPreferences['writingDefaults'];
  aiSettings?: AiSettings;
  /** Opens Two Chairs on this Work. */
  onTakeChair?: (workId: string) => void;
  /** Opens the Fuse Box on this Work as it stands, with a way to put a note in its margin. */
  onTestPlan?: (work: Draft, addMark: (mark: WorkMark) => Promise<boolean>) => void;
  /** Opens the Bridge on this Work, with any words selected in it. */
  onBuildBridge?: (open: OpenWork) => void;
  /** Opens the Scale on this Work. */
  onWeigh?: (workId: string) => void;
  onAddDraft: (data: Partial<Draft>) => Promise<Draft>;
  onUpdateDraft: (draft: Draft, expectedVersion?: WorkVersion) => Promise<Draft>;
  onDeleteDraft: (id: string) => void;
  onAddConcept: (data: Partial<Concept>) => void;
  focusedDraftId?: string | null;
  onOpenDraftRoute?: (id: string | null) => void;
}

const WORK_STATUS_OPTIONS: Array<{ value: DraftStatus; label: string }> = [
  { value: 'drafting', label: 'Drafting' },
  { value: 'final', label: 'Final' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

function compactWorkStatus(status: DraftStatus) {
  if (status === 'published') return 'published';
  if (status === 'archived' || status === 'abandoned') return 'archived';
  if (status === 'complete' || status === 'final' || status === 'revised') return 'final';
  return 'drafting';
}
const articulationTypes: DraftType[] = ['essay', 'script', 'field_note', 'manuscript', 'reflection', 'argument', 'source_analysis', 'text_note', 'voice_note', 'talk_to_text', 'drawing_note', 'drawing', 'recording'];
const workTabs = ['all', 'writing', 'notes', 'recording', 'drawing'] as const;
const writingLabels: DraftType[] = ['essay', 'script', 'field_note', 'manuscript', 'reflection', 'argument', 'source_analysis'];
type WorkTab = (typeof workTabs)[number];
const workViewFilters: Array<{ id: WorkFilter; label: string }> = [
  { id: 'all', label: 'All Works' },
  { id: 'drafting', label: 'Drafting' },
  { id: 'awaiting_revision', label: 'Awaiting Revision' },
  { id: 'external_docs', label: 'External Documents' },
];

const providerLabels: Record<ExternalDocProvider, string> = {
  google_docs: 'Google Docs',
  notion: 'Notion',
  dropbox_paper: 'Dropbox Paper',
  microsoft_word: 'Microsoft Word',
  markdown: 'Markdown / Text',
  other: 'Other',
};

const DRAFT_SAVE_FIELDS: Array<keyof Draft> = [
  'title',
  'label',
  'atlasRegion',
  'body',
  'draftContent',
  'finalContent',
  'activeMode',
  'workCategory',
  'paperType',
  'activeRibbon',
  'recordingType',
  'durationSeconds',
  'fileUrl',
  'storagePath',
  'asset',
  'thumbnailUrl',
  'canvasData',
  'canvasAsset',
  'inlineAssets',
  'drawingState',
  'templateData',
  'documentPages',
  'documentSettings',
  'pageSettings',
  'writingOverlayData',
  'writingOverlayStrokes',
  'overlayAsset',
  'writingStyle',
  'externalDoc',
  'aiReviewHistory',
  'marks',
  'conceptTags',
  'sourceIds',
  'questionIds',
  'beliefIds',
  'status',
];

function detectProvider(url: string): ExternalDocProvider {
  if (url.includes('docs.google.com/document')) return 'google_docs';
  if (url.includes('notion.so')) return 'notion';
  if (url.includes('paper.dropbox.com')) return 'dropbox_paper';
  if (url.includes('office.com') || url.includes('sharepoint.com') || url.includes('onedrive.live.com')) return 'microsoft_word';
  if (url.endsWith('.md') || url.endsWith('.txt')) return 'markdown';
  return 'other';
}

function extractDocumentId(url: string) {
  const google = url.match(/docs\.google\.com\/document\/d\/([^/]+)/)?.[1];
  if (google) return google;
  const publishedGoogle = url.match(/docs\.google\.com\/document\/d\/e\/([^/]+)/)?.[1];
  if (publishedGoogle) return publishedGoogle;
  return undefined;
}

function documentDefaultsForWriting(style: WritingStyle): DocumentSettings {
  switch (style) {
    case 'ruled_notebook':
    case 'manuscript':
      return { viewMode: 'vertical-continuous', pageSize: 'letter', paperColor: 'blank', paperPattern: 'notebook' };
    default:
      return { viewMode: 'vertical-continuous', pageSize: 'letter', paperColor: 'blank', paperPattern: 'none' };
  }
}

function toolSectionsForDraft(draft: Draft | null, writingStyle: WritingStyle): WorkToolSection[] {
  if (!draft) return [];
  if (draft.templateData?.sections?.length) return draft.templateData.sections;
  if (!isStructuredWorkStyle(writingStyle)) return [];

  // Works created before tools were embeddable retain their structured content as
  // the first tool page rather than silently losing it during the migration.
  return [{
    id: `legacy-${draft.id}-${writingStyle}`,
    tool: writingStyle,
    createdAt: draft.dateCreated,
    data: {
      fields: draft.templateData?.fields || {},
      branches: draft.templateData?.branches || [],
      mindMapNodes: draft.templateData?.mindMapNodes || [],
      timeline: draft.templateData?.timeline || [],
    },
  }];
}

function draftSaveSignature(draft: Draft | null | undefined) {
  if (!draft) return '';
  return JSON.stringify(
    DRAFT_SAVE_FIELDS.reduce<Record<string, unknown>>((acc, key) => {
      acc[key] = draft[key];
      return acc;
    }, {})
  );
}

function BufferedStructuredWorkSurface({
  data,
  onCommit,
  ...surfaceProps
}: Omit<React.ComponentProps<typeof StructuredWorkSurface>, 'data' | 'onChange'> & {
  data: WorkTemplateData;
  onCommit: (data: WorkTemplateData) => void;
}) {
  const [buffer, setBuffer] = useState(data);
  const onCommitRef = useRef(onCommit);
  const pendingBufferRef = useRef<WorkTemplateData | null>(null);
  const propSignature = useMemo(() => JSON.stringify(data), [data]);
  const bufferSignature = useMemo(() => JSON.stringify(buffer), [buffer]);
  const previousPropSignatureRef = useRef(propSignature);

  useEffect(() => {
    onCommitRef.current = onCommit;
  }, [onCommit]);

  const flushBuffer = useCallback(() => {
    const pending = pendingBufferRef.current;
    if (!pending) return;
    pendingBufferRef.current = null;
    onCommitRef.current(pending);
  }, []);

  useEffect(() => {
    if (propSignature === previousPropSignatureRef.current) return;
    previousPropSignatureRef.current = propSignature;
    if (propSignature !== bufferSignature) setBuffer(data);
  }, [bufferSignature, data, propSignature]);

  useEffect(() => {
    if (bufferSignature === propSignature) return;
    const timeout = window.setTimeout(flushBuffer, 350);
    return () => window.clearTimeout(timeout);
  }, [bufferSignature, flushBuffer, propSignature]);

  // Hand pending edits up when the app is hidden or this surface closes,
  // so the 350ms timer being cancelled never drops typing.
  useEffect(() => {
    const flushWhenHidden = () => { if (document.visibilityState === 'hidden') flushBuffer(); };
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', flushWhenHidden);
      flushBuffer();
    };
  }, [flushBuffer]);

  return <div className="contents" onBlurCapture={flushBuffer}><StructuredWorkSurface {...surfaceProps} data={buffer} onChange={(next) => { pendingBufferRef.current = next; setBuffer(next); }} /></div>;
}

function splitWorkLines(value?: string) {
  return (value || '')
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinWorkLines(value?: string[]) {
  return (value || []).join('\n');
}

function isWritingWork(draft: Draft) {
  return (draft.workCategory || workCategoryForDraft(draft.type)) === 'writing';
}

function plainTextFromDraft(draft: Draft) {
  return [
    draft.body || draft.draftContent || draft.finalContent || '',
    ...(draft.documentPages || []).map((page) => `${page.title} ${page.content}`),
  ].join(' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function wordCountForDraft(draft: Draft) {
  return plainTextFromDraft(draft).split(/\s+/).filter(Boolean).length;
}

function formatDuration(seconds?: number) {
  const total = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatEdited(date?: string) {
  if (!date) return 'Edited recently';
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return 'Edited recently';
  return `Edited ${value.toLocaleDateString()}`;
}

function workTypePresentation(draft: Draft): {
  label: string;
  ariaLabel: string;
  action: string;
  Icon: React.ComponentType<{ className?: string }>;
  BadgeIcon?: React.ComponentType<{ className?: string }>;
} {
  if (draft.type === 'recording') {
    return { label: 'Recording', ariaLabel: 'Video recording', action: 'Play recording', Icon: CirclePlay };
  }
  if (draft.type === 'drawing') {
    return { label: 'Drawing', ariaLabel: 'Drawing work', action: 'Edit drawing', Icon: PenTool };
  }
  if (draft.type === 'voice_note') {
    return { label: 'Quick Note - Voice', ariaLabel: 'Voice quick note', action: 'Play voice note', Icon: NotebookPen, BadgeIcon: CirclePlay };
  }
  if (draft.type === 'drawing_note') {
    return { label: 'Quick Note - Drawing', ariaLabel: 'Drawing quick note', action: 'Open drawing note', Icon: NotebookPen, BadgeIcon: PenTool };
  }
  if (draft.type === 'text_note' || draft.type === 'talk_to_text') {
    return { label: draft.type === 'talk_to_text' ? 'Quick Note - Talk' : 'Quick Note - Text', ariaLabel: 'Written quick note', action: 'Open note', Icon: NotebookPen, BadgeIcon: PencilLine };
  }
  return { label: 'Writing', ariaLabel: 'Writing work', action: 'Continue writing', Icon: PencilLine };
}

function WorkTypeMark({ draft }: { draft: Draft }) {
  const presentation = workTypePresentation(draft);
  const Icon = presentation.Icon;
  const BadgeIcon = presentation.BadgeIcon;
  return (
    <div className="relative flex size-11 shrink-0 items-center justify-center rounded-xl border border-accent/20 bg-accent/5 shadow-sm" aria-label={presentation.ariaLabel} title={presentation.ariaLabel}>
      <Icon className="size-5 text-accent" aria-hidden="true" />
      {BadgeIcon && (
        <span className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full border border-background bg-accent text-accent-foreground shadow-sm">
          <BadgeIcon className="size-3" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}

function needsRevisionForWork(draft: Draft) {
  return ['rough', 'drafting', 'developing', 'revising', 'revised'].includes(draft.status);
}

function workStatusLabel(draft: Draft) {
  if (needsRevisionForWork(draft)) return 'Needs revision';
  if (draft.status === 'final' || draft.status === 'published' || draft.status === 'complete') return 'Ready to revisit';
  return 'In progress';
}

export function Atelier({ uid, isReviewWorkspace = false, drafts, media, vault, questions, concepts, writingDefaults, aiSettings, onTakeChair, onTestPlan, onBuildBridge, onWeigh, onAddDraft, onUpdateDraft, onDeleteDraft, onAddConcept, focusedDraftId, onOpenDraftRoute }: AtelierProps) {
  const [localActiveId, setActiveId] = useState<string | null>(null);
  const activeId = onOpenDraftRoute ? focusedDraftId : localActiveId;
  const [filter, setFilter] = useState<WorkFilter>('all');
  const [workTab, setWorkTab] = useState<WorkTab>('all');
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<CollectionOrder>('newest');
  const [isWorkTypeOpen, setIsWorkTypeOpen] = useState(false);
  const [isNoteTypeOpen, setIsNoteTypeOpen] = useState(false);
  const [isDocOpen, setIsDocOpen] = useState(false);
  const [isVersionHistoryOpen, setIsVersionHistoryOpen] = useState(false);
  const [docDraft, setDocDraft] = useState({ title: '', url: '', provider: 'google_docs' as ExternalDocProvider, autoSync: true });
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [draftBuffer, setDraftBuffer] = useState<Draft | null>(null);
  const [recoverableDraft, setRecoverableDraft] = useState<WorkRecovery | null>(null);
  const recoveryBaseRef = useRef<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Draft | null>(null);
  const [pageToRemove, setPageToRemove] = useState<string | null>(null);
  const [photoTextTarget, setPhotoTextTarget] = useState<{ workId: string; pageId: string; label: string } | null>(null);

  const [viewMode, setViewMode] = useState<PageViewMode>('vertical-continuous');
  const [pageSize, setPageSize] = useState<PageSize>('letter');
  const [paperColor, setPaperColor] = useState<PaperColor>('blank');
  const [paperPattern, setPaperPattern] = useState<PaperPattern>('none');
  const [currentPageId, setCurrentPageId] = useState('main');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'waiting' | 'unsaved'>('saved');
  const [writingTool, setWritingTool] = useState<DrawingTool>('pen');
  const [writingStrokeColor, setWritingStrokeColor] = useState('#4c1d95');
  const [writingGradientColor, setWritingGradientColor] = useState<string | null>(null);
  const [writingStrokeSize, setWritingStrokeSize] = useState(3);
  const [writingStrokeOpacity, setWritingStrokeOpacity] = useState(1);
  const [editorRibbon, setEditorRibbon] = useState<'writing' | 'drawing'>('writing');
  const [ribbonCollapsed, setRibbonCollapsed] = useState(false);
  useEffect(() => {
    setRibbonCollapsed(readBrowserPreference('noesis:works-ribbon-collapsed') === '1');
  }, []);
  const [focusedToolId, setFocusedToolId] = useState<string | null>(null);
  const [drawingRedoByPage, setDrawingRedoByPage] = useState<Record<string, DrawingStroke[]>>({});
  const [playingWorkId, setPlayingWorkId] = useState<string | null>(null);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [mobileRailTab, setMobileRailTab] = useState<'reel' | 'linked'>('reel');
  const [writingFocus, setWritingFocus] = useState(false);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const latestDraftRef = useRef<Draft | null>(null);
  const autosaveErrorShownRef = useRef(false);
  const autosavePausedRef = useRef(false);
  const conflictingWorkIdRef = useRef<string | null>(null);
  // The newest edit not yet confirmed saved, kept apart from latestDraftRef, which follows
  // whichever Work is open and is cleared as soon as you leave one.
  const unsavedDraftRef = useRef<Draft | null>(null);

  const { toast } = useToast();
  const activeFromStore = drafts.find((draft) => draft.id === activeId) || null;
  const active = draftBuffer?.id === activeId ? draftBuffer : activeFromStore;
  latestDraftRef.current = active;
  const { url: activeOverlayUrl } = usePrivateAssetUrl(
    active?.overlayAsset?.storagePath,
    active?.writingOverlayData || '',
  );
  const { url: activeCanvasUrl } = usePrivateAssetUrl(
    active?.canvasAsset?.storagePath,
    active?.canvasData || '',
  );
  const activeCategory = active ? active.workCategory || workCategoryForDraft(active.type) : null;
  const recoveryEnabled = activeCategory === 'writing' || activeCategory === 'notes';
  const activeWorkId = activeFromStore?.id;
  const pendingRecovery = recoverableDraft && recoverableDraft.draft.id === activeWorkId
    && draftSaveSignature(recoverableDraft.draft) !== draftSaveSignature(activeFromStore)
    ? recoverableDraft : null;
  const isDocumentSurface = activeCategory === 'writing' || active?.type === 'drawing' || active?.type === 'drawing_note';

  useEffect(() => {
    // Documents open beside the Studio Reel, as in the prototype; focus is one tap away.
    setWritingFocus(false);
  }, [active?.id, isDocumentSurface]);
  // Older drawing records predate document formats. They must remain freeform
  // visual documents instead of inheriting whatever structured format is now
  // selected as the account-wide default.
  const activeWritingStyle: WritingStyle = active?.writingStyle
    || (active?.type === 'drawing' || active?.type === 'drawing_note' ? 'blank_paper' : writingDefaults.writingStyle);
  const activeToolSections = useMemo(
    () => toolSectionsForDraft(active, activeWritingStyle),
    [active, activeWritingStyle],
  );

  useEffect(() => {
    if (onOpenDraftRoute) return;
    if (!focusedDraftId) {
      setActiveId(null);
      return;
    }
    if (drafts.some((draft) => draft.id === focusedDraftId)) {
      setActiveId(focusedDraftId);
    }
  }, [drafts, focusedDraftId, onOpenDraftRoute]);

  useEffect(() => {
    setEditorRibbon(activeFromStore?.activeRibbon || 'writing');
  }, [activeFromStore?.activeRibbon, activeFromStore?.id]);

  useEffect(() => {
    setCurrentPageId('main');
    setFocusedToolId(null);
    setPageToRemove(null);
    autosaveErrorShownRef.current = false;
    autosavePausedRef.current = false;
    setDrawingRedoByPage({});
  }, [activeFromStore?.id]);

  useEffect(() => {
    try {
      setRailCollapsed(window.localStorage.getItem('noesis-works-rail-collapsed') === 'true');
    } catch {
      setRailCollapsed(true);
    }
  }, []);

  const setRailPreference = useCallback((collapsed: boolean) => {
    setRailCollapsed(collapsed);
    try {
      window.localStorage.setItem('noesis-works-rail-collapsed', String(collapsed));
    } catch {
      // Preference persistence is optional.
    }
  }, []);

  const visibleDrafts = sortCollection(drafts
    .filter((draft) => {
      const category = draft.workCategory || workCategoryForDraft(draft.type);
      if (workTab !== 'all' && category !== workTab) return false;
      if (filter === 'all') return true;
      if (filter === 'awaiting_revision') return needsRevisionForWork(draft);
      if (filter === 'external_docs') return Boolean(draft.externalDoc);
      return draft.type === filter || draft.status === filter;
    })
    .filter((draft) => searchMatches(search, [
      { value: draft.title, label: 'title' },
      { value: plainTextFromDraft(draft), label: 'content' },
      { value: draft.type, label: 'work type' },
      { value: draft.status, label: 'status' },
      ...(draft.conceptTags || []).map((tag) => ({ value: tag, label: 'concept' })),
      ...media.filter((source) => (draft.sourceIds || []).includes(source.id)).flatMap((source) => [
        { value: source.title, label: 'source' },
        { value: source.creator, label: 'source creator' },
      ]),
      ...questions.filter((question) => (draft.questionIds || []).includes(question.id)).map((question) => ({ value: question.text, label: 'inquiry' })),
      ...vault.filter((position) => (draft.beliefIds || []).includes(position.id)).map((position) => ({ value: position.title, label: 'position' })),
    ])), sortOrder, item => item.title, item => item.dateUpdated || item.dateCreated);

  const workStats = useMemo(() => ({
    total: drafts.length,
    writing: drafts.filter((draft) => (draft.workCategory || workCategoryForDraft(draft.type)) === 'writing').length,
    notes: drafts.filter((draft) => (draft.workCategory || workCategoryForDraft(draft.type)) === 'notes').length,
    linkedDocs: drafts.filter((draft) => !!draft.externalDoc).length,
    awaitingRevision: drafts.filter(needsRevisionForWork).length,
  }), [drafts, questions]);

  const clearWorkFilters = () => {
    setSearch('');
    setWorkTab('all');
    setFilter('all');
  };

  const workFiltersActive = Boolean(search || workTab !== 'all' || filter !== 'all');
  const workFilterLabel = workViewFilters.find((item) => item.id === filter)?.label
    || DRAFT_LABELS[filter as DraftType]
    || filter.replace(/_/g, ' ');
  const activeWorkFilterLabels = [
    search ? `Search: ${search}` : null,
    workTab !== 'all' ? `Category: ${WORK_CATEGORY_LABELS[workTab]}` : null,
    filter !== 'all' ? `View: ${workFilterLabel}` : null,
  ].filter(Boolean) as string[];

  const updateActive = useCallback((patch: Partial<Draft>) => {
    const base = latestDraftRef.current || activeFromStore;
    if (!base) return;
    const next = { ...base, ...patch, dateUpdated: today() };
    if (draftSaveSignature(next) === draftSaveSignature(base)) return;
    if (recoveryBaseRef.current?.id !== base.id) recoveryBaseRef.current = activeFromStore;
    latestDraftRef.current = next;
    unsavedDraftRef.current = next;
    setDraftBuffer(next);
    setDirty(true);
    setSaveStatus('unsaved');
  }, [activeFromStore]);

  // Save the open Work when you leave it (back button, another route, closing the app view).
  // The autosave timer is cancelled on leave, so without this the last edits were lost.
  const saveLeftDraftRef = useRef<(base: Draft | null) => void>(() => undefined);
  saveLeftDraftRef.current = (capturedBase) => {
    const pending = unsavedDraftRef.current;
    if (!pending) return;
    const base = capturedBase?.id === pending.id ? capturedBase : drafts.find((draft) => draft.id === pending.id) || null;
    unsavedDraftRef.current = null;
    if (!base || conflictingWorkIdRef.current === pending.id) return;
    if (draftSaveSignature(pending) === draftSaveSignature(base)) return;
    const storage = tabRecoveryStorage();
    const category = pending.workCategory || workCategoryForDraft(pending.type);
    const keepRecovery = Boolean(storage) && (category === 'writing' || category === 'notes');
    // A local copy first, so the edits survive even if the save below fails.
    if (keepRecovery && storage) writeWorkRecovery(storage, uid, makeWorkRecovery(base, pending));
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        await commitStudioDraft({ ...pending, dateUpdated: today() }, base);
        if (keepRecovery && storage) removeWorkRecovery(storage, uid, pending.id);
      })
      .catch((error) => console.warn('Work not saved on leave; a local copy is kept', error));
  };

  useEffect(() => {
    const workId = activeWorkId;
    const saveWhenHidden = () => {
      if (document.visibilityState !== 'hidden' || unsavedDraftRef.current?.id !== workId) return;
      const base = recoveryBaseRef.current;
      // Wait one task so the structured surface can hand up its buffered edits first.
      window.setTimeout(() => saveLeftDraftRef.current(base), 0);
    };
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden);
      // Cleanups run before the effect below clears recoveryBaseRef, so the base is still right here.
      const base = recoveryBaseRef.current;
      window.setTimeout(() => {
        if (unsavedDraftRef.current?.id === workId) saveLeftDraftRef.current(base);
      }, 0);
    };
  }, [activeWorkId]);

  useEffect(() => {
    recoveryBaseRef.current = null;
    autosavePausedRef.current = false;
    conflictingWorkIdRef.current = null;
    const storage = tabRecoveryStorage();
    setRecoverableDraft(recoveryEnabled && storage && activeWorkId ? readWorkRecovery(storage, uid, activeWorkId) : null);
  }, [activeWorkId, recoveryEnabled, uid]);

  useEffect(() => {
    if (!recoveryEnabled || !dirty || !draftBuffer) return;
    const storage = tabRecoveryStorage();
    if (!storage) return;
    const persist = () => {
      const base = recoveryBaseRef.current;
      const latest = latestDraftRef.current;
      if (!base || !latest || base.id !== draftBuffer.id || latest.id !== base.id) return;
      if (draftSaveSignature(latest) === draftSaveSignature(base)) {
        removeWorkRecovery(storage, uid, base.id);
        return;
      }
      writeWorkRecovery(storage, uid, makeWorkRecovery(base, latest));
    };
    const timer = window.setTimeout(persist, 400);
    window.addEventListener('pagehide', persist);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', persist);
    };
  }, [dirty, draftBuffer, recoveryEnabled, uid]);

  const clearRecovery = (id: string) => {
    const storage = tabRecoveryStorage();
    if (storage) removeWorkRecovery(storage, uid, id);
  };

  const updateDocumentSettings = useCallback((patch: Partial<DocumentSettings>) => {
    const current = latestDraftRef.current;
    if (!current) return;
    const defaults = documentDefaultsForWriting(activeWritingStyle);
    updateActive({ documentSettings: { ...defaults, ...current.documentSettings, ...patch } });
  }, [activeWritingStyle, updateActive]);

  const updatePageSettings = useCallback((pageId: string, patch: DocumentPageSettings) => {
    const current = latestDraftRef.current;
    if (!current) return;
    updateActive({
      pageSettings: updateDocumentPageSettings(current.pageSettings, pageId, patch),
    });
  }, [updateActive]);

  const resetPageSettings = useCallback((pageId: string) => {
    const current = latestDraftRef.current;
    if (!current?.pageSettings?.[pageId]) return;
    updateActive({ pageSettings: removeDocumentPageSettings(current.pageSettings, pageId) });
  }, [updateActive]);

  const openDraft = useCallback((id: string) => {
    if (onOpenDraftRoute) onOpenDraftRoute(id);
    else setActiveId(id);
  }, [onOpenDraftRoute]);

  const closeDraft = useCallback(() => {
    if (onOpenDraftRoute) onOpenDraftRoute(null);
    else setActiveId(null);
  }, [onOpenDraftRoute]);

  const preserveConflictingDraft = useCallback((draft: Draft) => {
    const base = recoveryBaseRef.current;
    if (!base || base.id !== draft.id || latestDraftRef.current?.id !== draft.id) return;
    const recovery = makeWorkRecovery(base, latestDraftRef.current);
    const storage = tabRecoveryStorage();
    if (recoveryEnabled && storage) writeWorkRecovery(storage, uid, recovery);
    autosavePausedRef.current = true;
    conflictingWorkIdRef.current = draft.id;
    setRecoverableDraft(recovery);
  }, [recoveryEnabled, uid]);

  const commitStudioDraft = useCallback(async (draft: Draft, baseOverride?: Draft | null) => {
    const base = baseOverride ?? (recoveryBaseRef.current?.id === draft.id ? recoveryBaseRef.current : activeFromStore);
    if (!base || base.id !== draft.id) throw new WorkspaceRecordChangedError();
    if (!isReviewWorkspace) requireWorkspaceConnection();
    const prepared = isReviewWorkspace ? draft : await persistInlineDraftAssets(uid, draft);
    try {
      const saved = await onUpdateDraft(prepared, base);
      if (latestDraftRef.current?.id === saved.id) recoveryBaseRef.current = saved;
      if (!isReviewWorkspace) await cleanupReplacedDraftAssets(base, saved).catch(() => undefined);
      return saved;
    } catch (error) {
      if (error instanceof WorkspaceRecordChangedError) {
        if (!isReviewWorkspace) await cleanupReplacedDraftAssets(prepared, draft).catch(() => undefined);
        preserveConflictingDraft(draft);
      }
      throw error;
    }
  }, [activeFromStore, isReviewWorkspace, onUpdateDraft, preserveConflictingDraft, uid]);

  const saveActive = useCallback(async (patch?: Partial<Draft>) => {
    if (!active || pendingRecovery || conflictingWorkIdRef.current === active.id) return null;
    if (patch) updateActive(patch);
    autosavePausedRef.current = false;
    const requestedId = active.id;
    const task = saveQueueRef.current.catch(() => undefined).then(async () => {
    const base = latestDraftRef.current;
    if (!base || base.id !== requestedId || conflictingWorkIdRef.current === requestedId) return null;
    const signatureBeforeSave = draftSaveSignature(base);
    const patched = base;
    const priorVersions = base.versionHistory || [];
    const latest = priorVersions[priorVersions.length - 1];
    const shouldSnapshot = (dirty || patch) && (!latest
      || latest.body !== patched.body
      || latest.title !== patched.title
      || JSON.stringify(latest.templateData || {}) !== JSON.stringify(patched.templateData || {})
      || JSON.stringify(latest.documentPages || []) !== JSON.stringify(patched.documentPages || []));
    const nextDraft = {
      ...patched,
      dateUpdated: today(),
      versionHistory: shouldSnapshot
        ? [...priorVersions, {
            id: crypto.randomUUID(),
            title: patched.title,
            body: patched.body,
            draftContent: patched.draftContent,
            finalContent: patched.finalContent,
            activeMode: patched.activeMode,
            templateData: patched.templateData,
            documentPages: patched.documentPages,
            createdAt: new Date().toISOString(),
          }].slice(-50)
        : priorVersions,
    };
    setSaveStatus('saving');
    const stopWaiting = reportSlowAcknowledgement(() => setSaveStatus('waiting'));
    try {
      const persistedDraft = await commitStudioDraft(nextDraft);
      if (latestDraftRef.current?.id === requestedId) {
        const unchanged = draftSaveSignature(latestDraftRef.current) === signatureBeforeSave;
        if (unchanged) {
          const storage = tabRecoveryStorage();
          if (storage) removeWorkRecovery(storage, uid, requestedId);
          latestDraftRef.current = persistedDraft;
          if (unsavedDraftRef.current?.id === requestedId) unsavedDraftRef.current = null;
          setDraftBuffer(persistedDraft);
        } else {
          const withSavedHistory = { ...latestDraftRef.current, versionHistory: persistedDraft.versionHistory };
          latestDraftRef.current = withSavedHistory;
          setDraftBuffer(withSavedHistory);
        }
        setDirty(!unchanged);
        setSaveStatus(unchanged ? 'saved' : 'unsaved');
      }
      if (latestDraftRef.current?.id === requestedId) {
        autosaveErrorShownRef.current = false;
        autosavePausedRef.current = false;
      }
      return persistedDraft;
    } catch (error) {
      if (latestDraftRef.current?.id === requestedId) setSaveStatus('unsaved');
      toast({
        title: 'Work not saved',
        description: error instanceof Error ? error.message : 'The work could not be saved safely.',
        variant: 'destructive',
      });
      return null;
    } finally {
      stopWaiting();
    }
    });
    saveQueueRef.current = task.then(() => undefined, () => undefined);
    return task;
  }, [active, commitStudioDraft, dirty, pendingRecovery, toast, uid, updateActive]);

  /** Puts one note in the open Work's margin. A second try only finishes the save. */
  const addPlanMark = async (mark: WorkMark) => {
    const marks = latestDraftRef.current?.marks || active?.marks || [];
    return Boolean(await saveActive(marks.some((entry) => entry.id === mark.id) ? undefined : { marks: [...marks, mark] }));
  };
  // A bridge kept beside a passage goes through this editor's own save, so it never races unsaved words.
  const saveBridgeMark = useRef<OpenWork['saveMark']>(async () => null);
  saveBridgeMark.current = async (mark) => saveActive({ marks: withMark((latestDraftRef.current ?? active)?.marks, mark) });
  // Opening the menu moves the selection, so the words are read as the menu is pressed.
  const wordsSelected = useRef('');
  const readSelection = () => {
    const now = window.getSelection(), anchor = now?.anchorNode instanceof Element ? now.anchorNode : now?.anchorNode?.parentElement;
    wordsSelected.current = anchor?.closest('[aria-label="Document body"]') ? (now?.toString() || '').replace(/\s+/g, ' ').trim() : '';
  };

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const beforeNavigation = (event: Event) => {
      const { waitUntil, traversal, ready } = (event as CustomEvent<LeaveRequest>).detail;
      if (!traversal) {
        waitUntil(saveActive().then((saved) => Boolean(saved)));
        return;
      }
      // Writing and notes save themselves on leave and keep a recovery copy, so Back need not wait.
      const base = recoveryBaseRef.current;
      const latest = latestDraftRef.current;
      const storage = tabRecoveryStorage();
      if (recoveryEnabled && storage && base && latest && base.id === latest.id
        && (draftSaveSignature(latest) === draftSaveSignature(base) || writeWorkRecovery(storage, uid, makeWorkRecovery(base, latest)))) return;
      // Drawings and recordings have no such copy: save first, and ask if that fails or stalls.
      const stalled = new Promise<null>((resolve) => { window.setTimeout(() => resolve(null), 4000); });
      waitUntil(Promise.race([saveActive(), stalled]).then(async (saved) => {
        await ready;
        return Boolean(saved) || window.confirm('This work has not been saved. Leave and lose the unsaved changes?');
      }));
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('noesis:before-navigation', beforeNavigation);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('noesis:before-navigation', beforeNavigation);
    };
  }, [dirty, recoveryEnabled, saveActive, uid]);

  const handleUpdateContent = useCallback((newContent: string) => {
    const clean = sanitizeHtml(newContent);
    if (active && ['final', 'published', 'archived'].includes(compactWorkStatus(active.status))) {
      updateActive({ body: clean, finalContent: clean });
    } else {
      updateActive({ body: clean, draftContent: clean });
    }
  }, [active?.status, updateActive]);

  const exportManuscript = async () => {
    if (!active) return;
    const template = active.templateData;
    const structuredContent = template
      ? [
          serializeWorkToolMarkdown('Document tool', template),
          ...(template.sections || []).map((section) => serializeWorkToolMarkdown(workToolLabel(section.tool), section.data)),
        ].filter(Boolean).join('\n\n')
      : '';
    const proseContent = [
      active.body.replace(/<[^>]+>/g, '\n'),
      ...(active.documentPages || []).map((page) => `## ${page.title || 'Untitled page'}\n\n${page.content.replace(/<[^>]+>/g, '\n')}`),
    ].filter(Boolean).join('\n\n');
    const content = `# ${active.title}\n\nType: ${DRAFT_LABELS[active.type]}\nStatus: ${active.status}\nConcepts: ${(active.conceptTags || []).join(', ')}\n\n---\n\n${[proseContent, structuredContent].filter(Boolean).join('\n\n')}`;
    const blob = new Blob([content], { type: 'text/markdown' });
    try {
      await saveFile(`${active.title.replace(/\s+/g, '_')}_Noesis_Export.md`, blob);
      toast({ title: 'Manuscript Exported', description: 'Your synthesis is ready as a Markdown file.' });
    } catch {
      toast({ title: 'Export failed', description: 'The Markdown file could not be saved. Please try again.', variant: 'destructive' });
    }
  };

  const creatingRef = useRef(false);
  const spawnDraft = async (type: DraftType, title?: string) => {
    if (creatingRef.current) return;
    creatingRef.current = true;
    try {
    const category = workCategoryForDraft(type);
    const baseTitle =
      title ||
      (type === 'recording'
        ? 'Untitled Recording'
        : type === 'drawing' || type === 'drawing_note'
          ? 'Untitled Drawing'
          : type === 'voice_note'
            ? 'Untitled Voice Note'
            : type === 'talk_to_text'
              ? 'Untitled Talk-to-Text'
              : type === 'text_note'
                ? 'Untitled Text Note'
                : 'Untitled Writing');
    const created = await onAddDraft({
      title: baseTitle,
      type,
      label: DRAFT_LABELS[type],
      body: '',
      draftContent: '',
      finalContent: '',
      activeMode: 'draft',
      workCategory: category,
      paperType: writingDefaults.writingStyle,
      activeRibbon: type === 'drawing' || type === 'drawing_note' ? 'drawing' : 'writing',
      recordingType: type === 'voice_note' ? 'audio' : type === 'recording' ? 'video' : undefined,
      status: writingDefaults.status,
      writingStyle: writingDefaults.writingStyle,
      documentSettings: documentDefaultsForWriting(writingDefaults.writingStyle),
      pageSettings: {},
      documentPages: [],
      drawingState: type === 'drawing' || type === 'drawing_note' ? {
        version: 1,
        width: type === 'drawing_note' ? 720 : 1120,
        height: type === 'drawing_note' ? 420 : 680,
        background: '#ffffff',
        activeLayerId: 'layer-1',
        layers: [{ id: 'layer-1', name: 'Sketch', visible: true, strokes: [] }],
      } : undefined,
      conceptTags: [],
      sourceIds: [],
      questionIds: [],
      beliefIds: [],
      dateCreated: today(),
      dateUpdated: today(),
    });
    setIsWorkTypeOpen(false);
    setIsNoteTypeOpen(false);
    setWorkTab(category);
    setFilter('all');
    openDraft(created.id);
    toast({
      title: `${DRAFT_LABELS[type]} opened`,
      description:
        type === 'recording'
          ? 'The recording studio is ready.'
          : type === 'drawing' || type === 'drawing_note'
            ? 'Your drawing space is ready.'
            : type === 'voice_note'
              ? 'Voice capture is ready.'
              : 'Your new work is ready to develop.',
    });
    } catch {
      toast({ title: 'Work not created', description: 'Please try again. Your current work is unchanged.', variant: 'destructive' });
    } finally {
      creatingRef.current = false;
    }
  };

  const openDocDialog = () => {
    if (!active) return;
    setDocDraft({
      title: active.externalDoc?.title || active.title || '',
      url: active.externalDoc?.url || '',
      provider: active.externalDoc?.provider || 'google_docs',
      autoSync: active.externalDoc?.autoSync ?? true,
    });
    setIsDocOpen(true);
  };

  const connectExternalDoc = () => {
    if (!active || !docDraft.url.trim()) return;
    const url = docDraft.url.trim();
    const provider = docDraft.provider || detectProvider(url);
    updateActive({
      externalDoc: {
        provider,
        title: docDraft.title.trim() || active.title,
        url,
        documentId: extractDocumentId(url),
        autoSync: docDraft.autoSync,
        syncStatus: 'connected',
      },
    });
    setIsDocOpen(false);
  };

  const detachExternalDoc = () => {
    updateActive({ externalDoc: null });
  };

  const syncExternalDoc = async (draft: Draft) => {
    if (!draft.externalDoc?.url || syncingId === draft.id) return;
    setSyncingId(draft.id);
    updateActive({ externalDoc: { ...draft.externalDoc, syncStatus: 'syncing', syncError: '' } });
    try {
      const response = await authenticatedFetch('/api/import-document', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: draft.externalDoc.url, provider: draft.externalDoc.provider }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Document sync failed.');
      const importedBody = escapeTextAsHtml(result.text);
      updateActive({
        body: importedBody,
        ...(draft.activeMode === 'final' ? { finalContent: importedBody } : { draftContent: importedBody }),
        externalDoc: {
          ...draft.externalDoc,
          lastSyncedAt: result.importedAt || today(),
          syncStatus: 'synced',
          syncError: result.truncated ? 'Imported text was truncated to keep the draft responsive.' : '',
        },
      });
    } catch (error) {
      updateActive({
        externalDoc: {
          ...draft.externalDoc,
          syncStatus: 'error',
          syncError: error instanceof Error ? error.message : 'Document sync failed.',
        },
      });
    } finally {
      setSyncingId(null);
    }
  };

  useEffect(() => {
    if (!activeFromStore) {
      setDraftBuffer(null);
      setDirty(false);
      setSaveStatus('saved');
      return;
    }
    if (!draftBuffer || draftBuffer.id !== activeFromStore.id) {
      recoveryBaseRef.current = activeFromStore;
      setDraftBuffer(activeFromStore);
      setDirty(false);
      setSaveStatus('saved');
      return;
    }
    if (!dirty && isNewerWorkVersion(activeFromStore, recoveryBaseRef.current ?? draftBuffer)) {
      recoveryBaseRef.current = activeFromStore;
      setDraftBuffer(activeFromStore);
      setSaveStatus('saved');
    }
  }, [activeFromStore, draftBuffer, dirty]);

  useEffect(() => {
    if (!active) return;
    const defaults = active.documentSettings || documentDefaultsForWriting(activeWritingStyle);
    setViewMode(defaults.viewMode);
    setPageSize(defaults.pageSize);
    setPaperColor(defaults.paperColor);
    setPaperPattern(defaults.paperPattern);
  }, [active?.id, activeWritingStyle]);

  useEffect(() => {
    if (!dirty || !draftBuffer || pendingRecovery) return;
    if (autosavePausedRef.current) return;
    const timeout = window.setTimeout(() => {
      saveQueueRef.current = saveQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          const latest = latestDraftRef.current;
          if (!latest || latest.id !== draftBuffer.id || autosavePausedRef.current) return;
          setSaveStatus('saving');
          const signatureBeforeSave = draftSaveSignature(latest);
          const nextDraft = {
            ...latest,
            dateUpdated: today(),
          };
          const stopWaiting = reportSlowAcknowledgement(() => setSaveStatus('waiting'));
          let persisted: Draft;
          try {
            persisted = await commitStudioDraft(nextDraft);
          } finally {
            stopWaiting();
          }
          setDraftBuffer((current) => {
            if (!current || current.id !== persisted.id) return current;
            return draftSaveSignature(current) === signatureBeforeSave ? persisted : current;
          });
          if (latestDraftRef.current?.id !== persisted.id) return;
          if (draftSaveSignature(latestDraftRef.current) === signatureBeforeSave) {
            const storage = tabRecoveryStorage();
            if (storage) removeWorkRecovery(storage, uid, persisted.id);
            latestDraftRef.current = persisted;
            if (unsavedDraftRef.current?.id === persisted.id) unsavedDraftRef.current = null;
            setDirty(false);
            setSaveStatus('saved');
          } else {
            setSaveStatus('unsaved');
          }
        })
        .catch((error) => {
          if (latestDraftRef.current?.id !== draftBuffer.id) return;
          setSaveStatus('unsaved');
          autosavePausedRef.current = true;
          if (!autosaveErrorShownRef.current) {
            autosaveErrorShownRef.current = true;
            toast({
              title: error instanceof WorkspaceOfflineError ? 'Work is unsaved while offline' : 'Autosave paused',
              description: error instanceof WorkspaceRecordChangedError ? 'A newer version is saved. Download your local copy before switching versions.' : `${error instanceof Error ? error.message : 'Your edits remain in this tab.'} Use Save to retry.`,
              variant: 'destructive',
            });
          }
        });
    }, 750);
    return () => window.clearTimeout(timeout);
  }, [commitStudioDraft, draftBuffer, dirty, pendingRecovery, toast, uid]);

  useEffect(() => {
    if (!active) return;
    const handleSaveShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      void saveActive();
    };
    window.addEventListener('keydown', handleSaveShortcut);
    return () => window.removeEventListener('keydown', handleSaveShortcut);
  }, [active, saveActive]);

  useEffect(() => {
    if (!active?.externalDoc?.autoSync || active.externalDoc.syncStatus === 'syncing') return;
    const lastSynced = active.externalDoc.lastSyncedAt ? new Date(active.externalDoc.lastSyncedAt).getTime() : 0;
    if (Date.now() - lastSynced > 60_000) void syncExternalDoc(active);
    const interval = window.setInterval(() => {
      const latest = drafts.find((draft) => draft.id === active.id);
      if (latest?.externalDoc?.autoSync) void syncExternalDoc(latest);
    }, 120_000);
    return () => window.clearInterval(interval);
  }, [active?.id, active?.externalDoc?.autoSync]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeContent = active ? active.body || active.draftContent || active.finalContent || '' : '';

  const activeTypeLabel = active ? DRAFT_LABELS[active.type] : '';
  const showPaperControls = !!active && isDocumentSurface;
  const showExternalDocControls = !!active && activeCategory === 'writing';

  const updateToolSections = useCallback((sections: WorkToolSection[]) => {
    const current = latestDraftRef.current;
    if (!current) return;
    updateActive({
      writingStyle: 'blank_paper',
      templateData: {
        version: 1,
        fields: current.templateData?.fields || {},
        branches: current.templateData?.branches || [],
        mindMapNodes: current.templateData?.mindMapNodes || [],
        timeline: current.templateData?.timeline || [],
        sections,
      },
    });
  }, [updateActive]);

  const updateToolSectionData = useCallback((sectionId: string, data: WorkTemplateData) => {
    const current = latestDraftRef.current;
    if (!current) return;
    const currentStyle = current.writingStyle
      || (current.type === 'drawing' || current.type === 'drawing_note' ? 'blank_paper' : writingDefaults.writingStyle);
    const sections = toolSectionsForDraft(current, currentStyle);
    updateToolSections(sections.map((item) => item.id === sectionId ? {
      ...item,
      data: {
        fields: data.fields,
        branches: data.branches,
        mindMapNodes: data.mindMapNodes,
        timeline: data.timeline,
      },
    } : item));
  }, [updateToolSections, writingDefaults.writingStyle]);

  const updateToolSectionWindow = useCallback((sectionId: string, patch: Partial<NonNullable<WorkToolSection['window']>>) => {
    const current = latestDraftRef.current;
    if (!current) return;
    const currentStyle = current.writingStyle
      || (current.type === 'drawing' || current.type === 'drawing_note' ? 'blank_paper' : writingDefaults.writingStyle);
    const sections = toolSectionsForDraft(current, currentStyle);
    updateToolSections(sections.map((item) => item.id === sectionId ? {
      ...item,
      window: {
        x: item.window?.x ?? 72,
        y: item.window?.y ?? 220,
        width: item.window?.width ?? Math.round(760 * ((item.widthPercent || 80) / 100)),
        height: item.window?.height ?? 430,
        minimized: item.window?.minimized ?? false,
        zIndex: item.window?.zIndex ?? 1,
        ...item.window,
        ...patch,
      },
    } : item));
  }, [updateToolSections, writingDefaults.writingStyle]);

  const updateToolSectionPlacement = useCallback((sectionId: string, placement: NonNullable<NonNullable<WorkToolSection['window']>['placement']>) => {
    updateToolSectionWindow(sectionId, { placement });
  }, [updateToolSectionWindow]);
  const moveDocumentTool = (sectionId: string, pageId: string, geometry?: { x: number; y: number }) => {
    const current = latestDraftRef.current;
    if (!current || (pageId !== 'main' && !current.documentPages?.some(page => page.id === pageId))) return;
    const sections = toolSectionsForDraft(current, activeWritingStyle);
    const tool = sections.find(section => section.id === sectionId);
    if (!tool || (tool.pageId || 'main') === pageId) return;
    updateToolSections(sections.map(section => section.id === sectionId ? {
      ...section,
      pageId,
      window: geometry ? { width: 600, height: 430, ...section.window, ...geometry } : section.window,
    } : section));
    setFocusedToolId(sectionId);
    setCurrentPageId(pageId);
    window.requestAnimationFrame(() => {
      const page = document.getElementById(`work-page-${pageId}`);
      const element = document.getElementById(`work-tool-${sectionId}`);
      if (element?.getClientRects().length && getComputedStyle(element).position !== 'fixed') {
        element.scrollIntoView({ behavior: workspaceScrollBehavior(), block: 'nearest' });
      } else page?.scrollIntoView({ behavior: workspaceScrollBehavior(), block: 'start' });
      element?.focus({ preventScroll: true });
    });
  };

  const activeDocumentPages = useMemo(() => active?.documentPages || [], [active?.documentPages]);

  const addDocumentTool = useCallback((tool: StructuredWorkStyle) => {
    const siblingCount = activeToolSections.filter((item) => (item.pageId || 'main') === currentPageId).length;
    const topZ = activeToolSections.reduce((highest, item) => Math.max(highest, item.window?.zIndex || 1), 1);
    const section: WorkToolSection = {
      id: crypto.randomUUID(),
      tool,
      pageId: currentPageId === 'main' || activeDocumentPages.some((page) => page.id === currentPageId) ? currentPageId : 'main',
      createdAt: today(),
      window: {
        x: 54 + (siblingCount % 4) * 34,
        y: 190 + (siblingCount % 5) * 36,
        width: 620,
        height: 440,
        minimized: false,
        zIndex: topZ + 1,
        placement: 'overlay',
      },
      data: { fields: {}, branches: [], mindMapNodes: [], timeline: [] },
    };
    updateToolSections([
      ...activeToolSections,
      section,
    ]);
    setFocusedToolId(section.id);
  }, [activeDocumentPages, activeToolSections, currentPageId, updateToolSections]);

  const uploadInlineImage = useCallback(async (file: File) => {
    if (!active) throw new Error('Open a work before adding an image.');
    validateAssetBlob(file);
    if (isReviewWorkspace) {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('The image could not be read.'));
        reader.readAsDataURL(file);
      });
    }
    const asset = await uploadPrivateAsset({ uid, area: 'works', entityId: active.id, blob: file, originalName: file.name });
    updateActive({ inlineAssets: [...(latestDraftRef.current?.inlineAssets || []), asset] });
    return privateAssetDownloadUrl(asset.storagePath);
  }, [active, isReviewWorkspace, uid, updateActive]);
  const updateDocumentPages = useCallback((pages: WorkDocumentPage[]) => {
    updateActive({ documentPages: pages });
  }, [updateActive]);
  const addDocumentPage = useCallback(() => {
    const page: WorkDocumentPage = {
      id: crypto.randomUUID(),
      title: `Page ${activeDocumentPages.length + 2}`,
      content: '',
      createdAt: today(),
    };
    updateDocumentPages([...activeDocumentPages, page]);
    setCurrentPageId(page.id);
    window.requestAnimationFrame(() => document.getElementById(`work-page-${page.id}`)?.scrollIntoView({ behavior: 'instant', block: 'start' }));
  }, [activeDocumentPages, updateDocumentPages]);
  const updateDocumentPage = useCallback((pageId: string, patch: Partial<WorkDocumentPage>) => {
    const pages = latestDraftRef.current?.documentPages || [];
    updateDocumentPages(pages.map((page) => page.id === pageId ? { ...page, ...patch } : page));
  }, [updateDocumentPages]);
  const clearCurrentPageDrawing = useCallback(() => {
    if (currentPageId === 'main') {
      updateActive({ writingOverlayData: '', writingOverlayStrokes: [] });
      return;
    }
    updateDocumentPage(currentPageId, { overlayData: '', overlayStrokes: [] });
  }, [currentPageId, updateActive, updateDocumentPage]);
  const currentPageStrokes = currentPageId === 'main'
    ? active?.writingOverlayStrokes || []
    : activeDocumentPages.find((page) => page.id === currentPageId)?.overlayStrokes || [];
  const setPageStrokes = useCallback((pageId: string, strokes: DrawingStroke[], clearRedo = true) => {
    if (pageId === 'main') updateActive({ writingOverlayStrokes: strokes });
    else updateDocumentPage(pageId, { overlayStrokes: strokes });
    if (clearRedo) setDrawingRedoByPage((current) => ({ ...current, [pageId]: [] }));
  }, [updateActive, updateDocumentPage]);
  const undoDrawingStroke = useCallback(() => {
    const strokes = currentPageId === 'main'
      ? latestDraftRef.current?.writingOverlayStrokes || []
      : latestDraftRef.current?.documentPages?.find((page) => page.id === currentPageId)?.overlayStrokes || [];
    const removed = strokes.at(-1);
    if (!removed) return;
    setPageStrokes(currentPageId, strokes.slice(0, -1), false);
    setDrawingRedoByPage((current) => ({ ...current, [currentPageId]: [...(current[currentPageId] || []), removed] }));
  }, [currentPageId, setPageStrokes]);
  const redoDrawingStroke = useCallback(() => {
    const redo = drawingRedoByPage[currentPageId] || [];
    const restored = redo.at(-1);
    if (!restored) return;
    const strokes = currentPageId === 'main'
      ? latestDraftRef.current?.writingOverlayStrokes || []
      : latestDraftRef.current?.documentPages?.find((page) => page.id === currentPageId)?.overlayStrokes || [];
    setPageStrokes(currentPageId, [...strokes, restored], false);
    setDrawingRedoByPage((current) => ({ ...current, [currentPageId]: (current[currentPageId] || []).slice(0, -1) }));
  }, [currentPageId, drawingRedoByPage, setPageStrokes]);
  const removeDocumentPage = useCallback((pageId: string) => {
    const current = latestDraftRef.current;
    if (!current) return;
    const templateData = current.templateData;
    updateActive({
      documentPages: (current.documentPages || []).filter((page) => page.id !== pageId),
      pageSettings: removeDocumentPageSettings(current.pageSettings, pageId),
      ...(templateData?.sections?.some(section => section.pageId === pageId) && {
        templateData: { ...templateData, sections: templateData.sections.map(section => section.pageId === pageId ? { ...section, pageId: 'main' } : section) },
      }),
    });
    setCurrentPageId('main');
    window.setTimeout(() => document.getElementById('work-page-main')?.scrollIntoView({ behavior: workspaceScrollBehavior(), block: 'start' }), 0);
  }, [updateActive]);
  const jumpToDocumentPage = useCallback((pageId: string) => {
    setCurrentPageId(pageId);
    document.getElementById(`work-page-${pageId}`)?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }, []);
  const jumpToDocumentTool = useCallback((section: WorkToolSection) => {
    const pageId = section.pageId || 'main';
    setCurrentPageId(pageId);
    setFocusedToolId(section.id);
    updateToolSectionWindow(section.id, { minimized: false });
    document.getElementById(`work-page-${pageId}`)?.scrollIntoView({ behavior: workspaceScrollBehavior(), block: 'start' });
  }, [updateToolSectionWindow]);
  const activeSources = useMemo(() => {
    if (!active) return [];
    return media.filter((source) => (active.sourceIds || []).includes(source.id));
  }, [active, media]);
  const activePositions = useMemo(() => {
    if (!active) return [];
    return vault.filter((position) => (active.beliefIds || []).includes(position.id));
  }, [active, vault]);
  const activeInquiries = useMemo(() => {
    if (!active) return [];
    return questions.filter((question) => (active.questionIds || []).includes(question.id));
  }, [active, questions]);
  const workConcepts = useMemo(() => normalizeConceptTags(active?.conceptTags || []), [active?.conceptTags]);
  const unusedAnnotations = useMemo(() => {
    if (!active) return [];
    const linkedSourceIds = new Set(active.sourceIds || []);
    const activeConceptKeys = new Set(workConcepts.map((tag) => tag.toLowerCase()));
    return media
      .filter((source) => linkedSourceIds.has(source.id) || (source.tags || []).some((tag) => activeConceptKeys.has(tag.toLowerCase())))
      .flatMap((source) => (source.annotations || []).map((annotation) => ({ ...annotation, sourceTitle: source.title, sourceId: source.id })))
      .filter((annotation) => {
        const text = annotation.text || '';
        if (!text.trim()) return false;
        const annotationConcepts = normalizeConceptTags(annotation.conceptTags || []);
        return annotationConcepts.length === 0 || annotationConcepts.some((tag) => activeConceptKeys.has(tag.toLowerCase()));
      })
      .slice(0, 6);
  }, [active, media, workConcepts]);
  const coherenceSignals = useMemo(() => {
    if (!active) return [];
    const signals: Array<{ label: string; tone: 'support' | 'warning' | 'neutral'; detail: string }> = [];
    if (!activePositions.length) {
      signals.push({ label: 'No linked position', tone: 'warning', detail: 'This work may express claims that are not connected to Positions yet.' });
    }
    if (activePositions.some((position) => (position.evidenceAgainst || []).length > 0)) {
      signals.push({ label: 'Objection present', tone: 'warning', detail: 'At least one linked position has recorded opposition. Address it in the work.' });
    }
    if (!activeSources.length && activeCategory === 'writing') {
      signals.push({ label: 'No sources linked', tone: 'warning', detail: 'Long-form work should show what evidence or source material supports it.' });
    }
    if (!workConcepts.length) {
      signals.push({ label: 'No concepts linked', tone: 'neutral', detail: 'Add concepts so this artifact can reconnect to the rest of Noesis.' });
    }
    if (active.status === 'final' && (activePositions.length || activeSources.length)) {
      signals.push({ label: 'Ready to review', tone: 'support', detail: 'This work has linked material and can be checked for coherence.' });
    }
    return signals.slice(0, 5);
  }, [active, activeCategory, activePositions, activeSources, workConcepts]);
  const mainPageAppearance = resolveDocumentPageSettings({ pageSize, paperColor, paperPattern }, active?.pageSettings, 'main');
  const mainPageSize = mainPageAppearance.pageSize;
  const mainPaperColor = mainPageAppearance.paperColor;
  const mainPaperPattern = mainPageAppearance.paperPattern;
  const currentDocumentPage = activeDocumentPages.find((page) => page.id === currentPageId);
  const resolvedCurrentPageId = (currentDocumentPage || currentPageId === 'main') ? currentPageId : 'main';
  const pageOptions = [{ id: 'main', label: 'Main page' }, ...activeDocumentPages.map((page, index) => ({ id: page.id, label: page.title.trim() || `Page ${index + 2}` }))];
  const currentPageIndex = pageOptions.findIndex(page => page.id === resolvedCurrentPageId);
  const currentPageLabel = pageOptions[currentPageIndex].label;
  const currentPageAppearance = resolveDocumentPageSettings(
    { pageSize, paperColor, paperPattern },
    active?.pageSettings,
    resolvedCurrentPageId,
  );
  const inlineToolsForPage = (pageId: string, appearance = currentPageAppearance) => {
    const renderSection = (section: WorkToolSection) => (
      <FloatingWorkToolWindow
        key={section.id}
        section={section}
        label={workToolLabel(section.tool)}
        mobileActive={focusedToolId === section.id}
        onFocus={() => {
          setFocusedToolId(section.id);
          if (section.window?.layerLocked) return;
          const topZ = activeToolSections.reduce((highest, item) => Math.max(highest, item.window?.zIndex || 1), 1);
          if ((section.window?.zIndex || 1) < topZ) updateToolSectionWindow(section.id, { zIndex: topZ + 1 });
        }}
        layerRange={{
          min: activeToolSections.reduce((lowest, item) => Math.min(lowest, item.window?.zIndex ?? 1), 1),
          max: activeToolSections.reduce((highest, item) => Math.max(highest, item.window?.zIndex ?? 1), 1),
        }}
        onRemove={() => updateToolSections(activeToolSections.filter((item) => item.id !== section.id))}
        onPatch={(patch) => updateToolSectionWindow(section.id, patch)}
        onPlacementChange={(placement) => updateToolSectionPlacement(section.id, placement)}
        pageOptions={pageOptions}
        onMoveToPage={(pageId, geometry) => moveDocumentTool(section.id, pageId, geometry)}
      >
        <BufferedStructuredWorkSurface
          embedded
          style={section.tool}
          data={{ version: 1, ...section.data }}
          onCommit={(data) => updateToolSectionData(section.id, data)}
          paperColor={appearance.paperColor}
          pageSize={appearance.pageSize}
          paperPattern={appearance.paperPattern}
        />
      </FloatingWorkToolWindow>
    );
    const pageSections = activeToolSections.filter((section) => (section.pageId || 'main') === pageId);
    return {
      overlay: pageSections.filter((section) => (section.window?.placement || 'overlay') === 'overlay').map(renderSection),
      flow: pageSections.filter((section) => (section.window?.placement || 'overlay') !== 'overlay').map(renderSection),
    };
  };

  if (active) {
    const conceptPicker = <ConceptTagPicker
      concepts={concepts}
      value={active.conceptTags || []}
      onChange={(tags) => updateActive({ conceptTags: normalizeConceptTags(tags) })}
      onCreateConcept={(name) => onAddConcept({ name, description: '', createdFrom: 'tag' })}
      selectedTone="concept"
      triggerLabel="Add concept"
      emptySelectedLabel="No concepts linked."
      triggerClassName="min-h-11"
      inline
      className="min-w-0"
    />;
    const pageTools = activeToolSections.filter((section) => (section.pageId || 'main') === resolvedCurrentPageId);
    const recoveryCanApply = Boolean(pendingRecovery && activeFromStore && !dirty && canApplyWorkRecovery(activeFromStore, pendingRecovery));
    return (
      <div className="flex-1 flex flex-col h-full bg-background text-foreground overflow-hidden font-body">
        {pendingRecovery && <section aria-label="Unsaved work recovery" className="shrink-0 border-b border-border bg-surface px-4 py-2">
          <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-sm">{recoveryCanApply ? 'Unsaved edits are available in this tab.' : 'The recovery copy cannot replace the current edits. Download it to keep both versions.'}</p>
            <div className="flex flex-wrap gap-2">
              {recoveryCanApply && <Button size="sm" onClick={() => {
                if (!activeFromStore) return;
                recoveryBaseRef.current = activeFromStore;
                autosavePausedRef.current = true;
                latestDraftRef.current = pendingRecovery.draft;
                setDraftBuffer(pendingRecovery.draft);
                setDirty(true);
                setSaveStatus('unsaved');
                setRecoverableDraft(null);
              }}>Restore unsaved edits</Button>}
              <Button size="sm" variant="outline" onClick={() => {
                const copy = dirty ? active : pendingRecovery.draft;
                void saveFile('noesis-work-recovery.json', new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' }))
                  .catch(() => toast({ title: 'Copy not saved', description: 'Please try again.', variant: 'destructive' }));
              }}>Download copy</Button>
              <Button size="sm" variant="ghost" onClick={() => {
                clearRecovery(active.id);
                conflictingWorkIdRef.current = null;
                autosavePausedRef.current = false;
                if (dirty && activeFromStore) {
                  recoveryBaseRef.current = activeFromStore;
                  latestDraftRef.current = activeFromStore;
                  unsavedDraftRef.current = null;
                  setDraftBuffer(activeFromStore);
                  setDirty(false);
                  setSaveStatus('saved');
                }
                setRecoverableDraft(null);
              }}>Keep current document</Button>
            </div>
          </div>
        </section>}
        <header data-noesis-route-focus="" tabIndex={-1} aria-labelledby="noesis-work-heading" className="border-b border-border/30 bg-background/95 px-3 py-2 backdrop-blur z-40 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 md:z-50">
          <h1 id="noesis-work-heading" className="sr-only">{active.title || `Untitled ${activeTypeLabel}`}</h1>
          <div className="mx-auto flex max-w-[1800px] flex-col gap-2">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:flex-wrap sm:items-start sm:justify-between">
              <button
                type="button"
                aria-label="Back to Works"
                title="Back to Works"
                onClick={closeDraft}
                className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-[var(--button-radius)] px-2 noesis-eyebrow text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronLeft className="size-4" /> <span className="hidden sm:inline">Works</span>
              </button>
              <Input
                aria-label="Work title"
                className="min-w-0 flex-1 border-none bg-transparent p-0 font-body text-base font-medium text-foreground shadow-none placeholder:text-muted-foreground/50 focus-visible:ring-1 sm:min-w-[180px] sm:text-lg"
                value={active.title}
                onChange={(event) => updateActive({ title: event.target.value })}
                placeholder={`Untitled ${activeTypeLabel}`}
              />
              <div className="flex shrink-0 items-center justify-end gap-1 border-l border-border/30 pl-2 sm:gap-2">
                <ContextualAiPanel
                  key={active.id}
                  itemHistory={active.aiReviewHistory || []}
                  actions={['test_work_argument', 'find_work_weak_link', 'anticipate_work_objections', 'check_work_against_records', 'clarify_work_purpose']}
                  iconOnly
                  enabled={Boolean(aiSettings?.aiAssistanceEnabled)}
                  showContextBeforeSending={aiSettings?.showContextBeforeSending}
                  reasoningDepth={aiDepthFor(aiSettings, 'works')}
                  promptLabel="What do you want to understand about what this work argues?"
                  promptPlaceholder="For example: Does my support actually reach the conclusion?"
                  buildEnvelope={(action) => ({
                    action,
                    targetType: 'work',
                    targetId: active.id,
                    scope: 'linked_items',
                    itemMemory: [
                      `Work: ${active.title || `Untitled ${activeTypeLabel}`}`,
                      `Kind: ${activeTypeLabel}${active.workCategory ? ` (${active.workCategory})` : ''}`,
                      `Status: ${active.status}`,
                      `Purpose: ${active.workPurpose || 'Not recorded.'}${active.purposeNote ? ` — ${active.purposeNote}` : ''}`,
                      `Central claim: ${active.argumentSkeleton?.centralClaim || 'Not recorded.'}`,
                      `Supporting claims: ${(active.argumentSkeleton?.supportingClaims || []).join('; ') || 'Not recorded.'}`,
                      `Evidence: ${(active.argumentSkeleton?.evidence || []).join('; ') || 'Not recorded.'}`,
                      `Objections recorded: ${(active.argumentSkeleton?.objections || []).join('; ') || 'None recorded.'}`,
                      `Responses recorded: ${(active.argumentSkeleton?.responses || []).join('; ') || 'None recorded.'}`,
                      `Implications: ${(active.argumentSkeleton?.implications || []).join('; ') || 'Not recorded.'}`,
                      `Conclusion: ${active.argumentSkeleton?.conclusion || 'Not recorded.'}`,
                      `Body: ${(active.body || '').slice(0, 6000) || 'Empty.'}`,
                    ],
                    linkedMemory: [
                      ...activePositions.slice(0, 6).map((entry) => `Position (${entry.confidence}% confidence): ${entry.statement || entry.title}`),
                      ...activeInquiries.slice(0, 6).map((question) => `Inquiry: ${question.text}`),
                      ...activeSources.slice(0, 6).map((item) => `Source: ${item.title}${item.creator ? ` by ${item.creator}` : ''}`),
                      ...(workConcepts.length ? [`Concepts: ${workConcepts.join(', ')}`] : []),
                    ],
                  })}
                  onAccept={async (result, text) => {
                    if (!await saveActive({ aiReviewHistory: appendAiHistoryEntry(active.aiReviewHistory, result, text) })) {
                      throw new Error('Could not save this review.');
                    }
                  }}
                />
                {isDocumentSurface && <Button type="button" variant="ghost" size="icon" className="size-9" aria-label={writingFocus ? 'Leave writing focus' : 'Enter writing focus'} aria-pressed={writingFocus} title={writingFocus ? 'Leave writing focus' : 'Writing focus'} onClick={() => setWritingFocus((value) => !value)}><Focus className="size-4" /></Button>}
                {showExternalDocControls && <Button variant="outline" size="sm" onClick={openDocDialog} className="hidden lg:inline-flex"><Link2 className="mr-2 size-4" />{active.externalDoc ? 'Open' : 'Connect'}</Button>}
                <div role="status" className="sr-only items-center gap-2 rounded-[var(--button-radius)] border border-border/30 bg-muted/10 px-3 py-1.5 sm:not-sr-only sm:flex">
                  <div className={cn('size-2 rounded-full', saveStatus === 'saved' ? 'bg-ok' : saveStatus === 'saving' ? 'bg-accent animate-pulse' : 'bg-destructive')} />
                  <span className="noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground">
                    {saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving' : saveStatus === 'waiting' ? 'Waiting for server' : 'Unsaved'}
                  </span>
                </div>
                <Button aria-label={saveStatus === 'waiting' ? 'Work is waiting for server' : dirty ? 'Save work with unsaved changes' : 'Save work'} variant="outline" size="sm" disabled={Boolean(pendingRecovery) || saveStatus === 'saving' || saveStatus === 'waiting'} onClick={() => saveActive()} className="size-9 rounded-md border-border/60 bg-card px-0 font-bold shadow-sm sm:h-9 sm:w-auto sm:px-4">
                  {saveStatus === 'waiting' ? <CloudAlert className="size-4 sm:mr-2" /> : <Save className="size-4 sm:mr-2" />} <span className="hidden sm:inline">{dirty ? 'Save*' : 'Save'}</span>
                </Button>
                {activeCategory === 'writing' && (
                    <Button variant="outline" size="sm" onClick={() => setIsVersionHistoryOpen(true)} className="hidden h-9 rounded-md border-border/60 bg-card px-3 font-bold shadow-sm md:inline-flex" aria-label="Version history" title="Version history">
                    <History className="size-4" aria-hidden="true" /><span className="ml-2 hidden xl:inline">Versions</span>
                  </Button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" className="size-9" id="work-actions" aria-label="More work actions" onPointerDownCapture={readSelection} onKeyDownCapture={readSelection}>
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    {onWeigh && <DropdownMenuItem onSelect={() => onWeigh(active.id)}><Scale className="mr-2 size-4" /> What else could I do?</DropdownMenuItem>}
                    {onTakeChair && <DropdownMenuItem onSelect={() => onTakeChair(active.id)}><Armchair className="mr-2 size-4" /> Sit in the other chair</DropdownMenuItem>}
                    {onTestPlan && <DropdownMenuItem onSelect={() => onTestPlan(active, addPlanMark)}><Zap className="mr-2 size-4" /> Test this plan</DropdownMenuItem>}
                    {onBuildBridge && <DropdownMenuItem onSelect={() => onBuildBridge({ work: active, selected: wordsSelected.current || undefined, saveMark: (mark) => saveBridgeMark.current(mark) })}><Spline className="mr-2 size-4" /> Compare it with something you know</DropdownMenuItem>}
                    {(onWeigh || onTakeChair || onTestPlan || onBuildBridge) && <DropdownMenuSeparator />}
                    {activeCategory === 'writing' && (
                      <>
                        <DropdownMenuItem className="md:hidden" onSelect={() => setIsVersionHistoryOpen(true)}><History className="mr-2 size-4" /> Version history</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => window.print()}><Printer className="mr-2 size-4" /> Print</DropdownMenuItem>
                        <DropdownMenuItem onSelect={exportManuscript}><Download className="mr-2 size-4" /> Export</DropdownMenuItem>
                        <DropdownMenuSeparator />
                      </>
                    )}
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleteTarget(active)}>
                      <Trash2 className="mr-2 size-4" /> Delete work
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className={cn('min-w-0 flex-wrap items-center gap-2 border-t border-border/20 pt-2', writingFocus ? 'hidden' : 'flex')}>
              {!writingFocus && <Select value={compactWorkStatus(active.status)} onValueChange={(value) => updateActive({ status: value as DraftStatus, activeMode: value === 'drafting' ? 'draft' : 'final' })}>
                <SelectTrigger className="h-8 w-28 shrink-0 rounded-md border-border/40 bg-background px-2 noesis-eyebrow noesis-eyebrow--sm font-bold shadow-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WORK_STATUS_OPTIONS.map((status) => <SelectItem key={status.value} value={status.value} className="noesis-eyebrow noesis-eyebrow--sm">{status.label}</SelectItem>)}
                </SelectContent>
              </Select>}
              <Sheet open={mobileRailOpen} onOpenChange={setMobileRailOpen}>
                <SheetTrigger asChild>
                  <Button type="button" variant="outline" size="sm" className="min-h-11 shrink-0 xl:hidden">
                    <NotebookPen className="size-4" aria-hidden="true" /> <span>Studio Reel</span>
                  </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="max-h-[82dvh] overflow-y-auto rounded-t-2xl border-border bg-background p-4">
                  <SheetHeader className="pb-3 text-left">
                    <SheetTitle className="font-headline text-2xl font-bold italic">Studio Reel</SheetTitle>
                  </SheetHeader>
                  <div className="noesis-rail-tabs mb-3" role="group" aria-label="Studio views">
                    <button type="button" aria-pressed={mobileRailTab === 'reel'} onClick={() => setMobileRailTab('reel')}>Studio Reel</button>
                    <button type="button" aria-pressed={mobileRailTab === 'linked'} onClick={() => setMobileRailTab('linked')}>Links</button>
                  </div>
                  {mobileRailTab === 'linked' ? <WorkLinks sources={activeSources} positions={activePositions} inquiries={activeInquiries} conceptCount={workConcepts.length} conceptPicker={conceptPicker} /> : <WorkRailContent
                    sources={activeSources}
                    positions={activePositions}
                    inquiries={activeInquiries}
                    concepts={workConcepts}
                    annotations={unusedAnnotations}
                    coherenceSignals={coherenceSignals}
                  />}
                  <AiAssistedHistory entries={active.aiReviewHistory || []} onChange={async (entries) => {
                    if (!await saveActive({ aiReviewHistory: entries })) throw new Error('Could not save this review history.');
                  }} />
                </SheetContent>
              </Sheet>
              {showPaperControls && (
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <PageViewControls
                    viewMode={viewMode}
                    onViewModeChange={(next) => { setViewMode(next); updateDocumentSettings({ viewMode: next }); }}
                    settings={{ pageSize, paperColor, paperPattern }}
                    onChange={(patch) => {
                      if (patch.pageSize) setPageSize(patch.pageSize);
                      if (patch.paperColor) setPaperColor(patch.paperColor);
                      if (patch.paperPattern) setPaperPattern(patch.paperPattern);
                      updateDocumentSettings(patch);
                    }}
                    multiplePages={pageOptions.length > 1}
                  />
                  <div className="flex min-w-0 items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="min-h-10 min-w-0 flex-1 justify-start sm:w-auto sm:max-w-[280px]" aria-label={`Pages. Page ${currentPageIndex + 1} of ${pageOptions.length}: ${currentPageLabel}`}>
                          <ListTree className="size-4 shrink-0 text-accent" />
                          <span className="truncate">{currentPageLabel}</span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{currentPageIndex + 1}/{pageOptions.length}</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-72">
                        <DropdownMenuLabel className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">Document pages</DropdownMenuLabel>
                        {pageOptions.map((page, index) => (
                          <DropdownMenuItem key={page.id} onSelect={() => jumpToDocumentPage(page.id)} aria-current={resolvedCurrentPageId === page.id ? 'page' : undefined} className={cn('min-h-10 cursor-pointer', resolvedCurrentPageId === page.id && 'text-accent')}>
                            <span className="w-5 text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                            <span className="min-w-0 flex-1 truncate">{page.label}</span>
                          </DropdownMenuItem>
                        ))}
                        {!!activeToolSections.length && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">Tool windows</DropdownMenuLabel>
                            {activeToolSections.map((section) => (
                              <DropdownMenuItem key={section.id} onSelect={() => jumpToDocumentTool(section)} className={cn('cursor-pointer', focusedToolId === section.id && 'text-accent')}>
                                <ListTree className="mr-2 size-4" />
                                <span className="min-w-0 flex-1 truncate">{workToolLabel(section.tool)}</span>
                                <span className="ml-2 max-w-24 truncate text-xs text-muted-foreground">{pageOptions.find(page => page.id === (section.pageId || 'main'))?.label || 'Main page'}</span>
                              </DropdownMenuItem>
                            ))}
                          </>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={addDocumentPage} className="cursor-pointer font-medium">
                          <FilePlus2 className="mr-2 size-4 text-accent" /> Add page
                        </DropdownMenuItem>
                        {resolvedCurrentPageId !== 'main' && <DropdownMenuItem className="text-destructive focus:text-destructive"
                          onSelect={() => setPageToRemove(resolvedCurrentPageId)}>
                          <Trash2 className="mr-2 size-4" /> Delete {currentPageLabel}
                        </DropdownMenuItem>}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <PageSettingsControl
                      pageLabel={currentPageLabel}
                      settings={currentPageAppearance}
                      onChange={(patch) => updatePageSettings(resolvedCurrentPageId, patch)}
                      overridden={Boolean(active.pageSettings?.[resolvedCurrentPageId])}
                      onReset={() => resetPageSettings(resolvedCurrentPageId)}
                    />
                  </div>
                </div>
              )}
            </div>

            {active.bodyProvenance && <div className="flex">
                <AiProvenanceBadge provenance={active.bodyProvenance} target={contextDeskWorkTarget(active.id)} title="Work document" />
            </div>}
            <div className={cn('flex flex-col gap-2', writingFocus && 'hidden')}>
              {showExternalDocControls && active.externalDoc && (
                <div className="noesis-recommendation flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="noesis-eyebrow noesis-eyebrow--sm text-accent font-bold">External Writing Source</div>
                    <p className="font-body text-sm italic text-foreground/80">
                      {providerLabels[active.externalDoc.provider]} - {active.externalDoc.title || active.title}
                    </p>
                    <p className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground mt-1">
                      {active.externalDoc.lastSyncedAt ? `Last synced ${new Date(active.externalDoc.lastSyncedAt).toLocaleString()}` : 'Not synced yet'}
                      {active.externalDoc.syncError ? ` - ${active.externalDoc.syncError}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => syncExternalDoc(active)} disabled={syncingId === active.id} className="rounded-full bg-card">
                      <RefreshCw className={cn('mr-2 size-4', syncingId === active.id && 'animate-spin')} /> Sync Now
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <a href={active.externalDoc.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 size-4" /> Open</a>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={detachExternalDoc} className="text-destructive hover:text-destructive">
                      <Unlink className="mr-2 size-4" /> Detach
                    </Button>
                  </div>
                </div>
              )}

            </div>
          </div>
        </header>

        <div className={cn(
          "grid min-h-0 flex-1 grid-cols-1 overflow-hidden",
          !writingFocus && (railCollapsed ? "xl:grid-cols-[minmax(0,1fr)_56px]" : "xl:grid-cols-[minmax(0,1fr)_340px]")
        )}>
          <div className="relative flex min-h-0 min-w-0 flex-col overflow-hidden">
            {isDocumentSurface ? (
              <>
                {!writingFocus && <div className="noesis-ribbon-row" data-collapsed={ribbonCollapsed || undefined}>
                <div className="min-w-0 flex-1">
                {!ribbonCollapsed && (editorRibbon === 'drawing' ? (
                  <DrawingOverlayToolbar
                    tool={writingTool}
                    color={writingStrokeColor}
                    gradientColor={writingGradientColor}
                    size={writingStrokeSize}
                    opacity={writingStrokeOpacity}
                    onToolChange={setWritingTool}
                    onColorChange={setWritingStrokeColor}
                    onGradientColorChange={setWritingGradientColor}
                    onSizeChange={setWritingStrokeSize}
                    onOpacityChange={setWritingStrokeOpacity}
                    onClear={clearCurrentPageDrawing}
                    onUndo={undoDrawingStroke}
                    onRedo={redoDrawingStroke}
                    canUndo={currentPageStrokes.length > 0}
                    canRedo={(drawingRedoByPage[currentPageId] || []).length > 0}
                    onReturnToWriting={() => {
                      setEditorRibbon('writing');
                      updateActive({ activeRibbon: 'writing' });
                    }}
                  />
                ) : <FormattingToolbar saveStatus={saveStatus} notebookRuling={currentPageAppearance.paperPattern === 'notebook'} onOpenDrawing={() => {
                  setEditorRibbon('drawing');
                  updateActive({ activeRibbon: 'drawing' });
                }} onInsertTool={addDocumentTool} onUploadImage={uploadInlineImage}
                  onPhotoToText={() => setPhotoTextTarget({ workId: active.id, pageId: resolvedCurrentPageId, label: currentPageLabel })} />)}
                </div>
                <button
                    type="button"
                    className="noesis-ribbon-fold__toggle"
                    aria-expanded={!ribbonCollapsed}
                    aria-label={ribbonCollapsed ? 'Show the ribbon' : 'Hide the ribbon'}
                    title={ribbonCollapsed ? 'Show the ribbon' : 'Hide the ribbon'}
                    onClick={() => {
                      const next = !ribbonCollapsed;
                      setRibbonCollapsed(next);
                      writeBrowserPreference('noesis:works-ribbon-collapsed', next ? '1' : '0');
                    }}
                  >
                    {ribbonCollapsed ? <><ChevronDown className="size-3.5" aria-hidden="true" /><span>Ribbon</span></> : <ChevronUp className="size-3.5" aria-hidden="true" />}
                  </button>
                </div>}
                {pageTools.length > 0 && !writingFocus && (
                  <div className="noesis-tool-strip hidden md:flex" role="toolbar" aria-label="Tools on this page">
                    <span className="noesis-tool-strip__label">On this page</span>
                    {pageTools.map((section) => (
                      <button
                        key={section.id}
                        type="button"
                        className="noesis-tool-strip__chip"
                        aria-pressed={focusedToolId === section.id}
                        onClick={() => {
                          updateToolSectionWindow(section.id, { minimized: false });
                          setFocusedToolId(section.id);
                        }}
                      >
                        {workToolLabel(section.tool)}
                      </button>
                    ))}
                  </div>
                )}
                {pageTools.length > 0 && (
                  <div className="shrink-0 border-b border-border/40 px-2 md:hidden">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" className="min-h-11">
                          <ListTree className="size-4" /> Page tools ({pageTools.length})
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {pageTools.map((section) => (
                          <DropdownMenuItem key={section.id} onSelect={() => {
                            updateToolSectionWindow(section.id, { minimized: false });
                            setFocusedToolId(section.id);
                          }}>{workToolLabel(section.tool)}</DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
                <DocumentCanvas
                  content={activeContent}
                  onContentChange={handleUpdateContent}
                  viewMode={viewMode}
                  pageSize={mainPageSize}
                  paperColor={mainPaperColor}
                  paperPattern={mainPaperPattern}
                  writingStyle="blank_paper"
                  title={active.title}
                  overlayData={activeOverlayUrl}
                  overlayStrokes={active.writingOverlayStrokes || []}
                  backgroundArtwork={activeCategory === 'drawing' ? activeCanvasUrl : ''}
                  onOverlayChange={(overlayData) => updateActive({ writingOverlayData: overlayData })}
                  onOverlayStrokesChange={(writingOverlayStrokes) => setPageStrokes('main', writingOverlayStrokes)}
                  overlayTool={writingTool}
                  overlayColor={writingStrokeColor}
                  overlayGradientColor={writingGradientColor}
                  overlayBrushSize={writingStrokeSize}
                  overlayOpacity={writingStrokeOpacity}
                  overlayEnabled={editorRibbon === 'drawing'}
                  inlineTools={inlineToolsForPage('main', mainPageAppearance)}
                  pageCount={pageOptions.length}
                  onCurrentPageChange={setCurrentPageId}
                  subpages={activeDocumentPages.length ? activeDocumentPages.map((page, index) => {
                    const appearance = resolveDocumentPageSettings(
                      { pageSize, paperColor, paperPattern },
                      active.pageSettings,
                      page.id,
                    );
                    return (
                      <section key={page.id} id={`work-page-${page.id}`} data-work-page-id={page.id} className={cn('mx-auto w-full scroll-mt-6', appearance.pageSize === 'a4' ? 'max-w-[827px]' : 'max-w-[850px]')}>
                        <div className="mb-2 flex items-center gap-2 border-b border-border/60">
                          <span className="shrink-0 px-1 text-xs tabular-nums text-muted-foreground">{index + 2}</span>
                          <Input
                            value={page.title}
                            onChange={(event) => updateDocumentPage(page.id, { title: event.target.value })}
                            aria-label={`Title for page ${index + 2}`}
                            placeholder={`Page ${index + 2}`}
                            className="h-10 min-w-0 flex-1 border-0 bg-transparent px-1 text-sm font-medium shadow-none focus-visible:ring-1"
                          />
                        </div>
                        <DocsPage
                          pageNumber={index + 2}
                          pageSize={appearance.pageSize}
                          paperColor={appearance.paperColor}
                          paperPattern={appearance.paperPattern}
                          writingStyle="blank_paper"
                          isEditable
                          content={page.content}
                          onContentChange={(content) => updateDocumentPage(page.id, { content })}
                          showBoundary
                          overlayData={page.overlayData || ''}
                          overlayStrokes={page.overlayStrokes || []}
                          onOverlayChange={() => undefined}
                          onOverlayStrokesChange={(overlayStrokes) => setPageStrokes(page.id, overlayStrokes)}
                          overlayTool={writingTool}
                          overlayColor={writingStrokeColor}
                          overlayGradientColor={writingGradientColor}
                          overlayBrushSize={writingStrokeSize}
                          overlayOpacity={writingStrokeOpacity}
                          overlayEnabled={editorRibbon === 'drawing'}
                          inlineTools={inlineToolsForPage(page.id, appearance)}
                        />
                      </section>
                    );
                  }) : undefined}
                />
              </>
            ) : active.type === 'recording' ? (
              <RecordingStudio uid={uid} localDemo={isReviewWorkspace} draft={active} updateActive={updateActive} onSave={saveActive} />
            ) : active.type === 'voice_note' ? (
              <RecordingStudio uid={uid} localDemo={isReviewWorkspace} draft={active} updateActive={updateActive} onSave={saveActive} audioOnly />
            ) : (
              <QuickNoteStudio draft={active} updateActive={updateActive} />
            )}
          </div>
          {/* Collapsed, the rail stays as a slim strip so it can always be reopened. */}
          {!writingFocus && <WorkIntellectualRail
            active={active}
            sources={activeSources}
            positions={activePositions}
            inquiries={activeInquiries}
            concepts={workConcepts}
            conceptPicker={conceptPicker}
            annotations={unusedAnnotations}
            coherenceSignals={coherenceSignals}
            collapsed={railCollapsed}
            onCollapsedChange={setRailPreference}
            onMarksChange={(marks) => updateActive({ marks })}
          />}
        </div>

        {showExternalDocControls && (
          <ExternalDocDialog
            open={isDocOpen}
            onOpenChange={setIsDocOpen}
            docDraft={docDraft}
            setDocDraft={setDocDraft}
            onConnect={connectExternalDoc}
          />
        )}
        <Dialog open={isVersionHistoryOpen} onOpenChange={setIsVersionHistoryOpen}>
          <DialogContent className="max-h-[80vh] max-w-2xl overflow-y-auto rounded-2xl border-border bg-card">
            <DialogHeader>
              <DialogTitle className="font-headline text-3xl italic">Version history</DialogTitle>
              <p className="text-sm text-muted-foreground">Explicit saves preserve up to the latest 50 document versions.</p>
            </DialogHeader>
            {active.bodyProvenance && <AiCreationHistory provenance={active.bodyProvenance}
              target={contextDeskWorkTarget(active.id)} description="You saved a Noesis AI context review as this Work." />}
            <div className="space-y-2 pt-2">
              {(active.versionHistory || []).length ? [...(active.versionHistory || [])].reverse().map((revision) => (
                <div key={revision.id} className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-background p-4">
                  <div className="min-w-0">
                    <p className="truncate font-headline text-lg font-bold italic">{revision.title || 'Untitled version'}</p>
                    <p className="mt-1 noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">
                      {new Date(revision.createdAt).toLocaleString()} · {revision.body.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length} words
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => {
                      updateActive({
                        title: revision.title,
                        body: revision.body,
                        draftContent: revision.draftContent,
                        finalContent: revision.finalContent,
                        activeMode: revision.activeMode,
                        templateData: revision.templateData,
                        documentPages: revision.documentPages,
                      });
                      setIsVersionHistoryOpen(false);
                      toast({ title: 'Version restored', description: 'Review the restored content, then save to keep it.' });
                    }}
                  >
                    Restore
                  </Button>
                </div>
              )) : (
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                  Save an edited work to create its first restorable version.
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
        {photoTextTarget?.workId === active.id && <WorkPhotoTextDialog pageLabel={photoTextTarget.label}
          onClose={() => setPhotoTextTarget(null)}
          onInsert={text => {
            const current = latestDraftRef.current;
            if (!current || current.id !== photoTextTarget.workId) return false;
            const fragment = '<p>' + escapeTextAsHtml(text) + '</p>';
            if (photoTextTarget.pageId === 'main') {
              handleUpdateContent((current.body || current.draftContent || current.finalContent || '') + fragment);
              return true;
            }
            const page = current.documentPages?.find(item => item.id === photoTextTarget.pageId);
            if (!page) return false;
            updateDocumentPage(page.id, { content: (page.content || '') + fragment });
            return true;
          }} />}
        <ConfirmActionDialog open={Boolean(pageToRemove)} onOpenChange={open => { if (!open) setPageToRemove(null); }}
          title="Remove this page?" description="The page's writing and ink will be removed. Its thinking tools will move to the main page."
          confirmLabel="Remove page" destructive onConfirm={() => { if (pageToRemove) removeDocumentPage(pageToRemove); setPageToRemove(null); }} />
        <ConfirmActionDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title="Delete work?"
          description={`This removes "${deleteTarget?.title || 'this work'}" from Works. Linked sources, inquiries, positions, practices, and Evolution history will remain.`}
          confirmLabel="Delete Work"
          destructive
          onConfirm={async () => {
            if (!deleteTarget) return;
            const target = deleteTarget;
            if (activeId === target.id) {
              autosavePausedRef.current = true;
              latestDraftRef.current = null;
              unsavedDraftRef.current = null;
              setDraftBuffer(null);
              setDirty(false);
              setSaveStatus('saved');
              closeDraft();
            }
            await onDeleteDraft(target.id);
            setDeleteTarget(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="noesis-page">
      <PageHeader
        title="Works"
        description="Create writing, notes, drawings, and recordings that express the ideas gathered across Noesis."
        meta={
          <span className="noesis-eyebrow text-muted-foreground/60">
            {workStats.total} works · {workStats.writing} writings · {workStats.notes} note{workStats.notes === 1 ? '' : 's'} · {workStats.awaitingRevision} need revision
          </span>
        }
        actions={
          <Button onClick={() => setIsWorkTypeOpen(true)} size="sm" className="h-9 px-6 noesis-figure tracking-widest rounded-full uppercase font-bold shadow-sm shadow-accent/20">
            <Plus className="mr-2 size-4" /> Add Work
          </Button>
        }
      />

      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search works..."
        resultCount={visibleDrafts.length}
        resultLabel="works"
        sortControl={<SortPill label="Sort works" value={sortOrder} onChange={setSortOrder} options={COLLECTION_SORT_OPTIONS} />}
        activeFilterLabels={activeWorkFilterLabels}
        onClear={clearWorkFilters}
        clearDisabled={!workFiltersActive}
        className="mb-3"
      >
        <Select value={workTab} onValueChange={(value) => { setWorkTab(value as WorkTab); setFilter('all'); }}>
          <SelectTrigger className="w-48 h-10 noesis-eyebrow rounded-full bg-card shadow-sm border-border/60">
            <SelectValue placeholder="Work Category" />
          </SelectTrigger>
          <SelectContent>
            {workTabs.map((tab) => (
              <SelectItem key={tab} value={tab} className="noesis-eyebrow">
                {tab === 'all' ? 'All Categories' : WORK_CATEGORY_LABELS[tab]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filter} onValueChange={(value) => setFilter(value as WorkFilter)}>
          <SelectTrigger className="w-48 h-10 noesis-eyebrow rounded-full bg-card shadow-sm border-border/60">
            <SelectValue placeholder="Work View" />
          </SelectTrigger>
          <SelectContent>
            {workViewFilters.map((item) => (
              <SelectItem key={item.id} value={item.id} className="noesis-eyebrow">{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterToolbar>

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0">
        {workTab === 'notes' && ([
          { label: 'All notes', value: 'all' as WorkFilter },
          { label: 'Written', value: 'text_note' as WorkFilter },
          { label: 'Voice', value: 'voice_note' as WorkFilter },
          { label: 'Talk-to-text', value: 'talk_to_text' as WorkFilter },
          { label: 'Drawing', value: 'drawing_note' as WorkFilter },
        ].map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(filter === item.value ? 'all' : item.value)}
            className={cn(
              "rounded-full border px-3 py-1.5 noesis-eyebrow noesis-eyebrow--sm transition-colors",
              filter === item.value ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-muted-foreground hover:border-accent/40 hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        )))}
        {[
          { label: 'Needs revision', value: workStats.awaitingRevision, filter: 'awaiting_revision' as WorkFilter },
          { label: 'External docs', value: workStats.linkedDocs, filter: 'external_docs' as WorkFilter },
        ].filter((item) => item.value > 0).map((item) => (
          <button
            key={item.filter}
            type="button"
            onClick={() => setFilter(filter === item.filter ? 'all' : item.filter)}
            className={cn(
              "rounded-full border px-3 py-1.5 noesis-eyebrow noesis-eyebrow--sm transition-colors",
              filter === item.filter ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-muted-foreground hover:border-accent/40 hover:text-foreground"
            )}
          >
            {item.label} {item.value}
          </button>
        ))}
      </div>

      {visibleDrafts.length > 0 && (
        <div className="mb-5 rounded-xl border border-border/50 bg-card/80 p-3 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground">Continue</div>
            <span className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground/50">Recently edited</span>
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            {visibleDrafts.slice(0, 4).map((draft) => {
              const presentation = workTypePresentation(draft);
              const ActionIcon = presentation.Icon;
              return (
                <button
                  key={draft.id}
                  type="button"
                  onClick={() => openDraft(draft.id)}
                  className="flex min-w-0 items-center gap-3 rounded-xl border border-border/50 bg-background p-3 text-left transition-colors hover:border-accent/40 hover:bg-accent/5"
                >
                  <WorkTypeMark draft={draft} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-headline text-base font-bold italic text-foreground">{draft.title || 'Untitled Draft'}</span>
                    <span className="mt-1 block truncate noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">{presentation.action} - {formatEdited(draft.dateUpdated)}</span>
                  </span>
                  <ActionIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className={COLLECTION_GRID}>
        {visibleDrafts.map((draft) => (
          (() => {
            const hasActiveInquiry = (draft.questionIds || []).some((questionId) => {
              const question = questions.find((item) => item.id === questionId);
              return question && !['resolved', 'answered', 'archived', 'suspended', 'converted', 'no_longer_meaningful'].includes(question.status);
            });
            const needsRevision = needsRevisionForWork(draft);
            const presentation = workTypePresentation(draft);
            const ActionIcon = presentation.Icon;
            const textPreview = plainTextFromDraft(draft);
            const wordCount = wordCountForDraft(draft);
            const linkCount = (draft.conceptTags || []).length + (draft.sourceIds || []).length + (draft.questionIds || []).length + (draft.beliefIds || []).length;
            const isPlayable = ['recording', 'voice_note'].includes(draft.type);
            const isPlaying = playingWorkId === draft.id;
            const thumbnail = draft.thumbnailUrl || (draft.type === 'drawing' || draft.type === 'drawing_note' ? draft.canvasData : undefined);
            const metadata =
              draft.type === 'recording'
                ? `${formatDuration(draft.durationSeconds)} - ${draft.fileUrl ? 'Saved recording' : 'No saved video'} - ${formatEdited(draft.dateUpdated)}`
                : draft.type === 'voice_note'
                  ? `${formatDuration(draft.durationSeconds)} - ${draft.fileUrl ? 'Saved audio' : 'No saved audio'} - ${linkCount} links`
                  : draft.type === 'drawing' || draft.type === 'drawing_note'
                    ? `${draft.canvasData ? 'Canvas saved' : 'Blank canvas'} - ${linkCount} links - ${formatEdited(draft.dateUpdated)}`
                    : `${wordCount} words - ${Math.max(1, Math.ceil(wordCount / 225))} min read - ${formatEdited(draft.dateUpdated)}`;
            return (
          <Card
            key={draft.id}
            className="group cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all border border-accent/20 bg-card p-4 rounded-xl shadow-md relative overflow-hidden md:p-5"
            onClick={() => openDraft(draft.id)}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <WorkTypeMark draft={draft} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground/70 font-bold">
                      {presentation.label}
                    </span>
                    <Badge variant="outline" className="rounded-full border border-accent/20 bg-accent/5 noesis-eyebrow noesis-eyebrow--sm text-accent">
                      {draft.status}
                    </Badge>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {draft.externalDoc && <Cloud className="size-3.5 text-accent" aria-label="External document linked" />}
                {hasActiveInquiry && (
                  <Badge variant="secondary" className="noesis-eyebrow noesis-eyebrow--sm bg-accent/10 text-accent border-transparent rounded-full font-bold px-2 py-0.5">
                    Inquiry
                  </Badge>
                )}
                {needsRevision && (
                  <Badge variant="secondary" className="noesis-eyebrow noesis-eyebrow--sm bg-muted text-muted-foreground border-transparent rounded-full font-bold px-2 py-0.5">
                    Revise
                  </Badge>
                )}
              </div>
            </div>

            <h3 className="font-headline text-2xl font-bold italic leading-tight group-hover:text-accent transition-colors text-foreground mb-4">
              {draft.title || 'Untitled Draft'}
            </h3>

            <div className="mb-4 min-h-[150px] overflow-hidden rounded-xl border border-border/40 bg-muted/10">
              {isPlayable && isPlaying && draft.fileUrl ? (
                draft.type === 'recording' ? (
                  <video
                    src={draft.fileUrl}
                    controls
                    autoPlay
                    className="h-[150px] w-full bg-foreground object-contain"
                    onClick={(event) => event.stopPropagation()}
                    onPause={() => setPlayingWorkId((current) => current === draft.id ? null : current)}
                    onEnded={() => setPlayingWorkId(null)}
                  />
                ) : (
                  <div className="flex h-[150px] flex-col justify-center gap-3 p-4">
                    <audio
                      src={draft.fileUrl}
                      controls
                      autoPlay
                      className="w-full"
                      onClick={(event) => event.stopPropagation()}
                      onPause={() => setPlayingWorkId((current) => current === draft.id ? null : current)}
                      onEnded={() => setPlayingWorkId(null)}
                    />
                    <p className="line-clamp-2 text-sm italic text-muted-foreground">{textPreview || 'Voice note transcript or follow-up notes will appear here.'}</p>
                  </div>
                )
              ) : thumbnail ? (
                <div className="relative h-[150px]">
                  <img src={thumbnail} alt={`${presentation.label} preview for ${draft.title || 'untitled work'}`} className="h-full w-full object-contain bg-background" />
                  {isPlayable && (
                    <div className="absolute inset-0 flex items-center justify-center bg-foreground/10">
                      <CirclePlay className="size-12 rounded-full bg-background/90 p-2 text-accent shadow-lg" />
                    </div>
                  )}
                </div>
              ) : isPlayable ? (
                <div className="flex h-[150px] flex-col items-center justify-center gap-3 p-4 text-center">
                  <CirclePlay className="size-12 text-accent/70" />
                  <p className="max-w-[18rem] text-sm italic text-muted-foreground">{draft.fileUrl ? 'Saved recording ready to play.' : 'Recording metadata exists, but no saved media file is attached yet.'}</p>
                </div>
              ) : draft.type === 'drawing' || draft.type === 'drawing_note' ? (
                <div className="flex h-[150px] flex-col items-center justify-center gap-3 p-4 text-center">
                  <PenTool className="size-10 text-accent/70" />
                  <p className="text-sm italic text-muted-foreground">{draft.canvasData ? 'Drawing preview saved.' : 'Blank drawing canvas.'}</p>
                </div>
              ) : (
                <div className="flex h-[150px] flex-col justify-between p-4">
                  <FileText className="size-6 text-accent/60" />
                  <p className="line-clamp-4 whitespace-pre-line text-sm leading-6 text-muted-foreground">
                    {textPreview || 'No written content yet.'}
                  </p>
                </div>
              )}
            </div>

            <div className="mb-4 flex flex-wrap gap-1.5">
              {(draft.workCategory || workCategoryForDraft(draft.type)) === 'writing' && (
                <Badge tone="work" className="noesis-eyebrow noesis-eyebrow--sm font-bold">
                  {WRITING_STYLE_LABELS[draft.writingStyle || writingDefaults.writingStyle]}
                </Badge>
              )}
              {(draft.conceptTags || []).slice(0, 3).map((tag) => (
                <Badge key={tag} tone="concept" className="noesis-eyebrow noesis-eyebrow--sm font-bold">
                  {tag}
                </Badge>
              ))}
              {linkCount > 0 && (
                <Badge variant="secondary" className="noesis-eyebrow noesis-eyebrow--sm bg-muted/20 border-transparent text-muted-foreground/60 rounded-full font-bold">
                  {linkCount} links
                </Badge>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border/20 pt-4">
              <div className="min-w-0">
                <div className="truncate noesis-eyebrow noesis-eyebrow--sm text-muted-foreground/50 font-bold">
                  {metadata}
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge variant="outline" className="rounded-full bg-card noesis-eyebrow noesis-eyebrow--sm">{workStatusLabel(draft)}</Badge>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant={isPlaying ? 'default' : 'outline'}
                className="shrink-0"
                aria-label={isPlaying ? `Pause ${presentation.ariaLabel}` : presentation.action}
                onClick={(event) => {
                  event.stopPropagation();
                  if (isPlayable) {
                    if (!draft.fileUrl) {
                      openDraft(draft.id);
                      return;
                    }
                    setPlayingWorkId((current) => current === draft.id ? null : draft.id);
                    return;
                  }
                  openDraft(draft.id);
                }}
              >
                {isPlayable ? (isPlaying ? <CirclePause className="mr-1.5 size-4" /> : <CirclePlay className="mr-1.5 size-4" />) : <ActionIcon className="mr-1.5 size-4" />}
                {isPlayable ? (isPlaying ? 'Pause' : 'Play') : presentation.action}
              </Button>
            </div>
          </Card>
            );
          })()
        ))}

        <Card
          className="aspect-video rounded-xl border-2 border-dashed border-border/50 bg-card/70 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-card transition-all group shadow-sm hover:shadow-xl hover:-translate-y-1"
          onClick={() => setIsWorkTypeOpen(true)}
        >
          <div className="size-12 rounded-full bg-card flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-md border border-border/30">
            <Plus className="size-6 text-muted-foreground" />
          </div>
          <div className="readex-kicker text-muted-foreground font-bold text-label">CREATE WORK</div>
        </Card>

        {visibleDrafts.length === 0 && (
          <div className="col-span-full">
            <PageEmptyState
              icon={PencilLine}
              title="No works found"
              description="Clear filters or create a writing, note, drawing, or recording to express what your system is producing."
              belongsHere="Essays, notes, recordings, drawings, external documents, and other artifacts where your philosophy becomes expression."
              whyItMatters="Works reveal ambiguity and force ideas to become shareable, revisable artifacts."
              firstAction="Create the smallest useful artifact: a note, draft, sketch, or recording. Let structure arrive after the idea starts moving."
              filterCause={workFiltersActive ? 'Current filters may be hiding existing works.' : undefined}
              action={
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {workFiltersActive && <Button variant="outline" onClick={clearWorkFilters}>Clear filters</Button>}
                  <Button onClick={() => setIsWorkTypeOpen(true)} className="rounded-full"><Plus className="mr-1.5 size-4" /> Add work</Button>
                </div>
              }
            />
          </div>
        )}
      </div>

      <Dialog open={isWorkTypeOpen} onOpenChange={setIsWorkTypeOpen}>
        <DialogContent className="max-w-2xl border-none bg-card shadow-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-headline text-3xl italic">Add Work</DialogTitle>
            <p className="text-sm italic text-muted-foreground">Choose the form first. You can link sources, positions, and structure later if the work asks for it.</p>
          </DialogHeader>
          <div className="grid gap-4 pt-4 sm:grid-cols-2">
            {[
              { title: 'Writing', description: 'Open a long-form writing document.', icon: PencilLine, onClick: () => spawnDraft('essay', 'Untitled Writing') },
              { title: 'Note', description: 'Choose a quick written, voice, or drawing note.', icon: NotebookPen, onClick: () => { setIsWorkTypeOpen(false); setIsNoteTypeOpen(true); } },
              { title: 'Recording', description: 'Open the video recording studio with camera and microphone.', icon: Camera, onClick: () => spawnDraft('recording') },
              { title: 'Drawing', description: 'Open a full visual thinking canvas.', icon: PenTool, onClick: () => spawnDraft('drawing') },
            ].map((option) => (
              <button
                key={option.title}
                onClick={option.onClick}
                className="rounded-full border border-border/60 bg-card px-5 py-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-full border border-accent/20 bg-accent/5 text-accent">
                    <option.icon className="size-5" />
                  </div>
                  <div>
                    <div className="font-headline text-2xl font-bold italic text-foreground">{option.title}</div>
                    <p className="mt-1 text-sm italic leading-5 text-muted-foreground">{option.description}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isNoteTypeOpen} onOpenChange={setIsNoteTypeOpen}>
        <DialogContent className="max-w-xl border-none bg-card shadow-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-headline text-3xl italic">Choose Note Type</DialogTitle>
            <p className="text-sm italic text-muted-foreground">Notes can start as voice, drawing, or text and stay lightweight.</p>
          </DialogHeader>
          <div className="grid gap-3 pt-4">
            {[
              { title: 'Voice Note', description: 'Capture a spoken thought.', type: 'voice_note' as DraftType },
              { title: 'Talk-to-Text', description: 'Dictate a note and refine the transcript.', type: 'talk_to_text' as DraftType },
              { title: 'Drawing Note', description: 'Sketch an idea or diagram.', type: 'drawing_note' as DraftType },
              { title: 'Text Note', description: 'Write a quick definition, fragment, or observation.', type: 'text_note' as DraftType },
            ].map((option) => (
              <button
                key={option.title}
                onClick={() => spawnDraft(option.type, `Untitled ${option.title}`)}
                className="rounded-xl border border-border/60 bg-card p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md"
              >
                <div className="font-headline text-xl font-bold italic text-foreground">{option.title}</div>
                <p className="mt-1 text-sm italic leading-5 text-muted-foreground">{option.description}</p>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function QuickNoteStudio({
  draft,
  updateActive,
}: {
  draft: Draft;
  updateActive: (patch: Partial<Draft>) => void;
}) {
  const recognitionRef = useRef<InstanceType<BrowserSpeechRecognitionCtor> | null>(null);
  const [dictationState, setDictationState] = useState<'idle' | 'listening' | 'unsupported' | 'error'>('idle');
  const [dictationError, setDictationError] = useState('');
  const isTalkToText = draft.type === 'talk_to_text';

  const startDictation = () => {
    const speechWindow = window as Window & {
      SpeechRecognition?: BrowserSpeechRecognitionCtor;
      webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
    };
    const RecognitionCtor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setDictationState('unsupported');
      setDictationError('Speech-to-text is not supported in this browser.');
      return;
    }
    const recognition = new RecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();
      updateActive({
        body: transcript,
        draftContent: transcript,
      });
    };
    recognition.onerror = (event) => {
      setDictationState('error');
      setDictationError(event.error || 'Dictation could not continue.');
    };
    recognition.onend = () => setDictationState((current) => (current === 'error' ? current : 'idle'));
    recognitionRef.current = recognition;
    setDictationError('');
    setDictationState('listening');
    recognition.start();
  };

  const stopDictation = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setDictationState('idle');
  };

  useEffect(() => () => recognitionRef.current?.stop(), []);

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-6 overflow-y-auto p-8">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-full border border-accent/20 bg-accent/5 text-accent">
            {draft.type === 'talk_to_text' ? <Mic className="size-5" /> : <Type className="size-5" />}
          </div>
          <div>
            <h2 className="font-headline text-2xl font-bold italic">
              {draft.type === 'talk_to_text' ? 'Talk-to-Text Note' : 'Quick Written Note'}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {draft.type === 'talk_to_text'
                ? 'Dictate a thought, then clean it up without leaving Works.'
                : 'Fast capture for fragments, definitions, observations, and quick reflections.'}
            </p>
          </div>
        </div>
      </div>

      <Card className="rounded-2xl border-border bg-card p-6 shadow-sm">
        {isTalkToText && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 noesis-recommendation">
            <div>
              <p className="noesis-eyebrow font-bold text-accent">Dictation</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {dictationState === 'listening'
                  ? 'Listening now. Your transcript will update in the note body.'
                  : dictationState === 'unsupported'
                    ? 'Browser speech recognition is unavailable here.'
                    : 'Start dictation to capture a spoken draft, then refine it as text.'}
              </p>
              {dictationError && <p className="mt-1 text-sm text-destructive">{dictationError}</p>}
            </div>
            <div className="flex gap-2">
              <Button onClick={startDictation} disabled={dictationState === 'listening'}>
                <Mic className="mr-2 size-4" /> Start Dictation
              </Button>
              <Button onClick={stopDictation} disabled={dictationState !== 'listening'} variant="outline">
                Stop
              </Button>
            </div>
          </div>
        )}
        <div className="space-y-3">
          <Label className="readex-kicker text-label-sm font-bold uppercase">Note Body</Label>
          <textarea
            value={draft.body || ''}
            onChange={(event) => updateActive({ body: event.target.value, draftContent: event.target.value })}
            placeholder={isTalkToText ? 'Your dictated transcript will appear here. You can also type and revise it manually.' : 'Write the note you want to capture...'}
            className="min-h-[340px] w-full rounded-2xl border border-border bg-background px-4 py-4 text-base leading-7 text-foreground outline-none transition-colors focus:border-accent"
          />
        </div>
        <div className="mt-5 flex items-center justify-between gap-4">
          <p className="text-xs italic text-muted-foreground">
            Notes stay lightweight. You can still link concepts and reopen them later from Works.
          </p>
        </div>
      </Card>
    </div>
  );
}

function RecordingStudio({
  uid,
  draft,
  updateActive,
  onSave,
  audioOnly = false,
  localDemo = false,
}: {
  uid: string;
  draft: Draft;
  updateActive: (patch: Partial<Draft>) => void;
  onSave: (patch?: Partial<Draft>) => Promise<Draft | null>;
  audioOnly?: boolean;
  localDemo?: boolean;
}) {
  const { url: storedRecordingUrl, error: storedRecordingError } = usePrivateAssetUrl(
    draft.asset?.storagePath || draft.storagePath,
    draft.fileUrl || '',
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRequestVersion = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardOnStopRef = useRef(false);
  const stagedUrlRef = useRef('');
  const [state, setState] = useState<'idle' | 'requesting' | 'ready' | 'recording' | 'paused' | 'stopped' | 'saving' | 'saved' | 'error'>(
    draft.fileUrl || draft.asset?.storagePath || draft.storagePath ? 'saved' : 'idle',
  );
  const [error, setError] = useState('');
  const [duration, setDuration] = useState(draft.durationSeconds || 0);
  const durationRef = useRef(draft.durationSeconds || 0);
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [microphoneDevices, setMicrophoneDevices] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = useState('');
  const [microphoneId, setMicrophoneId] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const refreshDevices = useCallback(async () => {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cameras = devices.filter((device) => device.kind === 'videoinput');
    const microphones = devices.filter((device) => device.kind === 'audioinput');
    setCameraDevices(cameras);
    setMicrophoneDevices(microphones);
    setCameraId((current) => current || cameras[0]?.deviceId || '');
    setMicrophoneId((current) => current || microphones[0]?.deviceId || '');
  }, []);

  useEffect(() => {
    return () => {
      mediaRequestVersion.current += 1;
      if (recorderRef.current?.state !== 'inactive') {
        discardOnStopRef.current = true;
        recorderRef.current?.stop();
      }
      stopStream();
      if (stagedUrlRef.current) URL.revokeObjectURL(stagedUrlRef.current);
    };
  }, [stopStream]);

  useEffect(() => {
    mediaRequestVersion.current += 1;
    stopStream();
    if (stagedUrlRef.current) URL.revokeObjectURL(stagedUrlRef.current);
    stagedUrlRef.current = '';
    setPreviewUrl('');
    const savedDuration = draft.durationSeconds || 0;
    durationRef.current = savedDuration;
    setDuration(savedDuration);
    setError('');
    setState(draft.fileUrl || draft.asset?.storagePath || draft.storagePath ? 'saved' : 'idle');
  }, [draft.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;
    const handleDeviceChange = () => void refreshDevices().catch(() => {});
    mediaDevices.addEventListener('devicechange', handleDeviceChange);
    return () => mediaDevices.removeEventListener('devicechange', handleDeviceChange);
  }, [refreshDevices]);

  useEffect(() => {
    let timer: number | undefined;
    if (state === 'recording') {
      timer = window.setInterval(() => {
        durationRef.current += 1;
        setDuration(durationRef.current);
      }, 1000);
    }
    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [state]);

  const requestMedia = async (nextCameraId = cameraId, nextMicrophoneId = microphoneId) => {
    const version = ++mediaRequestVersion.current;
    setState('requesting');
    setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('This browser does not provide camera recording support.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: audioOnly ? false : nextCameraId ? { deviceId: { exact: nextCameraId } } : { facingMode: 'user' },
        audio: nextMicrophoneId ? { deviceId: { exact: nextMicrophoneId } } : true,
      });
      if (version !== mediaRequestVersion.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      stopStream();
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }
      void refreshDevices().catch(() => {});
      if (version === mediaRequestVersion.current) setState('ready');
    } catch (reason) {
      if (version !== mediaRequestVersion.current) return;
      setState('error');
      const name = reason instanceof DOMException ? reason.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError(audioOnly ? 'Microphone permission is blocked. Allow it in the browser or device settings, then try again.' : 'Camera or microphone permission is blocked. Allow it in the browser or device settings, then try again.');
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setError(audioOnly ? 'No usable microphone was found.' : 'The selected camera or microphone is unavailable. Choose another input.');
      } else {
        setError(reason instanceof Error ? reason.message : 'The selected recording inputs could not be started.');
      }
    }
  };

  const startRecording = () => {
    if (!streamRef.current) return;
    try {
      chunksRef.current = [];
      discardOnStopRef.current = false;
      const mimeType = audioOnly
        ? (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '')
        : (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') ? 'video/webm;codecs=vp9,opus' : 'video/webm');
      const recorder = mimeType ? new MediaRecorder(streamRef.current, { mimeType }) : new MediaRecorder(streamRef.current);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        if (discardOnStopRef.current) {
          chunksRef.current = [];
          return;
        }
        try {
          setState('saving');
          const contentType = recorder.mimeType.split(';')[0] || (audioOnly ? 'audio/webm' : 'video/webm');
          const blob = new Blob(chunksRef.current, { type: contentType });
          if (!blob.size) throw new Error('The recorder did not produce any media.');
          if (stagedUrlRef.current) URL.revokeObjectURL(stagedUrlRef.current);
          const stagedUrl = URL.createObjectURL(blob);
          stagedUrlRef.current = stagedUrl;
          setPreviewUrl(stagedUrl);
          validateAssetBlob(blob);
          const localUrl = localDemo ? await saveDemoRecording(blob) : '';
          const asset = localDemo ? undefined : await uploadPrivateAsset({
            uid,
            area: 'works',
            entityId: draft.id,
            blob,
            originalName: `${draft.title || (audioOnly ? 'voice-note' : 'recording')}.${audioOnly ? 'webm' : 'webm'}`,
            durationSeconds: durationRef.current,
          });
          const patch: Partial<Draft> = {
            asset,
            storagePath: asset?.storagePath || '',
            fileUrl: localUrl,
            durationSeconds: durationRef.current,
            recordingType: audioOnly ? 'audio' : 'video',
          };
          updateActive(patch);
          const saved = await onSave(patch);
          if (!saved) throw new Error('The media uploaded, but the Work record was not saved. Retry Save before leaving.');
          setState('saved');
        } catch (reason) {
          setState('error');
          setError(reason instanceof Error ? reason.message : 'The recording could not be saved.');
        } finally {
          stopStream();
        }
      };
      recorder.onerror = () => {
        setState('error');
        setError('The recorder stopped unexpectedly. Your existing saved recording was not replaced.');
        stopStream();
      };
      setDuration(0);
      durationRef.current = 0;
      recorder.start(1000);
      setState('recording');
    } catch (err) {
      setState('error');
      setError(audioOnly ? 'Your browser does not support audio recording.' : 'Your browser does not support video recording.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
  };

  const togglePause = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state === 'recording') {
      recorder.pause();
      setState('paused');
    } else if (recorder.state === 'paused') {
      recorder.resume();
      setState('recording');
    }
  };

  const rerecord = () => {
    stopStream();
    if (stagedUrlRef.current) URL.revokeObjectURL(stagedUrlRef.current);
    stagedUrlRef.current = '';
    setPreviewUrl('');
    durationRef.current = 0;
    setDuration(0);
    setState('idle');
    setError('');
  };

  const changeCamera = async (value: string) => {
    setCameraId(value);
    if (['ready', 'requesting'].includes(state)) await requestMedia(value, microphoneId);
  };

  const changeMicrophone = async (value: string) => {
    setMicrophoneId(value);
    if (['ready', 'requesting'].includes(state)) await requestMedia(cameraId, value);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-6 overflow-y-auto p-8">
      <Card className="rounded-2xl border-border bg-card p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-full border border-accent/20 bg-accent/5 text-accent">
              {audioOnly ? <Mic className="size-5" /> : <Video className="size-5" />}
            </div>
            <div>
              <h2 className="font-headline text-2xl font-bold italic">{audioOnly ? 'Quick Voice Note' : 'Recording Studio'}</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {audioOnly ? 'Capture an audio-only note without opening the full writing editor.' : 'Record video with camera and microphone, then save it back into Works.'}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="rounded-full noesis-eyebrow noesis-eyebrow--sm">
            {state}
          </Badge>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="rounded-2xl border-border bg-card p-5 shadow-sm">
          {!audioOnly ? (
            <div className="aspect-video overflow-hidden rounded-2xl border border-border bg-foreground">
              {(previewUrl || storedRecordingUrl) && (state === 'saved' || state === 'stopped') ? (
                <video ref={previewRef} src={previewUrl || storedRecordingUrl} controls playsInline className="h-full w-full object-contain" />
              ) : (
                <video ref={videoRef} muted playsInline autoPlay className="h-full w-full object-cover" />
              )}
            </div>
          ) : (
            <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-border bg-background">
              {(previewUrl || storedRecordingUrl) && (state === 'saved' || state === 'stopped') ? (
                <audio controls src={previewUrl || storedRecordingUrl} className="w-full max-w-md" />
              ) : (
                <div className="text-center">
                  <Mic className="mx-auto size-10 text-accent" />
                  <p className="mt-3 text-sm text-muted-foreground">Microphone preview is ready once permission is granted.</p>
                </div>
              )}
            </div>
          )}
          {(error || storedRecordingError) && (
            <p className="mt-4 text-sm text-destructive">
              {error || 'The private recording could not be loaded.'}
            </p>
          )}
        </Card>

        <Card className="rounded-2xl border-border bg-card p-5 shadow-sm">
          <div className="noesis-eyebrow font-bold text-muted-foreground">Recorder Status</div>
          <div className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
            <p>{audioOnly ? 'Use this for fast audio capture inside Notes.' : 'Use this for camera + microphone recordings inside Works.'}</p>
            <p>Duration: <span className="font-code text-foreground">{duration}s</span></p>
            <p>{state === 'idle' && 'Waiting for permission.'}</p>
            <p>{state === 'ready' && 'Camera and microphone are ready.'}</p>
            <p>{state === 'recording' && 'Recording is in progress.'}</p>
            <p>{state === 'paused' && 'Recording is paused. Resume when you are ready.'}</p>
            <p>{state === 'saving' && 'Preparing recorded media...'}</p>
            <p>{state === 'stopped' && 'Recording is staged. Use the top Save button to persist it.'}</p>
            <p>{state === 'saved' && 'Recording saved. You can reopen it later from Works.'}</p>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {!audioOnly && (
              <div className="space-y-2">
                <Label htmlFor={`camera-${draft.id}`} className="readex-kicker text-label-sm font-bold uppercase">Camera</Label>
                <Select value={cameraId} onValueChange={(value) => void changeCamera(value)} disabled={state === 'recording' || state === 'paused' || state === 'saving'}>
                  <SelectTrigger id={`camera-${draft.id}`} className="bg-background"><SelectValue placeholder="Default camera" /></SelectTrigger>
                  <SelectContent>
                    {cameraDevices.map((device, index) => <SelectItem key={device.deviceId} value={device.deviceId}>{device.label || `Camera ${index + 1}`}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor={`microphone-${draft.id}`} className="readex-kicker text-label-sm font-bold uppercase">Microphone</Label>
              <Select value={microphoneId} onValueChange={(value) => void changeMicrophone(value)} disabled={state === 'recording' || state === 'paused' || state === 'saving'}>
                <SelectTrigger id={`microphone-${draft.id}`} className="bg-background"><SelectValue placeholder="Default microphone" /></SelectTrigger>
                <SelectContent>
                  {microphoneDevices.map((device, index) => <SelectItem key={device.deviceId} value={device.deviceId}>{device.label || `Microphone ${index + 1}`}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-6 space-y-2">
            <Label className="readex-kicker text-label-sm font-bold uppercase">Recording Notes</Label>
            <textarea
              value={draft.body || ''}
              onChange={(event) => updateActive({ body: event.target.value, draftContent: event.target.value })}
              placeholder={audioOnly ? 'Add a short summary or transcript note...' : 'Add context, notes, or a summary for this recording...'}
              className="min-h-[160px] w-full rounded-2xl border border-border bg-background px-4 py-4 text-sm leading-6 text-foreground outline-none transition-colors focus:border-accent"
            />
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => void requestMedia()} disabled={state === 'requesting' || state === 'recording' || state === 'paused' || state === 'saving'} variant="outline" className="rounded-full bg-background">
              <Camera className="mr-2 size-4" /> {audioOnly ? 'Enable Microphone' : 'Enable Camera'}
            </Button>
            <Button onClick={startRecording} disabled={state !== 'ready'}>
              <Video className="mr-2 size-4" /> Start Recording
            </Button>
            <Button onClick={togglePause} disabled={state !== 'recording' && state !== 'paused'} variant="outline">
              {state === 'paused' ? <CirclePlay className="mr-2 size-4" /> : <CirclePause className="mr-2 size-4" />}
              {state === 'paused' ? 'Resume' : 'Pause'}
            </Button>
            <Button onClick={stopRecording} disabled={state !== 'recording' && state !== 'paused'} variant="outline">
              Stop Recording
            </Button>
            {(state === 'stopped' || state === 'saved') && (
              <Button onClick={rerecord} variant="ghost" className="text-muted-foreground">
                <RefreshCw className="mr-2 size-4" /> Re-record
              </Button>
            )}
          </div>
        </Card>

      </div>
    </div>
  );
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  tool: DrawingTool,
  start: { x: number; y: number },
  end: { x: number; y: number },
  color: string,
  width: number,
  opacity: number,
) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  ctx.save();
  ctx.beginPath();
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (tool === 'rectangle') {
    ctx.strokeRect(start.x, start.y, dx, dy);
  } else if (tool === 'ellipse') {
    ctx.ellipse(start.x + dx / 2, start.y + dy / 2, Math.abs(dx / 2), Math.abs(dy / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    if (tool === 'arrow') {
      const angle = Math.atan2(dy, dx);
      const head = Math.max(12, width * 3);
      ctx.beginPath();
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 6), end.y - head * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 6), end.y - head * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function renderDrawingStrokes(
  ctx: CanvasRenderingContext2D,
  state: DrawingDocumentState,
  targetWidth: number,
  targetHeight: number,
) {
  const scaleX = targetWidth / Math.max(1, state.width);
  const scaleY = targetHeight / Math.max(1, state.height);
  state.layers.filter((layer) => layer.visible).forEach((layer) => {
    layer.strokes.forEach((stroke) => {
      if (!stroke.points.length) return;
      const points = stroke.points.map((point) => ({ x: point.x * scaleX, y: point.y * scaleY }));
      const width = stroke.width * Math.min(scaleX, scaleY);
      if (stroke.tool === 'text' && stroke.text) {
        ctx.save();
        ctx.globalAlpha = stroke.opacity;
        ctx.fillStyle = stroke.color;
        ctx.font = `${Math.max(14, width * 4)}px Georgia, serif`;
        ctx.textBaseline = 'top';
        ctx.fillText(stroke.text, points[0].x, points[0].y);
        ctx.restore();
        return;
      }
      if (['line', 'rectangle', 'ellipse', 'arrow'].includes(stroke.tool) && points[1]) {
        drawShape(ctx, stroke.tool, points[0], points[1], stroke.color, width, stroke.opacity);
        return;
      }
      ctx.save();
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke.color;
      ctx.globalAlpha = stroke.opacity;
      ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over';
      ctx.moveTo(points[0].x, points[0].y);
      points.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
      if (points.length === 1) ctx.lineTo(points[0].x + 0.01, points[0].y + 0.01);
      ctx.stroke();
      ctx.restore();
    });
  });
}

function DrawingStudio({
  draft,
  updateActive,
  compact = false,
}: {
  draft: Draft;
  updateActive: (patch: Partial<Draft>) => void;
  compact?: boolean;
}) {
  const { url: storedCanvasUrl } = usePrivateAssetUrl(
    draft.canvasAsset?.storagePath,
    draft.canvasData || '',
  );
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const shapeBaseRef = useRef<ImageData | null>(null);
  const [tool, setTool] = useState<DrawingTool>('pen');
  const [color, setColor] = useState('#1f2937');
  const [backgroundColor, setBackgroundColor] = useState(draft.drawingState?.background || '#ffffff');
  const [brushSize, setBrushSize] = useState(4);
  const [opacity, setOpacity] = useState(1);
  const [showGrid, setShowGrid] = useState(false);
  const [history, setHistory] = useState<Array<{ image: string; strokes: DrawingStroke[] }>>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [canvasSize, setCanvasSize] = useState({ width: compact ? 720 : 1120, height: compact ? 420 : 680 });
  const strokesRef = useRef<DrawingStroke[]>(draft.drawingState?.layers.flatMap((layer) => layer.strokes) || []);
  const currentStrokeRef = useRef<DrawingStroke | null>(null);

  useEffect(() => {
    strokesRef.current = draft.drawingState?.layers.flatMap((layer) => layer.strokes) || [];
    currentStrokeRef.current = null;
    setHistory([]);
    setHistoryIndex(-1);
    setBackgroundColor(draft.drawingState?.background || '#ffffff');
  }, [draft.id]);

  const snapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const data = canvas.toDataURL('image/png');
    const strokes = strokesRef.current.map((stroke) => ({
      ...stroke,
      points: stroke.points.map((point) => ({ ...point })),
    }));
    setHistory((prev) => {
      const next = [...prev.slice(0, historyIndex + 1), { image: data, strokes }].slice(-60);
      setHistoryIndex(next.length - 1);
      return next;
    });
  }, [historyIndex]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const resize = () => {
      const rect = viewport.getBoundingClientRect();
      const maxWidth = Math.max(280, rect.width - 32);
      const maxHeight = Math.max(compact ? 260 : 360, rect.height - 32);
      const documentWidth = compact ? 720 : 1120;
      const documentHeight = compact ? 420 : 680;
      const fit = Math.min(maxWidth / documentWidth, maxHeight / documentHeight, 1);
      setCanvasSize({
        width: Math.round(documentWidth * fit),
        height: Math.round(documentHeight * fit),
      });
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    window.addEventListener('orientationchange', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('orientationchange', resize);
    };
  }, [compact]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvasSize.width;
    const height = canvasSize.height;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);
    const vectorState = draft.drawingState;
    const hasVectorStrokes = Boolean(vectorState?.layers.some((layer) => layer.strokes.length));
    if (storedCanvasUrl) {
      const image = new Image();
      image.onload = () => {
        ctx.drawImage(image, 0, 0, width, height);
        window.setTimeout(snapshot, 0);
      };
      image.src = storedCanvasUrl;
    } else if (vectorState && hasVectorStrokes) {
      renderDrawingStrokes(ctx, vectorState, width, height);
      window.setTimeout(snapshot, 0);
    } else {
      snapshot();
    }
  }, [backgroundColor, canvasSize.height, canvasSize.width, draft.id, storedCanvasUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const getPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const point = getPoint(event);
    if (tool === 'text') {
      const text = window.prompt('Text to place on the canvas:');
      if (!text?.trim()) return;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.fillStyle = color;
      ctx.font = `${Math.max(14, brushSize * 4)}px Georgia, serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(text.trim(), point.x, point.y);
      ctx.restore();
      strokesRef.current = [...strokesRef.current, {
        id: `text-${Date.now()}`,
        tool,
        color,
        opacity,
        width: brushSize,
        points: [point],
        text: text.trim(),
      }];
      snapshot();
      window.setTimeout(saveDrawing, 0);
      return;
    }
    drawingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = tool === 'marker' ? brushSize * 3 : tool === 'pencil' ? Math.max(1, brushSize * 0.65) : brushSize;
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
    ctx.globalAlpha = tool === 'marker' ? Math.min(opacity, 0.3) : tool === 'pencil' ? Math.min(opacity, 0.65) : opacity;
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    if (['line', 'rectangle', 'ellipse', 'arrow'].includes(tool)) {
      shapeBaseRef.current = ctx.getImageData(0, 0, event.currentTarget.width, event.currentTarget.height);
    }
    currentStrokeRef.current = {
      id: `stroke-${Date.now()}`,
      tool,
      color,
      opacity: ctx.globalAlpha,
      width: ctx.lineWidth,
      points: [point],
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const point = getPoint(event);
    if (currentStrokeRef.current && ['line', 'rectangle', 'ellipse', 'arrow'].includes(tool)) {
      if (shapeBaseRef.current) ctx.putImageData(shapeBaseRef.current, 0, 0);
      drawShape(ctx, tool, currentStrokeRef.current.points[0], point, color, brushSize, opacity);
      currentStrokeRef.current.points = [currentStrokeRef.current.points[0], point];
      return;
    }
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    currentStrokeRef.current?.points.push(point);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (currentStrokeRef.current) {
      strokesRef.current = [...strokesRef.current, currentStrokeRef.current];
      currentStrokeRef.current = null;
    }
    shapeBaseRef.current = null;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    snapshot();
    window.setTimeout(saveDrawing, 0);
  };

  const restoreHistory = (index: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !history[index]) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const image = new Image();
    image.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, parseInt(canvas.style.width, 10), parseInt(canvas.style.height, 10));
      window.setTimeout(saveDrawing, 0);
    };
    image.src = history[index].image;
    strokesRef.current = history[index].strokes.map((stroke) => ({
      ...stroke,
      points: stroke.points.map((point) => ({ ...point })),
    }));
    setHistoryIndex(index);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, parseInt(canvas.style.width, 10), parseInt(canvas.style.height, 10));
    strokesRef.current = [];
    snapshot();
    window.setTimeout(saveDrawing, 0);
  };

  const saveDrawing = () => {
    const data = canvasRef.current?.toDataURL('image/png');
    if (!data) return;
    const drawingState: DrawingDocumentState = {
      version: 1,
      width: canvasSize.width,
      height: canvasSize.height,
      background: backgroundColor,
      activeLayerId: 'layer-1',
      layers: [{ id: 'layer-1', name: 'Sketch', visible: true, strokes: strokesRef.current }],
    };
    updateActive({ canvasData: data, thumbnailUrl: data, drawingState });
  };

  const exportDrawing = () => {
    const data = canvasRef.current?.toDataURL('image/png');
    if (!data) return;
    const link = document.createElement('a');
    link.href = data;
    link.download = `${(draft.title || 'noesis-drawing').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`;
    link.click();
  };

  const importDrawingImage = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const width = parseInt(canvas.style.width, 10);
        const height = parseInt(canvas.style.height, 10);
        const scale = Math.min(width / image.width, height / image.height, 1);
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
        snapshot();
        window.setTimeout(saveDrawing, 0);
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex h-full w-full flex-col gap-3 overflow-hidden bg-background p-3 sm:p-4">
      <Card className="rounded-xl border-border bg-card p-2 shadow-sm sm:p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-xl font-bold italic">{compact ? 'Quick Drawing Note' : 'Drawing Studio'}</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
              {compact ? 'A lightweight sketch space for capturing visual ideas fast.' : 'A full visual thinking workspace for diagrams, sketches, and concept maps.'}
            </p>
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-1.5">
            {([
              ['pen', 'Pen', PenTool],
              ['pencil', 'Pencil', PencilLine],
              ['marker', 'Marker', PenTool],
              ['eraser', 'Erase', Eraser],
              ['line', 'Line', Minus],
              ['rectangle', 'Rectangle', Square],
              ['ellipse', 'Ellipse', Circle],
              ['arrow', 'Arrow', MoveUpRight],
              ['text', 'Text', Type],
            ] as const).map(([value, label, Icon]) => (
              <Button key={value} variant={tool === value ? 'default' : 'outline'} size="sm" onClick={() => setTool(value)} className="h-9 rounded-lg px-2.5" title={label} aria-label={`${label} tool`}>
                <Icon className="size-4" /><span className="ml-1.5 hidden 2xl:inline">{label}</span>
              </Button>
            ))}
            <label className="flex h-9 items-center gap-1 rounded-lg border border-border bg-background px-2 text-label font-bold uppercase text-muted-foreground" title="Stroke color">
              Ink <input type="color" value={color} onChange={(event) => setColor(event.target.value)} className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0" aria-label="Drawing color" />
            </label>
            <label className="flex h-9 items-center gap-1 rounded-lg border border-border bg-background px-2 text-label font-bold uppercase text-muted-foreground" title="Canvas color">
              Paper <input type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0" aria-label="Canvas background color" />
            </label>
            <label className="flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-2 text-label font-bold uppercase text-muted-foreground">
              Size <input type="range" min={1} max={36} value={brushSize} onChange={(event) => setBrushSize(Number(event.target.value))} className="w-16" aria-label="Brush size" />
            </label>
            <label className="flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-2 text-label font-bold uppercase text-muted-foreground">
              Flow <input type="range" min={0.1} max={1} step={0.1} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className="w-14" aria-label="Brush opacity" />
            </label>
            <Button variant={showGrid ? 'default' : 'outline'} size="icon" onClick={() => setShowGrid((value) => !value)} className="size-9 rounded-lg" title="Toggle grid" aria-label="Toggle drawing grid">
              <Grid3X3 className="size-4" />
            </Button>
            <label className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" title="Import image">
              <ImageIcon className="size-4" />
              <input type="file" accept="image/*" className="sr-only" onChange={(event) => importDrawingImage(event.target.files?.[0])} />
            </label>
            <Button variant="outline" size="icon" onClick={() => restoreHistory(Math.max(0, historyIndex - 1))} disabled={historyIndex <= 0} className="size-9 rounded-lg bg-background" title="Undo" aria-label="Undo drawing action">
              <Undo2 className="size-4" />
            </Button>
            <Button variant="outline" size="icon" onClick={() => restoreHistory(Math.min(history.length - 1, historyIndex + 1))} disabled={historyIndex >= history.length - 1} className="size-9 rounded-lg bg-background" title="Redo" aria-label="Redo drawing action">
              <Redo2 className="size-4" />
            </Button>
            <Button variant="outline" size="icon" onClick={exportDrawing} className="size-9" title="Export PNG" aria-label="Export drawing as PNG">
              <Download className="size-4" />
            </Button>
            <Button variant="outline" size="icon" onClick={clearCanvas} className="size-9" title="Clear canvas" aria-label="Clear drawing canvas">
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      </Card>

      <div className={cn("grid min-h-0 flex-1 gap-3", compact ? "xl:grid-cols-[1fr_300px]" : "xl:grid-cols-[1fr_340px]")}>
        <div ref={viewportRef} className="min-h-[420px] overflow-hidden rounded-2xl border border-border bg-muted/10 p-3">
          <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-xl shadow-sm">
              <canvas
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="block max-h-full max-w-full rounded-xl border border-border bg-card touch-none"
            />
            {showGrid && <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(to_right,hsl(var(--border))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border))_1px,transparent_1px)] [background-size:24px_24px]" />}
          </div>
        </div>
        <Card className="min-h-0 overflow-y-auto rounded-2xl border-border bg-card p-4 shadow-sm">
          <div className="noesis-eyebrow font-bold text-muted-foreground">Drawing Notes</div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {compact ? 'Keep this quick. Use text for labels, context, or one sharp takeaway.' : 'Use text for labels, context, explanation, or the argument behind the sketch.'}
          </p>
          <textarea
            value={draft.body || ''}
            onChange={(event) => updateActive({ body: event.target.value, draftContent: event.target.value })}
            placeholder={compact ? 'Add a short note for this sketch...' : 'Explain the diagram, map the idea, or write the reasoning behind the drawing...'}
            className={cn(
              "mt-4 w-full rounded-2xl border border-border bg-background px-4 py-4 text-sm leading-6 text-foreground outline-none transition-colors focus:border-accent",
              compact ? "min-h-[220px]" : "min-h-[420px]"
            )}
          />
        </Card>
      </div>
    </div>
  );
}

function WorkIntellectualRail({
  active,
  sources,
  positions,
  inquiries,
  concepts,
  conceptPicker,
  annotations,
  coherenceSignals,
  collapsed,
  onCollapsedChange,
  onMarksChange,
}: {
  onMarksChange: (marks: WorkMark[]) => void;
  active: Draft;
  sources: Media[];
  positions: VaultEntry[];
  inquiries: Question[];
  concepts: string[];
  conceptPicker: React.ReactNode;
  annotations: WorkRailAnnotation[];
  coherenceSignals: Array<{ label: string; tone: 'support' | 'warning' | 'neutral'; detail: string }>;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const category = active.workCategory || workCategoryForDraft(active.type);
  const [railTab, setRailTab] = useState<'reel' | 'mark' | 'linked'>('reel');
  /* The rail is 340px beside the page, which is enough to list what a work
     draws on and not enough to read it. Full screen gives the reel the page's
     own width without moving it anywhere else. */
  const [expanded, setExpanded] = useState(false);

  return (
    <aside className={cn(
      "hidden min-h-0 border-l border-border/40 bg-muted/10 xl:block",
      collapsed ? "overflow-hidden p-2" : "overflow-y-auto p-4",
      expanded && "fixed inset-0 z-50 border-l-0 bg-background p-8"
    )}>
      {collapsed ? (
        <div className="flex h-full flex-col items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onCollapsedChange(false)}
            className="h-10 w-10 rounded-full bg-card"
            aria-label="Expand Studio Reel"
            title="Expand Studio Reel"
          >
            <ChevronLeft className="size-4 rotate-180" />
          </Button>
          <div className="h-px w-8 bg-border/60" />
          <div className="[writing-mode:vertical-rl] rotate-180 noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground">
            Studio Reel
          </div>
          <Badge variant="outline" className="mt-auto rounded-full noesis-eyebrow noesis-eyebrow--sm">
            {sources.length + positions.length + inquiries.length + concepts.length}
          </Badge>
        </div>
      ) : (
      <div className="space-y-4">
        <div className="border-b border-border/60 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground">Studio Reel</div>
              <h3 className="mt-1 font-headline text-xl font-bold italic">Reference rail</h3>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="work" className="noesis-eyebrow noesis-eyebrow--sm">
                {WORK_CATEGORY_LABELS[category]}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setExpanded((value) => !value)}
                className="h-8 w-8 rounded-md"
                aria-pressed={expanded}
                aria-label={expanded ? 'Leave full screen' : 'Open the reel full screen'}
                title={expanded ? 'Leave full screen' : 'Full screen'}
              >
                {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </Button>
              {!expanded && <Button
                variant="ghost"
                size="icon"
                onClick={() => onCollapsedChange(true)}
                className="h-8 w-8 rounded-md"
                aria-label="Collapse studio rail"
              >
                <ChevronLeft className="size-4" />
              </Button>}
            </div>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Linked material stays here, so the creative surface remains primary.</p>
        </div>

        <div className="noesis-rail-tabs" role="tablist" aria-label="Rail views">
          {([['reel', 'Studio Reel'], ['mark', `Markup${(active.marks || []).length ? ` · ${(active.marks || []).length}` : ''}`], ['linked', 'Links']] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={railTab === id} onClick={() => setRailTab(id)}>{label}</button>
          ))}
        </div>
        <div hidden={railTab !== 'mark'}>
          <WorkMarkPanel key={active.id} marks={active.marks || []} onChange={onMarksChange} />
        </div>
        {railTab === 'linked' ? (
          <WorkLinks sources={sources} positions={positions} inquiries={inquiries} conceptCount={concepts.length} conceptPicker={conceptPicker} />
        ) : railTab === 'reel' && <WorkRailContent sources={sources} positions={positions} inquiries={inquiries} concepts={concepts} annotations={annotations} coherenceSignals={coherenceSignals} hideIntro />}
      </div>
      )}
    </aside>
  );
}

function WorkLinks({ sources, positions, inquiries, conceptCount, conceptPicker }: {
  sources: Media[];
  positions: VaultEntry[];
  inquiries: Question[];
  conceptCount: number;
  conceptPicker: React.ReactNode;
}) {
  return <div className="mt-3 grid min-w-0 gap-3">
    <div data-tone="concept" className="grid min-w-0 gap-1">
      <h3 className="noesis-eyebrow noesis-eyebrow--sm text-tone">Concepts · {conceptCount}</h3>
      {conceptPicker}
    </div>
    {([['Sources', 'source', sources.map(item => item.title)], ['Inquiries', 'inquiry', inquiries.map(item => item.text)], ['Positions', 'position', positions.map(item => item.title)]] satisfies Array<[string, BadgeTone, string[]]>).map(([label, tone, items]) => (
      <div key={label} data-tone={tone} className="grid gap-1">
        <h3 className="noesis-eyebrow noesis-eyebrow--sm text-tone">{label} · {items.length}</h3>
        {items.length ? items.map((item, index) => <p key={`${item}:${index}`} className="break-words border-s-2 border-tone/60 ps-2 text-sm leading-snug">{item}</p>) : <p className="text-sm text-muted-foreground">None linked.</p>}
      </div>
    ))}
  </div>;
}

const MarkupIcon = iconForNoesisView('annotations');
const MARK_KINDS: Array<{ id: WorkMark['kind']; label: string; tone: BadgeTone; stage?: 'integrate' }> = [
  { id: 'claim', label: 'Claim', tone: 'position' },
  { id: 'question', label: 'Question', tone: 'inquiry' },
  { id: 'evidence', label: 'Evidence', tone: 'source' },
  { id: 'definition', label: 'Definition', tone: 'concept' },
  { id: 'revisit', label: 'Revisit', tone: 'stage', stage: 'integrate' },
];

/**
 * Mark: tag a passage by what it does in the argument. Unlike the highlighter,
 * marking changes nothing in the text; it keeps a list beside the page.
 */
function WorkMarkPanel({ marks, onChange }: { marks: WorkMark[]; onChange: (marks: WorkMark[]) => void }) {
  const [selection, setSelection] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    const read = () => {
      const current = window.getSelection();
      const anchor = current?.anchorNode instanceof Element ? current.anchorNode : current?.anchorNode?.parentElement;
      const inDocument = Boolean(anchor?.closest('[aria-label="Document body"]'));
      const text = inDocument ? (current?.toString() || '').replace(/\s+/g, ' ').trim() : '';
      if (text) setSelection(text.slice(0, 400));
    };
    document.addEventListener('selectionchange', read);
    return () => document.removeEventListener('selectionchange', read);
  }, []);
  const mark = (kind: WorkMark['kind']) => {
    if (!selection) return;
    onChange([...marks, { id: `mark-${Date.now().toString(36)}`, text: selection, ...(note.trim() ? { note: note.trim() } : {}), kind, date: new Date().toISOString() }]);
    setSelection(''); setNote('');
  };
  const find = (text: string) => {
    const finder = (window as Window & { find?: (text: string) => boolean }).find;
    finder?.call(window, text.slice(0, 80));
  };
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h3 className="flex items-center gap-2 text-sm font-medium"><MarkupIcon className="size-4" aria-hidden="true" />Marks</h3>
        <div className="space-y-2 border-b border-border pb-3">
          <p className="line-clamp-3 break-words text-xs leading-5 text-muted-foreground" aria-live="polite">
            {selection ? <q className="italic">{selection}</q> : 'No passage selected'}
          </p>
          <Textarea aria-label="Note about selected passage" placeholder="Your note (optional)" value={note} onChange={event => setNote(event.target.value)} />
          <MarkupVoice text={selection || note} onTranscript={words => setNote(prev => [prev.trimEnd(), words].filter(Boolean).join(' '))} />
          <div className="flex flex-wrap gap-1.5">
            {MARK_KINDS.map((kind) => (
              <Pill key={kind.id} tone={kind.tone} data-stage-tone={kind.stage} disabled={!selection} onClick={() => mark(kind.id)} className="min-h-10">{kind.label}</Pill>
            ))}
          </div>
        </div>
      </div>
      {MARK_KINDS.map((kind) => {
        const group = marks.filter((item) => item.kind === kind.id);
        if (!group.length) return null;
        return (
          <div key={kind.id} data-stage-tone={kind.stage} className="space-y-1.5">
            <Badge tone={kind.tone} shape="rule" className="noesis-eyebrow noesis-eyebrow--sm font-bold">{kind.label} · {group.length}</Badge>
            {group.map((item) => (
              <div key={item.id} data-tone={kind.tone} className="group/mark flex items-start gap-2 border-s-2 border-tone/60 px-2 py-1.5 hover:bg-muted/40">
                <button type="button" onClick={() => find(item.text)} className="min-w-0 flex-1 text-left text-xs leading-5" title="Find in the document">“{item.text}”{item.note && <span className="block not-italic text-muted-foreground">{item.note}</span>}</button>
                <button type="button" onClick={() => onChange(marks.filter((entry) => entry.id !== item.id))} className="text-xs text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover/mark:opacity-100 focus-visible:opacity-100" aria-label="Remove mark">×</button>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function WorkRailContent({
  sources,
  positions,
  inquiries,
  concepts,
  annotations,
  coherenceSignals,
  hideIntro = false,
}: {
  sources: Media[];
  positions: VaultEntry[];
  inquiries: Question[];
  concepts: string[];
  annotations: WorkRailAnnotation[];
  coherenceSignals: Array<{ label: string; tone: 'support' | 'warning' | 'neutral'; detail: string }>;
  hideIntro?: boolean;
}) {
  const supportingMaterial = [
    ...sources.slice(0, 4).map((source) => `${source.title}${source.creator ? ` - ${source.creator}` : ''}`),
    ...positions.flatMap((position) => position.evidenceFor || []).slice(0, 3),
  ];
  const objections = [
    ...positions.flatMap((position) => position.evidenceAgainst || []),
    ...positions.filter((position) => ['challenged', 'uncertain', 'revised'].includes(position.status)).map((position) => `${position.title} is currently ${position.status}.`),
  ].slice(0, 5);
  const relatedClaims = positions.slice(0, 5).map((position) => position.statement || position.title);
  const unresolvedInquiries = inquiries.filter((question) => !['resolved', 'archived'].includes(question.status)).slice(0, 4).map((question) => question.text);
  return (
    <div className={cn('space-y-4', !hideIntro && 'pb-safe')}>
      <RailSection tone="position" title="Claims Expressed" empty="No linked positions yet." items={relatedClaims} />
      <RailSection tone="source" title="Supporting Material" empty="No linked sources or supporting evidence yet." items={supportingMaterial} />
      <RailSection tone="caution" title="Unresolved Objections" empty="No objections are attached to linked positions." items={objections} />
      <RailSection tone="concept" title="Relevant Concepts" empty="No concepts linked yet." items={concepts} compact />
      <RailSection tone="inquiry" title="Open Inquiries" empty="No inquiries are linked to this work." items={unresolvedInquiries} />
      <RailSection tone="annotation" title="Nearby Annotations" empty="No nearby annotations found." items={annotations.map((annotation) => `${annotation.text} (${annotation.sourceTitle})`)} />
      <section className="border-t border-border/60 pt-4">
        <div className="noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground">Coherence Review</div>
        <div className="mt-3 space-y-3">
          {coherenceSignals.length ? coherenceSignals.map((signal) => (
            <div key={`${signal.label}:${signal.detail}`} className={cn('rounded-xl border p-3', signal.tone === 'warning' && 'border-destructive/30 bg-destructive/10 text-destructive', signal.tone === 'support' && 'border-accent/30 bg-accent/10 text-accent', signal.tone === 'neutral' && 'border-border/60 bg-muted/10 text-foreground')}>
              <div className="noesis-eyebrow noesis-eyebrow--sm font-bold opacity-70">{signal.label}</div>
              <p className="mt-1 text-sm leading-5">{signal.detail}</p>
            </div>
          )) : <p className="text-sm italic leading-6 text-muted-foreground">No coherence warnings yet.</p>}
        </div>
      </section>
    </div>
  );
}

function RailSection({
  title,
  items,
  empty,
  tone,
  compact,
}: {
  title: string;
  items: string[];
  empty: string;
  tone: BadgeTone;
  compact?: boolean;
}) {
  return (
    <section className="noesis-reel-section" data-tone={tone}>
      <div className="noesis-reel-section__label">{title} · {items.length}</div>
      {items.length ? (
        <div className={cn('mt-3', compact ? 'flex flex-wrap gap-2' : 'space-y-2')}>
          {items.map((item, index) => compact ? (
            <Badge key={`${item}:${index}`} tone={tone} className="max-w-full break-words noesis-eyebrow noesis-eyebrow--sm">
              {item}
            </Badge>
          ) : (
            <div
              key={`${item}:${index}`}
              className="break-words text-sm leading-5 text-foreground"
            >
              {item}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm italic leading-6 text-muted-foreground">{empty}</p>
      )}
      </section>
  );
}

function PaperPreview({ styleName }: { styleName: WritingStyle }) {
  return (
    <div className={cn(
      'relative h-24 overflow-hidden rounded-lg border border-border/50 bg-[#ffffff] text-[#211f1c]',
      styleName === 'ruled_notebook' && 'bg-[linear-gradient(#e7dfd5_1px,transparent_1px)] bg-[length:100%_16px]',
      styleName === 'manuscript' && 'bg-[linear-gradient(#ece4da_1px,transparent_1px)] bg-[length:100%_22px]',
      styleName === 'cornell_notes' && 'after:absolute after:left-1/3 after:top-0 after:bottom-5 after:w-px after:bg-accent/30 before:absolute before:left-0 before:right-0 before:bottom-5 before:h-px before:bg-accent/30',
      styleName === 'two_column_debate' && 'after:absolute after:left-1/2 after:top-2 after:bottom-2 after:w-px after:bg-accent/30',
      styleName === 'dialectic' && 'bg-[linear-gradient(#e7dfd5_1px,transparent_1px)] bg-[length:100%_32%]',
      styleName === 'belief_audit' && 'after:absolute after:inset-3 after:rounded after:border after:border-dashed after:border-accent/30',
      styleName === 'source_analysis' && 'bg-[linear-gradient(#ece4da_1px,transparent_1px)] bg-[length:100%_33%]',
      styleName === 'mind_map' && 'after:absolute after:left-1/2 after:top-1/2 after:size-10 after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:border after:border-accent/40 before:absolute before:left-1/2 before:top-1/2 before:size-20 before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:border before:border-dashed before:border-accent/20',
      styleName === 'timeline' && 'before:absolute before:left-4 before:right-4 before:top-1/2 before:h-px before:bg-accent/40 after:absolute after:left-6 after:top-1/2 after:size-2 after:-translate-y-1/2 after:rounded-full after:bg-accent/50 after:shadow-[40px_0_0_hsl(var(--accent)/0.45),80px_0_0_hsl(var(--accent)/0.35)]'
    )}>
      <div className="absolute left-4 right-4 top-4 space-y-2 opacity-35">
        <div className="h-1.5 w-2/3 rounded bg-accent/30" />
        <div className="h-1 w-full rounded bg-accent/20" />
        <div className="h-1 w-3/4 rounded bg-accent/20" />
      </div>
    </div>
  );
}

function ExternalDocDialog({
  open,
  onOpenChange,
  docDraft,
  setDocDraft,
  onConnect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  docDraft: { title: string; url: string; provider: ExternalDocProvider; autoSync: boolean };
  setDocDraft: React.Dispatch<React.SetStateAction<{ title: string; url: string; provider: ExternalDocProvider; autoSync: boolean }>>;
  onConnect: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl border-none shadow-2xl rounded-2xl bg-card">
        <DialogHeader>
          <DialogTitle className="font-headline text-3xl italic">Connect External Document</DialogTitle>
          <p className="text-sm text-muted-foreground">Write in your preferred platform and let Noesis keep a synced copy when the document exposes readable text.</p>
        </DialogHeader>
        <div className="space-y-5 pt-4">
          <div className="space-y-2">
            <Label className="readex-kicker uppercase opacity-50 font-bold text-label-sm">Platform</Label>
            <Select value={docDraft.provider} onValueChange={(value) => setDocDraft((prev) => ({ ...prev, provider: value as ExternalDocProvider }))}>
              <SelectTrigger className="h-11 rounded-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(providerLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="readex-kicker uppercase opacity-50 font-bold text-label-sm">Document Name</Label>
            <Input value={docDraft.title} onChange={(event) => setDocDraft((prev) => ({ ...prev, title: event.target.value }))} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label className="readex-kicker uppercase opacity-50 font-bold text-label-sm">Document URL</Label>
            <Input
              value={docDraft.url}
              onChange={(event) => {
                const url = event.target.value;
                setDocDraft((prev) => ({ ...prev, url, provider: detectProvider(url) }));
              }}
              placeholder="Paste a Google Doc, Notion, Word, Markdown, or text link..."
              className="h-11"
            />
            <p className="text-xs text-muted-foreground italic">Auto-import works best with published Google Docs, public Markdown/text files, or pages that expose readable text.</p>
          </div>
          <label className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/10 p-4">
            <input type="checkbox" checked={docDraft.autoSync} onChange={(event) => setDocDraft((prev) => ({ ...prev, autoSync: event.target.checked }))} className="size-4 accent-accent" />
            <span className="text-sm font-body">Auto-sync while this draft is open</span>
          </label>
        </div>
        <DialogFooter className="pt-6 gap-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="rounded-full">Cancel</Button>
          <Button onClick={onConnect} disabled={!docDraft.url.trim()}>Connect Document</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
