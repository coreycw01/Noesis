
"use client";

import { aiDepthFor } from '@/lib/ai-depth';
import { workspaceScrollBehavior } from '@/lib/appearance';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { persistedConceptRecords } from '@/lib/workspace-counts';
import { LabeledField } from '@/components/shared/LabeledField';
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen, ChevronDown, Edit, Plus, Scale, Trash2, MoreHorizontal } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ConceptTagPicker } from '@/components/ConceptTagPicker';
import { SourceLinker } from '@/components/SourceLinker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Concept, Draft, Insight, Media, PhilosophicalLink, PhilosophicalLinkType, Practice, Question, TimelineEvent, VaultEntry } from '@/lib/types';
import { conceptKey, conceptRelated, conceptTerms, UNSORTED_CONCEPT } from '@/lib/readex';
import { CONCEPT_NAME_WORD_LIMIT, conceptNameFits } from '@/lib/concept-name';
import { cn } from '@/lib/utils';
import { activateEntityOnKey, isEntitySurfaceClick } from '@/lib/entity-activation';
import { NOESIS_ICONS } from '@/lib/noesis-icons';

const ConceptIcon = NOESIS_ICONS.concept;
import { StageBadge } from '@/components/shared/StageBadge';
import { computeConceptDiagnosis, CLARITY_BG } from '@/lib/clarity';
import type { ClarityLevel } from '@/lib/clarity';
import { ConceptDiagnosisBars } from '@/components/Concepts/ConceptDiagnosisBars';
import { ConceptConnectionStrip, conceptConnectionCounts } from '@/components/Concepts/ConceptConnectionStrip';
import { ConceptConnectionsButton } from '@/components/Concepts/ConceptConnectionsButton';
import { CONCEPT_DRAG_TYPE, ConceptBoundaryMap } from '@/components/Concepts/ConceptBoundaryMap';
import { addConceptBoundaryExample, CONCEPT_BOUNDARY_ZONES, type BoundaryZone } from '@/lib/concept-boundary-findings';
import { FooterSection, NextMove, RecordFooter, RecordHeader, RecordPage, RecordSection } from '@/components/shared/record/RecordPage';
import { FooterSection, RecordFooter, RecordHeader, RecordPage, RecordSection } from '@/components/shared/record/RecordPage';
import { ForgeLaunchLink } from '@/components/Exercises/ForgeLaunchLink';
import { Connections, Tool, ToolsBand } from '@/components/shared/record/RecordParts';
import { COLLECTION_GRID } from '@/components/shared/collection-grid';
import { InstrumentWorkbench } from '@/components/shared/record/InstrumentWorkbench';
import { ItemHistoryTimeline } from '@/components/shared/record/ItemHistoryPanel';
import { ItemWorkspace } from '@/components/shared/record/ItemWorkspace';
import { Eyebrow } from '@/components/ui/eyebrow';
import { Pill, PillRow } from '@/components/ui/pill';
import { SectionEmpty } from '@/components/shared/SectionEmpty';
import { ConceptBoundaryBench } from '@/components/Concepts/ConceptBoundaryBench';
import { ConceptTestBench } from '@/components/Concepts/ConceptTestBench';
import { conceptAttentionReason } from '@/lib/concept-attention';
import { useToast } from '@/hooks/use-toast';
import { usePersistentView } from '@/hooks/use-persistent-view';
import { FilterToolbar, SortPill, ViewModeToggle } from '@/components/shared/FilterToolbar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useEntityViewPreference } from '@/hooks/use-entity-view-preference';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { DetailLabel } from '@/components/shared/PageHeader';
import { PageHeader } from '@/components/shared/PageHeader';
import { openNoesisObjectPreview } from '@/lib/noesis-object-preview';
import { ContextualAiDocument, ContextualAiPanel } from '@/components/ai/ContextualAiPanel';
import { AiAssistedHistory } from '@/components/ai/AiAssistedHistory';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { ContextualAiAction } from '@/lib/contextual-ai';
import { conceptReviewTarget, type ConceptReviewApproval } from '@/lib/concept-ai-review';
import { AiProvenanceBadge } from '@/components/ai/AiProvenanceBadge';
import type { AiSettings } from '@/lib/types';

interface ConceptEncyclopediaProps {
  concepts: Concept[];
  media: Media[];
  insights: Insight[];
  vault: VaultEntry[];
  drafts: Draft[];
  practices: Practice[];
  questions: Question[];
  timeline: TimelineEvent[];
  onAddConcept: (data: Partial<Concept>) => void | boolean | Promise<void | boolean>;
  onUpdateConcept: (concept: Concept, approval?: ConceptReviewApproval) => void | Promise<void>;
  onDeleteConcept: (id: string) => void;
  onCreateIdea: (data: { title: string; body: string; tags: string[]; sourceIds: string[] }) => void;
  onCreateLink?: (data: Partial<PhilosophicalLink>, options?: { creationMethod?: string }) => void;
  focusedConceptId?: string | null;
  onOpenConceptRoute?: (id: string | null) => void;
  aiSettings?: AiSettings;
}

type ConceptListView = 'all' | 'recent' | 'needs_attention' | 'connected' | 'undefined' | 'contested' | 'duplicates' | 'transformed' | 'neglected';

type ConceptListRow = {
  name: string;
  concept: Concept;
  related: ReturnType<typeof conceptRelated>;
  diagnosis: ReturnType<typeof computeConceptDiagnosis>;
  maturity: ConceptMaturity;
  connectionCount: number;
  lastActiveAt: number;
  why: string;
  possibleDuplicates: string[];
  repairFlags: ConceptRepairFlag[];
  attentionReason: string;
};

type ConceptTensionDecision = Extract<PhilosophicalLinkType, 'coheres' | 'contradicts' | 'refines'>;
type ConceptListField = 'aliases' | 'opposedTo' | 'notSameAs' | 'examples' | 'counterexamples';
/* The same five stops the Inquiry and Position workbenches have: the record
   itself, the tools you use on it, and where it stands. */
const CONCEPT_STOPS = [
  { id: 'con-define', label: 'Definition' },
  { id: 'con-tools', label: 'Thinking tools', expandable: false },
  { id: 'con-boundary', label: 'Boundary' },
  { id: 'con-relations', label: 'Relations' },
  { id: 'con-stands', label: 'Where it stands' },
];

const BOUNDARY_VIEWS = [
  { id: 'map' as const, label: 'Map', hint: 'Sort cases into fits, not sure, and doesn\u2019t fit.' },
  { id: 'bench' as const, label: 'Test bench', hint: 'One case at a time: does the definition decide it?' },
];

const RELATION_FIELDS: ConceptListField[] = ['aliases', 'notSameAs', 'opposedTo'];
const SPLIT_RELATION_ZONES = [
  { field: 'aliases', title: 'Same as', hint: 'Synonyms', tone: 'act' },
  { field: 'opposedTo', title: 'Opposed to', hint: 'Opposites and rivals', tone: 'claim' },
  { field: 'notSameAs', title: 'Not the same as', hint: 'Easily confused, but different', tone: 'outline' },
] as const;
// Relations are read as a widening distance from the concept, in the semantic
// status colours: the same as it (ok), near but not it (caution), against it (problem).
const RELATION_TONES: Partial<Record<ConceptListField, string>> = { aliases: 'ok', notSameAs: 'caution', opposedTo: 'problem' };
type ConceptRepairFlag = {
  id: 'define' | 'boundaries' | 'examples' | 'evidence' | 'opposition' | 'practice' | 'drift' | 'duplicate' | 'neglected';
  label: string;
  detail: string;
  tone: 'urgent' | 'review' | 'growth' | 'stable';
};
type ConceptMaturity = {
  score: number;
  label: 'beginning' | 'emerging' | 'usable' | 'stable';
  nextStep: string;
  missing: string[];
};

const CONCEPT_LIST_VIEWS: Array<{ id: ConceptListView; label: string; description: string }> = [
  { id: 'all', label: 'All', description: 'Every defined concept in the vocabulary.' },
  { id: 'recent', label: 'Recently Active', description: 'Concepts with recent timeline movement or updated definitions.' },
  { id: 'needs_attention', label: 'Needs Attention', description: 'Contested concepts and undefined concepts already used in positions.' },
  { id: 'connected', label: 'Most Connected', description: 'Concepts carrying the most sources, positions, works, or practices.' },
  { id: 'undefined', label: 'Undefined', description: 'Concepts that need a working definition or boundary.' },
  { id: 'contested', label: 'Contested', description: 'Concepts under tension, challenge, or contradictory usage.' },
  { id: 'duplicates', label: 'Possible Duplicates', description: 'Concepts whose names, aliases, or boundaries overlap and may need distinction or merge review.' },
  { id: 'transformed', label: 'Transformed', description: 'Concepts whose meaning has changed or stabilized through revision.' },
  { id: 'neglected', label: 'Neglected', description: 'Concepts with meaningful links but little recent movement.' },
];

const RECENT_WINDOW_MS = 1000 * 60 * 60 * 24 * 30;
const NEGLECTED_WINDOW_MS = 1000 * 60 * 60 * 24 * 90;
const CONCEPT_TENSION_DECISIONS: Array<{ id: ConceptTensionDecision; label: string; description: string }> = [
  { id: 'coheres', label: 'Coheres', description: 'These positions can stand together.' },
  { id: 'contradicts', label: 'Contradicts', description: 'These positions oppose each other.' },
  { id: 'refines', label: 'Refines', description: 'One position clarifies or narrows the other.' },
];

function dateValue(value?: string) {
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
}

function conceptActivityDate(concept: Concept | undefined, events: TimelineEvent[]) {
  return Math.max(
    dateValue(concept?.dateUpdated || concept?.dateCreated),
    ...events.map((event) => dateValue(event.date))
  );
}

function conceptFingerprint(concept: Concept) {
  return Array.from(new Set([
    concept.name,
    ...(concept.aliases || []),
  ]
    .flatMap((value) => conceptKey(value).toLowerCase().split(/\s+/))
    .filter((token) => token.length > 3)));
}

function possibleDuplicateConcepts(concept: Concept, concepts: Concept[]) {
  const ownTerms = new Set(conceptFingerprint(concept));
  const ownNames = new Set([concept.name, ...(concept.aliases || [])].map(conceptKey).filter(Boolean));
  const distinguishes = (left: Concept, right: Concept) =>
    [...(left.notSameAs || []), ...(left.opposedTo || [])].some(value => conceptKey(value) === conceptKey(right.name));
  return concepts
    .filter(candidate => candidate.id !== concept.id && !distinguishes(concept, candidate) && !distinguishes(candidate, concept))
    .map((candidate) => {
      const candidateTerms = conceptFingerprint(candidate);
      const overlap = candidateTerms.filter((term) => ownTerms.has(term)).length;
      const nameMatch = [candidate.name, ...(candidate.aliases || [])].some(value => ownNames.has(conceptKey(value)));
      return { name: candidate.name, score: overlap + (nameMatch ? 3 : 0) };
    })
    .filter((candidate) => candidate.score >= 2)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 4)
    .map((candidate) => candidate.name);
}

function conceptRepairFlags({
  concept,
  related,
  diagnosis,
  connectionCount,
  lastActiveAt,
  possibleDuplicates,
}: {
  concept: Concept | undefined;
  related: ReturnType<typeof conceptRelated>;
  diagnosis: ReturnType<typeof computeConceptDiagnosis>;
  connectionCount: number;
  lastActiveAt: number;
  possibleDuplicates: string[];
}): ConceptRepairFlag[] {
  const flags: ConceptRepairFlag[] = [];
  if (!concept?.description?.trim() || concept.philosophyStatus === 'undefined' || diagnosis.clarity === 'beginning') {
    flags.push({ id: 'define', label: 'Define', detail: 'Write a provisional working definition before this concept carries more weight.', tone: 'urgent' });
  }
  if (!(concept?.notSameAs || []).length || !(concept?.counterexamples || []).length) {
    flags.push({ id: 'boundaries', label: 'Boundary', detail: 'Add distinctions or counterexamples so neighboring concepts do not collapse together.', tone: 'review' });
  }
  if (!(concept?.examples || []).length) {
    flags.push({ id: 'examples', label: 'Examples', detail: 'Add examples that clearly fit the concept.', tone: 'growth' });
  }
  if (related.sources.length + related.annotations.length === 0) {
    flags.push({ id: 'evidence', label: 'Evidence', detail: 'Anchor the concept in at least one source, annotation, or captured example.', tone: 'urgent' });
  }
  if (concept?.philosophyStatus === 'contested') {
    flags.push({ id: 'opposition', label: 'Contested', detail: 'Review the specific interpretations or boundaries in dispute.', tone: 'review' });
  }
  if (!related.practices.length && related.beliefs.length > 0) {
    flags.push({ id: 'practice', label: 'Untested', detail: 'Link a practice if this concept should change behavior or lived judgment.', tone: 'growth' });
  }
  if (diagnosis.evolving && !(related.events || []).some((event) => /definition|boundary|concept/i.test(`${event.eventType} ${event.reason || ''}`))) {
    flags.push({ id: 'drift', label: 'Drift', detail: 'Recent use changed; record what shifted in the definition.', tone: 'review' });
  }
  if (possibleDuplicates.length > 0) {
    flags.push({ id: 'duplicate', label: 'Overlap', detail: `Compare with ${possibleDuplicates.slice(0, 2).join(', ')} before merging or separating.`, tone: 'review' });
  }
  if (connectionCount > 0 && lastActiveAt > 0 && lastActiveAt < Date.now() - NEGLECTED_WINDOW_MS) {
    flags.push({ id: 'neglected', label: 'Neglected', detail: 'This concept has links but has not moved recently.', tone: 'growth' });
  }
  return flags;
}

function conceptMaturityScore({
  concept,
  related,
  repairFlags,
}: {
  concept: Concept | undefined;
  related: ReturnType<typeof conceptRelated>;
  repairFlags: ConceptRepairFlag[];
}): ConceptMaturity {
  const missing: string[] = [];
  let score = 0;

  if (concept?.description?.trim()) score += 1;
  else missing.push('working definition');

  if ((concept?.aliases || []).length || (concept?.notSameAs || []).length) score += 1;
  else missing.push('aliases or distinctions');

  if ((concept?.examples || []).length && (concept?.counterexamples || []).length) score += 1;
  else missing.push('examples and counterexamples');

  if (related.sources.length || related.annotations.length) score += 1;
  else missing.push('source evidence');

  if (related.beliefs.length || related.questions.length) score += 1;
  else missing.push('position or inquiry use');

  if (related.practices.length || related.drafts.length) score += 1;
  else missing.push('practice or work expression');

  const urgentFlags = repairFlags.filter((flag) => flag.tone === 'urgent').length;
  const adjustedScore = Math.max(0, score - urgentFlags);
  const label = adjustedScore >= 5
    ? 'stable'
    : adjustedScore >= 4
      ? 'usable'
      : adjustedScore >= 2
        ? 'emerging'
        : 'beginning';
  const nextStep = repairFlags[0]?.detail || (missing[0] ? `Add ${missing[0]}.` : 'Review definition history and keep it stable through use.');

  return { score: adjustedScore, label, nextStep, missing };
}

export function ConceptEncyclopedia(props: ConceptEncyclopediaProps) {
  const { concepts, media, insights, vault, drafts, practices = [], questions, timeline, onAddConcept, onUpdateConcept: persistConcept, onDeleteConcept, onCreateIdea, onCreateLink, focusedConceptId, onOpenConceptRoute, aiSettings } = props;
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useEntityViewPreference('concepts');
  // The prototype's list-and-detail split is the default way to browse concepts.
  const [cardLayout, setCardLayout] = usePersistentView<'split' | 'cards'>('noesis:concepts-card-layout', 'split', ['split', 'cards']);
  const [conceptOrder, setConceptOrder] = usePersistentView('noesis:concept-sort', 'auto', ['auto', 'name', 'newest', 'connected'] as const);
  const splitView = cardLayout === 'split';
  const [previewName, setPreviewName] = useState<string | null>(null);
  const [listView, setListView] = useState<ConceptListView>('all');
  const [localSelectedName, setSelectedName] = useState<string | null>(null);
  const focusedConcept = concepts.find((concept) => concept.id === focusedConceptId);
  const selectedName = onOpenConceptRoute ? focusedConcept?.name ?? null : localSelectedName;
  const [conceptWorkflowStep, setConceptWorkflowStep] = useState<'define' | 'boundaries' | 'diagnose' | 'connect' | 'history'>('boundaries');
  const [editing, setEditing] = useState<Concept | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [savingConcept, setSavingConcept] = useState(false);
  const conceptSaveLock = React.useRef(false);
  const [draftConcept, setDraftConcept] = useState<Partial<Concept>>({ name: '', description: '', sourceIds: [] });
  const [tensionDecisions, setTensionDecisions] = useState<Record<string, ConceptTensionDecision>>({});
  const [isDefinitionEditing, setIsDefinitionEditing] = useState(false);
  const [definitionDraft, setDefinitionDraft] = useState('');
  const definitionInput = React.useRef<HTMLTextAreaElement>(null);
  const [shelfQuery, setShelfQuery] = useState('');
  const [boundaryView, setBoundaryView] = useState<'map' | 'bench'>('map');
  const [dropField, setDropField] = useState<ConceptListField | null>(null);
  const [conceptListDrafts, setConceptListDrafts] = useState<Record<ConceptListField, string>>({
    aliases: '',
    opposedTo: '',
    notSameAs: '',
    examples: '',
    counterexamples: '',
  });
  const [deleteTarget, setDeleteTarget] = useState<Concept | null>(null);
  const { toast } = useToast();
  
  const allTerms = useMemo(() => conceptTerms(concepts, media, insights, vault, drafts, practices), [concepts, media, insights, vault, drafts, practices]);
  const countableConcepts = useMemo(() => persistedConceptRecords(concepts), [concepts]);
  const savingSplitConcepts = useRef(new Set<string>());
  const selectedRelated = useMemo(() => selectedName ? conceptRelated(selectedName, { media, insights, vault, drafts, practices, questions, timeline }) : null, [selectedName, media, insights, vault, drafts, practices, questions, timeline]);

  useEffect(() => {
    if (onOpenConceptRoute || !focusedConcept) return;
    if (focusedConcept && conceptKey(focusedConcept.name) !== conceptKey(selectedName || '')) {
      setSelectedName(focusedConcept.name);
    }
  }, [focusedConcept, onOpenConceptRoute, selectedName]);
  
  const conceptRows = useMemo<ConceptListRow[]>(() => {
    return allTerms
      .map((name) => {
      const isUnsorted = conceptKey(name) === conceptKey(UNSORTED_CONCEPT);
      if (isUnsorted) return null;
      const conceptDoc = countableConcepts.find(c => conceptKey(c.name) === conceptKey(name));
      if (!conceptDoc) return null;
      const related = conceptRelated(name, { media, insights, vault, drafts, practices, questions, timeline });
      const diagnosis = computeConceptDiagnosis(name, related, conceptDoc.description);
      const connectionCount = conceptConnectionCounts(related).reduce((sum, row) => sum + row.count, 0);
      const lastActiveAt = conceptActivityDate(conceptDoc, related.events);
      const isRecent = lastActiveAt > Date.now() - RECENT_WINDOW_MS;
      const isNeglected = connectionCount > 0 && lastActiveAt > 0 && lastActiveAt < Date.now() - NEGLECTED_WINDOW_MS;
      const isUndefined = !conceptDoc.description?.trim() || conceptDoc.philosophyStatus === 'undefined' || diagnosis.clarity === 'beginning';
      const isContested = conceptDoc.philosophyStatus === 'contested';
      const isTransformed = related.events.some((event) => /transform|revise|definition|changed/i.test(`${event.eventType} ${event.reason || ''}`));
      const possibleDuplicates = possibleDuplicateConcepts(conceptDoc, countableConcepts);
      const repairFlags = conceptRepairFlags({ concept: conceptDoc, related, diagnosis, connectionCount, lastActiveAt, possibleDuplicates });
      const maturity = conceptMaturityScore({ concept: conceptDoc, related, repairFlags });
      const attentionReason = conceptAttentionReason(conceptDoc, related.beliefs.length);
      const searchText = `${name} ${conceptDoc.description || ''} ${(conceptDoc.aliases || []).join(' ')} ${(conceptDoc.notSameAs || []).join(' ')} ${(conceptDoc.examples || []).join(' ')} ${(conceptDoc.counterexamples || []).join(' ')} ${JSON.stringify(related)}`.toLowerCase();
      const matchesSearch = !search || searchText.includes(search.toLowerCase());
      const matchesView =
        listView === 'all' ||
        (listView === 'recent' && isRecent) ||
        (listView === 'needs_attention' && Boolean(attentionReason)) ||
        (listView === 'connected' && connectionCount > 0) ||
        (listView === 'undefined' && isUndefined) ||
        (listView === 'contested' && isContested) ||
        (listView === 'duplicates' && possibleDuplicates.length > 0) ||
        (listView === 'transformed' && isTransformed) ||
        (listView === 'neglected' && isNeglected);
      if (!matchesSearch || !matchesView) return null;

      let why = 'Part of the current concept vocabulary.';
      if (listView === 'recent') why = lastActiveAt ? `Last moved ${new Date(lastActiveAt).toLocaleDateString()}.` : 'Recently updated definition or linked event.';
      if (listView === 'needs_attention') why = attentionReason;
      if (listView === 'connected') why = `${connectionCount} related record${connectionCount === 1 ? '' : 's'}.`;
      if (listView === 'undefined') why = 'Needs a clearer working definition or boundary test.';
      if (listView === 'contested') why = 'Marked contested on the concept.';
      if (listView === 'duplicates') why = `Possible overlap with ${possibleDuplicates.join(', ')}. Distinguish, alias, or merge manually.`;
      if (listView === 'transformed') why = 'Has revision or transformation signals in its history.';
      if (listView === 'neglected') why = 'Has meaningful links but little recent movement.';

      return { name, concept: conceptDoc, related, diagnosis, maturity, connectionCount, lastActiveAt, why, possibleDuplicates, repairFlags, attentionReason };
    })
    .filter((row): row is ConceptListRow => Boolean(row))
    .sort((a, b) => {
      if (conceptOrder === 'name') return a.name.localeCompare(b.name);
      if (conceptOrder === 'newest') return b.lastActiveAt - a.lastActiveAt || a.name.localeCompare(b.name);
      if (conceptOrder === 'connected') return b.connectionCount - a.connectionCount || a.name.localeCompare(b.name);
      if (listView === 'recent' || listView === 'transformed') return b.lastActiveAt - a.lastActiveAt;
      if (listView === 'needs_attention') return b.repairFlags.length - a.repairFlags.length || a.maturity.score - b.maturity.score;
      if (listView === 'connected') return b.connectionCount - a.connectionCount;
      if (listView === 'neglected') return a.lastActiveAt - b.lastActiveAt;
      if (listView === 'duplicates') return b.possibleDuplicates.length - a.possibleDuplicates.length || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
  }, [allTerms, countableConcepts, search, listView, conceptOrder, concepts, media, insights, vault, drafts, practices, questions, timeline]);
  const conceptFiltersActive = Boolean(search.trim() || listView !== 'all');
  const activeConceptFilterLabels = [
    search.trim() ? `Search: ${search.trim()}` : null,
    listView !== 'all' ? `View: ${CONCEPT_LIST_VIEWS.find((item) => item.id === listView)?.label || listView}` : null,
  ].filter(Boolean) as string[];
  const clearConceptFilters = () => {
    setSearch('');
    setListView('all');
  };
  // The list already excludes tag-only placeholders and non-displayable
  // records. Its unfiltered default is the same user-ready set represented by
  // the shell count, so the page headline must use that set too.
  const primaryConceptViews = CONCEPT_LIST_VIEWS.filter((view) => ['all', 'recent', 'needs_attention', 'connected'].includes(view.id));
  const moreConceptViews = CONCEPT_LIST_VIEWS.filter((view) => !primaryConceptViews.some((primary) => primary.id === view.id));
  const moreConceptViewActive = moreConceptViews.some((view) => view.id === listView);

  const openEditor = (concept?: Concept) => {
    if (concept) {
      setEditing(concept);
      setDraftConcept({ 
        name: concept.name, 
        description: concept.description || '', 
        sourceIds: concept.sourceIds || [] 
      });
    } else {
      setEditing(null);
      setDraftConcept({ name: '', description: '', sourceIds: [] });
    }
    setEditorOpen(true);
  };

  const openConceptDetail = (name: string, concept?: Concept | null) => {
    setConceptWorkflowStep('define');
    if (onOpenConceptRoute && concept?.id) onOpenConceptRoute(concept.id);
    else setSelectedName(name);
  };

  const onUpdateConcept = async (concept: Concept) => {
    try {
      await persistConcept(concept);
      return true;
    } catch {
      toast({ title: 'Concept not saved', description: 'Your changes are still available. Please retry.', variant: 'destructive' });
      return false;
    }
  };

  const validConceptName = Boolean(draftConcept.name?.trim() && (draftConcept.name.trim() === editing?.name || conceptNameFits(draftConcept.name)));
  const saveConcept = async () => {
    const name = (draftConcept.name || '').trim();
    if (!validConceptName || conceptSaveLock.current) return;
    conceptSaveLock.current = true;
    setSavingConcept(true);
    try {
      if (editing) {
        if (!await onUpdateConcept({
          ...editing,
          name,
          description: draftConcept.description || '',
          sourceIds: draftConcept.sourceIds || [],
          dateUpdated: new Date().toISOString()
        })) return;
      } else {
        const saved = await onAddConcept({
          name,
          description: draftConcept.description || '',
          sourceIds: draftConcept.sourceIds || [],
          createdFrom: 'manual'
        });
        if (saved === false) throw new Error('Concept was not persisted.');
      }
      setEditing(null);
      setEditorOpen(false);
      setDraftConcept({ name: '', description: '', sourceIds: [] });
    } catch {
      toast({ title: 'Concept not saved', description: 'Your draft is still here. Please retry.', variant: 'destructive' });
    } finally { conceptSaveLock.current = false; setSavingConcept(false); }
  };

  const conceptEditorDialog = (
    <Dialog open={editorOpen} onOpenChange={(open) => { setEditorOpen(open); if (!open) { setEditing(null); setDraftConcept({ name: '', description: '', sourceIds: [] }); } }}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto rounded-2xl border-none bg-card shadow-2xl">
        <DialogHeader><DialogTitle className="font-headline text-2xl italic">{editing ? 'Edit Concept' : 'New Concept'}</DialogTitle></DialogHeader>
        <div className="space-y-6 pt-2">
          <LabeledField label="Concept name"><Input value={draftConcept.name} aria-invalid={!!draftConcept.name?.trim() && !validConceptName} onChange={(event) => setDraftConcept((previous) => ({ ...previous, name: event.target.value }))} /></LabeledField>
          {!!draftConcept.name?.trim() && !validConceptName && <p className="text-sm text-destructive">Use up to {CONCEPT_NAME_WORD_LIMIT} words for the name. Put more detail in the definition.</p>}
          <LabeledField label="Definition"><Textarea value={draftConcept.description} onChange={(event) => setDraftConcept((previous) => ({ ...previous, description: event.target.value }))} className="min-h-[120px]" placeholder="What does this concept mean to you? How do you understand it?" /></LabeledField>
          <SourceLinker media={media} selectedIds={draftConcept.sourceIds || []} onToggle={(id) => toggleConceptSource(id)} label="Linked sources" />
        </div>
        <DialogFooter className="gap-2 pt-4">
          {editing && <Button variant="destructive" disabled={savingConcept} onClick={() => { setEditorOpen(false); setDeleteTarget(editing); }}><Trash2 className="mr-2 size-4" />Delete</Button>}
          <Button onClick={saveConcept} disabled={savingConcept || !validConceptName}>{savingConcept ? 'Saving…' : 'Save concept'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  const conceptDeleteDialog = (
    <ConfirmActionDialog
      open={Boolean(deleteTarget)}
      onOpenChange={(open) => {
        if (!open) setDeleteTarget(null);
      }}
      title="Delete concept?"
      description={`This removes "${deleteTarget?.name || 'this concept'}" from Concepts. Linked sources, inquiries, positions, works, and Evolution history will remain.`}
      confirmLabel="Delete Concept"
      destructive
      onConfirm={() => {
        if (!deleteTarget) return;
        onDeleteConcept(deleteTarget.id);
        if (selectedName && conceptKey(selectedName) === conceptKey(deleteTarget.name)) {
          setSelectedName(null);
          setIsDefinitionEditing(false);
          onOpenConceptRoute?.(null);
        }
        setEditing(null);
        setEditorOpen(false);
        setDeleteTarget(null);
      }}
    />
  );

  const toggleConceptSource = (id: string) => {
    setDraftConcept(prev => {
      const current = prev.sourceIds || [];
      const next = current.includes(id) ? current.filter(s => s !== id) : [...current, id];
      return { ...prev, sourceIds: next };
    });
  };

  const resolveConceptTension = (conceptName: string, a: VaultEntry, b: VaultEntry, type: ConceptTensionDecision) => {
    const decisionKey = `${a.id}-${b.id}`;
    setTensionDecisions((prev) => ({ ...prev, [decisionKey]: type }));
    onCreateLink?.({
      fromType: 'position',
      fromId: a.id,
      fromLabel: a.title || a.statement,
      toType: 'position',
      toId: b.id,
      toLabel: b.title || b.statement,
      type,
      note: `Concept tension review for "${conceptName}": ${a.title || a.statement} ${type.replace(/_/g, ' ')} ${b.title || b.statement}.`,
      createdFrom: 'manual',
      acceptedByUser: true,
    }, { creationMethod: 'concept_tension_resolution' });
    toast({
      title: 'Relationship recorded',
      description: `${type.replace(/_/g, ' ')} link created between these positions.`,
    });
  };

  // ── Full concept detail page ──────────────────────────────────────
  if (selectedName && selectedRelated) {
    const r = selectedRelated;
    const concept = concepts.find((c) => conceptKey(c.name) === conceptKey(selectedName));
    const sortedEvents = [...r.events].sort((a, b) => b.date.localeCompare(a.date));
    const diagnosis = computeConceptDiagnosis(selectedName, r, concept?.description);
    const linkedConceptNames = Array.from(new Set([
      ...(concept?.links || []),
      ...diagnosis.areasToReview,
      ...r.annotations.flatMap((annotation) => annotation.conceptTags || annotation.source.tags || []),
      ...r.beliefs.flatMap((belief) => belief.tags || []),
      ...r.drafts.flatMap((draft) => draft.conceptTags || []),
      ...r.practices.flatMap((practice) => practice.conceptTags || []),
    ]
      .filter((name) => conceptKey(name) && conceptKey(name) !== conceptKey(selectedName))))
      .slice(0, 10);
    const driftEvents = sortedEvents.filter((event) => /concept|definition|revise|transform|changed/i.test(`${event.eventType} ${event.reason || ''}`));

    const back = () => {
      setSelectedName(null);
      setIsDefinitionEditing(false);
      onOpenConceptRoute?.(null);
    };

    const startDefinitionEdit = () => {
      if (!isDefinitionEditing) setDefinitionDraft(concept?.description || '');
      setIsDefinitionEditing(true);
    };

    const reviewDefinition = () => {
      if (!concept) return;
      startDefinitionEdit();
      window.requestAnimationFrame(() => definitionInput.current?.focus());
    };

    const saveInlineDefinition = async () => {
      if (!concept) return;
      const description = definitionDraft.trim();
      if (!await onUpdateConcept({
        ...concept,
        description,
        philosophyStatus: description ? (concept.philosophyStatus === 'undefined' ? 'emerging' : concept.philosophyStatus) : 'undefined',
        dateUpdated: new Date().toISOString(),
      })) return;
      setIsDefinitionEditing(false);
      toast({ title: 'Definition updated', description: 'The concept definition was revised in place.' });
    };

    const updateConceptListField = (field: ConceptListField, nextValues: string[]) => {
      if (!concept) return;
      const normalized = Array.from(new Set(nextValues.map((value) => value.trim()).filter(Boolean)));
      onUpdateConcept({
        ...concept,
        [field]: normalized,
        philosophyStatus: concept.philosophyStatus === 'undefined' && normalized.length ? 'emerging' : concept.philosophyStatus,
        dateUpdated: new Date().toISOString(),
      });
    };

    const otherConceptNames = Array.from(new Set(concepts.map((item) => item.name).filter((name) => name && conceptKey(name) !== conceptKey(selectedName)))).sort((a, b) => a.localeCompare(b));
    const shelfConcepts = otherConceptNames.filter((name) => !shelfQuery.trim() || name.toLowerCase().includes(shelfQuery.trim().toLowerCase())).slice(0, 40);

    const addConceptListItem = (field: ConceptListField) => {
      const value = conceptListDrafts[field]?.trim();
      if (!concept || !value) return;
      updateConceptListField(field, [...(concept[field] || []), value]);
      setConceptListDrafts((prev) => ({ ...prev, [field]: '' }));
      toast({ title: 'Concept boundary updated', description: `${value} was added to ${selectedName}.` });
    };

    const removeConceptListItem = (field: ConceptListField, value: string) => {
      if (!concept) return;
      updateConceptListField(field, (concept[field] || []).filter((item) => item !== value));
    };

    const conceptLanguageSections: Array<{ field: ConceptListField; title: string; prompt: string; placeholder: string }> = [
      { field: 'aliases', title: 'Same as', prompt: 'Synonyms and close neighbours: other words you use for this concept.', placeholder: 'Add a synonym' },
      { field: 'notSameAs', title: 'Not the same as', prompt: 'Easily confused, but different: neighbours this should not collapse into.', placeholder: 'Add a distinction' },
      { field: 'opposedTo', title: 'Opposed to', prompt: 'Opposites and rivals: what this concept stands against.', placeholder: 'Add an opposite' },
      { field: 'examples', title: 'Examples', prompt: 'Examples that clearly fit the concept.', placeholder: 'Add example' },
      { field: 'counterexamples', title: 'Counterexamples', prompt: 'Examples that do not fit the definition.', placeholder: 'Add counterexample' },
    ];
    const previewSource = (source: Media, reason = 'This source feeds the current concept.') => {
      openNoesisObjectPreview({
        id: `concept-source-${source.id}`,
        label: source.title,
        section: 'Related Source',
        description: source.description || source.creator || 'Source linked to this concept.',
        view: 'library',
        targetId: source.id,
        targetType: 'source',
        objectType: source.type || 'source',
        kind: 'object',
        intellectualStage: 'Encounter',
        hierarchyLevel: 'Raw',
        activityClass: 'orientation',
        currentState: source.status || 'source',
        summary: source.description || source.capture?.after?.coreArgument || source.capture?.before?.reasonForAdding || '',
        connectedConcepts: source.tags || [selectedName],
        relatedObjects: [selectedName],
        lastChangedAt: source.dateUpdated || source.dateAdded,
        matchedBecause: reason,
        quickActionLabel: 'Open Source',
      });
    };

    const previewInquiry = (question: Question) => {
      openNoesisObjectPreview({
        id: `concept-inquiry-${question.id}`,
        label: question.text,
        section: 'Related Inquiry',
        description: question.answer || 'Open question connected to this concept.',
        view: 'questions',
        targetId: question.id,
        targetType: 'inquiry',
        objectType: 'inquiry',
        kind: 'object',
        intellectualStage: 'Question',
        hierarchyLevel: 'Interpretive',
        activityClass: 'meaningful',
        thinkingEventHint: 'Opening or revising this inquiry should preserve its thinking history.',
        currentState: question.status || (question.answer ? 'partially_answered' : 'open'),
        summary: question.answer || question.currentIntuition || question.whyItMatters || '',
        connectedConcepts: [selectedName],
        relatedObjects: (question.sourceIds || []).length ? (question.sourceIds || []).map((id) => `Source: ${id}`) : [selectedName],
        lastChangedAt: question.dateUpdated || question.dateCreated,
        matchedBecause: 'This inquiry depends on the concept boundary or its evidence.',
        quickActionLabel: 'Open Inquiry',
      });
    };

    const previewPosition = (entry: VaultEntry) => {
      openNoesisObjectPreview({
        id: `concept-position-${entry.id}`,
        label: entry.title || entry.statement,
        section: 'Related Position',
        description: entry.statement || entry.description || 'Position using this concept as judgment.',
        view: 'vault',
        targetId: entry.id,
        targetType: 'position',
        objectType: entry.type || 'position',
        kind: 'object',
        intellectualStage: 'Judge',
        hierarchyLevel: 'Judgment',
        activityClass: 'meaningful',
        thinkingEventHint: 'Position changes should create thinking events and update belief biography.',
        currentState: entry.status || 'active',
        summary: entry.description || entry.statement || '',
        connectedConcepts: entry.tags || [selectedName],
        relatedObjects: [...(entry.sourceIds || []).map((id: string) => `Source: ${id}`), selectedName],
        lastChangedAt: entry.dateUpdated || entry.dateCreated,
        matchedBecause: 'This position uses the selected concept as part of its claim or scope.',
        quickActionLabel: 'Open Position',
      });
    };

    const previewWork = (draft: Draft) => {
      openNoesisObjectPreview({
        id: `concept-work-${draft.id}`,
        label: draft.title,
        section: 'Related Work',
        description: draft.body || 'Work expressing this concept.',
        view: 'writing',
        targetId: draft.id,
        targetType: 'work',
        objectType: draft.type || 'work',
        kind: 'object',
        intellectualStage: 'Express',
        hierarchyLevel: 'Expression',
        activityClass: 'meaningful',
        currentState: draft.status || 'draft',
        summary: draft.body || '',
        connectedConcepts: draft.conceptTags || [selectedName],
        relatedObjects: [...(draft.beliefIds || []).map((id) => `Position: ${id}`), ...(draft.questionIds || []).map((id) => `Inquiry: ${id}`)],
        lastChangedAt: draft.dateUpdated || draft.dateCreated,
        matchedBecause: 'This work expresses or develops the selected concept.',
        quickActionLabel: 'Open Work',
      });
    };

    const previewPractice = (practice: Practice) => {
      openNoesisObjectPreview({
        id: `concept-practice-${practice.id}`,
        label: practice.title,
        section: 'Related Practice',
        description: practice.description || practice.notes || 'Practice testing this concept in lived behavior.',
        view: 'labs',
        targetId: practice.id,
        targetType: 'practice',
        objectType: practice.type || 'practice',
        kind: 'object',
        intellectualStage: 'Test',
        hierarchyLevel: 'Expression',
        activityClass: 'meaningful',
        thinkingEventHint: 'Practice logs and outcomes should feed back into positions and evolution.',
        currentState: practice.status || 'planned',
        summary: practice.notes || practice.description || '',
        connectedConcepts: practice.conceptTags || [selectedName],
        relatedObjects: [...(practice.positionIds || []).map((id) => `Position: ${id}`), ...(practice.questionIds || []).map((id) => `Inquiry: ${id}`)],
        lastChangedAt: practice.dateUpdated || practice.dateCreated,
        matchedBecause: 'This practice tests the selected concept outside the page.',
        quickActionLabel: 'Open Practice',
      });
    };

    const previewAnnotationSource = (annotation: (typeof r.annotations)[number]) => {
      previewSource(annotation.source, `This ${annotation.type} annotation mentions or is tagged with ${selectedName}.`);
    };

    return (
      <RecordPage tone="outline" identity="encyclopedia-entry" className="noesis-concept-entry">
        <RecordHeader backLabel="Concepts" onBack={back} view="concepts" kind="Concept" status={concept?.philosophyStatus} title={selectedName}
          trailing={concept ? <>
            <ContextualAiPanel
              key={concept.id}
              itemHistory={concept.aiReviewHistory || []}
              actions={['refine_concept_definition', 'clarify_concept_boundaries', 'explore_concept_implications', 'trace_concept_origins', 'apply_concept']}
              enabled={Boolean(aiSettings?.aiAssistanceEnabled)}
              showContextBeforeSending={aiSettings?.showContextBeforeSending}
              reasoningDepth={aiDepthFor(aiSettings, 'concepts')}
              iconOnly
              promptLabel="What should Noesis examine about this concept?"
              promptPlaceholder="For example: Where does my use of this concept conflict with its definition?"
              buildEnvelope={(action: ContextualAiAction, userPrompt) => ({
                action,
                targetType: 'concept',
                targetId: concept.id,
                scope: 'linked_items',
                itemMemory: [
                  `Concept: ${concept.name}`,
                  `Working definition: ${concept.description || 'Not defined.'}`,
                  `Aliases: ${(concept.aliases || []).join('; ') || 'None recorded.'}`,
                  `Not the same as: ${(concept.notSameAs || []).join('; ') || 'None recorded.'}`,
                  `Examples: ${(concept.examples || []).join('; ') || 'None recorded.'}`,
                  `Counterexamples: ${(concept.counterexamples || []).join('; ') || 'None recorded.'}`,
                ],
                linkedMemory: [
                  ...r.annotations.slice(0, 8).map((item) => `Annotation (${item.type}): ${item.text}`),
                  ...r.beliefs.slice(0, 6).map((item) => `Position (${item.confidence}% confidence): ${item.statement || item.title}`),
                  ...r.questions.slice(0, 4).map((item) => `Inquiry: ${item.text}`),
                  ...linkedConceptNames.slice(0, 6).map((name) => `Neighboring concept: ${name}`),
                ],
                userPrompt,
              })}
              onAccept={(result, text) => persistConcept(concept, { result, text, baseline: concept })}
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild><IconButton label="Concept actions" variant="outline"><MoreHorizontal className="size-4" /></IconButton></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openEditor(concept)}><Edit className="mr-2 size-4" /> Edit concept</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDeleteTarget(concept)} className="text-problem focus:text-problem"><Trash2 className="mr-2 size-4" /> Delete concept</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </> : undefined}>
        </RecordHeader>
        <ItemWorkspace key={concept?.id || selectedName} history={<ItemHistoryTimeline title="Concept history" entries={[
          ...timeline.filter(event => event.entityType === 'concept' && event.entityId === concept?.id)
            .map(event => ({ id: event.id, date: event.date, title: event.eventType.replace(/_/g, ' '), text: event.reason })),
          ...(concept?.dateCreated ? [{ id: 'created', date: concept.dateCreated, title: 'Concept created' }] : []),
        ]} empty="No changes recorded for this concept yet." />}>

        <NextMove text={conceptGuide} />
        {/* One instrument with the stops every other record page has: the
            thing itself, the tools you use on it, and where it stands. */}
        <InstrumentWorkbench label="Concept workbench" layout="rows" layoutId="concept"
          note="Where you write the concept out, test it against examples, and see where it stands."
          stops={CONCEPT_STOPS} defaultValue="con-define" primary={['con-define', 'con-boundary', 'con-relations']} secondary={['con-tools', 'con-stands']}
          panels={{
            'con-define': (<>
            <RecordSection id="con-define" title="Definition" description="The working definition, in your own words. Noesis never writes it for you." here={conceptHereId === 'con-define'}>
            <div className="flex flex-wrap items-center gap-x-3">
            <Eyebrow>Working definition</Eyebrow>
            {!isDefinitionEditing && concept && <Button type="button" variant="ghost" size="sm" onClick={reviewDefinition}><Edit className="size-3.5" />{concept.description ? 'Edit definition' : 'Write a definition'}</Button>}
            </div>
            {isDefinitionEditing ? (
            <div className="grid gap-2">
            <Textarea ref={definitionInput} value={definitionDraft} onChange={event => setDefinitionDraft(event.target.value)} className="min-h-24 text-base leading-7" aria-label="Working definition" />
            <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={saveInlineDefinition} disabled={!concept}>Save definition</Button>
            <Button variant="ghost" size="sm" onClick={() => setIsDefinitionEditing(false)}>Cancel</Button>
            </div>
            </div>
            ) : (
            <p className="whitespace-pre-wrap break-words font-body text-lg leading-relaxed">{concept?.description || 'No definition yet.'}</p>
            )}
            {concept?.definitionProvenance && <AiProvenanceBadge provenance={concept.definitionProvenance} target={conceptReviewTarget(concept.id, 'description', concept.definitionProvenance.provenanceId)} title="Concept definition" />}
            </RecordSection>
            </>),
            'con-tools': (<>
            <ToolsBand note="For you, not for Noesis. Comparing what this concept holds up, and where it strains.">
            <ForgeLaunchLink type="concept" id={concept?.id ?? ''} />
            <Tool label="Compare positions using this concept" icon={Scale} disabled={r.beliefs.length < 2}>
        {/* ---------- Thinking tools: comparisons you make yourself ---------- */}
        <ToolsBand note="For you, not for Noesis. Comparing what this concept holds up, and where it strains.">
          <ForgeLaunchLink type="concept" id={concept?.id ?? ''} />
          <Tool label="Compare positions using this concept" icon={Scale} disabled={r.beliefs.length < 2}>
            {/* Tensions & Conflicts */}
            {r.beliefs.length >= 2 && (
            <section className="mb-10">
            <div className="flex items-center gap-2 mb-5">
            <AlertTriangle className="size-4 text-caution" />
            <h2 className="noesis-eyebrow text-foreground/60 font-bold">Tensions & Conflicts</h2>
            </div>
            <div className="rounded-xl border border-caution/35 bg-caution/10 p-5">
            <p className="text-xs text-caution font-body mb-4 italic">
            These positions all orbit <span className="font-bold">{selectedName}</span>. Do they cohere, contradict, or refine each other?
            </p>
            <div className="space-y-4">
            {r.beliefs.slice(0, 4).map((a, ai) =>
            r.beliefs.slice(ai + 1, ai + 2).map((b) => (
            <div key={`${a.id}-${b.id}`} className="rounded-lg bg-card/80 border border-caution/25 p-4">
            <div className="grid grid-cols-2 gap-4">
            <div>
            <p className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground/40 mb-1 font-bold">Position A</p>
            <p className="text-sm font-headline font-bold italic text-primary">{a.title}</p>
            <p className="text-xs text-muted-foreground italic font-body mt-1 line-clamp-2">&quot;{a.statement}&quot;</p>
            </div>
            <div>
            <p className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground/40 mb-1 font-bold">Position B</p>
            <p className="text-sm font-headline font-bold italic text-primary">{b.title}</p>
            <p className="text-xs text-muted-foreground italic font-body mt-1 line-clamp-2">&quot;{b.statement}&quot;</p>
            </div>
            </div>
            <div className="mt-4 border-t border-caution/25 pt-3">
            <div className="mb-2 flex items-center justify-between gap-2">
            <p className="noesis-eyebrow noesis-eyebrow--sm text-caution font-bold">Resolve Relationship</p>
            {tensionDecisions[`${a.id}-${b.id}`] && (
            <span className="rounded-full border border-caution/40 bg-caution/15 px-2 py-0.5 noesis-eyebrow noesis-eyebrow--sm text-foreground">
            {tensionDecisions[`${a.id}-${b.id}`].replace(/_/g, ' ')}
            </span>
            )}
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
            {CONCEPT_TENSION_DECISIONS.map((decision) => {
            const selected = tensionDecisions[`${a.id}-${b.id}`] === decision.id;
            return (
            <Button
            key={decision.id}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => resolveConceptTension(selectedName, a, b, decision.id)}
            className={cn(
            'h-auto justify-start rounded-lg px-3 py-2 text-left whitespace-normal border-caution/25 bg-card text-foreground hover:bg-caution/10',
            selected && 'border-caution bg-caution/20 text-foreground'
            )}
            >
            <span className="block">
            <span className="block noesis-eyebrow noesis-eyebrow--sm font-bold">{decision.label}</span>
            <span className="mt-0.5 block text-xs normal-case tracking-normal text-muted-foreground">{decision.description}</span>
            </span>
            </Button>
            );
            })}
            </div>
            <p className="mt-2 text-xs text-caution">
            Choosing one creates a typed link, so Atlas and Positions can remember how these claims relate.
            </p>
            </div>
            </div>
            ))
            )}
            </div>
            </div>
            </section>
            )}

            </Tool>
            </ToolsBand>
            </>),
            'con-boundary': (<>
            <RecordSection id="con-boundary" title="Boundary"
            description={boundaryView === 'map'
            ? 'Try examples to see where your definition fits and where it breaks down.'
            : 'One case at a time, put to the definition you actually wrote.'}
            here={conceptHereId === 'con-boundary'}>
            {concept ? <>
            <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="How to work the boundary">
            {BOUNDARY_VIEWS.map(view => (
            <Button key={view.id} type="button" size="sm" variant={boundaryView === view.id ? 'secondary' : 'ghost'}
            aria-pressed={boundaryView === view.id} onClick={() => setBoundaryView(view.id)} title={view.hint}>{view.label}</Button>
            ))}
            </div>
            {boundaryView === 'map'
            ? <ConceptBoundaryBench key={concept.id} concept={concept} onSave={onUpdateConcept} onReviewDefinition={reviewDefinition} />
            : <ConceptTestBench key={`bench-${concept.id}`} concept={concept} onSave={onUpdateConcept} />}
            </> : <SectionEmpty title="Save the concept first." hint="The boundary bench opens once the concept exists." />}
            </RecordSection>
            </>),
            'con-relations': (<>
            <RecordSection id="con-relations" title="Relations" description="How this concept sits beside its neighbours: the same as, near but not it, against it." here={conceptHereId === 'con-relations'}>
            <div className="noesis-concept-shelf">
            <div className="flex flex-wrap items-center justify-between gap-2">
            <Eyebrow size="sm">Your concepts · drag one into a box below</Eyebrow>
            <Input value={shelfQuery} onChange={(event) => setShelfQuery(event.target.value)} placeholder="Find a concept" aria-label="Find a concept to relate" className="h-8 w-44 text-xs" />
            </div>
            <div className="noesis-concept-shelf__list" role="list">
            {shelfConcepts.map((name) => (
            <span key={name} role="listitem" draggable onDragStart={(event) => { event.dataTransfer.setData('text/plain', name); event.dataTransfer.effectAllowed = 'copy'; }} className="noesis-concept-shelf__chip" title={`Drag “${name}” into Same as, Not the same as, or Opposed to`}>{name}</span>
            ))}
            {!shelfConcepts.length && <span className="text-xs italic text-muted-foreground">No other concepts match.</span>}
            </div>
            </div>
            <datalist id={`concept-names-${concept?.id || 'new'}`}>
            {otherConceptNames.map((name) => <option key={name} value={name} />)}
            </datalist>
            <div className="mt-3 grid gap-3 lg:grid-cols-3">
            {conceptLanguageSections.filter((section) => RELATION_FIELDS.includes(section.field)).map((section) => {
            const values = concept?.[section.field] || [];
            return (
            <div
            key={section.field}
            data-tone={RELATION_TONES[section.field]}
            data-drop-active={dropField === section.field || undefined}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDropField(section.field); }}
            onDragLeave={() => setDropField((current) => current === section.field ? null : current)}
            onDrop={(event) => {
            event.preventDefault();
            setDropField(null);
            const name = event.dataTransfer.getData('text/plain').trim();
            if (!name || !concept || (concept[section.field] || []).some((item) => item.toLowerCase() === name.toLowerCase())) return;
            updateConceptListField(section.field, [...(concept[section.field] || []), name]);
            toast({ title: 'Relation added', description: `${name} was added to ${section.title.toLowerCase()} for ${selectedName}.` });
            }}
            className="noesis-concept-zone noesis-concept-zone--relation noesis-panel noesis-panel--tight"
            >
            <div className="mb-2">
            <Eyebrow size="sm" tone={RELATION_TONES[section.field] as 'ok'} className="noesis-concept-zone__title">{section.title}</Eyebrow>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{section.prompt}</p>
            </div>
            {values.length
            ? <PillRow className="mb-3">{values.map((value) => <Pill key={value} tone={RELATION_TONES[section.field] as 'ok'} onRemove={() => removeConceptListItem(section.field, value)} removeLabel={`Remove ${value}`}>{value}</Pill>)}</PillRow>
            : <p className="mb-3 text-xs italic text-muted-foreground">No entries yet.</p>}
            <div className="noesis-add">
            <Input
            value={conceptListDrafts[section.field]}
            onChange={(event) => setConceptListDrafts((prev) => ({ ...prev, [section.field]: event.target.value }))}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addConceptListItem(section.field); } }}
            placeholder={section.placeholder}
            aria-label={section.title}
            list={`concept-names-${concept?.id || 'new'}`}
            className="h-8 text-xs"
            />
            <Button type="button" variant="outline" size="sm" onClick={() => addConceptListItem(section.field)} disabled={!concept || !conceptListDrafts[section.field].trim()}>Add</Button>
            </div>
            </div>
            );
            })}
            </div>
            </RecordSection>
            </>),
            'con-stands': (<>
            <RecordSection id="con-stands" title="Where it stands" description="An overview of the definition, linked material, and activity. Links alone do not establish support or contradiction." here={conceptHereId === 'con-stands'}>
            <ConceptDiagnosisBars diagnosis={diagnosis} />
            <p className="mt-3 font-body text-sm italic text-muted-foreground">{diagnosis.why}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone={diagnosis.level === 'integrated' || diagnosis.level === 'strong' ? 'ok' : diagnosis.level === 'developing' ? 'caution' : 'neutral'}>{diagnosis.level}</Badge>
            {diagnosis.evolving && <Eyebrow size="sm" tone="stage">Recently changed</Eyebrow>}
            </div>
            {diagnosis.growthAreas.length > 0 && (
            <div className="mt-4">
            <Eyebrow as="h3">What would raise it</Eyebrow>
            <ul className="mt-1.5 grid gap-1.5">
            {diagnosis.growthAreas.map((area) => <li key={area} className="flex items-start gap-2 text-sm"><span className="mt-0.5 shrink-0 text-tone">→</span>{area}</li>)}
            </ul>
            </div>
            )}
            {diagnosis.areasToReview.length > 0 && (
            <div className="mt-4">
            <Eyebrow as="h3">Areas to review</Eyebrow>
            <PillRow className="mt-1.5">{diagnosis.areasToReview.map((area) => <Badge key={area}>{area}</Badge>)}</PillRow>
            </div>
            )}
            </RecordSection>
            </>),
          }} />
          </Tool>
        </ToolsBand>

        <WorkbenchRegion note="Where you write the concept out, and where Noesis can read over your shoulder if you ask it to.">

          <RecordSection id="con-boundary" title="Test examples" description="See where your definition fits and where it breaks down.">
            {concept
              ? <ConceptBoundaryBench key={concept.id} concept={concept} onSave={onUpdateConcept} onReviewDefinition={reviewDefinition} />
              : <SectionEmpty title="Save the concept first." hint="The boundary bench opens once the concept exists." />}
          </RecordSection>

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <RecordSection id="con-relations" title="Related concepts" description="How this concept sits beside its neighbours: the same as, near but not it, against it.">
              <div className="noesis-concept-shelf">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Eyebrow size="sm">Your concepts · drag one into a box below</Eyebrow>
                  <Input value={shelfQuery} onChange={(event) => setShelfQuery(event.target.value)} placeholder="Find a concept" aria-label="Find a concept to relate" className="h-8 w-44 text-xs" />
                </div>
                <div className="noesis-concept-shelf__list" role="list">
                  {shelfConcepts.map((name) => (
                    <span key={name} role="listitem" draggable onDragStart={(event) => { event.dataTransfer.setData('text/plain', name); event.dataTransfer.effectAllowed = 'copy'; }} className="noesis-concept-shelf__chip" title={`Drag “${name}” into Same as, Not the same as, or Opposed to`}>{name}</span>
                  ))}
                  {!shelfConcepts.length && <span className="text-xs italic text-muted-foreground">No other concepts match.</span>}
                </div>
              </div>
              <datalist id={`concept-names-${concept?.id || 'new'}`}>
                {otherConceptNames.map((name) => <option key={name} value={name} />)}
              </datalist>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {conceptLanguageSections.filter((section) => RELATION_FIELDS.includes(section.field)).map((section) => {
                  const values = concept?.[section.field] || [];
                  return (
                    <div
                      key={section.field}
                      data-tone={RELATION_TONES[section.field]}
                      data-drop-active={dropField === section.field || undefined}
                      onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDropField(section.field); }}
                      onDragLeave={() => setDropField((current) => current === section.field ? null : current)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setDropField(null);
                        const name = event.dataTransfer.getData('text/plain').trim();
                        if (!name || !concept || (concept[section.field] || []).some((item) => item.toLowerCase() === name.toLowerCase())) return;
                        updateConceptListField(section.field, [...(concept[section.field] || []), name]);
                        toast({ title: 'Relation added', description: `${name} was added to ${section.title.toLowerCase()} for ${selectedName}.` });
                      }}
                      className="noesis-concept-zone noesis-concept-zone--relation noesis-panel noesis-panel--tight"
                    >
                      <div className="mb-2">
                        <Eyebrow size="sm" tone={RELATION_TONES[section.field] as 'ok'} className="noesis-concept-zone__title">{section.title}</Eyebrow>
                        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{section.prompt}</p>
                      </div>
                      {values.length
                        ? <PillRow className="mb-3">{values.map((value) => <Pill key={value} tone={RELATION_TONES[section.field] as 'ok'} onRemove={() => removeConceptListItem(section.field, value)} removeLabel={`Remove ${value}`}>{value}</Pill>)}</PillRow>
                        : <p className="mb-3 text-xs italic text-muted-foreground">No entries yet.</p>}
                      <div className="noesis-add">
                        <Input
                          value={conceptListDrafts[section.field]}
                          onChange={(event) => setConceptListDrafts((prev) => ({ ...prev, [section.field]: event.target.value }))}
                          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addConceptListItem(section.field); } }}
                          placeholder={section.placeholder}
                          aria-label={section.title}
                          list={`concept-names-${concept?.id || 'new'}`}
                          className="h-8 text-xs"
                        />
                        <Button type="button" variant="outline" size="sm" onClick={() => addConceptListItem(section.field)} disabled={!concept || !conceptListDrafts[section.field].trim()}>Add</Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </RecordSection>

            <RecordSection id="con-stands" title="Review notes" description="An overview of the definition, linked material, and activity. Links alone do not establish support or contradiction.">
              <ConceptDiagnosisBars diagnosis={diagnosis} />
              <p className="mt-3 font-body text-sm italic text-muted-foreground">{diagnosis.why}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone={diagnosis.level === 'integrated' || diagnosis.level === 'strong' ? 'ok' : diagnosis.level === 'developing' ? 'caution' : 'neutral'}>{diagnosis.level}</Badge>
                {diagnosis.evolving && <Eyebrow size="sm" tone="stage">Recently changed</Eyebrow>}
              </div>
              {diagnosis.growthAreas.length > 0 && (
                <div className="mt-4">
                  <Eyebrow as="h3">What would raise it</Eyebrow>
                  <ul className="mt-1.5 grid gap-1.5">
                    {diagnosis.growthAreas.map((area) => <li key={area} className="flex items-start gap-2 text-sm"><span className="mt-0.5 shrink-0 text-tone">→</span>{area}</li>)}
                  </ul>
                </div>
              )}
              {diagnosis.areasToReview.length > 0 && (
                <div className="mt-4">
                  <Eyebrow as="h3">Areas to review</Eyebrow>
                  <PillRow className="mt-1.5">{diagnosis.areasToReview.map((area) => <Badge key={area}>{area}</Badge>)}</PillRow>
                </div>
              )}
            </RecordSection>
          </div>
        </WorkbenchRegion>

          <RecordFooter>
            <FooterSection title="Connections">
            <p className="mb-2 text-xs text-muted-foreground">Includes direct matches and records related through shared sources, positions or works.</p>
            {/* Every other record page lists what it is attached to with the
                shared Connections: one coloured pill per kind, carrying its
                count, opening to the items. This page used to hand-roll six
                grids of generic cards instead, which made a Concept's
                attachments the one place in the app where the kind of a thing
                was not written in its colour. */}
            <Connections groups={[
              { type: 'Sources', tone: 'source', items: r.sources.map((source) => ({ id: source.id, label: source.title, meta: [source.type, source.creator].filter(Boolean).join(' \u00b7 ') || undefined, onOpen: () => previewSource(source) })), empty: 'No sources tagged with this concept yet.' },
              { type: 'Annotations', tone: 'annotation', items: r.annotations.map((note, index) => ({ id: `${note.source.id}:${index}`, label: note.text.length > 120 ? `${note.text.slice(0, 119)}\u2026` : note.text, meta: note.source.title, onOpen: () => previewAnnotationSource(note) })), empty: 'No annotations tagged with this concept yet.' },
              { type: 'Inquiries', tone: 'inquiry', items: r.questions.map((question) => ({ id: question.id, label: question.text, meta: question.answer ? 'Answered' : 'Open', onOpen: () => previewInquiry(question) })), empty: 'No inquiries linked to this concept.' },
              { type: 'Positions', tone: 'position', items: r.beliefs.map((belief) => ({ id: belief.id, label: belief.title, meta: [belief.status, belief.confidence ? `${belief.confidence}% confidence` : null].filter(Boolean).join(' \u00b7 ') || undefined, onOpen: () => previewPosition(belief) })), empty: 'No positions formed around this concept yet.' },
              { type: 'Works', tone: 'work', items: r.drafts.map((draft) => ({ id: draft.id, label: draft.title || 'Untitled', meta: [draft.type, draft.status].filter(Boolean).join(' \u00b7 ') || undefined, onOpen: () => previewWork(draft) })), empty: 'No works express this concept yet.' },
              { type: 'Practices', tone: 'practice', items: r.practices.map((practice) => ({ id: practice.id, label: practice.title, meta: [practice.type, practice.status].filter(Boolean).join(' \u00b7 ') || undefined, onOpen: () => previewPractice(practice) })), empty: 'No practices test this concept yet.' },
            ]} />
            </FooterSection>


            {!!concept?.aiReviewHistory?.length && <FooterSection title="Saved AI notes"><AiAssistedHistory entries={concept.aiReviewHistory} onChange={async aiReviewHistory => { if (!await onUpdateConcept({ ...concept, aiReviewHistory })) throw new Error('Review history was not saved.'); }} /></FooterSection>}
            {sortedEvents.length > 0 && (
              <FooterSection title="Related activity">
              <section className="mb-10">
                <div className="relative pl-6 border-l-2 border-border/20 space-y-6">
                  {sortedEvents.map((event) => (
                    <div key={event.id} className="relative">
                      <div className="absolute -left-[29px] size-3.5 rounded-full bg-card border-2 border-accent/40 shadow-sm" />
                      <div className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground/40 mb-1 font-bold">
                        {event.date} · {event.eventType.replace(/_/g, ' ')}
                      </div>
                      <p className="text-sm font-body font-semibold text-primary/90">{event.entityTitle}</p>
                      {event.reason && <p className="text-xs text-muted-foreground font-body italic mt-0.5">{event.reason}</p>}
                    </div>
                  ))}
                </div>
              </section>
              </FooterSection>
            )}
            <FooterSection title="Record">
              <p className="text-sm text-muted-foreground">{conceptConnectionCounts(r).map(({ count, label }) => `${count} ${label.toLowerCase()}`).join(' · ')}{concept?.dateCreated ? ` · created ${new Date(concept.dateCreated).toLocaleDateString()}` : ''}</p>
            </FooterSection>
          </RecordFooter>
        </ItemWorkspace>
        {conceptEditorDialog}
        {conceptDeleteDialog}
      </RecordPage>
    );
  }

  return (
    <div className="noesis-page noesis-concepts-index" data-noesis-identity="encyclopedia-index">
      <PageHeader
        title="Concepts"
        mobileActionsInToolbar
        description="Build the vocabulary lab for definitions, boundaries, consistency, and conceptual drift."
        actions={
          <Button onClick={() => openEditor()} size="sm" className="bg-accent hover:bg-accent/90 shadow-md shadow-accent/20 rounded-full h-9">
            <Plus className="size-4 mr-1.5" /> New Concept
          </Button>
        }
      />

      <FilterToolbar
        search={search}
        mobileAction={<Button type="button" size="icon" className="size-11" onClick={() => openEditor()} aria-label="New concept" title="New concept"><Plus aria-hidden="true" /></Button>}
        onSearchChange={setSearch}
        searchPlaceholder="Search concepts, aliases, boundaries..."
        searchLabel="Search concepts"
        resultCount={conceptRows.length}
        resultLabel="concepts"
        sortControl={<SortPill label="Sort concepts" value={conceptOrder} onChange={setConceptOrder} options={[
          { value: 'auto', label: listView === 'all' ? 'Default (alphabetical)' : 'Default for this filter' },
          { value: 'name', label: 'Alphabetical' }, { value: 'newest', label: 'Recently changed' }, { value: 'connected', label: 'Most connected' },
        ]} />}
        activeFilterLabels={activeConceptFilterLabels}
        onClear={clearConceptFilters}
        clearDisabled={!conceptFiltersActive}
        viewControlMobileRow
        viewControl={<ViewModeToggle
          label="Concept layout"
          showLabels
          value={viewMode === 'table' ? 'list' : splitView ? 'split' : 'grid'}
          modes={['grid', 'split', 'list']}
          onChange={value => {
            if (value !== 'list') setCardLayout(value === 'split' ? 'split' : 'cards');
            setViewMode(value === 'list' ? 'table' : 'cards');
          }}
        />}
        className="mb-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          {primaryConceptViews.map((view) => {
            const active = listView === view.id;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => setListView(view.id)}
                title={view.description}
                className={cn(
                  'rounded-full border px-3 py-1.5 noesis-eyebrow noesis-eyebrow--sm transition-colors',
                  active
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-border bg-background/70 text-muted-foreground hover:border-accent/40 hover:text-foreground'
                )}
              >
                {view.label}
              </button>
            );
          })}
          <Select value={moreConceptViewActive ? listView : 'more'} onValueChange={(value) => setListView(value as ConceptListView)}>
            <SelectTrigger aria-label="More concept filters" className={cn(
              'h-8 w-[150px] rounded-full border bg-background/70 px-3 noesis-eyebrow noesis-eyebrow--sm',
              moreConceptViewActive ? 'border-accent text-accent' : 'border-border text-muted-foreground'
            )}>
              <SelectValue placeholder="More Filters" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="more" disabled className="noesis-eyebrow">More Filters</SelectItem>
              {moreConceptViews.map((view) => (
                <SelectItem key={view.id} value={view.id} className="noesis-eyebrow">
                  {view.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </FilterToolbar>

      {viewMode === 'table' && conceptRows.length > 0 && (
        <section className="min-w-0 rounded-lg border border-border/60 bg-card">
          <Table className="table-fixed xl:table-auto">
            <caption className="sr-only">Concepts</caption>
            <TableHeader><TableRow className="bg-muted/25 hover:bg-muted/25"><TableHead>Concept</TableHead><TableHead className="w-24 sm:w-32 xl:w-40">Maturity</TableHead><TableHead className="hidden xl:table-cell">Related records</TableHead><TableHead className="hidden xl:table-cell">Missing requirements</TableHead><TableHead className="hidden w-16 sm:table-cell"><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {conceptRows.map(({ name, concept, diagnosis: diag, connectionCount, repairFlags }) => (
                <TableRow key={name} className="cursor-pointer" onClick={(event) => { if (isEntitySurfaceClick(event)) openConceptDetail(name, concept); }}>
                  <TableCell className="max-w-xl py-2 [overflow-wrap:anywhere]"><button type="button" className="min-h-11 w-full rounded-sm text-left font-headline text-base font-semibold text-foreground hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => openConceptDetail(name, concept)} onKeyDown={(event) => activateEntityOnKey(event, () => openConceptDetail(name, concept))}>{name}</button><p className="line-clamp-2 pb-1 text-xs leading-5 text-muted-foreground">{concept?.description || 'Definition not added'}</p></TableCell>
                  <TableCell><div className="space-y-1.5"><StageBadge type="concept" stage={concept?.stage} status={concept?.philosophyStatus} /><span className={cn('block w-fit noesis-eyebrow noesis-eyebrow--sm font-bold', CLARITY_BG[diag.level])}>{diag.level}</span></div></TableCell>
                  <TableCell className="hidden noesis-eyebrow text-muted-foreground xl:table-cell">{connectionCount}</TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">{repairFlags.length ? repairFlags.slice(0, 3).map((flag) => flag.label).join(' · ') : 'Ready for use'}</TableCell>
                  <TableCell className="hidden sm:table-cell">{concept && <Button variant="ghost" size="icon" aria-label={`Edit ${name}`} className="size-11" onClick={() => openEditor(concept)}><Edit className="size-4" /></Button>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      {splitView && viewMode !== 'table' && conceptRows.length > 0 && (() => {
        const maturityName = (label: string) => ({ stable: 'Mature', usable: 'Developing', emerging: 'Emerging', beginning: 'Beginning' } as Record<string, string>)[label] || label;
        const current = conceptRows.find((row) => row.name === previewName) || conceptRows[0];
        const target = current.concept;
        const candidates = conceptRows.filter(row => conceptKey(row.name) !== conceptKey(target.name));
        const candidateFor = (id: string) => candidates.find(row => row.concept.id === id);
        const save = async (patch: Partial<Concept>) => {
          if (savingSplitConcepts.current.has(target.id)) return;
          savingSplitConcepts.current.add(target.id);
          try { await onUpdateConcept({ ...target, ...patch, dateUpdated: new Date().toISOString() }); }
          finally { savingSplitConcepts.current.delete(target.id); }
        };
        const addRelation = (field: typeof SPLIT_RELATION_ZONES[number]['field'], id: string) => {
          const candidate = candidateFor(id);
          if (!candidate || target[field]?.some(value => conceptKey(value) === conceptKey(candidate.name))) return;
          void save({ [field]: [...(target[field] || []), candidate.name] });
        };
        const addExample = (zone: BoundaryZone, id: string) => {
          const candidate = candidateFor(id);
          if (!candidate) return;
          const patch = addConceptBoundaryExample(target, candidate.name, zone);
          if (patch) void save(patch);
          else toast({ title: 'Already on the Boundary Map', description: `${candidate.name} is already an example for ${target.name}.` });
        };
        return (
          <div className="noesis-concept-split mb-8">
            <ul className="noesis-concept-split__list" aria-label="Concepts">
              {conceptRows.map((row) => (
                <li key={row.name}>
                  <button type="button" className={row.name !== current.name ? 'cursor-grab active:cursor-grabbing' : undefined} draggable={row.name !== current.name} onDragStart={(event) => { event.dataTransfer.setData(CONCEPT_DRAG_TYPE, row.concept.id); event.dataTransfer.effectAllowed = 'copy'; }} aria-current={row.name === current.name || undefined} onClick={() => setPreviewName(row.name)} onDoubleClick={() => openConceptDetail(row.name, row.concept)}>
                    <b>{row.name}</b>
                    <span className="noesis-concept-split__meta"><i data-maturity={row.maturity.label} />{maturityName(row.maturity.label)}{row.concept?.description?.trim() ? '' : ' · no definition'}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="grid min-w-0 content-start gap-4">
              <article className="noesis-concept-split__card" data-stage-tone="outline">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="rounded-full">{maturityName(current.maturity.label)}</Badge>
                  <ConceptConnectionsButton name={current.name} related={current.related} count={current.connectionCount} />
                  {current.attentionReason && <Badge variant="outline" className="rounded-full" tone="caution">{current.attentionReason}</Badge>}
                </div>
                <h2 className="mt-2 break-words font-headline text-xl font-bold italic leading-snug text-primary">{current.name}</h2>
                {current.concept?.description?.trim()
                  ? <blockquote className="noesis-concept-split__quote">{current.concept.description}</blockquote>
                  : <p className="mt-2 text-sm text-muted-foreground">No definition yet. Mark a definition in a source or Works, or open the workbench to write one.</p>}
                <div className="mt-3"><ConceptConnectionStrip related={current.related} /></div>
                <Button type="button" onClick={() => openConceptDetail(current.name, current.concept)} className="mt-3 rounded-full">Open the workbench</Button>
              </article>
              <div className="grid min-w-0 items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
                <div className="grid min-w-0 gap-2">
                  <ConceptBoundaryMap concept={target} onDropConcept={addExample} />
                  {candidates.length > 0 && <select aria-label="Add a boundary example without dragging" className="noesis-relations__pick w-full min-w-0" value="" onChange={(event) => {
                    const [zone, ...id] = event.target.value.split(':');
                    if (CONCEPT_BOUNDARY_ZONES.some(entry => entry.id === zone)) addExample(zone as BoundaryZone, id.join(':'));
                  }}>
                    <option value="">Add a boundary example…</option>
                    {candidates.map(row => <optgroup key={row.concept.id} label={row.name}>
                      {CONCEPT_BOUNDARY_ZONES.map(zone => <option key={zone.id} value={`${zone.id}:${row.concept.id}`}>{row.name} · {zone.label}</option>)}
                    </optgroup>)}
                  </select>}
                </div>
                    <section className="noesis-relations" aria-label="Relations">
                      <div className="noesis-instrument__label">Relations</div>
                      {SPLIT_RELATION_ZONES.map((zone) => (
                        <div key={zone.field} data-stage-tone={zone.tone} className="noesis-relations__zone"
                          onDragOver={(event) => { if (event.dataTransfer.types.includes(CONCEPT_DRAG_TYPE)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; event.currentTarget.dataset.over = '1'; } }}
                          onDragLeave={(event) => { delete event.currentTarget.dataset.over; }}
                          onDrop={(event) => { delete event.currentTarget.dataset.over; const id = event.dataTransfer.getData(CONCEPT_DRAG_TYPE); if (id) { event.preventDefault(); addRelation(zone.field, id); } }}>
                          <span className="noesis-relations__title">{zone.title}</span>
                          <span className="noesis-relations__hint">{zone.hint}</span>
                          <span className="flex flex-wrap gap-1.5">
                            {(target[zone.field] || []).map((value) => (
                              <Pill key={value} tone="concept" removeLabel={`Remove ${value} from ${zone.title}`} onRemove={() => void save({ [zone.field]: (target[zone.field] || []).filter((item) => item !== value) })}>{value}</Pill>
                            ))}
                          </span>
                        </div>
                      ))}
                      {candidates.length > 0 && <select aria-label="Add a relation without dragging" className="noesis-relations__pick w-full min-w-0" value="" onChange={(event) => {
                        const [field, ...id] = event.target.value.split(':');
                        const zone = SPLIT_RELATION_ZONES.find(entry => entry.field === field);
                        if (zone) addRelation(zone.field, id.join(':'));
                      }}>
                        <option value="">Add a relation…</option>
                        {candidates.map((row) => (
                          <optgroup key={row.concept.id} label={row.name}>
                            {SPLIT_RELATION_ZONES.map((zone) => <option key={zone.field} value={`${zone.field}:${row.concept.id}`}>{row.name} · {zone.title}</option>)}
                          </optgroup>
                        ))}
                      </select>}
                    </section>
              </div>
              <ConceptDiagnosisBars diagnosis={current.diagnosis} />
            </div>
          </div>
        );
      })()}

      <div className={cn(COLLECTION_GRID, splitView && viewMode !== 'table' && 'hidden')}>
        {viewMode !== 'table' && conceptRows.map(({ name, concept, related, connectionCount, possibleDuplicates }) => {

          return (
            <Card
              key={name}
              className="noesis-concept-card group relative flex min-w-0 flex-col self-start rounded-[var(--radius-panel)] p-4 transition-colors hover:border-accent/60 focus-within:border-accent md:p-5"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    <StageBadge type="concept" stage={concept?.stage} status={concept?.philosophyStatus} />
                    <ConceptConnectionsButton name={name} related={related} count={connectionCount} />
                  </div>
                  <div className="flex items-start gap-1">
                  <h2 className="min-w-0 font-headline text-xl font-bold italic leading-snug text-primary">
                    <button type="button" className="w-full cursor-pointer text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-[var(--radius-panel)] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring" onClick={() => openConceptDetail(name, concept)}>{name}</button>
                  </h2>
                  {possibleDuplicates.length > 0 && <Popover>
                    <PopoverTrigger asChild><IconButton label={`Review possible overlap for ${name}`} variant="ghost" size="sm" className="relative z-10 shrink-0 text-caution"><AlertTriangle aria-hidden="true" /></IconButton></PopoverTrigger>
                    <PopoverContent align="start" className="max-h-[60dvh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto">
                      <p className="text-sm font-semibold">Possible overlap</p>
                      <ul className="my-2 list-disc space-y-1 pl-4 text-sm">{possibleDuplicates.map(candidate => <li key={candidate} className="break-words">{candidate}</li>)}</ul>
                      <p className="text-sm text-muted-foreground">Compare these before merging or marking them as distinct.</p>
                    </PopoverContent>
                  </Popover>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center">
                {concept && (
                  <Button type="button" variant="ghost" size="icon" aria-label={`Edit ${name}`} title="Edit concept" className="relative z-10 size-11 shrink-0" onClick={() => openEditor(concept)}>
                    <Edit className="size-4" aria-hidden="true" />
                  </Button>
                )}
                </div>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground font-body line-clamp-2 italic mb-5">
                {concept?.description?.trim() || 'No definition yet.'}
              </p>

              <div className="mt-auto border-t border-border/30 pt-3">
                <ConceptConnectionStrip related={related} />
              </div>
            </Card>
          );
        })}

        {conceptRows.length === 0 && (
          <div className="col-span-full py-24 text-center opacity-40">
            <BookOpen className="size-16 mx-auto mb-6" />
            <h3 className="text-2xl font-headline italic">No concepts discovered</h3>
            <p className="text-sm font-body mt-2">Refine your search, change the concept view, or add new intellectual artifacts to the vault.</p>
          </div>
        )}
      </div>

      {conceptEditorDialog}
      {conceptDeleteDialog}
    </div>
  );
}


