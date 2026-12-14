"use client";

import { useCreateRequest } from '@/hooks/use-create-request';
import { useWorkspaceTabText } from '@/hooks/use-workspace-tab-text';
import { CopyRecordLink } from '@/components/shared/RecordCopyActions';
import React, { useMemo, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import {
  ArrowUpRight,
  Camera,
  CirclePlay,
  Cloud,
  FileText,
  Mic,
  MoreVertical,
  NotebookPen,
  PencilLine,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import { useEntityViewPreference } from '@/hooks/use-entity-view-preference';
import { activateEntityOnKey, isEntitySurfaceClick } from '@/lib/entity-activation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FilterToolbar, ViewModeToggle } from '@/components/shared/FilterToolbar';
import { PageEmptyState } from '@/components/shared/PageState';
import { PageHeader } from '@/components/shared/PageHeader';
import type { Draft, DraftStatus, DraftType, Media, Question, UserPreferences, VaultEntry, WorkCategory, WritingStyle } from '@/lib/types';
import { DRAFT_LABELS, today, workCategoryForDraft } from '@/lib/readex';
import { searchMatches } from '@/lib/search';
import { compareLatestWorkTimestamp, workTimestamp } from '@/lib/work-activity';
import { cn } from '@/lib/utils';
import { usePrivateAssetUrl } from '@/hooks/use-private-asset-url';
import { StageBadge } from '@/components/shared/StageBadge';
import { noesisUserError } from '@/lib/user-facing-errors';

type HubCategory = WorkCategory | 'all';
type HubStatus = 'all' | 'needs_revision' | 'external_docs' | DraftStatus;
type HubSort = 'activity' | 'created' | 'title';
type ActivityMode = 'edited' | 'opened';

interface WorksHubProps {
  drafts: Draft[];
  media: Media[];
  vault: VaultEntry[];
  questions: Question[];
  writingDefaults: UserPreferences['writingDefaults'];
  onAddDraft: (data: Partial<Draft>) => Promise<Draft>;
  onUpdateDraft: (draft: Draft, expectedVersion: Draft) => Promise<Draft>;
  onDeleteDraft: (id: string) => Promise<void>;
  onNavigate: (view: 'writing', options?: { workId?: string | null }) => void;
}

const CATEGORIES: Array<{ value: HubCategory; label: string }> = [
  { value: 'all', label: 'All works' },
  { value: 'writing', label: 'Writing' },
  { value: 'notes', label: 'Notes' },
  { value: 'recording', label: 'Recording' },
];

const STATUS_OPTIONS: Array<{ value: HubStatus; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'needs_revision', label: 'Needs revision' },
  { value: 'external_docs', label: 'External documents' },
  { value: 'drafting', label: 'Drafting' },
  { value: 'final', label: 'Final' },
];

const NOTE_OPTIONS: Array<{ type: DraftType; title: string; description: string }> = [
  { type: 'text_note', title: 'Text note', description: 'A quick fragment, definition, or observation.' },
  { type: 'voice_note', title: 'Voice note', description: 'Capture a spoken thought and keep the audio with it.' },
  { type: 'talk_to_text', title: 'Talk-to-text', description: 'Dictate a note and refine the transcript later.' },
];

function cleanText(draft: Draft) {
  return (draft.body || draft.draftContent || draft.finalContent || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function DraftThumbnail({ draft, Icon }: { draft: Draft; Icon: React.ComponentType<{ className?: string }> }) {
  const { url } = usePrivateAssetUrl(
    draft.canvasAsset?.storagePath,
    draft.thumbnailUrl || draft.canvasData || '',
  );
  return url
    ? <img src={url} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
    : <Icon className="size-12 text-accent/45" aria-hidden="true" />;
}

function wordCount(draft: Draft) {
  return cleanText(draft).split(/\s+/).filter(Boolean).length;
}

function isNeedsRevision(draft: Draft) {
  return ['rough', 'drafting', 'developing', 'revising', 'revised'].includes(draft.status);
}

function updatedLabel(date?: string) {
  if (!date) return 'Edited recently';
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? 'Edited recently' : `Edited ${parsed.toLocaleDateString()}`;
}

function durationLabel(seconds?: number) {
  const total = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function workLabel(draft: Draft) {
  const category = draft.workCategory || workCategoryForDraft(draft.type);
  if (category === 'writing') return draft.type === 'essay' ? 'Writing' : DRAFT_LABELS[draft.type];
  if (category === 'notes') return DRAFT_LABELS[draft.type];
  return category === 'drawing' ? 'Visual document' : 'Recording';
}

function documentToolCount(draft: Draft) {
  if ((draft.workCategory || workCategoryForDraft(draft.type)) !== 'writing') return 0;
  if (draft.templateData?.sections?.length) return draft.templateData.sections.length;
  return draft.writingStyle && !['blank_paper', 'ruled_notebook', 'manuscript'].includes(draft.writingStyle) ? 1 : 0;
}

function workIcon(draft: Draft) {
  const category = draft.workCategory || workCategoryForDraft(draft.type);
  if (draft.type === 'voice_note' || draft.type === 'talk_to_text') return Mic;
  if (draft.type === 'recording') return Video;
  if (category === 'writing') return FileText;
  if (category === 'drawing') return PencilLine;
  if (category === 'recording') return CirclePlay;
  return NotebookPen;
}

function createDraftPayload(type: DraftType, defaults: UserPreferences['writingDefaults'], writingStyle = defaults.writingStyle): Partial<Draft> {
  const category = workCategoryForDraft(type) as WorkCategory;
  const title = type === 'recording'
    ? 'Untitled Recording'
    : type === 'drawing' || type === 'drawing_note'
      ? 'Untitled Drawing'
      : type === 'voice_note'
        ? 'Untitled Voice Note'
        : type === 'talk_to_text'
          ? 'Untitled Talk-to-Text'
          : type === 'text_note'
            ? 'Untitled Text Note'
            : 'Untitled Writing';
  return {
    title,
    type,
    label: DRAFT_LABELS[type],
    body: '',
    draftContent: '',
    finalContent: '',
    activeMode: 'draft',
    workCategory: category,
    paperType: writingStyle,
    activeRibbon: category === 'drawing' ? 'drawing' : 'writing',
    recordingType: type === 'voice_note' ? 'audio' : type === 'recording' ? 'video' : undefined,
    status: defaults.status,
    writingStyle,
    documentSettings: {
      viewMode: 'vertical-continuous',
      pageSize: 'letter',
      paperColor: 'blank',
      paperPattern: 'none',
    },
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
  };
}

export function WorksHub({ drafts, media, vault, questions, writingDefaults, onAddDraft, onUpdateDraft, onDeleteDraft, onNavigate }: WorksHubProps) {
  const { toast } = useToast();
  const creatingRef = React.useRef(false);
  const [search, setSearch] = useWorkspaceTabText('search:works');
  const [category, setCategory] = useState<HubCategory>('all');
  const [status, setStatus] = useState<HubStatus>('all');
  const [sort, setSort] = useState<HubSort>('activity');
  const [activityMode, setActivityMode] = useState<ActivityMode>('edited');
  const [view, setView] = useEntityViewPreference('works');
  const [addOpen, setAddOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  useCreateRequest('writing', () => setAddOpen(true));

  const [deleteTarget, setDeleteTarget] = useState<Draft | null>(null);
  const [renameTarget, setRenameTarget] = useState<Draft | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState('');
  const renameTrigger = React.useRef<HTMLButtonElement | null>(null);

  function startRename(draft: Draft) {
    setTitleInput(draft.title || '');
    setRenameError('');
    setRenameTarget(draft);
  }

  async function saveTitle(event: React.FormEvent) {
    event.preventDefault();
    const title = titleInput.trim();
    if (!renameTarget || !title || renaming || title === renameTarget.title) return;
    setRenaming(true);
    try {
      await onUpdateDraft({ ...renameTarget, title }, renameTarget);
      setRenameTarget(null);
      toast({ title: 'Work renamed' });
    } catch (error) {
      setRenameError(noesisUserError(error, 'Could not save the title. Try again.'));
    } finally {
      setRenaming(false);
    }
  }

  const counts = useMemo(() => ({
    total: drafts.length,
    writing: drafts.filter((draft) => (draft.workCategory || workCategoryForDraft(draft.type)) === 'writing').length,
    notes: drafts.filter((draft) => (draft.workCategory || workCategoryForDraft(draft.type)) === 'notes').length,
    revision: drafts.filter(isNeedsRevision).length,
  }), [drafts]);

  const visibleDrafts = useMemo(() => {
    const query = search.trim();
    const sourcesById = new Map(query ? media.map((item) => [item.id, item]) : []);
    const inquiriesById = new Map(query ? questions.map((item) => [item.id, item]) : []);
    const positionsById = new Map(query ? vault.map((item) => [item.id, item]) : []);
    return drafts
    .filter((draft) => {
      const draftCategory = (draft.workCategory || workCategoryForDraft(draft.type)) as WorkCategory;
      if (category !== 'all' && draftCategory !== category) return false;
      if (status === 'needs_revision' && !isNeedsRevision(draft)) return false;
      if (status === 'external_docs' && !draft.externalDoc) return false;
      if (status !== 'all' && status !== 'needs_revision' && status !== 'external_docs' && draft.status !== status) return false;
      if (!query) return true;
      return searchMatches(query, [
        { value: draft.title, label: 'title' },
        { value: cleanText(draft), label: 'content' },
        { value: draft.type, label: 'type' },
        { value: draft.status, label: 'status' },
        ...(draft.conceptTags || []).map((tag) => ({ value: tag, label: 'concept' })),
        ...(draft.sourceIds || []).flatMap((id) => {
          const source = sourcesById.get(id);
          return source ? [{ value: source.title, label: 'source' }, { value: source.creator, label: 'source creator' }] : [];
        }),
        ...(draft.questionIds || []).map((id) => ({ value: inquiriesById.get(id)?.text, label: 'inquiry' })),
        ...(draft.beliefIds || []).map((id) => ({ value: positionsById.get(id)?.title, label: 'position' })),
      ]);
    })
    .sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title);
      const left = sort === 'created'
        ? a.dateCreated
        : activityMode === 'opened'
          ? a.lastOpenedAt || ''
          : a.dateUpdated;
      const right = sort === 'created'
        ? b.dateCreated
        : activityMode === 'opened'
          ? b.lastOpenedAt || ''
          : b.dateUpdated;
      return compareLatestWorkTimestamp(left, right);
    });
  }, [activityMode, category, drafts, media, questions, search, sort, status, vault]);

  const hasFilters = Boolean(search || category !== 'all' || status !== 'all');
  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setStatus('all');
  };

  const openNewDraft = async (type: DraftType, writingStyle?: WritingStyle) => {
    if (creatingRef.current) return;
    creatingRef.current = true;
    try {
    const created = await onAddDraft(createDraftPayload(type, writingDefaults, writingStyle));
    setAddOpen(false);
    setNoteOpen(false);
    if (created) onNavigate('writing', { workId: created.id });
    } catch {
      toast({ title: 'Work not created', description: 'Please try again. The studio will open once your work is saved.', variant: 'destructive' });
    } finally {
      creatingRef.current = false;
    }
  };

  const openDraft = (draft: Draft) => {
    onNavigate('writing', { workId: draft.id });
  };

  const activeFilterLabels = [
    search ? `Search: ${search}` : null,
    category !== 'all' ? `Category: ${category}` : null,
    status !== 'all' ? `Status: ${status.replace(/_/g, ' ')}` : null,
  ].filter(Boolean) as string[];

  const recentDrafts = useMemo(() => {
    const date = (draft: Draft) => activityMode === 'opened' ? draft.lastOpenedAt : draft.dateUpdated;
    return drafts.filter((draft) => workTimestamp(date(draft)) !== null)
      .sort((left, right) => compareLatestWorkTimestamp(date(left), date(right)))
      .slice(0, 3);
  }, [activityMode, drafts]);

  const externalDocs = drafts.filter((draft) => Boolean(draft.externalDoc)).length;

  return (
    <div className="noesis-page noesis-works-studio max-w-none text-foreground" data-noesis-identity="studio">
      <PageHeader
        title="Works"
        actionsInMobileToolbar
        description="Develop ideas through documents, notes, recordings, and visual thinking on the page."
        meta={(
          <span className="font-code text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            {counts.total} {counts.total === 1 ? 'work' : 'works'} · {counts.writing} {counts.writing === 1 ? 'writing' : 'writings'} · {counts.notes} {counts.notes === 1 ? 'note' : 'notes'} · {counts.revision} {counts.revision === 1 ? 'needs' : 'need'} revision
          </span>
        )}
        actions={(
          <Button type="button" onClick={() => setAddOpen(true)} className="h-9 rounded-md bg-accent px-5 font-code text-[10px] font-bold uppercase tracking-[0.14em] text-accent-foreground hover:bg-accent/90">
            <Plus className="mr-1.5 size-4" /> Add work
          </Button>
        )}
      />

      <FilterToolbar
        search={search}
        mobileAction={<Button type="button" size="icon" className="size-11" onClick={() => setAddOpen(true)} aria-label="Add work" title="Add work"><Plus aria-hidden="true" /></Button>}
        onSearchChange={setSearch}
        searchPlaceholder="Search works, concepts, sources..."
        resultCount={visibleDrafts.length}
        resultLabel="works"
        activeFilterLabels={activeFilterLabels}
        onClear={clearFilters}
        clearDisabled={!hasFilters}
        viewControl={<ViewModeToggle value={view === 'cards' ? 'grid' : 'table'} modes={['grid', 'table']} onChange={(value) => setView(value === 'table' ? 'table' : 'cards')} label="Works view" />}
        className="mb-5"
      >
        <Select value={category} onValueChange={(value) => setCategory(value as HubCategory)}>
          <SelectTrigger className="h-9 w-36 rounded-full border-border/50 bg-card font-code text-[9px] uppercase tracking-widest shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((item) => <SelectItem key={item.value} value={item.value} className="font-code text-[10px] uppercase">{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(value) => setStatus(value as HubStatus)}>
          <SelectTrigger className="h-9 w-40 rounded-full border-border/50 bg-card font-code text-[9px] uppercase tracking-widest shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((item) => <SelectItem key={item.value} value={item.value} className="font-code text-[10px] uppercase">{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(value) => setSort(value as HubSort)}>
          <SelectTrigger className="h-9 w-32 rounded-full border-border/50 bg-card font-code text-[9px] uppercase tracking-widest shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="activity" className="font-code text-[10px] uppercase">Current activity</SelectItem>
            <SelectItem value="created" className="font-code text-[10px] uppercase">Date created</SelectItem>
            <SelectItem value="title" className="font-code text-[10px] uppercase">Title</SelectItem>
          </SelectContent>
        </Select>
      </FilterToolbar>

      <section className="mb-7 border-y border-border/60" aria-label="Continue working">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3">
            <span className="font-code text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Continue</span>
            <div className="inline-flex overflow-hidden rounded-[var(--button-radius)] border border-border/60 bg-card p-0.5" aria-label="Work recency view">
              {([
                { id: 'edited', label: 'Recently Edited' },
                { id: 'opened', label: 'Recently Opened' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={activityMode === item.id && sort === 'activity'}
                  onClick={() => {
                    setActivityMode(item.id);
                    setSort('activity');
                  }}
                  className={cn(
                    'rounded-[var(--button-radius)] px-3 py-1.5 font-code text-[9px] font-bold uppercase tracking-[0.12em] transition-colors',
                    activityMode === item.id && sort === 'activity'
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <span className="font-code text-[9px] uppercase tracking-[0.12em] text-muted-foreground">{recentDrafts.length} recent</span>
        </div>
        {recentDrafts.length > 0 ? (
          <div className="grid border-t border-border/50 md:grid-cols-3">
            {recentDrafts.map((draft, index) => {
              const Icon = workIcon(draft);
              return (
                <button
                  key={draft.id}
                  type="button"
                  onClick={() => openDraft(draft)}
                  className={cn('group flex min-w-0 items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/35', index > 0 && 'border-t border-border/50 md:border-l md:border-t-0')}
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground group-hover:text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{draft.title || 'Untitled work'}</span>
                    <span className="mt-0.5 block font-code text-[8px] uppercase tracking-widest text-muted-foreground">{activityMode === 'opened' && draft.lastOpenedAt ? `Opened ${new Date(draft.lastOpenedAt).toLocaleDateString()}` : updatedLabel(draft.dateUpdated)}</span>
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-accent" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        ) : <p className="border-t border-border/50 px-3 py-3 text-sm text-muted-foreground">{activityMode === 'opened' ? 'No works opened yet.' : 'No recent edits yet.'}</p>}
      </section>


      <div className="mb-4 flex items-end justify-between gap-4 border-b border-border/60 pb-3">
        <div>
          <p className="font-code text-[9px] font-bold uppercase tracking-[0.18em] text-accent">Works library</p>
          <h2 className="mt-1 font-headline text-2xl font-bold italic text-foreground">All works</h2>
        </div>
        <span className="shrink-0 font-code text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
          {visibleDrafts.length} shown
        </span>
      </div>

      {visibleDrafts.length === 0 ? (
        <PageEmptyState
          icon={PencilLine}
          title={hasFilters ? 'No works match these filters' : 'Start a work'}
          description={hasFilters ? 'Clear a filter or try a broader search.' : 'Choose the form that fits the idea in front of you.'}
          belongsHere="Documents, notes, recordings, and visual thinking that give your ideas a durable form."
          whyItMatters="Works are where ideas become shareable, revisable, and alive outside the page they came from."
          firstAction="Start with the smallest form that lets the idea move."
          filterCause={hasFilters ? 'Current filters may be hiding existing works.' : undefined}
          action={<Button type="button" onClick={() => (hasFilters ? clearFilters() : setAddOpen(true))} className="rounded-full">{hasFilters ? 'Clear filters' : 'Add work'}</Button>}
        />
      ) : (
        <>
          {view === 'table' && (
            <div className="mb-6 min-w-0 rounded-lg border border-border/60 bg-card">
              <Table aria-label="Works table" className="table-fixed xl:table-auto">
                <TableHeader>
                  <TableRow>
                    <TableHead>Work</TableHead>
                    <TableHead className="hidden w-32 lg:table-cell">Type</TableHead>
                    <TableHead className="hidden w-36 lg:table-cell">Status</TableHead>
                    <TableHead className="hidden w-24 xl:table-cell">Linked</TableHead>
                    <TableHead className="hidden w-32 xl:table-cell">Updated</TableHead>
                    <TableHead className="w-14 sm:w-16"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleDrafts.map((draft) => {
                    const Icon = workIcon(draft);
                    const categoryLabel = workLabel(draft);
                    const text = cleanText(draft);
                    const linkCount = (draft.conceptTags || []).length + (draft.sourceIds || []).length + (draft.questionIds || []).length + (draft.beliefIds || []).length;
                    return (
                      <TableRow
                        key={draft.id}
                        className="cursor-pointer"
                        onClick={(event) => { if (isEntitySurfaceClick(event)) openDraft(draft); }}
                      >
                        <TableCell className="max-w-xl">
                          <div className="flex items-start gap-3">
                            <Icon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                            <div className="min-w-0">
                              <button type="button" className="min-h-11 w-full rounded-sm text-left font-headline text-base font-semibold text-foreground [overflow-wrap:anywhere] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => openDraft(draft)} onKeyDown={(event) => activateEntityOnKey(event, () => openDraft(draft))}>{draft.title || 'Untitled work'}</button>
                              <p className="text-xs text-muted-foreground lg:hidden">{categoryLabel} / {draft.status}</p>
                              <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{text || 'A blank creative surface waiting for its first mark.'}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden font-code text-[9px] uppercase tracking-wider text-muted-foreground lg:table-cell">{categoryLabel}</TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <div className="flex flex-wrap gap-1.5">
                            <StageBadge type="work" stage={draft.stage} status={draft.status} />
                            <Badge variant="outline" className="rounded-full border-border/70 font-code text-[8px] uppercase tracking-wider">{draft.status}</Badge>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-sm text-muted-foreground xl:table-cell">{linkCount}</TableCell>
                        <TableCell className="hidden font-code text-[9px] uppercase tracking-wider text-muted-foreground xl:table-cell">{updatedLabel(draft.dateUpdated)}</TableCell>
                        <TableCell className="px-1">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button onFocus={(event) => { renameTrigger.current = event.currentTarget; }} type="button" variant="ghost" size="icon" className="size-11 rounded-md text-muted-foreground" aria-label={`More actions for ${draft.title || 'work'}`}>
                                <MoreVertical className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => startRename(draft)}><PencilLine className="mr-2 size-4" /> Rename</DropdownMenuItem>
                              <CopyRecordLink target={{ type: 'work', view: 'writing', id: draft.id }} />
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleteTarget(draft)}>
                                <Trash2 className="mr-2 size-4" /> Delete work
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {view === 'cards' && visibleDrafts.map((draft) => {
            const Icon = workIcon(draft);
            const categoryLabel = workLabel(draft);
            const text = cleanText(draft);
            const linkCount = (draft.conceptTags || []).length + (draft.sourceIds || []).length + (draft.questionIds || []).length + (draft.beliefIds || []).length;
            const isRecording = draft.type === 'recording' || draft.type === 'voice_note';
            const category = draft.workCategory || workCategoryForDraft(draft.type);
            const hasVisualPreview = category === 'drawing' || category === 'recording';
            return (
              <Card
                key={draft.id}
                className="group relative overflow-hidden rounded-md border-border/60 bg-card transition-colors hover:border-accent/50 hover:bg-muted/20"
              >
                <div className={cn('flex gap-4', view === 'cards' ? 'flex-col' : 'items-start p-3')}>
                  {view === 'cards' && hasVisualPreview && (
                    <div className="relative flex h-20 items-center justify-center overflow-hidden border-b border-border/50 bg-muted/15 sm:h-24">
                      <DraftThumbnail draft={draft} Icon={Icon} />
                      {isRecording && <span className="absolute bottom-3 left-3 rounded-full border border-border/60 bg-background/90 px-2.5 py-1 font-code text-[9px] font-bold uppercase tracking-widest text-foreground">{durationLabel(draft.durationSeconds)}</span>}
                    </div>
                  )}
                  {view === 'cards' && !hasVisualPreview && (
                    <div className="noesis-work-paper" aria-hidden="true">
                      <span className="noesis-work-paper__title">{draft.title || 'Untitled'}</span>
                      <span className="noesis-work-paper__text">{text ? text.slice(0, 320) : 'A blank page.'}</span>
                    </div>
                  )}
                  {view === 'cards' && !hasVisualPreview && linkCount > 0 && (
                    <div className="noesis-work-roots">
                      {[
                        { tone: 'encounter', count: draft.sourceIds?.length, noun: 'source' },
                        { tone: 'outline', count: draft.conceptTags?.length, noun: 'concept' },
                        { tone: 'examine', count: draft.questionIds?.length, noun: 'inquiry' },
                        { tone: 'claim', count: draft.beliefIds?.length, noun: 'position' },
                      ].map(({ tone, count, noun }) => count ? (
                        <span key={noun} data-stage-tone={tone}>
                          {count} {count === 1 ? noun : noun === 'inquiry' ? 'inquiries' : noun + 's'}
                        </span>
                      ) : null)}
                    </div>
                  )}
                  <div className={cn('min-w-0 flex-1', view === 'cards' ? 'p-4' : 'py-1')}>
                    <div className="flex min-w-0 items-start gap-3">
                      {!hasVisualPreview && <div className="flex size-9 shrink-0 items-center justify-center rounded-[var(--card-radius)] border border-border/60 text-accent"><Icon className="size-4" aria-hidden="true" /></div>}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-code text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{categoryLabel}</span>
                          <StageBadge type="work" stage={draft.stage} status={draft.status} />
                          <Badge variant="outline" className="rounded-full border-border/70 font-code text-[8px] uppercase tracking-wider">{draft.status}</Badge>
                          {draft.externalDoc && <Cloud className="size-3.5 text-accent" aria-label="External document linked" />}
                        </div>
                        <h2 className="mt-2 break-words font-headline text-xl font-bold italic text-foreground transition-colors group-hover:text-accent">
                          <button type="button" onClick={() => openDraft(draft)} className="text-left outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
                            {draft.title || 'Untitled work'}
                          </button>
                        </h2>
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{text || 'A blank creative surface waiting for its first mark.'}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-2 font-code text-[9px] uppercase tracking-wider text-muted-foreground">
                      {categoryLabel === 'Writing' || draft.workCategory === 'writing' ? <span>{wordCount(draft)} words</span> : null}
                      {isRecording ? <span>{durationLabel(draft.durationSeconds)}</span> : null}
                      {linkCount > 0 && (view !== 'cards' || hasVisualPreview) && <span>{linkCount} linked</span>}
                      <span>{updatedLabel(draft.dateUpdated)}</span>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/40 pt-3">
                      <div className="flex min-w-0 flex-wrap gap-1.5">
                        {(draft.conceptTags || []).slice(0, 3).map((tag) => <Badge key={tag} variant="secondary" className="rounded-full bg-muted/45 font-code text-[8px] uppercase tracking-wider text-muted-foreground">{tag}</Badge>)}
                        {documentToolCount(draft) > 0 && <Badge variant="secondary" className="rounded-full bg-accent/8 font-code text-[8px] uppercase tracking-wider text-accent">{documentToolCount(draft)} {documentToolCount(draft) === 1 ? 'tool' : 'tools'}</Badge>}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button onFocus={(event) => { renameTrigger.current = event.currentTarget; }} type="button" variant="ghost" size="icon" className="relative z-10 size-10 shrink-0 rounded-md text-muted-foreground" aria-label={`More actions for ${draft.title || 'work'}`}>
                            <MoreVertical className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
                          <DropdownMenuItem onSelect={() => startRename(draft)}><PencilLine className="mr-2 size-4" /> Rename</DropdownMenuItem>
                          <CopyRecordLink target={{ type: 'work', view: 'writing', id: draft.id }} />
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleteTarget(draft)}>
                            <Trash2 className="mr-2 size-4" /> Delete work
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
          </div>
        </>
      )}

      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => { if (!open && !renaming) setRenameTarget(null); }}>
        <DialogContent aria-describedby={undefined} onCloseAutoFocus={(event) => {
          if (renameTrigger.current?.isConnected) {
            event.preventDefault();
            renameTrigger.current.focus();
          }
        }}>
          <DialogHeader><DialogTitle>Rename work</DialogTitle></DialogHeader>
          <form onSubmit={saveTitle} className="grid gap-4">
            <label className="grid gap-2 text-sm font-medium">
              Title
              <Input value={titleInput} onFocus={(event) => event.target.select()} disabled={renaming}
                onChange={(event) => setTitleInput(event.target.value)} />
            </label>
            {renameError && <p role="alert" className="text-sm text-destructive">{renameError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={renaming} onClick={() => setRenameTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={renaming || !titleInput.trim() || titleInput.trim() === renameTarget?.title}>
                {renaming ? 'Saving…' : 'Save title'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-2xl rounded-lg border-border/60 bg-card">
          <DialogHeader><DialogTitle className="font-headline text-3xl italic">Start a work</DialogTitle><DialogDescription className="italic">Choose a creative surface. Structure and links can come later.</DialogDescription></DialogHeader>
          <div className="grid gap-3 pt-3 sm:grid-cols-3">
            <LauncherButton icon={PencilLine} title="Document" description="A normal page for typing and drawing. Add thinking tools only when they help." onClick={() => openNewDraft('essay', 'blank_paper')} />
            <LauncherButton icon={NotebookPen} title="Note" description="A lightweight text, voice, or talk-to-text capture." onClick={() => { setAddOpen(false); setNoteOpen(true); }} />
            <LauncherButton icon={Camera} title="Recording" description="A recording workspace with permissions, preview, retake, and save." onClick={() => openNewDraft('recording')} />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent className="max-w-xl rounded-lg border-border/60 bg-card">
          <DialogHeader><DialogTitle className="font-headline text-3xl italic">Choose a note</DialogTitle><p className="text-sm italic text-muted-foreground">Keep the note small and let it become something larger only when it needs to.</p></DialogHeader>
          <div className="space-y-2 pt-3">{NOTE_OPTIONS.map((option) => <button key={option.type} type="button" onClick={() => openNewDraft(option.type)} className="flex w-full items-center gap-3 rounded-xl border border-border/60 bg-background p-4 text-left transition-colors hover:border-accent/45 hover:bg-accent/5"><NotebookPen className="size-5 shrink-0 text-accent" /><span><span className="block font-headline text-xl font-bold italic">{option.title}</span><span className="block text-sm text-muted-foreground">{option.description}</span></span></button>)}</div>
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete this work?"
        description={`This removes “${deleteTarget?.title || 'Untitled work'}” from Works. Linked sources, positions, inquiries, and history remain.`}
        confirmLabel="Delete work"
        destructive
        onConfirm={async () => { if (deleteTarget) await onDeleteDraft(deleteTarget.id); setDeleteTarget(null); }}
      />
    </div>
  );
}

function LauncherButton({ icon: Icon, title, description, onClick }: { icon: React.ComponentType<{ className?: string }>; title: string; description: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="group rounded-[var(--card-radius)] border border-border/60 bg-background p-4 text-left transition-colors hover:border-accent/50 hover:bg-muted/20"><div className="flex items-start gap-3"><Icon className="mt-0.5 size-5 shrink-0 text-accent" /><span><span className="block font-headline text-xl font-bold italic text-foreground group-hover:text-accent">{title}</span><span className="mt-1 block text-sm leading-5 text-muted-foreground">{description}</span></span></div></button>;
}
