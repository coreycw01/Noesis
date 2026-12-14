import assert from 'node:assert/strict';
import test from 'node:test';
import { dedupeKeyFor, deferUntil, maturityReview, shouldRaise } from '../../src/lib/notion/attention';
import { comparisonReview } from '../../src/lib/notion/attention';
import { priorityFor, worthRaising, type ComparisonResult } from '../../src/lib/notion/comparison';
import { conceptMaturity } from '../../src/lib/notion/maturity';
import type { NotionReviewItem } from '../../src/lib/notion/types';

const item = (overrides: Partial<NotionReviewItem>): NotionReviewItem => ({
  id: 'item-1',
  reviewId: 'review-1',
  workspaceId: 'workspace-1',
  kind: 'Maturity',
  priority: 'High',
  decision: 'Pending',
  name: 'An item',
  evidence: '',
  proposedChange: '',
  sourceUrl: '',
  comparisonUrl: '',
  userDecision: '',
  decisionDate: '',
  dedupeKey: 'key-1',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

test('an unseen observation is raised', () => {
  assert.deepEqual(shouldRaise('key-1', []), { raise: true, reason: 'new' });
});

test('an observation already open is not raised again', () => {
  const decision = shouldRaise('key-1', [item({ decision: 'Pending' })]);
  assert.equal(decision.raise, false);
  assert.equal(decision.reason, 'already-open');
});

test('an approved or rejected observation is not raised again', () => {
  for (const decision of ['Approved', 'Rejected'] as const) {
    assert.equal(shouldRaise('key-1', [item({ decision })]).raise, false);
  }
});

test('a deferred observation stays silent until its date, then returns', () => {
  const deferred = item({ decision: 'Deferred', snoozedUntil: '2026-12-20T00:00:00.000Z' });
  assert.equal(shouldRaise('key-1', [deferred], new Date('2026-12-10T00:00:00.000Z')).raise, false);
  assert.equal(shouldRaise('key-1', [deferred], new Date('2026-12-21T00:00:00.000Z')).raise, true);
});

test('the dedupe key ignores wording noise but not the statements themselves', () => {
  const a = dedupeKeyFor({ kind: 'Contradiction', workspaceId: 'w', subject: '  Attention Is   Scarce ' });
  const b = dedupeKeyFor({ kind: 'Contradiction', workspaceId: 'w', subject: 'attention is scarce' });
  const c = dedupeKeyFor({ kind: 'Contradiction', workspaceId: 'w', subject: 'attention is abundant' });
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('the same tension raised on repeated passes is one item', () => {
  const result: ComparisonResult = {
    relationship: 'potential_contradiction',
    existingStatement: 'Deliberate practice is necessary for mastery.',
    existingSource: { label: 'Positions', url: 'https://example.test/positions/1/' },
    newStatement: 'Mastery arrives mostly through volume, not deliberate practice.',
    newSource: { label: 'Inquiries', url: 'https://example.test/inquiries/9/' },
    explanation: 'The two accounts of how mastery develops cannot both hold without qualification.',
    confidence: 0.4,
  };
  const first = comparisonReview({ workspaceId: 'w', result, recordId: '9' });
  const second = comparisonReview({ workspaceId: 'w', result, recordId: '9' });
  assert.equal(first.dedupeKey, second.dedupeKey);

  const stored = item({ dedupeKey: first.dedupeKey, decision: 'Pending' });
  assert.equal(shouldRaise(second.dedupeKey, [stored]).raise, false);
});

test('a low-confidence contradiction is still raised; plain agreement is not', () => {
  const base = {
    existingStatement: 'a',
    existingSource: { label: 'Positions', url: '' },
    newStatement: 'b',
    newSource: { label: 'Inquiries', url: '' },
    explanation: '',
  };
  assert.equal(worthRaising({ ...base, relationship: 'potential_contradiction', confidence: 0.2 }), true);
  assert.equal(worthRaising({ ...base, relationship: 'qualification', confidence: 0.1 }), true);
  assert.equal(worthRaising({ ...base, relationship: 'alignment', confidence: 0.99 }), false);
  assert.equal(worthRaising({ ...base, relationship: 'reinforcement', confidence: 0.99 }), false);
  assert.equal(priorityFor('potential_contradiction'), 'High');
  assert.equal(priorityFor('extension'), 'Normal');
});

test('a completed record produces a high-priority maturity review naming its criteria', () => {
  const concept = {
    id: 'c1',
    name: 'Attention',
    description: 'The allocation of limited cognitive resources.',
    examples: ['Reading one page slowly'],
    counterexamples: ['Skimming a feed'],
    links: ['c2'],
    sourceIds: ['s1'],
    dateCreated: '2026-01-01T00:00:00.000Z',
    x: 0,
    y: 0,
  } as never;

  const assessment = conceptMaturity(concept);
  assert.equal(assessment.reviewReady, true);
  assert.equal(assessment.development, 100);

  const review = maturityReview({
    workspaceId: 'w',
    collection: 'concepts',
    recordId: 'c1',
    recordName: 'Attention',
    sourceUrl: 'https://example.test/concepts/c1/',
    assessment,
  });
  assert.equal(review.kind, 'Maturity');
  assert.equal(review.priority, 'High');
  assert.equal(review.decision, 'Pending');
  assert.match(review.evidence, /Every development criterion is met/);
});

test('an incomplete record reports what is missing rather than claiming readiness', () => {
  const concept = {
    id: 'c2', name: 'Craft', description: '', links: [], sourceIds: [],
    dateCreated: '2026-01-01T00:00:00.000Z', x: 0, y: 0,
  } as never;
  const assessment = conceptMaturity(concept);
  assert.equal(assessment.reviewReady, false);
  assert.equal(assessment.development, 0);
  assert.ok(assessment.gaps.includes('a written definition'));
});

test('deferral pushes the next prompt into the future', () => {
  const until = deferUntil(30, new Date('2026-12-07T00:00:00.000Z'));
  assert.equal(until, '2027-01-06T00:00:00.000Z');
});
