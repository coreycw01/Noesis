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
