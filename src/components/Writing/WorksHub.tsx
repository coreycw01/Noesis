"use client";

import { CreateButton } from '@/components/shared/CreateButton';
import React, { useMemo, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import {
  Camera,
  CirclePlay,
  Cloud,
  Mic,
  MoreVertical,
  NotebookPen,
  PencilLine,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import { useCollectionView } from '@/hooks/use-collection-view';
import { CollectionMenu, CollectionViewSwitch } from '@/components/shared/CollectionMenu';
import { COLLECTION_GRID } from '@/components/shared/collection-grid';
import { lastEdited } from '@/lib/last-touched';
import { activateEntityOnKey, isEntitySurfaceClick } from '@/lib/entity-activation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FilterToolbar, SortPill } from '@/components/shared/FilterToolbar';
import { PageEmptyState } from '@/components/shared/PageState';
import { PageHeader } from '@/components/shared/PageHeader';
import type { Draft, DraftStatus, DraftType, Media, Question, UserPreferences, VaultEntry, WorkCategory, WritingStyle } from '@/lib/types';
import { DRAFT_LABELS, today, workCategoryForDraft } from '@/lib/readex';
import { searchMatches } from '@/lib/search';
import { compareLatestWorkTimestamp } from '@/lib/work-activity';
import { cn } from '@/lib/utils';
import { usePrivateAssetUrl } from '@/hooks/use-private-asset-url';
import { StageBadge } from '@/components/shared/StageBadge';
import { NOESIS_ICONS } from '@/lib/noesis-icons';

type HubCategory = WorkCategory | 'all';
type HubStatus = 'all' | 'needs_revision' | 'external_docs' | DraftStatus;
type HubSort = 'edited' | 'opened' | 'created' | 'title';

interface WorksHubProps {
  drafts: Draft[];
  media: Media[];
  vault: VaultEntry[];
  questions: Question[];
  writingDefaults: UserPreferences['writingDefaults'];
  onAddDraft: (data: Partial<Draft>) => Promise<Draft>;
  onDeleteDraft: (id: string) => void;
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
  { value: 'needs_revision', label: 'In revision' },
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
  return draft.status === 'revising';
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
  if (category === 'writing') return NOESIS_ICONS.work;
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

export function WorksHub({ drafts, media, vault, questions, writingDefaults, onAddDraft, onDeleteDraft, onNavigate }: WorksHubProps) {
  const { toast } = useToast();
  const creatingRef = React.useRef(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<HubCategory>('all');
  const [status, setStatus] = useState<HubStatus>('all');
  const [sort, setSort] = useState<HubSort>('edited');
  const collectionView = useCollectionView('works');
  const { view } = collectionView;
  const [addOpen, setAddOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Draft | null>(null);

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
        : sort === 'opened'
          ? a.lastOpenedAt || ''
          : a.dateUpdated;
      const right = sort === 'created'
        ? b.dateCreated
        : sort === 'opened'
          ? b.lastOpenedAt || ''
          : b.dateUpdated;
      return compareLatestWorkTimestamp(left, right);
    });
  }, [category, drafts, media, questions, search, sort, status, vault]);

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

  const edited = useMemo(() => lastEdited('work', drafts, (draft) => draft.title), [drafts]);

  return (
    <div className="noesis-page noesis-works-studio max-w-none text-foreground" data-noesis-identity="studio">
      <PageHeader
        title="Works"
        mobileActionsInToolbar
        collection={collectionView.def}
        menu={<CollectionMenu state={collectionView} />}
        showRecent={collectionView.showRecent}
        edited={edited}
        description="Develop ideas through documents, notes, recordings, and visual thinking on the page."
        meta={(
          <span className="noesis-eyebrow font-bold text-muted-foreground">
            {counts.total} {counts.total === 1 ? 'work' : 'works'} · {counts.writing} {counts.writing === 1 ? 'writing' : 'writings'} · {counts.notes} {counts.notes === 1 ? 'note' : 'notes'} · {counts.revision} in revision
          </span>
        )}
        actions={(
          <CreateButton label="New work" onClick={() => setAddOpen(true)} />
        )}
      />

      <FilterToolbar
        search={search}
        mobileAction={<CreateButton compact label="New work" onClick={() => setAddOpen(true)} />}
        onSearchChange={setSearch}
        searchPlaceholder="Search works, concepts, sources..."
        resultCount={visibleDrafts.length}
        sortControl={<SortPill label="Sort works" value={sort} onChange={setSort} options={[{ value: 'edited', label: 'Last edited' }, { value: 'opened', label: 'Last opened' }, { value: 'created', label: 'Date created' }, { value: 'title', label: 'Alphabetical' }]} />}
        resultLabel="works"
        activeFilterLabels={activeFilterLabels}
        onClear={clearFilters}
        clearDisabled={!hasFilters}
        viewControl={<CollectionViewSwitch state={collectionView} />}
        className="mb-5"
      >
        <Select value={category} onValueChange={(value) => setCategory(value as HubCategory)}>
          <SelectTrigger className="h-9 w-36 rounded-full border-border/50 bg-card noesis-eyebrow noesis-eyebrow--sm shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((item) => <SelectItem key={item.value} value={item.value} className="noesis-eyebrow">{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(value) => setStatus(value as HubStatus)}>
          <SelectTrigger className="h-9 w-40 rounded-full border-border/50 bg-card noesis-eyebrow noesis-eyebrow--sm shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((item) => <SelectItem key={item.value} value={item.value} className="noesis-eyebrow">{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </FilterToolbar>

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
                        <TableCell className="hidden noesis-eyebrow noesis-eyebrow--sm text-muted-foreground lg:table-cell">{categoryLabel}</TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <div className="flex flex-wrap gap-1.5">
                            <StageBadge type="work" stage={draft.stage} status={draft.status} />
                            <Badge variant="outline" className="rounded-full border-border/70 noesis-eyebrow noesis-eyebrow--sm">{draft.status}</Badge>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-sm text-muted-foreground xl:table-cell">{linkCount}</TableCell>
                        <TableCell className="hidden noesis-eyebrow noesis-eyebrow--sm text-muted-foreground xl:table-cell">{updatedLabel(draft.dateUpdated)}</TableCell>
                        <TableCell className="px-1">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button type="button" variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`More actions for ${draft.title || 'work'}`}>
                                <MoreVertical className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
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

          {/* A card stands for the work, not for how much of it is written: its
              name once, its opening lines, and what it draws on. */}
          {view === 'cards' && <div className={COLLECTION_GRID}>
          {visibleDrafts.map((draft) => {
            const Icon = workIcon(draft);
            const text = cleanText(draft);
            const isRecording = draft.type === 'recording' || draft.type === 'voice_note';
            const category = draft.workCategory || workCategoryForDraft(draft.type);
            const hasVisualPreview = category === 'drawing' || category === 'recording';
            const words = wordCount(draft);
            const facts = [
              isRecording ? durationLabel(draft.durationSeconds) : category === 'writing' && `${words} ${words === 1 ? 'word' : 'words'}`,
              ...([[draft.sourceIds, 'source', 'sources'], [draft.conceptTags, 'concept', 'concepts'], [draft.questionIds, 'inquiry', 'inquiries'], [draft.beliefIds, 'position', 'positions']] as const)
                .map(([linked, one, many]) => linked?.length ? `${linked.length} ${linked.length === 1 ? one : many}` : ''),
              documentToolCount(draft) > 0 && `${documentToolCount(draft)} ${documentToolCount(draft) === 1 ? 'tool' : 'tools'}`,
            ].filter(Boolean);
            return (
              <Card key={draft.id} className="noesis-work-card group relative" data-kind-tone="work">
                <span className="noesis-work-leaf" aria-hidden="true">
                  {hasVisualPreview ? <DraftThumbnail draft={draft} Icon={Icon} />
                    /* A small page, written on as far as the work is. */
                    : Array.from({ length: 7 }, (_, line) => <i key={line} data-inked={line < Math.ceil(Math.sqrt(words) / 4) || undefined} />)}
                </span>
                <div className="min-w-0">
                  <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 pr-9">
                    <Icon className="size-3.5 shrink-0 text-[hsl(var(--stage))]" aria-hidden="true" />
                    <span className="noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground">{workLabel(draft)}</span>
                    <Badge variant="outline" className="rounded-full border-border/70 noesis-eyebrow noesis-eyebrow--sm">{draft.status}</Badge>
                    {draft.externalDoc && <Cloud className="size-3.5 text-accent" aria-label="External document linked" />}
                  </div>
                  <h2 className="mt-1 line-clamp-2 break-words font-headline text-lg font-semibold italic leading-snug transition-colors group-hover:text-accent">
                    <button type="button" onClick={() => openDraft(draft)} className="text-left outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
                      {draft.title || 'Untitled work'}
                    </button>
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">{text || 'A blank page, waiting for its first line.'}</p>
                  <p className="mt-2 text-xs text-muted-foreground">{[...facts, updatedLabel(draft.dateUpdated)].join(' · ')}</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" className="absolute right-1.5 top-1.5 z-10 size-10 text-muted-foreground" aria-label={`More actions for ${draft.title || 'work'}`}>
                      <MoreVertical className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleteTarget(draft)}>
                      <Trash2 className="mr-2 size-4" /> Delete work
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </Card>
            );
          })}
          </div>}
        </>
      )}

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
