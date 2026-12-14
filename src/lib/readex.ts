import type { Concept, Draft, Insight, Media, MediaStatus, MediaType, Practice, Question, TimelineEvent, VaultEntry, WritingStyle } from './types';
import { inquirySourceIds } from './inquiry-state';
import { Book, Headphones, Mic, Play, Film, FileText, GraduationCap, School, Clapperboard, MessageSquare, Users, File, Paperclip } from 'lucide-react';

export const UNSORTED_CONCEPT = 'Unsorted Ideas';

export const MEDIA_TYPES: MediaType[] = ['book','audiobook','podcast','video','movie','article','course','lecture','documentary','interview','conversation','paper','other'];

export const MEDIA_LABELS: Record<MediaType, string> = {
  book: 'Book',
  audiobook: 'Audiobook',
  podcast: 'Podcast',
  video: 'Video',
  movie: 'Movie',
  article: 'Article',
  course: 'Course',
  lecture: 'Lecture',
  documentary: 'Documentary',
  interview: 'Interview',
  conversation: 'Conversation',
  paper: 'Paper',
  other: 'Other',
};

// Persisted values remain backward-compatible while the interface uses media-neutral language.
export const MEDIA_STATUS_LABELS: Record<MediaStatus, string> = {
  'Want to Read': 'Saved for Later',
  Consuming: 'In Progress',
  Finished: 'Finished',
  Paused: 'Paused',
  Abandoned: 'Stopped',
};

export const MEDIA_ICONS_COMP: Record<MediaType, any> = {
  book: Book,
  audiobook: Headphones,
  podcast: Mic,
  video: Play,
  movie: Film,
  article: FileText,
  course: GraduationCap,
  lecture: School,
  documentary: Clapperboard,
  interview: MessageSquare,
  conversation: Users,
  paper: File,
  other: Paperclip,
};

export const DRAFT_LABELS = {
  essay: 'Essay',
  script: 'Script',
  field_note: 'Field Note',
  manuscript: 'Manuscript',
  reflection: 'Reflection',
  argument: 'Argument',
  source_analysis: 'Source Analysis',
  text_note: 'Text Note',
  voice_note: 'Voice Note',
  talk_to_text: 'Talk-to-Text',
  drawing_note: 'Visual Note',
  drawing: 'Visual Document',
  recording: 'Recording',
};

export const WORK_CATEGORY_LABELS = {
  writing: 'Writings',
  notes: 'Notes',
  drawing: 'Visual Documents',
  recording: 'Recording',
};

export function workCategoryForDraft(type?: string) {
  if (type === 'recording') return 'recording';
  if (type === 'drawing') return 'drawing';
  if (type === 'voice_note' || type === 'talk_to_text' || type === 'text_note' || type === 'drawing_note') return 'notes';
  return 'writing';
}

export const WRITING_STYLE_LABELS: Record<WritingStyle, string> = {
  blank_paper: 'Standard Document',
  ruled_notebook: 'Legacy Ruled Document',
  manuscript: 'Legacy Manuscript',
  cornell_notes: 'Cornell Notes',
  two_column_debate: 'Two-Column Debate',
  dialectic: 'Dialectic',
  belief_audit: 'Belief Review',
  source_analysis: 'Source Analysis',
  mind_map: 'Mind Map',
  timeline: 'Timeline',
};

export const WRITING_STYLE_DESCRIPTIONS: Record<WritingStyle, string> = {
  blank_paper: 'A flexible document for essays, notes, revision, and drawing directly on the page.',
  ruled_notebook: 'A legacy document. Use Standard Document and the ruled overlay for new work.',
  manuscript: 'A legacy document. Use Standard Document and the page settings for new work.',
  cornell_notes: 'Cues, notes, and summary fields for active study and later review.',
  two_column_debate: 'A real side-by-side comparison of the strongest case for and against.',
  dialectic: 'An initial claim, its strongest challenge, and a revised view.',
  belief_audit: 'A review of a belief’s origin, evidence, tensions, and present standing.',
  source_analysis: 'Separate a source’s claim and evidence from your interpretation and connection.',
  mind_map: 'An editable central idea with expandable visual branches.',
  timeline: 'A chronological sequence of events, stages, or intellectual changes.',
};

export const WRITING_STYLES = Object.keys(WRITING_STYLE_LABELS) as WritingStyle[];

export const PRACTICE_LABELS = {
  habit: 'Habit',
  experiment: 'Experiment',
  discipline: 'Discipline',
  reflection_prompt: 'Reflection Prompt',
  commitment: 'Commitment',
  observation: 'Observation',
  rule: 'Rule',
  challenge: 'Challenge',
  dialogue: 'Dialogue',
  reflection: 'Reflection',
  restraint: 'Restraint',
  exposure: 'Exposure',
  decision_rule: 'Decision Rule',
  ritual: 'Ritual',
};

export function uid() {
  return globalThis.crypto?.randomUUID?.()
    || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function today() {
  return new Date().toISOString();
}

export function titleCase(value?: string) {
  return (value || '').replace(/[_-]/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()).trim();
}

export function conceptKey(value?: string) {
  return titleCase(value);
}

export function normalizeConceptTags(tags?: string[]) {
  let cleaned = Array.from(new Set((tags || []).map(conceptKey).filter(Boolean)));
  if (cleaned.length > 1) cleaned = cleaned.filter((tag) => tag !== UNSORTED_CONCEPT);
  if (!cleaned.length) cleaned = [UNSORTED_CONCEPT];
  return cleaned;
}

export function ensureConceptTerms(concepts: Concept[], ...tagSets: (string[] | undefined)[]) {
  const seen = new Set(concepts.map((c) => conceptLabelKey(c.name)));
  return tagSets.flat().map(conceptKey).filter((name) => {
    const key = conceptLabelKey(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function conceptLabelKey(value: string) {
  return value.normalize('NFC').trim().replace(/[\s_-]+/g, ' ').toLowerCase();
}

export function allAnnotations(media: Media[]) {
  return media.flatMap((source) => (source.annotations || []).map((annotation) => ({ ...annotation, source })));
}

export function allQuestions(_media: Media[], questions: Question[]) {
  // Inquiries are deliberate, persisted objects. Source capture prompts and raw
  // question annotations remain in their own workflows until the user promotes
  // them through the explicit inquiry handoff.
  const candidates = questions;
  const seenIds = new Set<string>();
  const seenDemoTitles = new Set<string>();

  return candidates.filter((question) => {
    if (seenIds.has(question.id)) return false;
    seenIds.add(question.id);

    // Title-based deduplication is deliberately limited to seeded demo records.
    // Real user inquiries are distinct records even when their wording matches.
    const demoSeed = Boolean((question as Question & { demoSeed?: boolean }).demoSeed);
    if (!demoSeed) return true;
    const titleKey = question.text.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
    if (!titleKey || seenDemoTitles.has(titleKey)) return false;
    seenDemoTitles.add(titleKey);
    return true;
  });
}

export function conceptTerms(concepts: Concept[], media: Media[], insights: Insight[], vault: VaultEntry[], drafts: Draft[], practices: Practice[] = []) {
  const terms = [
    ...concepts.map((concept) => concept.name),
    ...media.flatMap((item) => item.tags || []),
    ...insights.flatMap((item) => item.tags || []),
    ...vault.flatMap((item) => item.tags || []),
    ...drafts.flatMap((item) => item.conceptTags || []),
    ...practices.flatMap((item) => item.conceptTags || []),
  ].map(conceptKey).filter(Boolean);
  return Array.from(new Set(terms));
}

export function taggedItemsForConcept(name: string, media: Media[], insights: Insight[], vault: VaultEntry[], drafts: Draft[], practices: Practice[] = []) {
  const key = conceptKey(name);
  const hasTag = (tags?: string[]) => (tags || []).map(conceptKey).includes(key);
  return [
    ...media.filter((item) => hasTag(item.tags)).map((item) => ({ type: 'source', item })),
    ...insights.filter((item) => hasTag(item.tags)).map((item) => ({ type: 'idea', item })),
    ...vault.filter((item) => hasTag(item.tags)).map((item) => ({ type: 'position', item })),
    ...drafts.filter((item) => hasTag(item.conceptTags)).map((item) => ({ type: 'draft', item })),
    ...practices.filter((item) => hasTag(item.conceptTags)).map((item) => ({ type: 'practice', item })),
  ];
}

export function conceptRelated(name: string, data: {
  concept?: Pick<Concept, 'id' | 'sourceIds'>;
  media: Media[];
  insights: Insight[];
  vault: VaultEntry[];
  drafts: Draft[];
  practices?: Practice[];
  questions: Question[];
  timeline: TimelineEvent[];
}) {
  const key = conceptKey(name);
  const sourceIds = new Set(data.concept?.sourceIds || []);
  const directSources = data.media.filter((item) => (item.tags || []).map(conceptKey).includes(key));
  directSources.forEach((item) => sourceIds.add(item.id));

  const ideas = data.insights.filter((item) => (item.tags || []).map(conceptKey).includes(key) || (item.sourceIds || []).some((id) => sourceIds.has(id)));
  ideas.flatMap((item) => item.sourceIds || []).forEach((id) => sourceIds.add(id));

  const beliefs = data.vault.filter((item) => (item.tags || []).map(conceptKey).includes(key) || (item.sourceIds || []).some((id) => sourceIds.has(id)));
  beliefs.flatMap((item) => item.sourceIds || []).forEach((id) => sourceIds.add(id));

  const drafts = data.drafts.filter((item) => (item.conceptTags || []).map(conceptKey).includes(key) || (item.sourceIds || []).some((id) => sourceIds.has(id)));
  drafts.flatMap((item) => item.sourceIds || []).forEach((id) => sourceIds.add(id));

  const practices = (data.practices || []).filter((item) => (item.conceptTags || []).map(conceptKey).includes(key) || (item.sourceIds || []).some((id) => sourceIds.has(id)) || (item.positionIds || []).some((id) => beliefs.some((belief) => belief.id === id)) || (item.draftIds || []).some((id) => drafts.some((draft) => draft.id === id)));
  practices.flatMap((item) => item.sourceIds || []).forEach((id) => sourceIds.add(id));

  const sources = data.media.filter((item) => sourceIds.has(item.id) || (item.tags || []).map(conceptKey).includes(key));
  const annotations = allAnnotations(data.media).filter((annotation) => sourceIds.has(annotation.source.id) || (annotation.conceptTags || []).map(conceptKey).includes(key));
  const questions = allQuestions(data.media, data.questions).filter((question) =>
    (question.conceptIds || []).some((id) => id === data.concept?.id || conceptKey(id) === key)
    || inquirySourceIds(question).some((id) => sourceIds.has(id)));
  const relatedIds = new Set([...sources.map((x) => x.id), ...ideas.map((x) => x.id), ...beliefs.map((x) => x.id), ...drafts.map((x) => x.id), ...practices.map((x) => x.id)]);
  const events = data.timeline.filter((event) => relatedIds.has(event.entityId) || (event.influencedBy || []).some((id) => relatedIds.has(id)));

  return { sources, annotations, questions, ideas, beliefs, drafts, practices, events };
}

/** Keep totals aligned with the six groups available in the concept workbench. */
export function conceptRecordGroups(related: ReturnType<typeof conceptRelated>) {
  const groups = [
    { label: 'Sources', count: related.sources.length, tone: 'encounter' },
    { label: 'Annotations', count: related.annotations.length, tone: 'encounter' },
    { label: 'Inquiries', count: related.questions.length, tone: 'examine' },
    { label: 'Positions', count: related.beliefs.length, tone: 'claim' },
    { label: 'Works', count: related.drafts.length, tone: 'more' },
    { label: 'Practices', count: related.practices.length, tone: 'act' },
  ].filter((group) => group.count > 0);
  return { groups, total: groups.reduce((sum, group) => sum + group.count, 0) };
}
