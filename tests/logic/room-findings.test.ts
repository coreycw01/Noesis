import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ROOM_FINDING_DIRECTION, ROOM_FINDING_KINDS, ROOM_FINDING_TEXT_LIMIT, isRoomFinding,
  roomFindingEvidence, roomFindingOrigin, type RoomFinding,
} from '../../src/lib/room-findings';
import { roomFindingInput, thoughtGameInput } from '../../src/lib/product-records';
import { thoughtGameFindingSource } from '../../src/lib/thought-games';

const finding = (over: Partial<RoomFinding> = {}): RoomFinding => ({
  id: 'f1', form: 'finding', kind: 'challenge', text: 'The format is not the claim.',
  prompt: 'Does this question take anything for granted?', game: 'Question the Question', ...over,
});

test('a challenge tells against an answer and a kept answer tells for it', () => {
  assert.equal(ROOM_FINDING_DIRECTION.challenge, 'challenges');
  assert.equal(ROOM_FINDING_DIRECTION.answer, 'supports');
  for (const kind of ['assumption', 'boundary', 'question'] as const) {
    assert.equal(ROOM_FINDING_DIRECTION[kind], 'contextualizes');
  }
  assert.equal(ROOM_FINDING_KINDS.length, 5);
});

test('a finding becomes an evidence draft that says where it came from', () => {
  const draft = roomFindingEvidence(finding({ anchor: 'Narrative Self' }));
  assert.equal(draft.claim, 'The format is not the claim.');
  assert.equal(draft.direction, 'challenges');
  assert.equal(draft.type, 'counterexample');
  assert.equal(draft.origin, 'Thinking Room · Question the Question · Narrative Self');
  assert.equal(draft.notes, 'Does this question take anything for granted?');
  // Nothing is placed on an answer until the person chooses one.
  assert.equal(draft.candidateId, '');
});

test('a finding with no record names only the game it came from', () => {
  assert.equal(roomFindingOrigin(finding()), 'Thinking Room · Question the Question');
  assert.equal(roomFindingEvidence(finding({ kind: 'answer' })).type, 'personal observation');
});

test('only a finding is read back as one', () => {
  assert.equal(isRoomFinding(finding()), true);
  assert.equal(isRoomFinding({ form: undefined }), false);
  // A contextual Forge round shares the collection and must not be mistaken for one.
  assert.equal(isRoomFinding({ source: { type: 'concept', id: 'c1' }, answers: ['a', 'b', 'c'] } as { form?: unknown }), false);
});

test('the saved record accepts a finding and still accepts a contextual round', () => {
  const kept = thoughtGameInput.safeParse({
    id: 'f1', expectedRevision: null, form: 'finding', kind: 'boundary',
    text: 'It stops holding once the group is larger than one room.',
    prompt: 'Where does it stop fitting?', game: 'Where Does It Stop Fitting?',
    source: { type: 'concept', id: 'c_identity' },
  });
  assert.equal(kept.success, true);
  const round = thoughtGameInput.safeParse({
    id: 'forge-concept-c1', expectedRevision: null,
    source: { type: 'concept', id: 'c1' }, answers: ['one', 'two', 'three'], complete: true,
  });
  assert.equal(round.success, true);
});

test('a finding is rejected when it is empty, over length, or an unknown kind', () => {
  const base = { id: 'f1', expectedRevision: null, form: 'finding' as const, kind: 'challenge' as const,
    text: 'something', prompt: 'a prompt', game: 'a game' };
  assert.equal(roomFindingInput.safeParse({ ...base, text: '   ' }).success, false);
  assert.equal(roomFindingInput.safeParse({ ...base, text: 'x'.repeat(ROOM_FINDING_TEXT_LIMIT + 1) }).success, false);
  assert.equal(roomFindingInput.safeParse({ ...base, kind: 'hunch' }).success, false);
  // The schema is strict, so a stray field cannot ride along into the record.
  assert.equal(roomFindingInput.safeParse({ ...base, candidateId: 'a1' }).success, false);
  // A finding may carry no record at all; that is the point of keeping one early.
  assert.equal(roomFindingInput.safeParse(base).success, true);
});

test('a card points back at the record it was about, and general cards point at none', () => {
  assert.deepEqual(thoughtGameFindingSource({ target: { view: 'concepts', targetId: 'c_identity' } }),
    { type: 'concept', id: 'c_identity' });
  assert.deepEqual(thoughtGameFindingSource({ target: { view: 'questions', targetId: 'q1' } }),
    { type: 'inquiry', id: 'q1' });
  assert.equal(thoughtGameFindingSource({ target: { view: 'concepts', targetId: '' } }), undefined);
  assert.equal(thoughtGameFindingSource({ target: { view: 'exercises', targetId: 'x' } }), undefined);
});

/* The shelf and the inquiry's Pull drawer read findings from the list
   endpoint. It first returned only {id, source, complete} for this area, so a
   finding arrived with no form, no kind and no text: isRoomFinding rejected
   every record, and signed in the shelf was always empty and no Thinking Room
   source ever appeared. The demo workspace hid it, because that path reads
   whole documents out of session storage. */
test('a listed finding carries the line itself, not just that a record exists', () => {
  const listed = {
    id: 'f1', dateCreated: '2026-12-24', dateUpdated: '2026-12-24', recordRevision: 1,
    form: 'finding', kind: 'challenge', text: 'The format is not the claim.',
    prompt: 'Does this question take anything for granted?', game: 'Question the Question',
  };
  assert.equal(isRoomFinding(listed), true);
  const draft = roomFindingEvidence(listed as RoomFinding);
  assert.equal(draft.claim, 'The format is not the claim.');
  assert.equal(draft.direction, 'challenges');
  // Without the line, nothing can be placed as evidence.
  assert.equal(roomFindingEvidence({ ...listed, text: '' } as RoomFinding).claim, '');
});
