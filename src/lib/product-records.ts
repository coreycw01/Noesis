import { z } from 'zod';
import { ARTIFACT_FIGURES } from './artifact-figure';
import {
  ARTIFACT_BASE_SHAPES, ARTIFACT_CRESCENT_MODES, ARTIFACT_EXPLANATION_LIMIT, ARTIFACT_FRAMES, ARTIFACT_INKS,
  ARTIFACT_LINK_LIMIT, ARTIFACT_NODE_LIMIT, ARTIFACT_RING_LIMIT, ARTIFACT_TITLE_LIMIT,
} from './artifacts';
import { CRUCIBLE_INPUT_LIMIT } from './crucible';
import { PROTECTED_PROFILE_FIELDS } from './notion/profile-proposal';
import { ROOM_FINDING_GAME_LIMIT, ROOM_FINDING_KINDS, ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_ROUND_LIMIT, ROOM_FINDING_TEXT_LIMIT } from './room-findings';

export const recordId = z.string().min(1).max(200).refine((value) =>
  !/[\/\\\u0000-\u001f]/.test(value) && !['.', '..', '_schema'].includes(value) && !/^__.*__$/.test(value),
  'Invalid record ID.',
);

const revision = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER - 1);
const identity = { id: recordId, expectedRevision: revision.nullable() };
const text = (n: number) => z.string().trim().min(1).max(n);

export const collectionReference = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['concept', 'inquiry', 'position', 'practice', 'work', 'source']), id: recordId }).strict(),
  z.object({ type: z.literal('annotation'), id: recordId, annotationSourceId: recordId }).strict(),
]);
export type CollectionReference = z.infer<typeof collectionReference>;

export const artifactInput = z.object({
  ...identity,
  title: text(ARTIFACT_TITLE_LIMIT),
  crescentMode: z.enum(ARTIFACT_CRESCENT_MODES).optional(),
  nodes: z.array(z.object({
    record: collectionReference,
    position: z.object({ x: z.number().min(10).max(90), y: z.number().min(10).max(90) }).strict(),
  }).strict()).max(ARTIFACT_NODE_LIMIT),
  links: z.array(z.object({ id: recordId, from: text(1500), to: text(1500), explanation: text(ARTIFACT_EXPLANATION_LIMIT) }).strict()).max(ARTIFACT_LINK_LIMIT),
  /* What the person chose about how this one is drawn. Every setting is one of
     a fixed set, never a free colour or a free shape, so an Artifact stays
     legible and the stored record stays small. */
  look: z.object({
    ink: z.enum(ARTIFACT_INKS.map(({ id }) => id) as [string, ...string[]]).optional(),
    base: z.enum(ARTIFACT_BASE_SHAPES).optional(),
    rings: z.number().int().min(0).max(ARTIFACT_RING_LIMIT).optional(),
    core: z.enum(['concept', 'inquiry', 'position', 'practice', 'work', 'source', 'annotation']).optional(),
    line: z.enum(['geometric', 'organic']).optional(),
    figure: z.enum(ARTIFACT_FIGURES).optional(),
    mainStar: text(1500).optional(),
    frame: z.enum(ARTIFACT_FRAMES).optional(),
  }).strict().optional(),
  praxisIds: z.array(recordId).max(24).optional(),
}).strict();

const answer = z.string().max(CRUCIBLE_INPUT_LIMIT);
export const crucibleInput = z.object({
  ...identity, positionId: recordId,
  assumptions: answer, support: answer, challenge: answer, reconsideration: answer, revision: answer,
  outcome: z.enum(['draft', 'retained', 'unresolved', 'applied']),
  previewedRevision: answer.optional(),
}).strict();

const contextualThoughtGameInput = z.object({
  ...identity, source: z.object({ type: z.enum(['concept', 'inquiry', 'practice']), id: recordId }).strict(),
  answers: z.tuple([answer, answer, answer]), complete: z.boolean(),
}).strict();

/* A finding kept from a round card. It lives beside the contextual rounds
   because it is the same thing: an answer the person wrote in the Thinking
   Room. Keeping it needs no destination; placing it is a separate step. */
export const roomFindingInput = z.object({
  ...identity,
  form: z.literal('finding'),
  kind: z.enum(ROOM_FINDING_KINDS),
  text: text(ROOM_FINDING_TEXT_LIMIT),
  prompt: text(ROOM_FINDING_PROMPT_LIMIT),
  game: text(ROOM_FINDING_GAME_LIMIT),
  source: collectionReference.optional(),
  answers: recordId.optional(),
  round: text(ROOM_FINDING_ROUND_LIMIT).optional(),
}).strict();

export const thoughtGameInput = z.union([roomFindingInput, contextualThoughtGameInput]);

export const contextualThoughtGamePrompts = {
  concept: ['State the definition in your own words.', 'Give an example and an edge case.', 'What counterexample would make you revise the definition?'],
  inquiry: ['What are two competing answers?', 'What assumption does each answer make?', 'What evidence could help distinguish them?'],
  practice: ['Which principle are you trying to put into practice?', 'What result would you predict?', 'Which observation would change your interpretation?'],
} as const;

export const reflectionInput = z.object({
  ...identity, title: text(120), body: text(16_000), references: z.array(collectionReference).max(12),
}).strict();

export const echoInput = z.object({ ...identity, eventId: recordId, reflection: z.string().max(16_000) }).strict();

const dateOnly = z.iso.date();
const timeZone = z.string().max(100).refine((value) => {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
}, 'Choose a valid timezone.');

export const capsuleInput = z.object({
  ...identity, title: text(120), body: text(16_000), revisitDate: dateOnly, timeZone,
}).strict();

export const worldDecisionInput = z.object({
  ...identity, action: z.enum(['speak-now', 'ask-for-disclosure', 'keep-confidence']), rationale: text(5000),
}).strict();

export const profileProposalInput = z.object({
  reflectionId: recordId, field: z.enum(PROTECTED_PROFILE_FIELDS), proposedValue: text(10_000), rationale: text(5000),
}).strict();

export const profileDecisionInput = z.object({
  proposalId: recordId, decision: z.enum(['approved', 'rejected']),
  approvedProposalHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
}).strict();

export const deleteProductInput = z.object({ id: recordId, expectedRevision: revision }).strict();

export function capsuleReady(revisitDate: string, timeZone: string, now: Date) {
  const parts = new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (name: string) => parts.find(({ type }) => type === name)?.value;
  return `${part('year')}-${part('month')}-${part('day')}` >= revisitDate;
}
