import { annotationConceptTags, annotationGameCards, annotationPassageKey, isGameClaim, isGameConcept } from '@/lib/annotation-game';
import { addConceptBoundaryExample, type BoundaryZone } from '@/lib/concept-boundary-findings';
import { conceptLabelKey } from '@/lib/readex';
import type { Annotation, Concept, Draft, Media, Practice, VaultEntry } from '@/lib/types';

export const FIELD_GAMES = {
  savedReason: { title: 'Why Did You Save This?', field: 'Why did you save this?', hint: 'Recall what made you stop at a saved passage.', prompt: 'What caught your attention? Name a question it raised, a belief it unsettled, or something it made you want to try.' },
  annotationTag: { title: 'Pick the Concept That Fits', field: 'Concept tags', hint: 'Find the idea that best explains a saved passage.', prompt: 'Which concept would help you find this passage again, and what makes it a closer fit than a neighboring idea?' },
  practiceTag: { title: 'Pick the Concept That Fits', field: 'Concept tags', hint: 'Connect a practice to the idea it puts into action.', prompt: 'Which concept does the action actually test or put into practice?' },
  workTag: { title: 'Pick the Concept That Fits', field: 'Concept tags', hint: 'Name an idea your Work actually develops.', prompt: 'Which concept would a reader understand differently after reading this Work?' },
  boundary: { title: 'Where Does It Stop Fitting?', field: 'Concept boundary', hint: 'Change one detail to find where a concept stops applying.', prompt: 'Picture a situation that fits this concept. Change one detail. Does it still fit? You can also compare the concept with a nearby term.' },
  reconsider: { title: 'What Would Change Your Mind?', field: 'What would change your mind?', hint: 'Name an observation that would make you revise a Claim.', prompt: 'What could you see, measure, or learn that would make you narrow or revise this claim? Name one specific finding.' },
  alternative: { title: 'What Else Explains It?', field: 'Alternative explanation', hint: 'Look for another cause of a completed Practice result.', prompt: 'What else could account for the observed result? Name one other cause and how you could tell whether it contributed.' },
} as const;

export type FieldGame = keyof typeof FIELD_GAMES;
export type FieldGameCard = {
  key: string; id: string; sourceId?: string; title: string; text: string;
  current?: string; tags?: string[]; revision?: string;
};
export type FieldGameApproval = {
  game: FieldGame;
  key: string;
  baseline: string;
  text: string;
  targetId: string;
  targetLabel: string;
  note: string;
  boundary: BoundaryZone | 'distinction' | '';
  /** A box left blank on a Position, answered from a round. Reconsider only. */
  blank?: PositionBlank;
  /** “Your interpretation” on an annotation, and what it said when the round read it. Why saved only. */
  interpretation?: { was: string };
};

export type PositionBlank = 'assumptions' | 'evidenceAgainst' | 'missingEvidence';

export interface FieldGameWorkspace {
  media: Media[];
  concepts: Concept[];
  positions: VaultEntry[];
  practices: Practice[];
  drafts: Draft[];
}

export const TAG_GAMES = ['annotationTag', 'practiceTag', 'workTag'] as const;
export const isTagGame = (game: FieldGame) => TAG_GAMES.some(item => item === game);

export const fieldGameBaseline = (card: FieldGameCard) => JSON.stringify([card.key, card.title, card.text, card.current, card.tags, card.revision]);

export function buildFieldGameCards(game: FieldGame, workspace: FieldGameWorkspace): FieldGameCard[] {
  const { media, concepts, positions, practices, drafts } = workspace;
  if (game === 'savedReason' || game === 'annotationTag') {
    return annotationGameCards(media).map(annotation => ({
      key: annotationPassageKey(annotation.source.id, annotation.id), sourceId: annotation.source.id, id: annotation.id,
      title: annotation.source.title, text: annotation.text, current: game === 'savedReason' ? annotation.savedReason : undefined,
      tags: annotationConceptTags(annotation),
    })).sort((a, b) => Number(Boolean(a.current?.trim())) - Number(Boolean(b.current?.trim())));
  }
  if (game === 'boundary') return concepts.filter(concept => isGameConcept(concept) && concept.description?.trim()).map(concept => ({
    id: concept.id, key: concept.id, title: concept.name, text: concept.description,
    current: (concept.examples || [])[0], tags: concept.notSameAs, revision: concept.dateUpdated,
  })).sort((a, b) => Number(Boolean(a.current)) - Number(Boolean(b.current)));
  if (game === 'reconsider') return positions.filter(position => isGameClaim(position) && position.statement?.trim()).map(position => ({
    id: position.id, key: position.id, title: position.title, text: position.statement,
    current: position.falsification, revision: position.dateUpdated,
  })).sort((a, b) => Number(Boolean(a.current?.trim())) - Number(Boolean(b.current?.trim())));
  if (game === 'alternative') return practices
    .filter(practice => ['completed', 'concluded', 'failed', 'failed_productively', 'integrated'].includes(practice.status) && (practice.conclusion?.whatHappened || practice.observedOutcome)?.trim())
    .map(practice => ({
      id: practice.id, key: practice.id, title: practice.title, text: practice.conclusion?.whatHappened || practice.observedOutcome || '',
      current: practice.conclusion?.alternativeExplanation || practice.alternativeExplanation, revision: practice.dateUpdated,
    })).sort((a, b) => Number(Boolean(a.current?.trim())) - Number(Boolean(b.current?.trim())));
  const records = game === 'workTag' ? drafts.filter(draft => !['archived', 'abandoned'].includes(draft.status)).map(draft => ({
    id: draft.id, key: draft.id, title: draft.title || 'Untitled work',
    text: draft.argumentSkeleton?.centralClaim || draft.purposeNote || draft.body?.trim().slice(0, 600) || draft.title,
    tags: draft.conceptTags, revision: draft.dateUpdated,
  })) : practices.filter(practice => practice.status !== 'abandoned').map(practice => ({
    id: practice.id, key: practice.id, title: practice.title, text: practice.action || practice.description || practice.title,
    tags: practice.conceptTags, revision: practice.dateUpdated,
  }));
  return records.sort((a, b) => annotationConceptTags({ conceptTags: a.tags }).length - annotationConceptTags({ conceptTags: b.tags }).length);
}

/** The first answer in a box that was blank. Never written over an answer already there. */
export function fillBlank(position: VaultEntry, blank: PositionBlank, text: string): Partial<VaultEntry> {
  if (!text.trim()) throw new Error('Write an answer to save.');
  if (position[blank]?.some(item => item.trim())) throw new Error('That box has an answer now. Open the Position to add to it.');
  return { [blank]: [text.trim()] };
}

/** The reviewed change that writes "What would change your mind?", or a blank box, on one Position. */
export function changeMindApproval(positions: VaultEntry[], positionId: string, text: string, blank?: PositionBlank): FieldGameApproval {
  const card = buildFieldGameCards('reconsider', { positions, media: [], concepts: [], practices: [], drafts: [] }).find(item => item.id === positionId);
  if (!card) throw new Error('This Position is no longer available.');
  return { game: 'reconsider', key: card.key, baseline: fieldGameBaseline(card), text, targetId: '', targetLabel: '', note: '', boundary: '', ...(blank && { blank }) };
}

/** Saves a reading from the Ladder as the annotation's own interpretation. */
export function interpretationApproval(media: Media[], sourceId: string, annotationId: string, text: string): FieldGameApproval {
  const card = buildFieldGameCards('savedReason', { media, positions: [], concepts: [], practices: [], drafts: [] }).find(item => item.key === annotationPassageKey(sourceId, annotationId));
  if (!card) throw new Error('This annotation is no longer available.');
  const was = media.find(item => item.id === sourceId)?.annotations?.find(item => item.id === annotationId)?.consequenceNote?.trim() || '';
  return { game: 'savedReason', key: card.key, baseline: fieldGameBaseline(card), text, targetId: '', targetLabel: '', note: '', boundary: '', interpretation: { was } };
}

/** The annotation with its new interpretation, or an error if the box moved on meanwhile. */
export function withInterpretation(annotation: Annotation, approval: FieldGameApproval): Annotation {
  const text = approval.text.trim();
  if ((annotation.consequenceNote?.trim() || '') !== approval.interpretation?.was) throw new Error('This interpretation changed. Reopen it and review it again.');
  if (!text || text === annotation.consequenceNote?.trim()) throw new Error('Write something new to save.');
  return { ...annotation, consequenceNote: text };
}

export function fieldGameConceptChoices(concepts: Concept[], card: FieldGameCard, query: string) {
  const search = conceptLabelKey(query);
  const words = (value: string) => conceptLabelKey(value).replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/ +/g, ' ').trim();
  const context = ' ' + words(card.title + ' ' + card.text) + ' ';
  return concepts.filter(concept => {
    const label = conceptLabelKey(concept.name);
    const term = words(concept.name);
    if (!isGameConcept(concept) || concept.id === card.id || (card.tags || []).some(tag => conceptLabelKey(tag) === label)) return false;
    return search ? label.includes(search) : term.length > 2 && context.includes(' ' + term + ' ');
  }).slice(0, search ? 8 : 2);
}

export function appendExistingConceptTag(tags: string[] | undefined, concept: Concept) {
  if (!isGameConcept(concept)) throw new Error('Choose an existing concept.');
  const current = annotationConceptTags({ conceptTags: tags });
  if (current.some(tag => conceptLabelKey(tag) === conceptLabelKey(concept.name))) return null;
  return [...current, concept.name];
}

export function prepareBoundaryGame(concept: Concept, approval: FieldGameApproval, target?: Concept): Partial<Concept> | null {
  if (approval.boundary === 'distinction') {
    if (!target || target.id === concept.id || !isGameConcept(target) || conceptLabelKey(target.name) === conceptLabelKey(concept.name)) {
      throw new Error('Choose a different existing concept.');
    }
    if ((concept.notSameAs || []).some(name => conceptLabelKey(name) === conceptLabelKey(target.name))) return null;
    return { notSameAs: [...(concept.notSameAs || []), target.name], caseReasons: { ...concept.caseReasons, [target.name]: approval.note.trim() } };
  }
  if (!approval.boundary) throw new Error('Choose where this case fits.');
  const patch = addConceptBoundaryExample(concept, approval.text, approval.boundary);
  return patch && { ...patch, caseReasons: { ...concept.caseReasons, [approval.text.trim()]: approval.note.trim() } };
}
