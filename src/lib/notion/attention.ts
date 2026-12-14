/**
 * Attention Center items (spec §8).
 *
 * The constraint that shapes this module: do not interrupt the user twice with
 * the same observation. Every item carries a stable `dedupeKey` derived from
 * what the observation is about, not from when it was raised, so the same
 * tension noticed on three passes is one item.
 *
 * Deferring silences an item for a while; dismissing silences it for good
 * unless the underlying content changes.
 */

import type { ComparisonResult } from './comparison';
import { comparisonEvidence, priorityFor, reviewKindFor } from './comparison';
import type { MaturityAssessment } from './maturity';
import { maturitySummary } from './maturity';
import type { NotionCollection, NotionReviewItem, NotionReviewKind } from './types';

/** Normalizes text so trivial edits do not count as a new observation. */
function fingerprint(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 300);
}

/**
 * Identity of an observation.
 *
 * Deliberately excludes timestamps and confidence: the same tension between the
 * same two statements is the same item whether it is noticed once or often.
 */
export function dedupeKeyFor(input: {
  kind: NotionReviewKind;
  workspaceId: string;
  subject: string;
  counterpart?: string;
}) {
  return [
    input.kind,
    input.workspaceId,
    fingerprint(input.subject),
    fingerprint(input.counterpart || ''),
  ].join('|');
}

export interface DedupeDecision {
  raise: boolean;
  reason: 'new' | 'already-open' | 'dismissed' | 'deferred' | 'decided';
  existingId?: string;
}

/**
 * Whether an observation should reach the user, given what they have already
 * been shown and decided.
 */
export function shouldRaise(
  dedupeKey: string,
  existing: readonly NotionReviewItem[],
  now: Date = new Date(),
): DedupeDecision {
  const match = existing.find((item) => item.dedupeKey === dedupeKey);
  if (!match) return { raise: true, reason: 'new' };

  if (match.decision === 'Approved' || match.decision === 'Rejected') {
    // The user has settled this. Raising it again would be nagging.
    return { raise: false, reason: 'decided', existingId: match.id };
  }

  if (match.decision === 'Deferred') {
    const until = match.snoozedUntil ? Date.parse(match.snoozedUntil) : NaN;
    if (Number.isFinite(until) && now.getTime() < until) {
      return { raise: false, reason: 'deferred', existingId: match.id };
    }
    return { raise: true, reason: 'deferred', existingId: match.id };
  }

  return { raise: false, reason: 'already-open', existingId: match.id };
}

export const DEFAULT_DEFER_DAYS = 30;

export function deferUntil(days = DEFAULT_DEFER_DAYS, from: Date = new Date()) {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1_000).toISOString();
}

type NewItem = Omit<NotionReviewItem, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * A record has met every development criterion for its collection and is ready
 * to be looked at (spec §6).
 */
export function maturityReview(input: {
  workspaceId: string;
  collection: NotionCollection;
  recordId: string;
  recordName: string;
  sourceUrl: string;
  assessment: MaturityAssessment;
}): NewItem {
  const subject = `${input.collection}:${input.recordId}`;
  return {
    reviewId: `maturity-${input.collection}-${input.recordId}`,
    workspaceId: input.workspaceId,
    kind: 'Maturity',
    priority: 'High',
    decision: 'Pending',
    name: `Ready for review: ${input.recordName}`,
    evidence: maturitySummary(input.assessment),
    proposedChange: '',
    sourceUrl: input.sourceUrl,
    comparisonUrl: '',
    userDecision: '',
    decisionDate: '',
    dedupeKey: dedupeKeyFor({ kind: 'Maturity', workspaceId: input.workspaceId, subject }),
  };
}

/** A comparison worth putting in front of the user (spec §7). */
export function comparisonReview(input: {
  workspaceId: string;
  result: ComparisonResult;
  recordId: string;
}): NewItem {
  const kind = reviewKindFor(input.result.relationship);
  return {
    reviewId: `comparison-${kind.toLowerCase().replace(/\s+/g, '-')}-${input.recordId}`,
    workspaceId: input.workspaceId,
    kind,
    priority: priorityFor(input.result.relationship),
    decision: 'Pending',
    name: `${kind}: ${input.result.newStatement.slice(0, 80)}`,
    evidence: comparisonEvidence(input.result),
    proposedChange: '',
    sourceUrl: input.result.newSource.url,
    comparisonUrl: input.result.existingSource.url,
    userDecision: '',
    decisionDate: '',
    dedupeKey: dedupeKeyFor({
      kind,
      workspaceId: input.workspaceId,
      subject: input.result.newStatement,
      counterpart: input.result.existingStatement,
    }),
  };
}

/**
 * A proposed profile change awaiting discussion. Creating this never changes
 * the profile; it only asks (spec §5 steps 2–3).
 */
export function profileProposalReview(input: {
  workspaceId: string;
  proposalId: string;
  field: string;
  currentValue: string;
  proposedValue: string;
  rationale: string;
  sourceUrl: string;
}): NewItem {
  return {
    reviewId: `profile-${input.proposalId}`,
    workspaceId: input.workspaceId,
    kind: 'Profile proposal',
    priority: 'High',
    decision: 'Pending',
    name: `Profile proposal: ${input.field}`,
    evidence: [
      `Current (${input.field}):`,
      input.currentValue || '(empty)',
      '',
      'Proposed:',
      input.proposedValue,
      '',
      input.rationale,
    ].join('\n'),
    proposedChange: input.proposedValue,
    sourceUrl: input.sourceUrl,
    comparisonUrl: '',
    userDecision: '',
    decisionDate: '',
    dedupeKey: dedupeKeyFor({
      kind: 'Profile proposal',
      workspaceId: input.workspaceId,
      subject: `${input.field}:${input.proposedValue}`,
    }),
  };
}
