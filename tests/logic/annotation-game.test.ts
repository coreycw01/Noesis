import assert from 'node:assert/strict';
import test from 'node:test';
import { annotationGameCards, annotationGameLinkId, prepareAnnotationGameMove, type AnnotationGameApproval } from '../../src/lib/annotation-game';
import type { Annotation, Concept, Media, VaultEntry } from '../../src/lib/types';

const annotation: Annotation = { id: 'passage', text: 'An action can become automatic.', date: '2026-12-12', type: 'highlight', conceptTags: ['Unsorted Ideas'] };
const concept: Concept = { id: 'habit', name: 'Habit', description: 'An automatic response.', links: [], sourceIds: [], dateCreated: '', x: 0, y: 0 };
const position: VaultEntry = {
  id: 'effort', title: 'Consistency needs effort', statement: 'Consistency always requires deliberate effort.',
  description: '', type: 'belief', confidence: 50, status: 'active', tags: [], sourceIds: [],
  evidenceFor: [], evidenceAgainst: [], dateCreated: '', dateUpdated: '',
};

function source(id: string, annotations: Annotation[]): Media {
  return { id, title: id, dateAdded: '', type: 'book', creator: '', status: 'Finished', tags: ['Inherited label'], capture: { sessions: [] }, annotations };
}

test('deals saved, eligible annotations without inheriting source tags or conflating duplicate legacy IDs', () => {
  const cards = annotationGameCards([
    source('book-a', [
      { ...annotation, id: 'already-tagged', conceptTags: ['Habit'] },
      annotation,
      { ...annotation, id: 'hidden', philosophyStatus: 'archived' },
      { ...annotation, id: 'duplicate' },
    ]),
    source('book-b', [{ ...annotation, id: 'duplicate' }]),
  ]);
  assert.deepEqual(cards.map(card => card.id), ['passage', 'already-tagged']);
  assert.deepEqual(cards[0].conceptTags, ['Unsorted Ideas']);
});

test('approving a concept tag adds one existing meaning and removes the placeholder', () => {
  const move = { kind: 'tag', targetId: concept.id, targetLabel: concept.name } as const;
  const prepared = prepareAnnotationGameMove(annotation, move, concept, []);
  assert.deepEqual(prepared?.annotation.conceptTags, ['Habit']);
  assert.equal(prepared?.annotation.philosophyStatus, 'connected');
  assert.equal(prepared?.link, undefined);
  assert.deepEqual(annotation.conceptTags, ['Unsorted Ideas']);
  assert.equal(prepareAnnotationGameMove({ ...annotation, conceptTags: ['habit'] }, move, concept, []), null);
  assert.throws(() => prepareAnnotationGameMove(annotation, move, { ...concept, name: 'Routine' }, []), /record changed/);
});

test('claim approval prepares a directional annotation link and its matching backlink', async () => {
  for (const kind of ['supports', 'challenges'] as const) {
    const move = { kind, targetId: position.id, targetLabel: position.title, statement: position.statement, reason: '  Automatic action can take less effort.  ' };
    const approval: AnnotationGameApproval = { sourceId: 'book-a', annotationId: annotation.id, passage: annotation.text, move };
    const prepared = prepareAnnotationGameMove(annotation, move, position, []);
    assert.ok(prepared?.link);
    assert.deepEqual(prepared.annotation.linkedPositionIds, [position.id]);
    assert.deepEqual(prepared.annotation.conceptTags, annotation.conceptTags);
    assert.equal(prepared.link.note, move.reason.trim());
    assert.equal(prepared.link.type, kind);
    assert.equal(prepared.link.acceptedByUser, true);
    assert.equal(prepared.link.fromId, annotation.id);
    assert.equal(prepared.link.toId, position.id);
    const id = await annotationGameLinkId(approval);
    assert.equal(await annotationGameLinkId(approval), id);
    assert.notEqual(await annotationGameLinkId({ ...approval, sourceId: 'book-b' }), id);
    assert.notEqual(await annotationGameLinkId({ ...approval, move: { ...move, kind: kind === 'supports' ? 'challenges' : 'supports' } }), id);
    const saved = { ...prepared.link, id, dateCreated: '', dateUpdated: '' };
    assert.equal(prepareAnnotationGameMove(annotation, move, position, [saved]), null);
    assert.throws(() => prepareAnnotationGameMove(annotation, move, { ...position, statement: 'A different claim.' }, []), /record changed/);
    assert.throws(() => prepareAnnotationGameMove(annotation, { ...move, reason: ' ' }, position, []), /Enter a reason/);
  }
});
