/**
 * Continuous philosophical comparison (spec §7).
 *
 * Classifies how a new statement stands to an existing one in the connected
 * workspace. Two commitments shape this:
 *
 *  - An existing belief is not treated as correct by default. A contradiction
 *    is a tension to look at, not a verdict that the new thought is wrong.
 *  - A possible contradiction or significant qualification is raised even when
 *    the record behind it is incomplete, because an unfinished record can still
 *    cut against something the user holds.
 */

import type { NotionPriority, NotionReviewKind } from './types';

export const COMPARISON_RELATIONSHIPS = [
  'alignment',
  'extension',
  'reinforcement',
  'qualification',
  'potential_contradiction',
  'potential_evolution',
  'novel',
] as const;

export type ComparisonRelationship = (typeof COMPARISON_RELATIONSHIPS)[number];

export function isComparisonRelationship(value: string): value is ComparisonRelationship {
  return (COMPARISON_RELATIONSHIPS as readonly string[]).includes(value);
}

export interface ComparisonResult {
  relationship: ComparisonRelationship;
  /** The statement already held, quoted as it stands. */
  existingStatement: string;
  /** Where that statement lives, so the user can check it. */
  existingSource: { label: string; url: string };
  /** The new statement, quoted as the user wrote it. */
  newStatement: string;
  newSource: { label: string; url: string };
  /** Why these two are being put side by side. */
  explanation: string;
  /** 0–1. Low confidence still surfaces a contradiction; it does not suppress it. */
  confidence: number;
}

/**
 * The questions §7 requires be asked rather than assumed. The user answers;
 * nothing is inferred from silence.
 */
export const COMPARISON_QUESTIONS = [
  'Are you changing your position?',
  'Are you exploring an alternative without adopting it?',
  'Is this an exception to the existing position rather than a replacement?',
  'Is this an experiment you are running?',
] as const;

const RELATIONSHIP_KINDS: Record<ComparisonRelationship, NotionReviewKind> = {
  alignment: 'Extension',
  extension: 'Extension',
  reinforcement: 'Extension',
  qualification: 'Qualification',
  potential_contradiction: 'Contradiction',
  potential_evolution: 'Contradiction',
  novel: 'Extension',
};

/** A tension or a change of mind is worth interrupting for; agreement is not. */
const HIGH_ATTENTION: ReadonlySet<ComparisonRelationship> = new Set([
  'potential_contradiction',
  'potential_evolution',
  'qualification',
]);

export function reviewKindFor(relationship: ComparisonRelationship): NotionReviewKind {
  return RELATIONSHIP_KINDS[relationship];
}

export function priorityFor(relationship: ComparisonRelationship): NotionPriority {
  return HIGH_ATTENTION.has(relationship) ? 'High' : 'Normal';
}

/**
 * Whether a comparison deserves the user's attention at all.
 *
 * Plain agreement is noise. A tension is raised even at low confidence,
 * because the cost of missing one is higher than the cost of a question.
 */
export function worthRaising(result: ComparisonResult) {
  if (HIGH_ATTENTION.has(result.relationship)) return true;
  if (result.relationship === 'alignment' || result.relationship === 'reinforcement') return false;
  return result.confidence >= 0.6;
}

/** The side-by-side presentation §7 requires. */
export function comparisonEvidence(result: ComparisonResult) {
  return [
    `Existing statement (${result.existingSource.label}):`,
    result.existingStatement,
    '',
    `New statement (${result.newSource.label}):`,
    result.newStatement,
    '',
    `Relationship: ${result.relationship.replace(/_/g, ' ')}`,
    result.explanation,
  ].join('\n');
}
