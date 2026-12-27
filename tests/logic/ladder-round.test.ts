import assert from 'node:assert/strict';
import test from 'node:test';
import { isContextualAiRequestCompatible } from '../../src/lib/contextual-ai';
import { interpretationApproval, withInterpretation } from '../../src/lib/field-games';
import {
  LADDER_ASKS, LADDER_GAME, checkAnswerPrompt, checkReading, climbAgain, cutNote, emptyLadder, keptCheck, lookingAt, packRound, swapReadings, fitNote, fitVerdict, isHanging, joinedInterpretation, ladderAskWaits, ladderContext, ladderEnvelope,
  ladderFromRecord, ladderLine, ladderStep, nextShelf, placeNote, readingIn, readLadder, readLadderReplies, recheckFits, rewordNote, shelfDifferences, shelfLadder, sourceRef, staleFits, waitingChecks,
  type LadderRound,
} from '../../src/lib/ladder-round';
import { LADDER_SHELF } from '../../src/lib/ladder-shelf';
import { stillTheirs, whose } from '../../src/lib/instrument-round';
import { collectionReference } from '../../src/lib/product-records';
import { annotationRecordKey, annotationRecords } from '../../src/lib/record-pieces';
import type { RoomFinding } from '../../src/lib/room-findings';
import type { Media } from '../../src/lib/types';

const sorted = (): LadderRound => {
  let round = shelfLadder(LADDER_SHELF[0]);
  for (const [index, place] of (['saw', 'saw', 'added', 'saw'] as const).entries()) round = placeNote(round, `shelf-${index}`, place);
  return round;
};
const compared = (fits: readonly ('mine' | 'other' | 'both')[]) => {
  let round: LadderRound = { ...sorted(), other: 'She is swamped at work.' };
  ['shelf-0', 'shelf-1', 'shelf-3'].forEach((id, index) => { round = fitNote(round, id, fits[index]); });
  return round;
};

test('the round moves on only when a move has been made', () => {
  assert.equal(ladderStep(emptyLadder()), 'reading');
  assert.equal(ladderStep(emptyLadder('She is avoiding me.')), 'notes');
  assert.equal(ladderStep(shelfLadder(LADDER_SHELF[0])), 'sort');
  assert.equal(ladderStep(sorted()), 'other');
  assert.equal(ladderStep({ ...sorted(), other: 'Busy.' }), 'fit');
  assert.equal(ladderStep(compared(['both', 'both', 'mine'])), 'check');
});

test('a reading with nothing seen under it hangs', () => {
  let round = { ...emptyLadder('He is angry.'), notes: [{ id: 'a', text: 'He seemed off', from: 'you' as const, place: null }] } as LadderRound;
  round = placeNote(round, 'a', 'added');
  assert.ok(isHanging(round));
  assert.equal(ladderStep(round), 'ground');
  assert.equal(ladderLine({ ...round, other: 'Tired', check: 'Ask him' }, true), '');
});

test('cutting a note puts one half on the floor and the other on a rung', () => {
  const round = cutNote(sorted(), 'shelf-0', 'She said no twice', 'to get out of seeing me', ['x', 'y']);
  assert.deepEqual(round.notes.slice(0, 2).map(({ text, place, from }) => [text, place, from]), [['She said no twice', 'saw', 'you'], ['to get out of seeing me', 'added', 'you']]);
  assert.equal(cutNote(round, 'x', 'only one half', ' ', ['p', 'q']), round);
});

test('new words are the person’s own and go back to be sorted', () => {
  const round = rewordNote(sorted(), 'shelf-2', 'She answers in one word.');
  assert.deepEqual(round.notes[2], { id: 'shelf-2', text: 'She answers in one word.', from: 'you', place: null });
  assert.equal(rewordNote(round, 'shelf-2', '  '), round);
});

test('the verdict counts what leans and never says which reading is true', () => {
  assert.match(fitVerdict(compared(['both', 'both', 'both'])), /All 3 facts here fit both readings\. They can’t tell you/);
  assert.match(fitVerdict(compared(['mine', 'both', 'both'])), /1 fact leans toward your reading\. That’s a reason to prefer it, not proof/);
  assert.match(fitVerdict(compared(['mine', 'other', 'other'])), /1 fact leans toward your reading and 2 toward the other/);
  assert.doesNotMatch(fitVerdict(compared(['other', 'other', 'other'])), /wrong|true/);
});

test('changing a reading asks for a second look, and changing it back does not', () => {
  const round = compared(['mine', 'both', 'both']);
  const changed = { ...round, other: 'She has met someone.' };
  assert.equal(staleFits(changed).length, 3);
  assert.equal(ladderStep(changed), 'fit');
  assert.equal(ladderStep(recheckFits(changed)), 'check');
  assert.equal(staleFits({ ...round, other: 'she is swamped at work' }).length, 0);
});

test('the kept line names both readings, and leaves out what was seen on an annotation', () => {
  const round = { ...compared(['both', 'both', 'both']), check: 'Ask her to pick a day.' };
  assert.equal(ladderLine(round, false), 'I read it as “Mia is avoiding me.” It could also be “She is swamped at work.” To find out, I’ll check: Ask her to pick a day.');
  assert.match(ladderLine(round, true), /^I saw “She turned down two invitations”; /);
  const long = { ...round, reading: 'r'.repeat(280), other: 'o'.repeat(280), check: 'c'.repeat(280), notes: round.notes.map((note) => ({ ...note, text: 'n'.repeat(280), against: `${'r'.repeat(280)}|${'o'.repeat(280)}` })) };
  assert.ok(ladderLine(long, true).length <= 960);
  assert.ok(ladderLine(long, true).endsWith(`${'c'.repeat(280)}.`));
});

test('the line remembers how sure they were and what Noesis supplied, and the reading reads back out', () => {
  const round: LadderRound = { ...compared(['both', 'both', 'both']), sure: 'Certain', sureNow: 'Maybe', otherFrom: 'noesis' };
  const prompt = ladderContext(round);
  assert.equal(prompt, 'Reading: Mia is avoiding me. Sure: Certain, then Maybe. The other reading came from Ask Noesis. A made-up round.');
  const line = ladderLine({ ...round, check: 'Ask her!', checkFrom: 'noesis' }, false);
  assert.equal(line, 'I read it as “Mia is avoiding me.” It could also be “She is swamped at work” (Noesis’s idea). To find out, I’ll check: Ask her! (Noesis’s idea).');
  assert.equal(checkReading({ prompt } as RoomFinding), 'Mia is avoiding me.');
});

test('a check waits until something settles it', () => {
  const check = { id: 'c', form: 'finding', game: LADDER_GAME, kind: 'question', text: 'To find out, I’ll check: x.', prompt: 'Reading: She is avoiding me.' } as RoomFinding;
  const answer = (text: string) => ({ id: text, form: 'finding', game: LADDER_GAME, kind: 'answer', text, prompt: checkAnswerPrompt(check, 'today') }) as RoomFinding;
  assert.equal(waitingChecks([check]).length, 1);
  assert.equal(waitingChecks([answer('I still don’t know. No reply'), check]).length, 1);
  assert.equal(waitingChecks([answer('It fits the other one. She was ill'), check]).length, 0);
  assert.equal(waitingChecks([{ ...check, prompt: 'Sort what you saw.' }]).length, 0, 'lines kept from the old room game are not checks');
});

test('answering one long check leaves the other open', () => {
  const check = (id: string, end: string) => ({ id, form: 'finding', game: LADDER_GAME, kind: 'question', text: `${'same '.repeat(100)}${end}`, prompt: 'Reading: x.' }) as RoomFinding;
  const [sam, priya] = [check('1', 'Ask Sam.'), check('2', 'Ask Priya.')];
  const answer = { id: 'a', form: 'finding', game: LADDER_GAME, kind: 'answer', text: 'It fits my reading. Yes', prompt: checkAnswerPrompt(sam, 'today'), answers: '1' } as RoomFinding;
  assert.deepEqual(waitingChecks([answer, sam, priya]).map(({ id }) => id), ['2']);
});

test('climbing again brings back the whole round and adds what was found', () => {
  const round = { ...compared(['both', 'both', 'mine']), check: 'Ask her.' };
  const finding = { prompt: ladderContext(round), round: packRound(round) } as RoomFinding;
  const again = climbAgain(finding, 'She picked Thursday.', 'new');
  assert.equal(again.notes.length, round.notes.length + 1);
  assert.equal(again.other, round.other);
  assert.equal(again.shelf, round.shelf, 'a made-up round stays marked as one');
  assert.equal(ladderStep(again), 'sort');
  assert.equal(staleFits(again).length, 0);
  assert.equal(keptCheck(finding), 'Ask her.');
  assert.equal(climbAgain({ prompt: 'Reading: Old.' } as RoomFinding, 'New.', 'n').reading, 'Old.');
  const full = { ...round, notes: Array.from({ length: 8 }, (_, index) => ({ id: `${index}`, text: 'é“”\\'.repeat(56).slice(0, 280), from: 'you' as const, place: 'saw' as const, fit: 'both' as const, against: `${'r'.repeat(280)}|${'o'.repeat(280)}` })) };
  assert.ok(packRound(full).length <= 6000, String(packRound(full).length));
});

test('swapping the ladders keeps every fact with the reading it fitted', () => {
  const swapped = swapReadings(compared(['other', 'other', 'both']));
  assert.equal(swapped.reading, 'She is swamped at work.');
  assert.match(fitVerdict(swapped), /2 facts lean toward your reading/);
  assert.equal(ladderStep(swapped), 'check');
  const cold = (round: LadderRound) => round.notes.find((note) => note.id === 'shelf-2')?.under;
  assert.equal(cold(swapped), 'other', 'a step toward the first reading stays under it');
  assert.equal(cold(swapReadings(swapped)), undefined);
  assert.equal(placeNote(swapped, 'shelf-0', 'saw'), swapped);
});

test('the same reading twice is not another reading, and Noesis words stay credited after a small edit', () => {
  assert.equal(ladderStep({ ...sorted(), other: 'mia is avoiding me' }), 'other');
  assert.ok(stillTheirs('Offer a day of their choosing.', 'Offer a day of their choosing!'));
  assert.ok(!stillTheirs('Offer a day of their choosing.', 'Ask Sam.'));
  assert.ok(!stillTheirs('Offer a day.', ''));
  const idea = { text: 'Offer a day.', from: 'noesis' as const };
  assert.deepEqual(['Offer a day!', '', 'Offer a day.'].map((now) => whose(idea, now)), ['noesis', 'you', 'noesis'], 'an undo brings the credit back');
});

test('an idea is not asked for a camera', () => {
  assert.equal(lookingAt(emptyLadder()), 'scene');
  assert.equal(lookingAt({ ...emptyLadder(), source: { type: 'position', id: 'p', title: 'P' } }), 'idea');
  assert.equal(lookingAt({ ...emptyLadder(), source: { type: 'annotation', id: 'a', title: 'A' } }), 'page');
});

test('every made-up round can be played, and none is offered twice until all are done', () => {
  const seen: string[] = [];
  for (let n = 0; n < LADDER_SHELF.length; n += 1) { const next = nextShelf(seen); assert.ok(!seen.includes(next.id)); seen.push(next.id); }
  assert.ok(nextShelf(seen));
  for (const shelf of LADDER_SHELF) {
    assert.ok(shelf.notes.some((note) => note.place === 'saw'), shelf.id);
    let round = shelfLadder(shelf);
    round.notes.forEach((note, index) => { const { place } = shelf.notes[index]; if (place !== 'cut') round = placeNote(round, note.id, place); });
    assert.deepEqual(shelfDifferences(round), [], shelf.id);
  }
});

test('our sorting is only ever offered as a second view', () => {
  const round = placeNote(sorted(), 'shelf-2', 'saw');
  assert.deepEqual(shelfDifferences(round), ['We’d put “She’s been cold lately.” with what was added.']);
  assert.deepEqual(shelfDifferences({ ...round, shelf: undefined }), []);
});

const media = [{ id: 'b', title: 'A book', annotations: [
  { id: 'n', text: 'The obstacle is the way.', type: 'highlight', date: '2026-01-01', savedReason: 'It nagged at me' },
  { id: 'm', text: 'Second passage.', type: 'highlight', date: '2026-01-01', consequenceNote: 'He means endurance.' },
] }] as unknown as Media[];

test('a passage opens unsorted with its own interpretation at the top', () => {
  const records = annotationRecords(media);
  const blank = ladderFromRecord(records.find((record) => record.key === annotationRecordKey('b', 'n'))!);
  assert.equal(blank.reading, '');
  assert.deepEqual(blank.notes.map(({ text, place, role }) => [text, place, role]), [['The obstacle is the way.', null, 'passage']]);
  assert.ok(collectionReference.safeParse(sourceRef(blank.source)).success);
  assert.equal(ladderFromRecord(records.find((record) => record.id === 'm')!).reading, 'He means endurance.');
  assert.equal(readingIn('Older.\n\nI read it as “He means endurance.” It could also be “Pride.” To find out, I’ll check: page 9.'), 'He means endurance.');
});

test('saving changes only the interpretation, and never one that moved on meanwhile', () => {
  const approval = interpretationApproval(media, 'b', 'm', 'He means attention.');
  const note = media[0].annotations![1];
  assert.deepEqual(withInterpretation(note, approval), { ...note, consequenceNote: 'He means attention.' });
  assert.throws(() => withInterpretation({ ...note, consequenceNote: 'Edited elsewhere' }, approval), /changed/);
  assert.throws(() => withInterpretation(note, { ...approval, text: ' ' }), /something new/);
});

test('an earlier interpretation is kept unless the new line already holds it', () => {
  assert.equal(joinedInterpretation('He means endurance.', 'I read it as “He means endurance.” It could also be “x.”', false), 'I read it as “He means endurance.” It could also be “x.”');
  assert.equal(joinedInterpretation('Older.', 'New.', false), 'Older.\n\nNew.');
  assert.equal(joinedInterpretation('Older.', 'New.', true), 'New.');
});

test('Noesis waits for the sorting, and being stuck does not skip it', () => {
  const loose = shelfLadder(LADDER_SHELF[0]);
  for (const ask of ['split', 'other', 'check'] as const) assert.ok(ladderAskWaits(ask, loose, true));
  assert.equal(ladderAskWaits('split', sorted(), false), null);
  assert.ok(ladderAskWaits('other', sorted(), false));
  assert.equal(ladderAskWaits('other', sorted(), true), null);
  for (const ask of Object.keys(LADDER_ASKS) as (keyof typeof LADDER_ASKS)[]) assert.ok(isContextualAiRequestCompatible(ladderEnvelope(ask, sorted(), [])));
  assert.equal(readLadderReplies('split', 'KIND: IDEA || TEXT: One. || QUOTE: NONE\nKIND: IDEA || TEXT: Two. || QUOTE: NONE\nKIND: IDEA || TEXT: Three. || QUOTE: NONE', []).length, 2);
});

test('a round survives a reload, and a broken one is let go', () => {
  const round = { ...compared(['mine', 'both', 'other']), when: 'today' };
  round.notes = round.notes.filter((note) => note.place === 'saw');
  const stored = JSON.stringify(round);
  assert.equal(JSON.stringify(readLadder(stored)), stored);
  assert.equal(readLadder('{"reading":1}'), null);
  assert.equal(readLadder('nope'), null);
});
