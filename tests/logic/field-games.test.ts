import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDemoWorkspace } from '../../src/lib/demo-workspace';
import {
  appendExistingConceptTag, buildFieldGameCards, fieldGameBaseline, fieldGameConceptChoices,
  prepareBoundaryGame, type FieldGameApproval,
} from '../../src/lib/field-games';

const demo = buildDemoWorkspace('field-games-test');
const workspace = { ...demo, positions: demo.vault };
const identity = demo.concepts.find(concept => concept.id === 'c_identity')!;

test('field games use eligible records and prefer unanswered fields', () => {
  const completed = buildFieldGameCards('alternative', workspace);
  assert.deepEqual(completed.map(card => card.id), ['p_quiet_mornings']);
  assert.match(completed[0].text, /fewer meetings/);
  const card = buildFieldGameCards('savedReason', workspace)[0];
  assert.ok(card.sourceId);
  assert.notEqual(fieldGameBaseline(card), fieldGameBaseline({ ...card, current: 'The reader changed their reason.' }));
  const claims = buildFieldGameCards('reconsider', workspace);
  assert.ok(claims.length > 0);
  assert.ok(claims.every(item => item.text.trim()));
});

test('tagging uses existing concepts and neither duplicates a real tag nor carries forward the placeholder', () => {
  const card = { key: 'w', id: 'w', title: 'Writing about identity', text: 'Identity changes through repeated choices.', tags: ['Unsorted Ideas'] };
  assert.ok(fieldGameConceptChoices(demo.concepts, card, '').some(concept => concept.id === identity.id));
  assert.ok(fieldGameConceptChoices(demo.concepts, card, 'identity').some(concept => concept.id === identity.id));
  assert.deepEqual(appendExistingConceptTag(['Unsorted Ideas', 'Habit'], identity), ['Habit', 'Identity']);
  assert.equal(appendExistingConceptTag(['identity'], identity), null);
  assert.throws(() => appendExistingConceptTag([], { ...identity, name: 'Unsorted Ideas' }), /existing concept/);
});

test('a boundary round adds to the existing boundary and reason fields without moving an existing case', () => {
  const text = 'A name assigned on signing up for a service.';
  const note = 'The label carries no history of choices or relationships.';
  const approval: FieldGameApproval = { game: 'boundary', key: identity.id, baseline: '', text, note, targetId: '', targetLabel: '', boundary: 'outside' };
  const patch = prepareBoundaryGame(identity, approval);
  assert.ok(patch);
  assert.ok(patch.counterexamples?.includes(text));
  assert.equal(patch.caseReasons?.[text], note);
  assert.ok(patch.boundaryCaseNumbers?.some(caseEntry => caseEntry.text === text));
  assert.equal(prepareBoundaryGame({ ...identity, ...patch }, { ...approval, boundary: 'fits' }), null);
});
