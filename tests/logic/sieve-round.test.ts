import assert from 'node:assert/strict';
import test from 'node:test';
import { wallFindings, type RoomFinding } from '../../src/lib/room-findings';
import {
  addClue, againDraft, asideDraft, backTo, cameDraft, cameOf, chanceOfAtMost, clampSure, countedBefore, dayFrom, dayPassed, dropClue, emptySieve, giveFirst, isDay, jarSays, jarShelves, laterDraft, needsWhy, numbersGiven, packSieve, pastCount, positionPatch, pourCount, putClueBack, putWordsBack, readSieve, readSieveReplies, reopenSealed, resultArrived, rewordClue,
  sealedFirst, settle, shelfBalls, shelfResult, shelfSieve, sieveAskWaits, sieveDue, sieveEnvelope, sieveFromRecord, sieveJar, sieveKind, sieveLine, sieveMemory, sieveNudge, sieveStep, sortClue, takeIdea, waitingSieve, wasCounted, type Came, type SieveRound,
} from '../../src/lib/sieve-round';
import { SIEVE_SHELF } from '../../src/lib/sieve-shelf';
import type { VaultEntry } from '../../src/lib/types';

const forecast = (patch: Partial<SieveRound> = {}): SieveRound => ({ ...emptySieve('The contractor will finish by Friday.'), counts: 'Every room is painted.', by: '2099-01-02', first: 80, now: 65, done: ['claim', 'sure', 'sift', 'move'],
  clues: [{ id: 'a', text: 'The tiles arrive Thursday', from: 'you', way: 'down' }, { id: 'b', text: 'They said it was going well', from: 'you', way: 'either' }], ...patch });
let clock = 0;
const keep = (draft: { kind: RoomFinding['kind']; text: string; prompt: string; game: string; source?: RoomFinding['source']; answers?: string; round?: string }, id = `f${clock + 1}`): RoomFinding => ({ ...draft, id, form: 'finding', dateCreated: new Date(Date.UTC(2026, 0, 1, 0, clock++)).toISOString() });
const seal = (round: SieveRound, id?: string) => keep({ kind: sieveKind(round), text: sieveLine(round), prompt: 'x', game: 'The sieve', source: round.source as RoomFinding['source'], round: packSieve(round) }, id);
const resolved = (value: number, came: Came) => { const kept = seal(forecast({ first: value, now: value })); return [kept, keep(cameDraft(kept, came, ''))]; };

test('a forecast goes sentence, number, evidence, number, seal', () => {
  let round = emptySieve('It will rain.');
  assert.equal(sieveStep(round), 'claim');
  round = settle({ ...round, counts: 'Any drops on the window.', by: '2099-01-01' }, 'claim');
  assert.equal(sieveStep(round), 'sure');
  assert.equal(giveFirst(round), round, 'no number means no move');
  round = giveFirst({ ...round, now: 70 });
  assert.equal(round.first, 70); assert.equal(sieveStep(round), 'sift');
  round = settle(round, 'sift'); assert.equal(sieveStep(round), 'move');
  round = settle({ ...round, now: 60 }, 'move'); assert.equal(sieveStep(round), 'keep');
  assert.equal(round.first, 70, 'the first number stays as it was');
  const back = backTo(round, 'claim');
  assert.equal(sieveStep(back), 'claim'); assert.equal(back.first, null); assert.equal(back.now, 60, 'the number is kept to look at');
  assert.equal(sieveStep(backTo(round, 'sift')), 'sift');
});

test('a clue you would see either way falls through and is not given as a reason', () => {
  const line = sieveLine(forecast());
  assert.match(line, /I’m 65% sure, down from 80%/); assert.match(line, /What moved me: The tiles arrive Thursday/); assert.doesNotMatch(line, /going well/); assert.match(line, /I’ll look on .*2099/);
  assert.ok(sieveLine(forecast({ why: 'w '.repeat(140), claim: 'c'.repeat(280), counts: 'k'.repeat(280), watch: 'v'.repeat(280), like: 'l'.repeat(160), hits: '3', tries: '10', clues: Array.from({ length: 8 }, (_, i) => ({ id: `${i}`, text: `${i}${'x'.repeat(270)}`, from: 'you' as const, way: 'up' as const })) })).length <= 900);
});

test('clues are never doubled or lost', () => {
  let round = addClue(emptySieve('x'), { id: '1', text: 'Rain is due.', from: 'you' });
  assert.equal(addClue(round, { id: '2', text: 'rain is due', from: 'you' }), round);
  round = dropClue(sortClue(round, '1', 'up'), '1'); assert.equal(round.clues.length, 0);
  round = putClueBack(round, '1'); assert.equal(round.clues[0].way, 'up'); assert.equal(round.out!.length, 0);
  assert.equal(rewordClue(round, '1', '  '), round);
});

test('a number that moves needs something that moved it, and a mismatch is only pointed out', () => {
  assert.equal(needsWhy(forecast({ clues: [] })), true);
  assert.equal(needsWhy(forecast({ clues: [], why: 'A hunch' })), false);
  assert.equal(needsWhy(forecast({ clues: [], hits: '3', tries: '10' })), false);
  assert.equal(needsWhy(forecast({ now: 80, clues: [] })), false);
  assert.match(sieveNudge(forecast({ now: 90 })), /points down, but your number went up/);
  assert.equal(sieveNudge(forecast()), '');
});

test('past counts must make sense', () => {
  assert.deepEqual(pastCount({ hits: '3', tries: '10' }), { hits: 3, tries: 10, percent: 30 });
  for (const [hits, tries] of [['4', '3'], ['0', '0'], ['', '4'], ['x', '3']]) assert.equal(pastCount({ hits, tries }), null);
  assert.equal(pastCount({ hits: '0', tries: '4' })!.percent, 0);
});

test('days are real days in the person’s own calendar', () => {
  assert.ok(isDay('2027-02-28')); assert.ok(!isDay('2027-02-30')); assert.ok(!isDay('soon'));
  assert.equal(dayFrom(1, new Date(2026, 11, 31, 23, 59)), '2027-01-01');
});

test('every made-up round counts correctly', () => {
  const said = Object.fromEntries(SIEVE_SHELF.map((shelf) => [shelf.id, shelf.pours.map((_, index) => pourCount(shelf, index)).map((count) => count && `${count.of} ${count.percent}`)]));
  assert.deepEqual(said.card, ['4 of 44 9%']); assert.deepEqual(said.storm, ['18 of 26 69%']); assert.deepEqual(said.silence, ['1 of 61 2%']); assert.deepEqual(said.tracker, ['5 of 13 38%', '4 of 6 67%']);
  assert.deepEqual(said.sunday, ['90 of 100 90%', '81 of 100 81%', '73 of 100 73%', '66 of 100 66%', '59 of 100 59%']);
  assert.deepEqual(said.dev, ['5 of 35 14%', '10 of 20 50%']); assert.deepEqual(said.square, ['45 of 1,000 4.5%', '995 of 1,000 99.5%']); assert.deepEqual(said.jar, ['6 of 10 60%']);
  for (const shelf of SIEVE_SHELF) for (const [index, pour] of shelf.pours.entries()) {
    const [reds, whites] = pour.from ?? (index && !shelf.pours[index - 1].from ? shelf.pours[index - 1].stays : [shelf.reds, shelf.all - shelf.reds]);
    assert.ok(pour.stays[0] <= reds && pour.stays[1] <= whites, `${shelf.id} cannot keep more than went in`);
    const fell = reds + whites - pour.stays[0] - pour.stays[1], told = Number(pour.fell.match(/^\d+/)?.[0] ?? NaN);
    if (Number.isFinite(told)) assert.equal(told, fell, `${shelf.id} pour ${index + 1}`);
  }
  assert.ok(Math.abs(chanceOfAtMost(Array(10).fill(90), 6) - .0128) < .001, 'about 1%');
  let weeks = settle({ ...shelfSieve(SIEVE_SHELF.find((shelf) => shelf.id === 'weeks')!), now: 2.5, high: 3.5 }, 'sure'); weeks = { ...weeks, poured: 1 };
  assert.deepEqual(shelfBalls(weeks).stays, [1, 0]); assert.match(shelfResult(weeks), /holds 1 of my last five/);
  assert.match(sieveLine(weeks), /^A made-up round/); assert.equal(sieveKind(weeks), 'answer');
});

test('a sealed forecast waits until it is answered, moved or set aside', () => {
  const kept = seal(forecast()), all = [kept];
  assert.equal(waitingSieve(all).length, 1); assert.equal(sieveDue(all, kept), '2099-01-02');
  const later = [...all, keep(laterDraft(kept, '2099-02-01'))];
  assert.equal(sieveDue(later, kept), '2099-02-01'); assert.equal(waitingSieve(later).length, 1);
  const yes = [...later, keep(cameDraft(kept, 'yes', 'Done by noon'))];
  assert.equal(waitingSieve(yes).length, 0); assert.equal(cameOf(yes, kept), 'yes');
  const fixed = [...yes, keep(cameDraft(kept, 'no', ''))];
  assert.equal(cameOf(fixed, kept), 'no', 'the latest answer counts');
  assert.deepEqual(wallFindings(fixed).filter((entry) => entry.answers).map((entry) => entry.text), ['It didn’t happen. I’d said 65%, and 80% before I looked at the evidence.']);
  assert.equal(waitingSieve([kept, keep(asideDraft(kept))]).length, 0); assert.equal(waitingSieve([kept, keep(againDraft(kept))]).length, 0);
});

test('new evidence starts from the sealed number, with an empty sieve and the old number on record', () => {
  const kept = seal(forecast()), now = reopenSealed(kept, [kept])!;
  assert.equal(now.first, 65); assert.equal(now.clues.length, 0); assert.equal(now.trail[0].value, 65); assert.equal(now.after, kept.id); assert.equal(sieveStep(now), 'sift');
  assert.equal(sealedFirst({ ...now, now: 20 }), 65, 'the jar counts the first sealed number');
});

test('evidence already counted on the same item is recognised', () => {
  const source = { type: 'position' as const, id: 'p' }, kept = seal(forecast({ use: 'position', source: { ...source, title: 'P' } }));
  const counted = countedBefore([kept], source, '2027-01-01');
  assert.ok(wasCounted('the tiles arrive thursday.', counted)); assert.ok(!wasCounted('They said it was going well', counted));
  assert.equal(countedBefore([kept], { type: 'position', id: 'q' }, '2027-01-01').length, 0);
});

test('the jar counts only the person’s own opened forecasts, and reads low and high numbers the right way round', () => {
  const few = [...resolved(80, 'yes'), ...resolved(20, 'no'), ...resolved(90, 'unclear')];
  const jar = sieveJar(few); assert.deepEqual(jar.balls.map((ball) => [ball.said, ball.happened]), [[80, true], [20, false]]); assert.equal(jar.unclear, 1);
  assert.match(jarSays(jar.balls), /at least ten in one group/); assert.match(jarSays(jar.balls.slice(0, 1)), /One result/);
  const many = (value: number, yes: number, no: number) => [...Array.from({ length: yes }, () => resolved(value, 'yes')).flat(), ...Array.from({ length: no }, () => resolved(value, 'no')).flat()];
  const say = (...sets: RoomFinding[][]) => jarSays(sieveJar(sets.flat()).balls);
  assert.match(say(many(80, 3, 7)), /70 to 99% look too high: those things happened less often/);
  assert.match(say(many(20, 7, 3)), /1 to 30% look too low: those things happened more often/);
  assert.match(say(many(80, 7, 3)), /No clear pattern/); assert.match(say(many(80, 8, 2)), /No clear pattern/);
  assert.match(say(many(90, 6, 4)), /worth watching/, 'the same record as the made-up jar is not waved away');
  assert.match(say(many(95, 5, 5), many(20, 8, 2)), /too low.*too high/, 'one kind of miss does not hide another');
  assert.equal(jarShelves(sieveJar(many(80, 1, 1)).balls)[0].expected, 1.6);
  const made = seal({ ...shelfSieve(SIEVE_SHELF[0]), now: 90, done: ['sure'], poured: 1 });
  assert.equal(sieveJar([made]).balls.length, 0); assert.equal(waitingSieve([made]).length, 0);
});

test('a run of forecasts keeps its first number and what was already counted', () => {
  const one = seal(forecast({ first: 80, now: 55, like: 'Jobs', hits: '3', tries: '10' })), again = { ...reopenSealed(one, [one])!, now: 30, done: ['claim', 'sure', 'sift', 'move'] as SieveRound['done'] };
  assert.deepEqual(numbersGiven(again), [80, 55, 30]); assert.equal(again.hits, '', 'an old count does not explain a new move');
  const two = seal(again), third = reopenSealed(two, [one, two])!;
  assert.deepEqual(third.before!.map((entry) => entry.text), ['The tiles arrive Thursday', 'Jobs: 3 of 10'], 'the whole run is remembered');
  assert.match(cameDraft(two, 'no', '').text, /I’d said 30%, and 55% the first time I sealed it\./);
  assert.deepEqual(numbersGiven(forecast({ first: 70, now: 70 })), [70]);
});

test('a day that has passed cannot be sealed', () => {
  assert.ok(dayPassed(forecast({ by: '2020-01-01' }))); assert.ok(!dayPassed(forecast())); assert.ok(!dayPassed(forecast({ by: dayFrom(0) }))); assert.ok(!dayPassed(forecast({ use: 'position', by: '' })));
});

test('a result that arrives while a forecast is being made stops it being sealed', () => {
  assert.ok(resultArrived(forecast(), 'It worked')); assert.ok(!resultArrived(forecast({ known: 'It worked' }), 'It worked')); assert.ok(!resultArrived(forecast(), undefined)); assert.ok(!resultArrived(forecast({ use: 'position' }), 'It worked'));
  assert.equal(sieveFromRecord({ type: 'practice', id: 'e', title: 'E' }, { result: 'It is in' }).known, 'It is in');
});

test('an idea never erases the person’s own words', () => {
  const mine = forecast({ like: 'My jobs', hits: '2', tries: '5', watch: 'The van' });
  const twice = takeIdea({ ...takeIdea(mine, 'like', 'One'), hits: '4', tries: '9' }, 'like', 'Two'), once = putWordsBack(twice, 'like');
  assert.deepEqual([once.like, once.hits], ['One', '4']); assert.deepEqual([putWordsBack(once, 'like').like, putWordsBack(once, 'like').hits], ['My jobs', '2']);
  const idea = takeIdea(takeIdea(mine, 'like', 'Jobs like it'), 'watch', 'An invoice');
  assert.equal(idea.like, 'Jobs like it'); assert.equal(idea.hits, ''); assert.equal(idea.likeFrom, 'noesis');
  const back = putWordsBack(putWordsBack(takeIdea(idea, 'watch', 'Another'), 'like'), 'watch');
  assert.deepEqual([back.like, back.hits, back.tries, back.watch, back.watchFrom], ['My jobs', '2', '5', 'The van', undefined]);
});

test('a forecast set aside can be picked up again', () => {
  const kept = seal(forecast()), aside = [kept, keep(asideDraft(kept))];
  assert.equal(waitingSieve(aside).length, 0); assert.equal(waitingSieve([...aside, keep(laterDraft(kept, '2099-03-01'))]).length, 1);
});

test('a Position gets the number, the reason and, only when asked, the evidence', () => {
  const position = { id: 'p', title: 'P', confidence: 55, evidenceFor: ['Old'], evidenceAgainst: [], versionHistory: [] } as unknown as VaultEntry;
  const from = sieveFromRecord({ type: 'position', id: 'p', title: 'P' }, { claim: 'P holds', confidence: 55 });
  assert.equal(from.first, 55); assert.equal(sieveStep(from), 'sift');
  const round = { ...from, now: 45, clues: [{ id: 'a', text: 'A counterexample', from: 'you' as const, way: 'down' as const }, { id: 'b', text: 'Everyone says so', from: 'you' as const, way: 'either' as const }], done: ['claim' as const, 'sure' as const, 'sift' as const, 'move' as const] };
  const patch = positionPatch(position, round, 'reason', false, '2026-01-01');
  assert.equal(patch.confidence, 45); assert.equal(patch.evidenceAgainst, undefined); assert.equal(patch.versionHistory!.length, 1);
  const grounds = positionPatch(position, round, 'reason', true, '2026-01-01');
  assert.deepEqual(grounds.evidenceAgainst, ['A counterexample']); assert.deepEqual(grounds.evidenceFor, ['Old']);
  assert.equal(positionPatch({ ...position, ...patch } as VaultEntry, round, 'reason', false, '2026-01-01').versionHistory, undefined, 'saving twice writes one entry');
  assert.match(sieveLine(round), /I’m now 45% sure, down from 55%/); assert.equal(sieveKind(round), 'answer');
  const reasoned = { ...position, confidenceReasoning: 'My old reason' } as VaultEntry, kept = positionPatch(reasoned, round, 'reason', false, '2026-01-01');
  assert.deepEqual(kept.versionHistory!.map((entry) => entry.description), ['Earlier reason: My old reason', 'reason']); assert.equal(kept.versionHistory![0].confidence, 55);
  assert.equal(clampSure(100, 'position'), 100); assert.equal(clampSure(100, 'forecast'), 99);
});

test('an Experiment brings its prediction, and a past end date is not used as the day', () => {
  const round = sieveFromRecord({ type: 'practice', id: 'e', title: 'E' }, { claim: 'I will write more', counts: 'Four mornings', by: '2020-01-01' });
  const done = sieveFromRecord({ type: 'practice', id: 'e', title: 'E' }, { claim: 'Old', counts: 'Old', result: 'It is in' }); assert.equal(done.claim + done.counts, '', 'a finished one starts blank');
  assert.equal(round.claim, 'I will write more'); assert.equal(round.counts, 'Four mornings'); assert.equal(round.by, ''); assert.equal(sieveStep(round), 'claim');
});

test('a round survives being packed, and nonsense does not get in', () => {
  const round = forecast({ why: 'x', trail: [{ value: 80, on: '' }] });
  assert.equal(sieveLine(readSieve(packSieve(round))!), sieveLine(round)); assert.ok(packSieve(round).length < 6000);
  const x = (n: number) => 'x'.repeat(n), full = forecast({ claim: x(280), counts: x(280), like: x(160), why: x(280), watch: x(280), known: x(900), hits: '1000', tries: '2000', trail: Array.from({ length: 12 }, (_, i) => ({ value: i + 1, on: '2026-01-01T00:00:00.000Z' })), before: Array.from({ length: 20 }, () => ({ text: x(280), way: 'down' as const })), clues: Array.from({ length: 8 }, (_, i) => ({ id: `${i}`, text: `${i}${x(279)}`, from: 'you' as const, way: 'either' as const })) });
  assert.ok(packSieve(full).length < 6000, `${packSieve(full).length}`);
  const quoted = JSON.parse(JSON.stringify(full).replaceAll('xx', '\\"\\"')) as SieveRound; assert.ok(packSieve(quoted).length <= 6000 && readSieve(packSieve(quoted)), 'quotation marks still fit');
  assert.ok(wasCounted(x(280), ['x'.repeat(280)]) && wasCounted(`Tiles ${x(200)}`, readSieve(packSieve({ ...full, before: [{ text: `Tiles ${x(200)}`, way: 'up' }] }))!.before!.map((entry) => entry.text))); assert.equal(sealedFirst(readSieve(packSieve(full))!), 1, 'the first sealed number is never dropped');
  for (const value of [null, '', '{}', '[]', 'x', '{"came":"yes"}', '{"use":"shelf"}']) assert.equal(readSieve(value), null);
});

test('Noesis waits for the person’s number and is told it is theirs', () => {
  const fresh = emptySieve('It will rain.');
  assert.match(sieveAskWaits('comparison', fresh, false)!, /own number first/); assert.equal(sieveAskWaits('comparison', fresh, true), null); assert.equal(sieveAskWaits('ask', fresh, false), null);
  assert.equal(sieveAskWaits('evidence', forecast(), false), null);
  assert.match(sieveAskWaits('comparison', shelfSieve(SIEVE_SHELF[0]), true)!, /in this round/);
  assert.ok(sieveMemory(fresh).some((line) => /not given their own number/.test(line)));
  assert.ok(sieveMemory(forecast()).some((line) => /either way\): They said it was going well/.test(line)));
  assert.equal(sieveEnvelope('ask', forecast(), [], ' why? ').userPrompt, 'why?');
  assert.equal(readSieveReplies('comparison', 'KIND: IDEA || TEXT: Jobs by this contractor || QUOTE: NONE\nKIND: IDEA || TEXT: b || QUOTE: NONE', []).length, 1);
});
