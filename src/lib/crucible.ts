import { boundedPositionVersionHistory } from './collection-integrity';
import type { PositionVersionRecord, VaultEntry } from './types';

export const CRUCIBLE_INPUT_LIMIT = 5000;

export interface CrucibleSession {
  id: string;
  positionId: string;
  originalStatement: string;
  originalDateUpdated: string;
  assumptions: string;
  support: string;
  challenge: string;
  reconsideration: string;
  revision: string;
  outcome: 'draft' | 'retained' | 'unresolved' | 'applied';
}

export const CRUCIBLE_PROMPTS = {
  assumptions: 'What assumptions does this claim depend on?',
  support: 'What is the strongest support for this claim?',
  challenge: 'What is the strongest fair challenge to this claim?',
  reconsideration: 'What would change your mind?',
  revision: 'Proposed revision',
} as const;

export type CrucibleField = keyof typeof CRUCIBLE_PROMPTS;

/**
 * The Crucible is five heats, not five boxes on a page. One claim goes in and
 * the same claim comes out, narrower if it survived at all, and each heat asks
 * one question with nothing else on screen to answer instead.
 *
 * `label` names the heat on the ladder, `prompt` is the accessible label for
 * the field, and `title` and `guidance` are what the person actually reads.
 */
export const CRUCIBLE_STAGES: {
  field: CrucibleField; label: string; title: string; guidance: string; placeholder: string;
}[] = [
  {
    field: 'assumptions', label: 'Assumptions', title: 'What must already be true?',
    guidance: 'Before the claim can stand, something unstated has to hold. Name it plainly, even where naming it is uncomfortable.',
    placeholder: 'That people can observe their own enactment…',
  },
  {
    field: 'support', label: 'Support', title: 'What actually holds it up?',
    guidance: 'Only what you have recorded counts here. A conviction is not evidence, however strongly it is felt.',
    placeholder: 'Two annotations on the Enchiridion, one practice log…',
  },
  {
    field: 'challenge', label: 'Challenge', title: 'What is the strongest case against?',
    guidance: 'Take the best version of the objection, not the easiest one. If you cannot find one, that is itself a finding.',
    placeholder: 'Explanation sometimes precedes action — a deliberate change…',
  },
  {
    field: 'reconsideration', label: 'Reconsider', title: 'Does it survive as written?',
    guidance: 'Say what the challenge cost the claim. Narrower and true beats broad and convenient.',
    placeholder: 'It holds for habitual identity, not for deliberate revision…',
  },
  {
    field: 'revision', label: 'Revise', title: 'Write it as it now stands',
    guidance: 'This replaces nothing until you send it somewhere. The old wording stays in your Evolution either way.',
    placeholder: 'Identity is enacted before it is explained, except where…',
  },
];

/**
 * Which of the three destinations a session has earned so far. Nothing is
 * inferred about the claim itself — a destination simply becomes reachable
 * once the heat that would justify it has been written.
 */
export function crucibleDestinations(session: Pick<CrucibleSession, CrucibleField>) {
  const written = (value: string) => Boolean(value.trim());
  return [
    { kind: 'Position' as const, text: 'Replace the claim with your revision', ready: written(session.revision) },
    { kind: 'Inquiry' as const, text: 'Open the question your challenge raised', ready: written(session.challenge) },
    { kind: 'Practice' as const, text: 'Test the narrowed claim in the world', ready: written(session.reconsideration) },
  ];
}

/** How far through the five heats this session has got. */
export function crucibleProgress(session: Pick<CrucibleSession, CrucibleField>) {
  const done = CRUCIBLE_STAGES.filter(stage => session[stage.field].trim()).length;
  return { done, total: CRUCIBLE_STAGES.length };
}

export function startCrucible(id: string, position: VaultEntry): CrucibleSession {
  return {
    id, positionId: position.id, originalStatement: position.statement, originalDateUpdated: position.dateUpdated,
    assumptions: '', support: '', challenge: '', reconsideration: '', revision: '', outcome: 'draft',
  };
}

export function crucibleMatchesPosition(session: CrucibleSession, position: VaultEntry | undefined) {
  return position?.id === session.positionId && position.statement === session.originalStatement
    && position.dateUpdated === session.originalDateUpdated;
}

export function prepareCrucibleRevision(session: CrucibleSession, position: VaultEntry | undefined, uid: string, now: string) {
  if (!position || !crucibleMatchesPosition(session, position)) {
    throw new Error('This Position changed after you started. Open the current Position before applying a revision.');
  }
  const statement = session.revision.trim();
  if (session.outcome !== 'draft' || !statement || statement.length > CRUCIBLE_INPUT_LIMIT || statement === position.statement.trim()) {
    throw new Error('Enter a revised claim before applying it.');
  }
  const version: PositionVersionRecord = {
    id: `crucible-${session.id}`, positionId: position.id, userId: uid,
    date: now, eventType: 'revised', description: 'Claim revised after Crucible.', confidence: position.confidence,
  };
  const patch = {
    statement, dateUpdated: now,
    versionHistory: boundedPositionVersionHistory([...position.versionHistory ?? [], {
      date: version.date, description: version.description, eventType: version.eventType, confidence: version.confidence,
    }]),
  };
  return { patch, version };
}
