import { derivePositionLifecycleStage } from './workflow-integrity';
import type { VaultEntry } from './types';

const comparable = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trim().toLowerCase();

/** Match the interactive gauge, excluding duplicate or unavailable source references. */
export function positionEvidenceCounts(
  entry: Pick<VaultEntry, 'sourceIds' | 'evidenceFor' | 'evidenceAgainst'>,
  sourceIds: ReadonlySet<string>,
) {
  const sources = new Set((entry.sourceIds || []).filter((id) => sourceIds.has(id)));
  return {
    supportCount: (entry.evidenceFor || []).filter((note) => note.trim()).length + sources.size,
    challengeCount: (entry.evidenceAgainst || []).filter((note) => note.trim()).length,
  };
}

/** Share of recorded items in support, with no score for an empty record. */
export function evidenceBalance(support: number, challenges: number) {
  const total = support + challenges;
  return total ? Math.round(100 * support / total) : null;
}

export const CONFIDENCE_GAP_POINTS = 10;

/** Comparing the two percentages is meaningful only once both sides are represented. */
export function hasConfidenceGap(status: string, confidence: number, support: number, challenges: number) {
  if (derivePositionLifecycleStage(status) === 'retired' || !support || !challenges) return false;
  const balance = evidenceBalance(support, challenges);
  return balance !== null && Math.abs(confidence - balance) > CONFIDENCE_GAP_POINTS;
}

export function positionCardStatement(title: string, statement: string) {
  const text = statement.trim();
  return comparable(title) === comparable(text) ? '' : text;
}

export function positionCardCue(confidence: number, evidence: number | null, support: number, challenges: number) {
  if (evidence === null) return 'Add evidence';
  if (support === 0) return 'Look for supporting evidence';
  if (challenges === 0) return 'Consider a counterargument';
  const gap = confidence - evidence;
  if (Math.abs(gap) > CONFIDENCE_GAP_POINTS) {
    return `Review confidence: ${Math.abs(gap)} points ${gap > 0 ? 'above' : 'below'} evidence balance`;
  }
  return '';
}
