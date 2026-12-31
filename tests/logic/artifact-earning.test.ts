import assert from 'node:assert/strict';
import test from 'node:test';
import { annotationEarned, conceptEarned, inquiryEarned, positionEarned, practiceEarned, sourceEarned, workEarned } from '../../src/lib/artifact-earning';
import { earnedFigure, figureOf, litCount, toLight } from '../../src/lib/artifact-map-records';
import type { Annotation, Concept, Draft, Media, PhilosophicalLink, Practice, Question, VaultEntry } from '../../src/lib/types';

const as = <T>(value: unknown) => value as T;

test('a concept needs a definition and one thing to test it by', () => {
  assert.equal(conceptEarned(as<Concept>({ description: 'A habit.' })), false);
  assert.equal(conceptEarned(as<Concept>({ description: '', examples: ['one'] })), false);
  assert.equal(conceptEarned(as<Concept>({ description: 'A habit.', examples: [' '] })), false);
  assert.equal(conceptEarned(as<Concept>({ description: 'A habit.', counterexamples: ['one'] })), true);
});

test('an inquiry needs two answers and evidence weighed on one, or an end', () => {
  const candidateAnswers = [{ id: 'a', statement: 'Yes' }, { id: 'b', statement: 'No' }];
  assert.equal(inquiryEarned(as<Question>({ status: 'open', candidateAnswers })), false);
  assert.equal(inquiryEarned(as<Question>({ status: 'open', candidateAnswers, evidenceRecords: [{ id: 'e', candidateId: 'a', direction: 'supports', strength: 'weak', claim: 'x' }] })), true);
});

test('a position needs one reason, written or linked', () => {
  assert.equal(positionEarned(as<VaultEntry>({ id: 'p' }), []), false);
  assert.equal(positionEarned(as<VaultEntry>({ id: 'p', evidenceAgainst: ['It failed once.'] }), []), true);
  assert.equal(positionEarned(as<VaultEntry>({ id: 'p' }), as<PhilosophicalLink[]>([{ toType: 'position', toId: 'p', fromType: 'source', fromId: 's', type: 'supports', note: 'Because.' }])), true);
});

test('a practice needs three days, a source a note, a work its words, an annotation a use', () => {
  assert.equal(practiceEarned(as<Practice>({ status: 'active', logDates: ['2026-12-01', '2026-12-02'] })), false);
  assert.equal(practiceEarned(as<Practice>({ status: 'active', logDates: ['2026-12-01', '2026-12-02', '2026-12-03'] })), true);
  assert.equal(sourceEarned(as<Media>({ annotations: [] })), false);
  assert.equal(sourceEarned(as<Media>({ annotations: [{}] })), true);
  assert.equal(workEarned(as<Draft>({ status: 'drafting', body: '<p>Two words</p>' })), false);
  assert.equal(workEarned(as<Draft>({ status: 'drafting', body: 'word '.repeat(60), documentPages: [{ content: 'word '.repeat(40) }] })), true);
  assert.equal(workEarned(as<Draft>({ status: 'final', body: '' })), true);
  assert.equal(annotationEarned(as<Annotation>({ philosophyStatus: 'raw' })), false);
  assert.equal(annotationEarned(as<Annotation>({ philosophyStatus: 'raw', createdInquiryId: 'q' })), true);
});

test('only a record known to be unworked is unlit, and the figure keeps its shape', () => {
  const node = (id: string) => ({ record: { type: 'concept' as const, id }, position: { x: 0, y: 0 } });
  const artifact = as<Parameters<typeof earnedFigure>[0]>({ id: 'x', nodes: [node('a'), node('b'), node('gone')], links: [] });
  const keys = figureOf(artifact).stars.map(({ key }) => key);
  const shape = earnedFigure(artifact, new Map([[keys[0], { earned: false }], [keys[1], { earned: true }]]));
  assert.deepEqual([...shape.unlit!], [keys[0]]);
  assert.equal(litCount(shape), '2 of 3 lit');
  assert.deepEqual(shape.lit, figureOf(artifact).lit);
  assert.equal(earnedFigure(artifact, new Map()), figureOf(artifact));
  assert.equal(toLight({ type: 'source', earned: true }), '');
  assert.match(toLight({ type: 'source', earned: false }), /annotation/);
});
