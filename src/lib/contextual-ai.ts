import type { AiAssistedHistoryEntry, UserProfile } from './types';
import { appendAiReviewHistory } from './collection-integrity';

export type ContextualAiScope = 'current_item' | 'linked_items' | 'selected_pair' | 'selected_period';

export type ContextualAiAction =
  | 'summarize_source'
  | 'reflect_on_source'
  | 'extract_source_claims'
  | 'propose_inquiry_prompts'
  | 'suggest_annotation_effect'
  | 'refine_concept_definition'
  | 'clarify_concept_boundaries'
  | 'socratic_inquiry_challenge'
  | 'find_position_assumptions'
  | 'generate_position_counterargument'
  | 'identify_missing_position_evidence'
  | 'compare_selected_positions'
  | 'synthesize_practice_outcome'
  | 'synthesize_evolution_period'
  | 'synthesize_profile_philosophy'
  | 'review_selected_context'
  | 'test_work_argument'
  | 'find_work_weak_link'
  | 'anticipate_work_objections'
  | 'check_work_against_records'
  | 'clarify_work_purpose'
  | 'explore_thought_draft'
  | 'clarify_inquiry_question'
  | 'evaluate_inquiry_evidence'
  | 'compare_inquiry_answers'
  | 'explore_concept_implications'
  | 'trace_concept_origins'
  | 'apply_concept'
  | 'examine_position_exceptions'
  | 'examine_position_formation'
  | 'identify_practice_obstacles'
  | 'examine_practice_motivation'
  | 'design_practice_iteration'
  | 'examine_source_argument'
  | 'compare_source_perspectives'
  | 'connect_source_to_my_records'
  | 'clarify_my_interpretation'
  | 'examine_my_reaction'
  | 'uncover_annotation_implications'
  | 'challenge_the_passage'
  | 'crucible_challenge_reason'
  | 'crucible_rival_explanation'
  | 'crucible_settling_clues'
  | 'crucible_own_question'
  | 'ladder_check_split'
  | 'ladder_another_reading'
  | 'ladder_what_to_check'
  | 'ladder_own_question'
  | 'caliper_boundary_case'
  | 'caliper_nearby_idea'
  | 'caliper_shorter_definition'
  | 'caliper_own_question'
  | 'chairs_strongest_case'
  | 'chairs_compare_guess'
  | 'chairs_draft_question'
  | 'chairs_own_question'
  | 'sieve_show_numbers'
  | 'sieve_find_comparison'
  | 'sieve_moving_evidence'
  | 'sieve_own_question'
  | 'loop_another_cause'
  | 'loop_where_delay'
  | 'loop_what_to_track'
  | 'loop_own_question'
  | 'fuse_plausible_snag'
  | 'fuse_knock_on'
  | 'fuse_early_warning'
  | 'fuse_own_question'
  | 'bridge_suggest_analogy'
  | 'bridge_parts_that_carry'
  | 'bridge_breaking_case'
  | 'bridge_own_question'
  | 'scale_another_option'
  | 'scale_what_it_displaces'
  | 'scale_whose_costs'
  | 'scale_own_question';

/* Each collection is for a different kind of intellectual work, and the
   assistance it offers should follow from that rather than from which page
   happens to be open. The name is shown above the modes so the purpose of the
   work is legible before any of them is chosen. A Noesis taxonomy, not a
   standard psychological one. */
export const NOESIS_THINKING_KIND: Record<AiContextEnvelope['targetType'], string> = {
  inquiry: 'Investigative thinking',
  concept: 'Conceptual thinking',
  position: 'Evaluative thinking',
  practice: 'Applied thinking',
  source: 'Interpretive thinking',
  annotation: 'Reflective thinking',
  evolution: 'Retrospective thinking',
  profile: 'Introspective thinking',
  context_desk: 'Relational thinking',
  work: 'Expressive thinking',
  thought_draft: 'Exploratory thinking',
};

export interface AiContextEnvelope {
  action: ContextualAiAction;
  targetType: 'source' | 'annotation' | 'concept' | 'inquiry' | 'position' | 'practice' | 'evolution' | 'profile' | 'context_desk' | 'work' | 'thought_draft';
  targetId: string;
  scope: ContextualAiScope;
  itemMemory: string[];
  linkedMemory: string[];
  userPrompt?: string;
  selectedRange?: { from: string; to: string };
  secondaryTarget?: {
    targetType: 'position';
    targetId: string;
    label: string;
    memory: string[];
  };
  reasoningDepth?: 'light' | 'standard' | 'deep';
  style?: ContextualAiStyle;
}

/**
 * How the assistance should talk to you. A style composes with every mode
 * rather than multiplying them: the mode decides what is examined, the style
 * decides how the answer is addressed to the thinker.
 */
export type ContextualAiStyle = 'guide' | 'challenge' | 'teach' | 'collaborate';

export const CONTEXTUAL_AI_STYLES: Array<{ id: ContextualAiStyle; label: string; hint: string }> = [
  { id: 'guide', label: 'Guide', hint: 'Questions that move you on.' },
  { id: 'challenge', label: 'Challenge', hint: 'Pressure on what you hold.' },
  { id: 'teach', label: 'Teach', hint: 'The move, named and shown.' },
  { id: 'collaborate', label: 'Collaborate', hint: 'Thinking alongside you.' },
];

export interface AiReviewResult {
  action: ContextualAiAction;
  targetType: string;
  targetId: string;
  title: string;
  content: string;
  contextSummary: string;
  generatedAt: string;
  reviewId?: string;
  /** The bounded question actually sent, attached by the review UI. */
  userPromptAtGeneration?: string;
}

export interface AssumptionSuggestion {
  assumption: string;
  reason: string;
}

export interface AiReviewItem {
  title: string;
  content: string;
  detail?: string;
}

export type AiReviewMode = 'single' | 'list' | 'sections';

export interface AiReviewPresentation {
  mode: AiReviewMode;
  heading: string;
  guidance: string;
  destination: string;
  itemName: string;
}

export function aiHistoryEntry(result: Pick<AiReviewResult, 'action' | 'title'>, content: string, date = new Date().toISOString()): AiAssistedHistoryEntry {
  return {
    id: crypto.randomUUID(),
    action: result.action,
    title: result.title?.trim() || CONTEXTUAL_AI_LABELS[result.action],
    content: content.trim(),
    date,
  };
}

export function appendAiHistoryEntry(
  entries: AiAssistedHistoryEntry[] | undefined,
  result: Pick<AiReviewResult, 'action' | 'title'>,
  content: string,
  date = new Date().toISOString()
) {
  return appendAiReviewHistory(entries, aiHistoryEntry(result, content, date));
}

export function resolvedAiHistory(entries: AiAssistedHistoryEntry[] | undefined, legacy?: AiAssistedHistoryEntry): AiAssistedHistoryEntry[] {
  // An explicitly empty history means the user removed it, not a missing migration.
  if (Array.isArray(entries)) return entries;
  return legacy?.content.trim() ? [legacy] : [];
}

export function profileSynthesisPatch(profile: UserProfile, result: AiReviewResult, content: string, reviewedAt = new Date().toISOString()): Partial<UserProfile> {
  const statement = profileStatementFromSynthesis(content);
  return {
    ...(statement ? { philosophyStatement: statement } : {}),
    philosophySynthesisReview: content,
    philosophySynthesisReviewedAt: reviewedAt,
    aiReviewHistory: appendAiHistoryEntry(profile.aiReviewHistory, result, content, reviewedAt),
    dateUpdated: reviewedAt,
  };
}

export function parseAssumptionSuggestions(content: string): AssumptionSuggestion[] {
  const suggestions: AssumptionSuggestion[] = [];
  for (const rawLine of content.replace(/\r\n/g, '\n').split('\n')) {
    let line = rawLine.trim();
    if (!line || /^#{1,6}\s/.test(line)) continue;
    line = line
      .replace(/^[-*+]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
      .replace(/^\*\*(.*?)\**:?\s*/, '$1: ')
      .trim();
    const structured = line.match(/^ASSUMPTION:\s*(.+?)\s*\|\|\s*WHY:\s*(.+)$/i);
    if (structured) {
      suggestions.push({ assumption: structured[1].trim(), reason: structured[2].trim() });
      continue;
    }
    const explained = line.match(/^(?:Assumption\s*\d*:\s*)?(.+?)(?:\s+[-—|]\s+|\s+Why (?:it )?matters:\s*)(.+)$/i);
    if (explained) {
      suggestions.push({ assumption: explained[1].trim(), reason: explained[2].trim() });
      continue;
    }
    if (/^Assumption\s*\d*:/i.test(line)) {
      suggestions.push({ assumption: line.replace(/^Assumption\s*\d*:\s*/i, '').trim(), reason: '' });
      continue;
    }
    if (/^[-*+]|^\d+[.)]/.test(rawLine.trim())) suggestions.push({ assumption: line, reason: '' });
  }
  return suggestions.filter((item, index, all) => item.assumption && all.findIndex((candidate) => candidate.assumption.toLowerCase() === item.assumption.toLowerCase()) === index).slice(0, 8);
}

export const CONTEXTUAL_AI_REVIEW: Record<ContextualAiAction, AiReviewPresentation> = {
  summarize_source: { mode: 'sections', heading: 'Review the source summary', guidance: 'Edit or remove any section that does not accurately represent the source.', destination: 'source summary', itemName: 'section' },
  reflect_on_source: { mode: 'sections', heading: 'Review your learning reflection', guidance: 'Keep only the interpretations that reflect what you learned from this source.', destination: 'source reflection', itemName: 'reflection' },
  extract_source_claims: { mode: 'list', heading: 'Review each claim', guidance: 'Keep only claims the source actually makes, and revise their wording before saving.', destination: 'source claims', itemName: 'claim' },
  propose_inquiry_prompts: { mode: 'list', heading: 'Review each inquiry', guidance: 'Choose the questions worth pursuing. Each selected question becomes a separate inquiry prompt.', destination: 'inquiry prompts', itemName: 'inquiry' },
  suggest_annotation_effect: { mode: 'sections', heading: 'Review what this note could change', guidance: 'Keep only the analysis that fits your thinking. The source\'s words are not automatically your belief.', destination: 'the annotation’s Contextual Review', itemName: 'section' },
  refine_concept_definition: { mode: 'single', heading: 'Review the definition', guidance: 'Make the definition precise and recognizably yours before saving.', destination: 'concept definition', itemName: 'definition' },
  clarify_concept_boundaries: { mode: 'sections', heading: 'Review the concept boundary', guidance: 'Edit each section before saving. This review informs your boundary fields but does not silently rewrite them.', destination: 'the concept’s saved Boundary Review', itemName: 'section' },
  clarify_inquiry_question: { mode: 'sections', heading: 'Review the clarified question', guidance: 'Keep only the readings that match what you are actually asking. Approved sections become investigation notes on this inquiry.', destination: 'the inquiry’s investigation history', itemName: 'section' },
  evaluate_inquiry_evidence: { mode: 'sections', heading: 'Review the evidence', guidance: 'Keep the readings that hold against what you have recorded. Approved sections become investigation notes on this inquiry.', destination: 'the inquiry’s investigation history', itemName: 'section' },
  compare_inquiry_answers: { mode: 'sections', heading: 'Review the comparison', guidance: 'Keep the comparisons that are fair to each candidate answer. Approved sections become investigation notes on this inquiry.', destination: 'the inquiry’s investigation history', itemName: 'section' },
  explore_concept_implications: { mode: 'sections', heading: 'Review the implications', guidance: 'Keep only what genuinely follows from your definition, not from a neighbouring idea.', destination: 'the concept’s saved review', itemName: 'section' },
  trace_concept_origins: { mode: 'sections', heading: 'Review the lineage', guidance: 'Keep only the lineage your own records support. Unsupported attribution is worse than none.', destination: 'the concept’s saved review', itemName: 'section' },
  apply_concept: { mode: 'sections', heading: 'Review the uses', guidance: 'Keep the uses you would actually recognise in your own thinking or life.', destination: 'the concept’s saved review', itemName: 'section' },
  examine_position_exceptions: { mode: 'sections', heading: 'Review the exceptions', guidance: 'Keep the exceptions that would really change what you do, not the merely imaginable ones.', destination: 'the position’s saved review', itemName: 'section' },
  examine_position_formation: { mode: 'sections', heading: 'Review how this belief formed', guidance: 'Where a belief came from is not whether it is true. Keep only what helps you see the difference.', destination: 'the position’s saved review', itemName: 'section' },
  identify_practice_obstacles: { mode: 'sections', heading: 'Review the obstacles', guidance: 'Keep the obstacles your own logs show, not the ones that merely sound plausible.', destination: 'the practice’s saved review', itemName: 'section' },
  examine_practice_motivation: { mode: 'sections', heading: 'Review what is driving this', guidance: 'Keep only the readings you recognise. This is understanding, not a verdict on your character.', destination: 'the practice’s saved review', itemName: 'section' },
  design_practice_iteration: { mode: 'sections', heading: 'Review the next iteration', guidance: 'Keep one change you would actually carry out, and discard the rest.', destination: 'the practice’s saved review', itemName: 'section' },
  examine_source_argument: { mode: 'sections', heading: 'Review the argument', guidance: 'Keep only the reading that is fair to what the source actually argues.', destination: 'the source’s saved review', itemName: 'section' },
  compare_source_perspectives: { mode: 'sections', heading: 'Review the comparison', guidance: 'Keep comparisons grounded in the records you hold, and drop any that invent a position for someone.', destination: 'the source’s saved review', itemName: 'section' },
  connect_source_to_my_records: { mode: 'sections', heading: 'Review the connections', guidance: 'Keep the connections you recognise. A resemblance in wording is not a connection in thought.', destination: 'the source’s saved review', itemName: 'section' },
  clarify_my_interpretation: { mode: 'sections', heading: 'Review your interpretation', guidance: 'Keep only what matches what you took the passage to mean.', destination: 'the annotation’s saved review', itemName: 'section' },
  examine_my_reaction: { mode: 'sections', heading: 'Review what caught you', guidance: 'Keep the readings you recognise in yourself, and discard the rest.', destination: 'the annotation’s saved review', itemName: 'section' },
  uncover_annotation_implications: { mode: 'sections', heading: 'Review what follows', guidance: 'Keep only what follows from the passage as recorded, not from a stronger version of it.', destination: 'the annotation’s saved review', itemName: 'section' },
  challenge_the_passage: { mode: 'sections', heading: 'Review the objection', guidance: 'Keep the objections that are worth answering. The source’s words are not automatically your belief.', destination: 'the annotation’s saved review', itemName: 'section' },
  socratic_inquiry_challenge: { mode: 'sections', heading: 'Review the challenge', guidance: 'Keep and edit each useful section. Approved sections become separate investigation notes on this inquiry.', destination: 'the inquiry’s investigation history', itemName: 'section' },
  find_position_assumptions: { mode: 'list', heading: 'Review each assumption', guidance: 'Keep only assumptions this position truly depends on. Edit their wording before saving.', destination: 'position assumptions', itemName: 'assumption' },
  generate_position_counterargument: { mode: 'list', heading: 'Which challenge carries weight for you?', guidance: 'Choose one, rewrite it in your words, or dismiss them all. Only a challenge you save goes into Grounds.', destination: 'challenges in Grounds', itemName: 'challenge' },
  identify_missing_position_evidence: { mode: 'list', heading: 'Review each evidence gap', guidance: 'Keep only gaps that would materially affect your confidence in the position.', destination: 'Evidence Still Needed on this position', itemName: 'evidence gap' },
  compare_selected_positions: { mode: 'sections', heading: 'Review the comparison', guidance: 'Check that agreements, tensions, and tradeoffs fairly represent both positions.', destination: 'Saved Position Comparisons', itemName: 'section' },
  synthesize_practice_outcome: { mode: 'sections', heading: 'Review the practice analysis', guidance: 'Check each finding against your logs. Edit or remove anything that overstates what the practice established.', destination: 'the practice’s saved Outcome Review', itemName: 'finding' },
  synthesize_evolution_period: { mode: 'sections', heading: 'Review this period of change', guidance: 'Keep only conclusions supported by recorded events. Edit any interpretation that does not match how your thinking changed.', destination: 'the Evolution timeline as a reviewed synthesis', itemName: 'change' },
  synthesize_profile_philosophy: { mode: 'sections', heading: 'Review your philosophy draft', guidance: 'Edit each inference until it is recognizably yours. Only the approved Working statement updates your statement; the complete review remains available on Profile.', destination: 'the Profile philosophy review', itemName: 'section' },
  review_selected_context: { mode: 'sections', heading: 'Review the selected records together', guidance: 'Check every finding against the records you explicitly selected. Keep only useful, supported conclusions.', destination: 'a new user-owned Work', itemName: 'finding' },
  test_work_argument: { mode: 'sections', heading: 'Review the argument', guidance: 'Keep only the readings that match what the work actually argues.', destination: 'the work’s saved review', itemName: 'section' },
  find_work_weak_link: { mode: 'sections', heading: 'Review the weak link', guidance: 'Keep only the weaknesses you agree the work has.', destination: 'the work’s saved review', itemName: 'section' },
  anticipate_work_objections: { mode: 'sections', heading: 'Review the objections', guidance: 'Keep the objections a reader could reasonably raise.', destination: 'the work’s saved review', itemName: 'section' },
  check_work_against_records: { mode: 'sections', heading: 'Review the comparison', guidance: 'Keep only the mismatches you recognise between the work and your records.', destination: 'the work’s saved review', itemName: 'section' },
  clarify_work_purpose: { mode: 'sections', heading: 'Review the purpose', guidance: 'Keep the reading of this work’s purpose that is yours.', destination: 'the work’s saved review', itemName: 'section' },
  explore_thought_draft: { mode: 'sections', heading: 'Explore this thought', guidance: 'Consider the suggestion before choosing where this thought belongs.', destination: 'this unsaved thought only', itemName: 'suggestion' },
  crucible_challenge_reason: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Crucible round only', itemName: 'note' },
  crucible_rival_explanation: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Crucible round only', itemName: 'note' },
  crucible_settling_clues: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Crucible round only', itemName: 'note' },
  crucible_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Crucible round only', itemName: 'note' },
  ladder_check_split: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Ladder round only', itemName: 'note' },
  ladder_another_reading: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Ladder round only', itemName: 'note' },
  ladder_what_to_check: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Ladder round only', itemName: 'note' },
  ladder_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Ladder round only', itemName: 'note' },
  caliper_boundary_case: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Caliper round only', itemName: 'note' },
  caliper_nearby_idea: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Caliper round only', itemName: 'note' },
  caliper_shorter_definition: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Caliper round only', itemName: 'note' },
  caliper_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Caliper round only', itemName: 'note' },
  chairs_strongest_case: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Two chairs round only', itemName: 'note' },
  chairs_compare_guess: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Two chairs round only', itemName: 'note' },
  chairs_draft_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Two chairs round only', itemName: 'note' },
  chairs_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Two chairs round only', itemName: 'note' },
  sieve_show_numbers: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Sieve round only', itemName: 'note' },
  sieve_find_comparison: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Sieve round only', itemName: 'note' },
  sieve_moving_evidence: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Sieve round only', itemName: 'note' },
  sieve_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Sieve round only', itemName: 'note' },
  loop_another_cause: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Loop round only', itemName: 'note' },
  loop_where_delay: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Loop round only', itemName: 'note' },
  loop_what_to_track: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Loop round only', itemName: 'note' },
  loop_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Loop round only', itemName: 'note' },
  fuse_plausible_snag: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Fuse box round only', itemName: 'note' },
  fuse_knock_on: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Fuse box round only', itemName: 'note' },
  fuse_early_warning: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Fuse box round only', itemName: 'note' },
  fuse_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Fuse box round only', itemName: 'note' },
  bridge_suggest_analogy: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Bridge round only', itemName: 'note' },
  bridge_parts_that_carry: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Bridge round only', itemName: 'note' },
  bridge_breaking_case: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Bridge round only', itemName: 'note' },
  bridge_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Bridge round only', itemName: 'note' },
  scale_another_option: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Scale round only', itemName: 'note' },
  scale_what_it_displaces: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Scale round only', itemName: 'note' },
  scale_whose_costs: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Scale round only', itemName: 'note' },
  scale_own_question: { mode: 'list', heading: 'Read the reply on the board', guidance: 'It is a note beside your round. Use it, answer it or set it aside.', destination: 'this Scale round only', itemName: 'note' },
};

function cleanReviewText(value: string) {
  return value
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line
      .trim()
      .replace(/^#{1,6}\s+/, '')
      .replace(/^>\s?/, '')
      .replace(/^[-*+]\s+/, '• ')
      .replace(/^\d+[.)]\s+/, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/_([^_\n]+)_/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*{1,2}(\w)/g, '$1')
      .replace(/(\w)\*{1,2}/g, '$1')
      .trim())
    .filter(Boolean)
    .join('\n')
    .trim();
}

export function parseAiReviewItems(action: ContextualAiAction, content: string): AiReviewItem[] {
  if (action === 'find_position_assumptions') {
    return parseAssumptionSuggestions(content).map((item, index) => ({
      title: `Assumption ${index + 1}`,
      content: cleanReviewText(item.assumption),
      detail: cleanReviewText(item.reason),
    }));
  }
  const presentation = CONTEXTUAL_AI_REVIEW[action];
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (presentation.mode === 'single') return [{ title: presentation.itemName, content: cleanReviewText(normalized) }];

  if (presentation.mode === 'sections') {
    const sections: AiReviewItem[] = [];
    let title = '';
    let body: string[] = [];
    const flush = () => {
      const value = body.join('\n').trim();
      if (value) sections.push({ title: cleanReviewText(title) || `${presentation.itemName} ${sections.length + 1}`, content: cleanReviewText(value) });
      body = [];
    };
    for (const line of normalized.split('\n')) {
      const heading = line.trim().match(/^#{1,6}\s+(.+)$/);
      if (heading) {
        flush();
        title = heading[1].replace(/\*\*/g, '').trim();
      } else body.push(line);
    }
    flush();
    if (sections.length > 1 || title) return sections.slice(0, 10);
  }

  const lines = normalized.split('\n').map((line) => line.trim()).filter(Boolean);
  const listItems = lines
    .filter((line) => /^[-*+]\s+|^\d+[.)]\s+|^(?:ITEM|CLAIM|QUESTION|BOUNDARY|GAP):/i.test(line))
    .map((line, index) => ({
      title: `${presentation.itemName} ${index + 1}`,
      content: cleanReviewText(line.replace(/^[-*+]\s+|^\d+[.)]\s+|^(?:ITEM|CLAIM|QUESTION|BOUNDARY|GAP):\s*/i, '')),
    }));
  if (listItems.length) return listItems.slice(0, 12);

  const paragraphs = normalized.split(/\n\s*\n/).map(cleanReviewText).filter(Boolean);
  return paragraphs.map((paragraph, index) => ({ title: `${presentation.itemName} ${index + 1}`, content: paragraph })).slice(0, 10);
}

export function serializeAiReviewItems(action: ContextualAiAction, items: AiReviewItem[]): string {
  const selected = items.filter((item) => item.content.trim());
  const presentation = CONTEXTUAL_AI_REVIEW[action];
  if (presentation.mode === 'single') return selected[0]?.content.trim() || '';
  if (presentation.mode === 'sections') return selected.map((item) => `## ${item.title}\n${item.content.trim()}`).join('\n\n');
  return selected.map((item) => item.content.trim()).join('\n');
}

export function profileStatementFromSynthesis(content: string): string | undefined {
  return parseAiReviewItems('synthesize_profile_philosophy', content)
    .find((section) => section.title.trim().toLowerCase() === 'working statement')
    ?.content.trim() || undefined;
}

export const CONTEXTUAL_AI_LABELS: Record<ContextualAiAction, string> = {
  summarize_source: 'Summarize the source',
  reflect_on_source: 'Reflect on the source',
  extract_source_claims: 'Extract its claims',
  propose_inquiry_prompts: 'Propose inquiries',
  suggest_annotation_effect: 'Suggest an effect',
  refine_concept_definition: 'Refine the definition',
  clarify_concept_boundaries: 'Clarify its boundaries',
  socratic_inquiry_challenge: 'Socratic challenge',
  find_position_assumptions: 'Find my assumptions',
  generate_position_counterargument: 'Explore challenges to my grounds',
  identify_missing_position_evidence: 'Identify missing evidence',
  compare_selected_positions: 'Compare two positions',
  synthesize_practice_outcome: 'Synthesize the outcome',
  synthesize_evolution_period: 'Synthesize the period',
  synthesize_profile_philosophy: 'Shape my philosophy',
  review_selected_context: 'Review the context',
  test_work_argument: 'Test the argument',
  find_work_weak_link: 'Find the weakest link',
  anticipate_work_objections: 'Anticipate objections',
  check_work_against_records: 'Check against my records',
  clarify_work_purpose: 'Clarify what this is for',
  explore_thought_draft: 'Explore a thought',
  crucible_challenge_reason: 'Challenge my strongest reason',
  crucible_rival_explanation: 'Give me a rival explanation',
  crucible_settling_clues: 'What could settle this?',
  crucible_own_question: 'Ask my own question',
  ladder_check_split: 'Check my split',
  ladder_another_reading: 'Show another reading',
  ladder_what_to_check: 'What should I check?',
  ladder_own_question: 'Ask my own question',
  caliper_boundary_case: 'Give me a boundary case',
  caliper_nearby_idea: 'Compare this with a nearby idea',
  caliper_shorter_definition: 'Try a shorter definition',
  caliper_own_question: 'Ask my own question',
  chairs_strongest_case: 'Give the other side its strongest case',
  chairs_compare_guess: 'Compare my guess with what they actually said',
  chairs_draft_question: 'Draft a question I could ask',
  chairs_own_question: 'Ask my own question',
  sieve_show_numbers: 'Show the numbers behind this',
  sieve_find_comparison: 'Find a useful comparison',
  sieve_moving_evidence: 'What evidence should move my estimate?',
  sieve_own_question: 'Ask my own question',
  loop_another_cause: 'Suggest another cause',
  loop_where_delay: 'Show where a delay might matter',
  loop_what_to_track: 'What should I track next time?',
  loop_own_question: 'Ask my own question',
  fuse_plausible_snag: 'Introduce a plausible snag',
  fuse_knock_on: 'Follow the knock-on effects',
  fuse_early_warning: 'Help me pick an early warning',
  fuse_own_question: 'Ask my own question',
  bridge_suggest_analogy: 'Suggest an analogy',
  bridge_parts_that_carry: 'Show which parts carry across',
  bridge_breaking_case: 'Give me a case where it breaks',
  bridge_own_question: 'Ask my own question',
  scale_another_option: 'Give me another workable option',
  scale_what_it_displaces: 'Show what this choice displaces',
  scale_whose_costs: 'Whose costs am I missing?',
  scale_own_question: 'Ask my own question',
  clarify_inquiry_question: 'Clarify the question',
  evaluate_inquiry_evidence: 'Evaluate the evidence',
  compare_inquiry_answers: 'Compare candidate answers',
  explore_concept_implications: 'Explore implications',
  trace_concept_origins: 'Trace its origins',
  apply_concept: 'Put it to use',
  examine_position_exceptions: 'Examine exceptions',
  examine_position_formation: 'Examine how I came to hold it',
  identify_practice_obstacles: 'Identify obstacles',
  examine_practice_motivation: 'Examine motivation',
  design_practice_iteration: 'Design the next iteration',
  examine_source_argument: 'Examine the argument',
  compare_source_perspectives: 'Compare perspectives',
  connect_source_to_my_records: 'Connect to what I know',
  clarify_my_interpretation: 'Clarify my interpretation',
  examine_my_reaction: 'Examine my reaction',
  uncover_annotation_implications: 'Uncover what follows',
  challenge_the_passage: 'Challenge the passage',
};

export const CONTEXTUAL_AI_SUGGESTED_PROMPTS: Record<ContextualAiAction, string[]> = {
  summarize_source: [
    'What is the central argument?',
    'Which ideas carry the most weight?',
    'What would be lost in a shorter summary?',
    'Where is the source most qualified or uncertain?',
  ],
  reflect_on_source: [
    'What changed in my thinking?',
    'What in my notes challenges the source?',
    'Which idea should I carry forward?',
    'What remains unresolved for me?',
  ],
  extract_source_claims: [
    'Which claims are essential to the argument?',
    'Which claims depend on hidden assumptions?',
    'Which claims have the strongest support?',
    'Which claims should I verify elsewhere?',
  ],
  propose_inquiry_prompts: [
    'What question is most worth pursuing?',
    'What assumption should become an inquiry?',
    'Where does this source conflict with my thinking?',
    'What question could change a position I hold?',
  ],
  suggest_annotation_effect: [
    'What could this note change in my thinking?',
    'Am I overstating what the source says?',
    'Which position does this note support or pressure?',
    'Is this evidence, interpretation, reaction, or question?',
  ],
  refine_concept_definition: [
    'Where is my definition vague?',
    'What must be true for this concept to apply?',
    'Which nearby concept should I distinguish it from?',
    'Do I use this term consistently?',
  ],
  clarify_concept_boundaries: [
    'What counterexample breaks this boundary?',
    'What belongs outside this concept?',
    'Where does this overlap another concept?',
    'Which distinction matters most?',
  ],
  socratic_inquiry_challenge: [
    'What assumption is hiding in this question?',
    'What is the strongest competing answer?',
    'What evidence could change my current answer?',
    'What observation would move this inquiry forward?',
  ],
  find_position_assumptions: [
    'Which assumption carries the most weight?',
    'What must be true for this position to hold?',
    'Which assumption has the least support?',
    'What am I treating as obvious without evidence?',
  ],
  generate_position_counterargument: [
    'What are some different challenges to the grounds I have recorded?',
    'How would an informed critic respond?',
    'What evidence points in the opposite direction?',
    'What tradeoff does this position understate?',
  ],
  identify_missing_position_evidence: [
    'Is my confidence proportionate to my evidence?',
    'What evidence would most change my confidence?',
    'Which claim remains unsupported?',
    'What challenge have I not answered?',
  ],
  compare_selected_positions: [
    'Where do these positions genuinely disagree?',
    'Which assumptions do they share?',
    'Can both positions be true under different conditions?',
    'Which position has stronger support?',
  ],
  synthesize_practice_outcome: [
    'Do the logs support the hypothesis?',
    'What alternative explanation fits the result?',
    'What should change in the linked position?',
    'Is another run justified?',
  ],
  synthesize_evolution_period: [
    'What changed meaningfully in this period?',
    'Did confidence move ahead of evidence?',
    'Which contradiction was resolved or avoided?',
    'What pattern repeated?',
  ],
  synthesize_profile_philosophy: [
    'Which commitments recur across my thinking?',
    'What tension prevents a coherent worldview?',
    'Which positions form the strongest throughline?',
    'What working philosophy is supported by my records?',
  ],
  review_selected_context: [
    'Where do these records contradict one another?',
    'What influence can I trace across these items?',
    'Which claim has the weakest support?',
    'What perspective is missing from this selection?',
    'What inquiry or test should come next?',
  ],
  test_work_argument: [
    'Do my supporting claims actually support the central claim?',
    'Which step does the whole argument rest on?',
    'Is the conclusion stronger than what I argued for?',
    'Where have I asserted rather than argued?',
  ],
  find_work_weak_link: [
    'Where is this most vulnerable?',
    'Which claim has the thinnest evidence?',
    'What am I treating as obvious that is not?',
    'Which example is doing too much work?',
  ],
  anticipate_work_objections: [
    'What would a careful reader push back on first?',
    'Which objection have I answered too quickly?',
    'What rival account have I not mentioned?',
    'Who would disagree with this and on what grounds?',
  ],
  check_work_against_records: [
    'Does this work claim more than my positions support?',
    'Am I contradicting something I have recorded?',
    'Which of my inquiries does this quietly settle?',
    'What have I recorded that this work should use and does not?',
  ],
  clarify_work_purpose: [
    'What is this work actually for?',
    'Am I working something out or presenting a conclusion?',
    'Who is this written for?',
    'What would make this finished?',
  ],
  explore_thought_draft: [],
  // The instrument has its own short menu, so the panel has nothing to suggest.
  crucible_challenge_reason: [],
  crucible_rival_explanation: [],
  crucible_settling_clues: [],
  crucible_own_question: [],
  ladder_check_split: [],
  ladder_another_reading: [],
  ladder_what_to_check: [],
  ladder_own_question: [],
  caliper_boundary_case: [],
  caliper_nearby_idea: [],
  caliper_shorter_definition: [],
  caliper_own_question: [],
  chairs_strongest_case: [],
  chairs_compare_guess: [],
  chairs_draft_question: [],
  chairs_own_question: [],
  sieve_show_numbers: [],
  sieve_find_comparison: [],
  sieve_moving_evidence: [],
  sieve_own_question: [],
  loop_another_cause: [],
  loop_where_delay: [],
  loop_what_to_track: [],
  loop_own_question: [],
  fuse_plausible_snag: [],
  fuse_knock_on: [],
  fuse_early_warning: [],
  fuse_own_question: [],
  bridge_suggest_analogy: [],
  bridge_parts_that_carry: [],
  bridge_breaking_case: [],
  bridge_own_question: [],
  scale_another_option: [],
  scale_what_it_displaces: [],
  scale_whose_costs: [],
  scale_own_question: [],
  clarify_inquiry_question: [
    'What am I actually asking here?',
    'Is this one question or several?',
    'What would count as an answer?',
    'Which word in this question is doing the most work?',
  ],
  evaluate_inquiry_evidence: [
    'Which evidence distinguishes between my candidate answers?',
    'What am I treating as evidence that is really an assumption?',
    'Where is my support thinnest?',
    'What would I need to observe to settle this?',
  ],
  compare_inquiry_answers: [
    'Where do my candidate answers genuinely conflict?',
    'Which answer explains the most with the least?',
    'Do two of these answers collapse into one?',
    'What does each answer have to assume?',
  ],
  explore_concept_implications: [
    'If this definition holds, what follows?',
    'What does this concept commit me to?',
    'Which of my positions depends on this concept?',
    'What becomes harder to say if I accept this?',
  ],
  trace_concept_origins: [
    'Where did I first meet this idea?',
    'Which source shaped how I use this word?',
    'Has my use of it drifted from where it came from?',
    'Whose definition am I borrowing?',
  ],
  apply_concept: [
    'Where would I recognise this in ordinary life?',
    'What would it change if I used this deliberately?',
    'Which practice would put this to work?',
    'Where have I failed to apply it?',
  ],
  examine_position_exceptions: [
    'When would I not hold this?',
    'What case would I want to exempt?',
    'Is the exception a limit or a counterexample?',
    'How narrow does this have to get before it stops being useful?',
  ],
  examine_position_formation: [
    'How did I come to believe this?',
    'What was I reacting to when I formed it?',
    'Would I still arrive here from the evidence alone?',
    'Is this inherited or examined?',
  ],
  identify_practice_obstacles: [
    'What keeps stopping me?',
    'Is the obstacle the situation or the plan?',
    'Which days did this fail, and what did they share?',
    'What would remove the friction?',
  ],
  examine_practice_motivation: [
    'Why do I want to do this?',
    'Is this chosen or imposed?',
    'What am I avoiding by doing it?',
    'Does the reason still hold?',
  ],
  design_practice_iteration: [
    'What one change would make this work?',
    'Should this be smaller or more specific?',
    'What would I observe to know it worked?',
    'Is this worth continuing at all?',
  ],
  examine_source_argument: [
    'Does the conclusion follow from the premises?',
    'What is the weakest step in the argument?',
    'What is being assumed without argument?',
    'What evidence is offered, and is it enough?',
  ],
  compare_source_perspectives: [
    'How would another thinker answer this?',
    'Which of my sources disagrees with this one?',
    'What would the strongest opponent say?',
    'Where do my sources actually conflict?',
  ],
  connect_source_to_my_records: [
    'Which of my concepts does this bear on?',
    'Does this support or challenge a position I hold?',
    'What have I already read that says otherwise?',
    'What question does this leave me with?',
  ],
  clarify_my_interpretation: [
    'What did I take this to mean?',
    'Am I reading more into this than it says?',
    'Which word am I leaning on?',
    'Could this be read another way?',
  ],
  examine_my_reaction: [
    'Why did this catch me?',
    'Am I agreeing or recognising something?',
    'What would I have thought a year ago?',
    'Is my reaction about the passage or about me?',
  ],
  uncover_annotation_implications: [
    'If this is true, what follows?',
    'What would I have to give up to accept it?',
    'Where does this lead if taken seriously?',
    'What does this rule out?',
  ],
  challenge_the_passage: [
    'What is the strongest objection to this?',
    'What case would break it?',
    'What is it ignoring?',
    'Where is it overreaching?',
  ],
};

export const CONTEXTUAL_AI_POLICIES: Record<ContextualAiAction, {
  targetType: AiContextEnvelope['targetType'];
  scope: ContextualAiScope;
}> = {
  summarize_source: { targetType: 'source', scope: 'linked_items' },
  reflect_on_source: { targetType: 'source', scope: 'linked_items' },
  extract_source_claims: { targetType: 'source', scope: 'linked_items' },
  propose_inquiry_prompts: { targetType: 'source', scope: 'linked_items' },
  suggest_annotation_effect: { targetType: 'annotation', scope: 'linked_items' },
  refine_concept_definition: { targetType: 'concept', scope: 'linked_items' },
  clarify_concept_boundaries: { targetType: 'concept', scope: 'linked_items' },
  socratic_inquiry_challenge: { targetType: 'inquiry', scope: 'linked_items' },
  examine_source_argument: { targetType: 'source', scope: 'linked_items' },
  compare_source_perspectives: { targetType: 'source', scope: 'linked_items' },
  connect_source_to_my_records: { targetType: 'source', scope: 'linked_items' },
  clarify_my_interpretation: { targetType: 'annotation', scope: 'linked_items' },
  examine_my_reaction: { targetType: 'annotation', scope: 'linked_items' },
  uncover_annotation_implications: { targetType: 'annotation', scope: 'linked_items' },
  challenge_the_passage: { targetType: 'annotation', scope: 'linked_items' },
  clarify_inquiry_question: { targetType: 'inquiry', scope: 'linked_items' },
  evaluate_inquiry_evidence: { targetType: 'inquiry', scope: 'linked_items' },
  compare_inquiry_answers: { targetType: 'inquiry', scope: 'linked_items' },
  explore_concept_implications: { targetType: 'concept', scope: 'linked_items' },
  trace_concept_origins: { targetType: 'concept', scope: 'linked_items' },
  apply_concept: { targetType: 'concept', scope: 'linked_items' },
  examine_position_exceptions: { targetType: 'position', scope: 'linked_items' },
  examine_position_formation: { targetType: 'position', scope: 'linked_items' },
  identify_practice_obstacles: { targetType: 'practice', scope: 'linked_items' },
  examine_practice_motivation: { targetType: 'practice', scope: 'linked_items' },
  design_practice_iteration: { targetType: 'practice', scope: 'linked_items' },
  find_position_assumptions: { targetType: 'position', scope: 'linked_items' },
  generate_position_counterargument: { targetType: 'position', scope: 'linked_items' },
  identify_missing_position_evidence: { targetType: 'position', scope: 'linked_items' },
  compare_selected_positions: { targetType: 'position', scope: 'selected_pair' },
  synthesize_practice_outcome: { targetType: 'practice', scope: 'linked_items' },
  synthesize_evolution_period: { targetType: 'evolution', scope: 'selected_period' },
  synthesize_profile_philosophy: { targetType: 'profile', scope: 'linked_items' },
  review_selected_context: { targetType: 'context_desk', scope: 'linked_items' },
  test_work_argument: { targetType: 'work', scope: 'linked_items' },
  find_work_weak_link: { targetType: 'work', scope: 'linked_items' },
  anticipate_work_objections: { targetType: 'work', scope: 'linked_items' },
  check_work_against_records: { targetType: 'work', scope: 'linked_items' },
  clarify_work_purpose: { targetType: 'work', scope: 'linked_items' },
  explore_thought_draft: { targetType: 'thought_draft', scope: 'current_item' },
  crucible_challenge_reason: { targetType: 'thought_draft', scope: 'current_item' },
  crucible_rival_explanation: { targetType: 'thought_draft', scope: 'current_item' },
  crucible_settling_clues: { targetType: 'thought_draft', scope: 'current_item' },
  crucible_own_question: { targetType: 'thought_draft', scope: 'current_item' },
  ladder_check_split: { targetType: 'thought_draft', scope: 'current_item' },
  ladder_another_reading: { targetType: 'thought_draft', scope: 'current_item' },
  ladder_what_to_check: { targetType: 'thought_draft', scope: 'current_item' },
  ladder_own_question: { targetType: 'thought_draft', scope: 'current_item' },
  caliper_boundary_case: { targetType: 'thought_draft', scope: 'current_item' },
  caliper_nearby_idea: { targetType: 'thought_draft', scope: 'current_item' },
  caliper_shorter_definition: { targetType: 'thought_draft', scope: 'current_item' },
  caliper_own_question: { targetType: 'thought_draft', scope: 'current_item' },
  chairs_strongest_case: { targetType: 'thought_draft', scope: 'current_item' },
  chairs_compare_guess: { targetType: 'thought_draft', scope: 'current_item' },
  chairs_draft_question: { targetType: 'thought_draft', scope: 'current_item' },
  chairs_own_question: { targetType: 'thought_draft', scope: 'current_item' },
  sieve_show_numbers: { targetType: 'thought_draft', scope: 'current_item' },
  sieve_find_comparison: { targetType: 'thought_draft', scope: 'current_item' },
  sieve_moving_evidence: { targetType: 'thought_draft', scope: 'current_item' },
  sieve_own_question: { targetType: 'thought_draft', scope: 'current_item' },
  loop_another_cause: { targetType: 'thought_draft', scope: 'current_item' },
  loop_where_delay: { targetType: 'thought_draft', scope: 'current_item' },
  loop_what_to_track: { targetType: 'thought_draft', scope: 'current_item' },
  loop_own_question: { targetType: 'thought_draft', scope: 'current_item' },
  fuse_plausible_snag: { targetType: 'thought_draft', scope: 'current_item' },
  fuse_knock_on: { targetType: 'thought_draft', scope: 'current_item' },
  fuse_early_warning: { targetType: 'thought_draft', scope: 'current_item' },
  fuse_own_question: { targetType: 'thought_draft', scope: 'current_item' },
  bridge_suggest_analogy: { targetType: 'thought_draft', scope: 'current_item' },
  bridge_parts_that_carry: { targetType: 'thought_draft', scope: 'current_item' },
  bridge_breaking_case: { targetType: 'thought_draft', scope: 'current_item' },
  bridge_own_question: { targetType: 'thought_draft', scope: 'current_item' },
  scale_another_option: { targetType: 'thought_draft', scope: 'current_item' },
  scale_what_it_displaces: { targetType: 'thought_draft', scope: 'current_item' },
  scale_whose_costs: { targetType: 'thought_draft', scope: 'current_item' },
  scale_own_question: { targetType: 'thought_draft', scope: 'current_item' },
};

export function isContextualAiRequestCompatible(input: Pick<AiContextEnvelope, 'action' | 'targetType' | 'scope'>) {
  const policy = CONTEXTUAL_AI_POLICIES[input.action];
  return Boolean(policy && policy.targetType === input.targetType && policy.scope === input.scope);
}

export const AI_CONTEXT_MEMORY_LIMIT = 32_000;
export const AI_USER_PROMPT_LIMIT = 1_000;
export const THOUGHT_DRAFT_LIMIT = 2_000;

export function thoughtDraftEnvelope(text: string): AiContextEnvelope {
  return {
    ...CONTEXTUAL_AI_POLICIES.explore_thought_draft,
    action: 'explore_thought_draft',
    targetId: 'unsaved-thought',
    itemMemory: [text.trim().slice(0, THOUGHT_DRAFT_LIMIT)],
    linkedMemory: [],
    reasoningDepth: 'light',
  };
}

export function aiContextMemorySize(input: Pick<AiContextEnvelope, 'itemMemory' | 'linkedMemory' | 'secondaryTarget'>) {
  return [...input.itemMemory, ...input.linkedMemory, ...(input.secondaryTarget?.memory ?? [])]
    .reduce((size, line) => size + line.length, 0);
}

export function boundedAiContext(input: AiContextEnvelope): AiContextEnvelope {
  let remaining = AI_CONTEXT_MEMORY_LIMIT;
  const limit = (lines: string[], count: number, budget = remaining) => lines.slice(0, count).flatMap((line) => {
    const value = line.trim().slice(0, Math.min(4_000, remaining, budget)).trimEnd();
    remaining -= value.length;
    budget -= value.length;
    return value ? [value] : [];
  });
  const secondSize = input.secondaryTarget?.memory.slice(0, 12).reduce((size, line) => size + Math.min(line.trim().length, 4_000), 0) ?? 0;
  const reserve = Math.min(secondSize, AI_CONTEXT_MEMORY_LIMIT / 2);
  const itemMemory = limit(input.itemMemory, 20, remaining - reserve);
  const secondaryTarget = input.secondaryTarget ? { ...input.secondaryTarget, memory: limit(input.secondaryTarget.memory, 12) } : undefined;
  const linkedMemory = limit(input.linkedMemory, 20);
  return { ...input, itemMemory, secondaryTarget, linkedMemory, userPrompt: input.userPrompt?.trim().slice(0, AI_USER_PROMPT_LIMIT).trimEnd() || undefined };
}

export function buildContextDeskMemory(records: ReadonlyArray<{ type: string; label: string; memory: string[] }>) {
  const [primary, ...linked] = records;
  // Give each selected record its own excerpt so earlier records cannot crowd it out.
  const excerptSize = Math.min(4_000, Math.floor(AI_CONTEXT_MEMORY_LIMIT / Math.max(1, records.length)));
  const excerpt = (record: typeof primary) =>
    [`Selected ${record.type}: ${record.label.slice(0, 240)}`, ...record.memory].join('\n').slice(0, excerptSize);
  return {
    itemMemory: primary ? [excerpt(primary)] : [],
    linkedMemory: linked.map(excerpt),
  };
}

export function validAiSelection(input: AiContextEnvelope): boolean {
  if (input.action === 'explore_thought_draft') {
    return input.targetId === 'unsaved-thought' && input.itemMemory.length === 1
      && input.itemMemory[0].trim().length > 0 && input.itemMemory[0].length <= THOUGHT_DRAFT_LIMIT
      && !input.linkedMemory.length && !input.secondaryTarget && !input.selectedRange && !input.userPrompt;
  }
  if (input.action === 'compare_selected_positions') {
    if (!input.secondaryTarget || input.secondaryTarget.targetId === input.targetId || !input.secondaryTarget.memory.length) return false;
  } else if (input.secondaryTarget) return false;
  if (input.action === 'synthesize_evolution_period') {
    if (!input.selectedRange || !input.linkedMemory.length) return false;
    const { from, to } = input.selectedRange;
    return isCalendarDate(from) && isCalendarDate(to) && from <= to && input.targetId === `${from}:${to}`;
  }
  return !input.selectedRange;
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
