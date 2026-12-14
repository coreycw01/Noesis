import assert from 'node:assert/strict';
import test from 'node:test';
import type { Concept } from '../../src/lib/types';
import { benchPatch, benchProgress, benchQueue, definitionGaps } from '../../src/lib/concept-test-bench';

const concept = (over: Partial<Concept> = {}): Concept => ({
  id: 'c1',
  name: 'Attention',
  description: 'Attention is directed focus.',
  links: [],
  sourceIds: [],
  dateCreated: '2026-01-01T00:00:00.000Z',
  x: 0,
  y: 0,
  ...over,
});

test('the bench puts untested cases first, then reruns in boundary order', () => {
  const subject = concept({
    examples: ['Reading a page', 'Listening closely'],
    edgeCases: ['Watching for one sound'],
    counterexamples: ['A reflexive glance'],
    caseReasons: { 'A reflexive glance': 'Not sustained.' },
    definitionGaps: { 'Watching for one sound': 'Whether it must be deliberate.' },
  });
  const queue = benchQueue(subject);
  assert.deepEqual(queue.map(item => item.text), [
    'Reading a page', 'Listening closely', 'Watching for one sound', 'A reflexive glance',
  ]);
  assert.deepEqual(queue.map(item => item.tested), [false, false, true, true]);
  assert.equal(queue[2].gap, 'Whether it must be deliberate.');
  assert.equal(queue[0].gap, undefined);
});

test('a blank reason does not count as a verdict', () => {
  const subject = concept({ examples: ['Reading a page'], caseReasons: { 'Reading a page': '   ' } });
  assert.equal(benchQueue(subject)[0].tested, false);
});

test('progress counts what the bench has settled and what it still misses', () => {
  const subject = concept({
    examples: ['Reading a page'],
    edgeCases: ['Watching for one sound', 'Daydreaming on purpose'],
    definitionGaps: { 'Watching for one sound': 'Whether it must be deliberate.' },
  });
  assert.deepEqual(benchProgress(subject), { total: 3, tested: 1, gaps: 1 });
});

test('"it doesn\'t say" records the clause the definition would need', () => {
  const subject = concept({ examples: ['Watching for one sound'] });
  const patch = benchPatch(subject, 'Watching for one sound', 'undecided', '  Whether it must be deliberate.  ');
  assert.ok(patch);
  assert.deepEqual(patch.examples, []);
  assert.deepEqual(patch.edgeCases, ['Watching for one sound']);
  assert.deepEqual(patch.definitionGaps, { 'Watching for one sound': 'Whether it must be deliberate.' });
});

test('deciding a case clears the gap it was carrying', () => {
  const subject = concept({
    edgeCases: ['Watching for one sound'],
    definitionGaps: { 'Watching for one sound': 'Whether it must be deliberate.', 'Another case': 'Still open.' },
  });
  const patch = benchPatch(subject, 'Watching for one sound', 'inside');
  assert.ok(patch);
  assert.deepEqual(patch.examples, ['Watching for one sound']);
  assert.deepEqual(patch.edgeCases, []);
  assert.deepEqual(patch.definitionGaps, { 'Another case': 'Still open.' });
});

test('an undecided verdict with no clause leaves no gap behind', () => {
  const subject = concept({ examples: ['Reading a page'], definitionGaps: { 'Reading a page': 'Old clause.' } });
  const patch = benchPatch(subject, 'Reading a page', 'undecided', '   ');
  assert.deepEqual(patch?.definitionGaps, {});
});

test('a decided case promotes an undefined concept, an undecided one does not', () => {
  const undefinedConcept = concept({ philosophyStatus: 'undefined', edgeCases: ['A case'] });
  assert.equal(benchPatch(undefinedConcept, 'A case', 'inside')?.philosophyStatus, 'emerging');
  assert.equal(benchPatch(undefinedConcept, 'A case', 'undecided', 'Needs a clause.')?.philosophyStatus, 'undefined');
});

test('the gap list is every clause still outstanding, in boundary order', () => {
  const subject = concept({
    edgeCases: ['Second case', 'First case'],
    boundaryCaseNumbers: [{ text: 'First case', number: 1 }, { text: 'Second case', number: 2 }],
    definitionGaps: { 'First case': 'Clause one.', 'Second case': 'Clause two.', 'Gone case': 'Should not surface.' },
  });
  assert.deepEqual(definitionGaps(subject), [
    { text: 'First case', number: 1, gap: 'Clause one.' },
    { text: 'Second case', number: 2, gap: 'Clause two.' },
  ]);
});

test('an empty case text is refused', () => {
  assert.equal(benchPatch(concept(), '  ', 'inside'), null);
});
