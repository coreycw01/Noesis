import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CRUCIBLE_ASKS, CRUCIBLE_GAME, answerPrompt, answersTo, recheckClues, rewordClue, staleClues, testClaim, waitingTests, askWaitsFor, blankQuestion, crucibleEnvelope, earlierTests, emptyRound, lookByDay, lookByLine, exampleRound, joinedCriterion, placeClue,
  pullGround, readCrucibleReplies, readRound, roundFromRecord, roundRecords, roundStep, settlingContext, settlingLine,
  type CrucibleRound,
} from '../../src/lib/crucible-round';
import { isContextualAiRequestCompatible, validAiSelection } from '../../src/lib/contextual-ai';
import { changeMindApproval, fillBlank } from '../../src/lib/field-games';
import { pieceLines, pieceRecords } from '../../src/lib/record-pieces';
import type { RoomFinding } from '../../src/lib/room-findings';
import type { Media, Question, VaultEntry } from '../../src/lib/types';

const played = (): CrucibleRound => ({
  ...pullGround(exampleRound(), 'example-0'),
  rival: 'Nobody in the room can make the final decision.',
  clues: [
    { id: 'a', text: 'Everyone has read it and the decision still stalls.', from: 'you', side: 'rival' },
    { id: 'b', text: 'People look tired.', from: 'you', side: 'both' },
  ],
  test: 'a',
});

test('the round moves on only when a move has been made', () => {
  assert.equal(roundStep(emptyRound()), 'claim');
  assert.equal(roundStep(exampleRound()), 'pull');
  const pulled = pullGround(exampleRound(), 'example-0');
  assert.equal(roundStep(pulled), 'rival');
  assert.equal(roundStep({ ...pulled, rival: 'Nobody can decide.' }), 'clues');
  assert.equal(roundStep(played()), 'settle');
});

test('a clue you would see either way cannot settle anything', () => {
  const round = played();
  assert.equal(roundStep({ ...round, clues: [round.clues[1]] }), 'clues');
  const moved = placeClue(round, 'a', 'both');
  assert.equal(moved.test, null);
  assert.equal(settlingLine({ ...round, test: 'b' }), '');
});

test('the kept line says what would have to turn up, whichever side the clue fits', () => {
  assert.match(settlingLine(played()), /^I would revise this if I saw this: “Everyone has read it and the decision still stalls\.” That would point to “Nobody in the room can make the final decision” instead of my claim\.$/);
  assert.match(settlingLine(placeClue(played(), 'a', 'mine')), /looked for this and it wasn’t there/);
});

test('a line helped by Noesis says so', () => {
  assert.doesNotMatch(settlingContext(played()), /Noesis/);
  const helped = settlingContext({ ...played(), claim: 'x'.repeat(900), rivalFrom: 'noesis' });
  assert.match(helped, /The rival came from Ask Noesis\.$/);
  assert.ok(helped.length <= 500);
});

test('pulling a different reason clears where the clues were placed', () => {
  const next = pullGround(played(), 'example-1');
  assert.ok(next.clues.every((clue) => clue.side === null));
  assert.equal(next.test, null);
  assert.equal(pullGround(next, 'missing'), next);
});

const position = {
  id: 'p1', title: 'Meetings', statement: 'Meetings run long.', rationale: 'I keep losing Mondays', evidenceFor: ['Notes show late starts', 'notes show late starts'],
  assumptions: ['People can prepare'], evidenceAgainst: ['The best-read meeting ran longest'], missingEvidence: ['How long decisions take'],
  sourceIds: ['s1', 'gone'], status: 'active', dateUpdated: '2026-01-01',
} as unknown as VaultEntry;
const book = { id: 's1', title: 'A book', annotations: [{ id: 'n', text: 'Decide who decides.', consequenceKind: 'objection' }] } as unknown as Media;
const inquiry = {
  id: 'q', text: 'Why?', status: 'open', beliefIds: ['p1'], candidateAnswers: [{ id: '1', statement: 'A', support: 'Because', objection: 'Not always' }],
  evidenceRecords: [{ claim: 'Seen twice', direction: 'supports' }, { claim: 'Once it was not', direction: 'challenges' }],
} as unknown as Question;
const all = pieceRecords({ positions: [position], inquiries: [inquiry], media: [book] });

test('every box keeps the job it had on the saved item', () => {
  assert.deepEqual(pieceLines(all[0]), [
    'Claim: Meetings run long.', 'Support: I keep losing Mondays', 'Evidence: Notes show late starts', 'Assumption: People can prepare',
    'Challenge: The best-read meeting ran longest', 'Missing evidence: How long decisions take',
  ]);
  assert.deepEqual(pieceLines(all[1]), ['Claim: A', 'Support: Because', 'Evidence: Seen twice', 'Challenge: Not always', 'Challenge: Once it was not']);
  assert.deepEqual(pieceLines(all[2]), ['Challenge: Decide who decides.']);
});

test('links read both ways and never point at something missing', () => {
  assert.deepEqual(all[0].linked, ['source:s1', 'inquiry:q']);
  assert.deepEqual(all[2].linked, ['position:p1']);
});

test('a saved item brings its reasons, and keeps its challenges for the tray', () => {
  const round = roundFromRecord(all[0]);
  assert.deepEqual(round?.grounds.map((item) => [item.role, item.text]), [['support', 'I keep losing Mondays'], ['evidence', 'Notes show late starts'], ['assumption', 'People can prepare']]);
  assert.deepEqual(round?.source, { type: 'position', id: 'p1', title: 'Meetings' });
  assert.equal(roundFromRecord(all[2]), null);
});

const href = (record: { type: string; id: string }) => `/${record.type}/${record.id}`;

test('the person moves first unless they say they are stuck', () => {
  const pulled = pullGround(exampleRound(), 'example-0');
  assert.ok(askWaitsFor('challenge', exampleRound(), true));
  assert.equal(askWaitsFor('challenge', pulled, false), null);
  assert.ok(askWaitsFor('rival', pulled, false));
  assert.equal(askWaitsFor('rival', pulled, true), null);
  assert.ok(askWaitsFor('settle', { ...pulled, rival: 'r' }, false));
  assert.equal(askWaitsFor('settle', { ...pulled, rival: 'r' }, true), null);
});

test('only the round is sent, plus records that were ticked, and every ask is a request the server accepts', () => {
  const records = roundRecords('position:p1', all, href);
  assert.deepEqual(records.map((record) => record.href), ['/position/p1', '/source/s1', '/inquiry/q']);
  for (const ask of Object.keys(CRUCIBLE_ASKS) as (keyof typeof CRUCIBLE_ASKS)[]) {
    const envelope = crucibleEnvelope(ask, played(), [], 'Why?');
    assert.ok(isContextualAiRequestCompatible(envelope) && validAiSelection(envelope));
    assert.deepEqual(envelope.linkedMemory, []);
    assert.equal(envelope.userPrompt, ask === 'ask' ? 'Why?' : undefined);
    assert.ok(envelope.itemMemory.length <= 20);
  }
  assert.equal(crucibleEnvelope('challenge', played(), [records[1]]).linkedMemory.length, 1);
});

test('a reply only counts as recorded when the quoted words are really there', () => {
  const records = roundRecords('position:p1', all, href);
  const [real] = readCrucibleReplies('challenge', 'KIND: RECORD || TEXT: Your own note cuts against it. || QUOTE: "The best-read meeting ran longest"', records);
  assert.deepEqual([real.kind, real.href], ['record', '/position/p1']);
  const [invented] = readCrucibleReplies('challenge', 'KIND: RECORD || TEXT: A study found this. || QUOTE: ninety per cent of meetings', records);
  assert.deepEqual(invented, { kind: 'idea', text: 'A study found this.' });
  assert.equal(readCrucibleReplies('challenge', '- **KIND: EXAMPLE || TEXT: Imagine a team. || QUOTE: NONE**', records)[0].kind, 'example');
  assert.equal(readCrucibleReplies('settle', Array(5).fill('KIND: IDEA || TEXT: Look at who speaks last. || QUOTE: NONE').join('\n'), []).length, 3);
  assert.deepEqual(readCrucibleReplies('ask', 'Plain answer.', []), [{ kind: 'idea', text: 'Plain answer.' }]);
});

test('an earlier test comes back on its own record only', () => {
  const finding = (id: string, extra: object) => ({ id, form: 'finding', kind: 'challenge', text: id, prompt: '', game: CRUCIBLE_GAME, source: { type: 'position', id: 'p1' }, ...extra }) as RoomFinding;
  const kept = [finding('yes', {}), finding('other', { source: { type: 'position', id: 'p2' } }), finding('result', { kind: 'answer' }), finding('game', { game: 'Two chairs' })];
  assert.deepEqual(earlierTests(kept, { type: 'position', id: 'p1' }).map((item) => item.id), ['yes']);
});

test('a new test is added under the old one unless it stands in for it', () => {
  assert.equal(joinedCriterion('', 'new', false), 'new');
  assert.equal(joinedCriterion('old', 'new', false), 'old\n\nnew');
  assert.equal(joinedCriterion('old\n\nnew', 'new', false), 'old\n\nnew');
  assert.equal(joinedCriterion('old', 'new', true), 'new');
});

test('a damaged saved round is ignored', () => {
  assert.deepEqual(readRound(JSON.stringify(played())), played());
  assert.equal(readRound('{"claim":1}'), null);
  assert.equal(readRound('nope'), null);
});

test('a blank box is asked about at its own moment, and never drafted by Noesis', () => {
  const bare = { id: 'b', title: 'Bare', statement: 'A claim', evidenceFor: ['One'], sourceIds: [], status: 'active' } as unknown as VaultEntry;
  const [record] = pieceRecords({ positions: [bare], inquiries: [], media: [] });
  const start = roundFromRecord(record)!;
  assert.equal(blankQuestion(record, start), null);
  const pulled = pullGround(start, 'record-0');
  assert.equal(blankQuestion(record, pulled)?.blank, 'assumptions');
  assert.deepEqual([blankQuestion(record, { ...pulled, rival: 'Mine' })?.blank, blankQuestion(record, { ...pulled, rival: 'Mine' })?.draft], ['evidenceAgainst', 'Mine']);
  assert.equal(blankQuestion(record, { ...pulled, rival: 'Theirs', rivalFrom: 'noesis' })?.draft, '');
  const clues = [{ id: 'c', text: 'x', from: 'you' as const, side: 'mine' as const }];
  assert.equal(blankQuestion(record, { ...pulled, rival: 'Mine', clues })?.blank, 'missingEvidence');
  assert.equal(blankQuestion(all[0], pulled), null);
});

test('a blank box is filled once and never written over', () => {
  const bare = { id: 'b', title: 'Bare', statement: 'A claim', status: 'active', missingEvidence: [' '] } as unknown as VaultEntry;
  assert.deepEqual(fillBlank(bare, 'missingEvidence', ' How often '), { missingEvidence: ['How often'] });
  assert.throws(() => fillBlank({ ...bare, missingEvidence: ['Held'] }, 'missingEvidence', 'New'), /has an answer/);
  assert.equal(changeMindApproval([bare], 'b', 'x', 'missingEvidence').blank, 'missingEvidence');
});

test('a different rival asks for the sorting to be looked at again', () => {
  const sorted = placeClue(played(), 'a', 'rival');
  assert.deepEqual(staleClues({ ...sorted, rival: 'nobody in the room can make the final decision' }), []);
  const moved = { ...sorted, rival: 'Something else' };
  assert.equal(staleClues(moved).length, 1);
  assert.equal(roundStep(moved), 'clues');
  assert.equal(settlingLine(moved), '');
  assert.match(settlingLine(recheckClues(moved)), /Something else/);
});

test('a claim typed in the room gets its own test back until it is settled', () => {
  const make = (id: string, extra: object) => ({ id, form: 'finding', kind: 'challenge', text: `Test ${id}`, prompt: `Claim: ${id}`, game: CRUCIBLE_GAME, ...extra }) as RoomFinding;
  const [one, two] = [make('one', { prompt: settlingContext({ ...played(), claim: 'One.', rivalFrom: 'noesis' }) }), make('two', {})];
  assert.equal(testClaim(one), 'One.');
  const answer = (id: string, to: RoomFinding, text: string) => make(id, { kind: 'answer', text, prompt: answerPrompt(to, '1 May 2027') });
  const unsure = answer('x', one, 'I can’t tell yet. Hm');
  const settled = answer('y', two, 'My claim still holds. Yes');
  assert.deepEqual(answersTo([one, two, unsure, settled], one).map((item) => item.id), ['x']);
  assert.deepEqual(waitingTests([one, two, unsure, settled]).map((item) => item.id), ['one']);
});

test('a clue in new words has to be sorted again', () => {
  const next = rewordClue(played(), 'a', ' Everyone read it and it still took an hour ');
  assert.deepEqual([next.clues[0].text, next.clues[0].side, next.test], ['Everyone read it and it still took an hour', null, null]);
  const round = played();
  assert.equal(rewordClue(round, 'a', '  '), round);
});

test('a waiting test remembers the day that was promised', () => {
  const kept = (text: string) => ({ text }) as RoomFinding;
  assert.equal(lookByDay(kept(`I would revise this. ${lookByLine('January 2, 2027')}`)), 'January 2, 2027');
  assert.equal(lookByDay(kept('I would revise this.')), undefined);
});
