import assert from 'node:assert/strict';
import test from 'node:test';
import { LOOP_SHELF } from '../../src/lib/loop-shelf';
import { addDay, addStep, backTo, beltsOff, beltsReady, drawAgain, dropStep, earlierLoops, emptyLoop, isMissing, KIND_WORDS, logDays, loopMemory, LOOP_GAME, LOOP_LINE_LIMIT, loopAskWaits, loopEnvelope, loopFromRecord, loopKind, loopLine, loopMove, loopShelfRound, loopTrace, markDay, moveStep, packLoop, putWordsBack, readLoop, reading, readingWords, RIVAL, sameAnswers, setStep, settle, shelfLoop, storyKind, takeIdea, tally, turnedDraft, turnedOf, waitingLoops, writeIn, type LoopRound } from '../../src/lib/loop-round';
import { ROOM_FINDING_ROUND_LIMIT, wallFindings, type RoomFinding } from '../../src/lib/room-findings';

const day = (n: number) => `2026-05-${String(n).padStart(2, '0')}`;
function week(): LoopRound {
  let round = settle(emptyLoop('I skip my walk'), 'pattern');
  [[1, true], [2, false], [3, true], [4, false], [5, true]].forEach(([n, happened]) => { round = addDay(round, { label: day(n as number), text: `Day ${n}`, from: 'you', happened: happened as boolean }); });
  ['Messages pile up', 'I open chat', 'No break'].forEach((text) => { round = addStep(round, text, 'you'); });
  return { ...round, closes: true };
}

test('an odd number of crossed links pushes back, and an even number feeds itself', () => {
  assert.equal(loopKind([true, true, false], false, true), 'feeds');
  assert.equal(loopKind([false, false, true], false, true), 'settles');
  assert.equal(loopKind([false, true], true, true), 'swings');
  assert.equal(loopKind([false, false], false, false), 'chain');
  const kinds = Object.fromEntries(LOOP_SHELF.flatMap((shelf) => shelf.mode === 'belts' ? [[shelf.id, storyKind(shelf)]] : []));
  assert.deepEqual(kinds, { coffee: 'feeds', room: 'settles', january: 'chain', replies: 'feeds', shelves: 'feeds', running: 'swings', app: 'feeds', reading: 'feeds' });
});

test('the sketch matches the words', () => {
  const feeds = loopTrace('feeds'), settles = loopTrace('settles'), swings = loopTrace('swings');
  assert.ok(feeds.slice(1).every((value, index) => value >= feeds[index]) && feeds.at(-1)! <= 1);
  // Nothing in the links makes it level off, and a chain is one push unless something outside repeats it.
  assert.ok(feeds.at(-1)! - feeds.at(-2)! > feeds.at(-5)! - feeds.at(-6)!);
  assert.equal(loopTrace('chain').filter((value) => value === 1).length, 1); assert.equal(loopTrace('chain', false, true).filter((value) => value === 1).length, 3);
  assert.ok(settles.every((value) => value >= 0) && Math.abs(settles.at(-1)!) < .01);
  assert.ok(swings.some((value) => value < 0) && swings.every((value) => Math.abs(value) <= 1) && Math.abs(swings.at(-1)!) < Math.abs(Math.min(...swings)));
  assert.ok(loopTrace('feeds', true).at(-1)! < 0);
  assert.ok(Object.values(KIND_WORDS).every((words) => !/cause|prove/.test(words)));
});

test('every made-up round can be played to the end', () => {
  for (const shelf of LOOP_SHELF) {
    let round = shelfLoop(shelf);
    assert.equal(loopShelfRound(round), shelf);
    if (shelf.mode === 'belts') {
      assert.equal(shelf.belts.length, shelf.wheels.length);
      round = settle({ ...round, guess: shelf.choices[0], closes: shelf.closes, belts: shelf.belts.map((belt, index) => index === shelf.belts.length - 1 && !shelf.closes ? null : belt.less) }, 'guess');
      assert.ok(beltsReady(round)); assert.deepEqual(beltsOff(round, shelf), []);
      round = { ...settle(round, 'belts'), turned: true };
      assert.equal(loopMove(round), 'after');
      assert.deepEqual(beltsOff({ ...round, belts: [!shelf.belts[0].less, ...round.belts.slice(1)] }, shelf), [0]);
    } else {
      assert.equal(loopMove(round), 'ring');
      assert.equal(round.stepsOut!.length, shelf.pieces.length);
    }
    assert.match(loopLine(round), /^A made-up round/);
    assert.ok(readLoop(packLoop(round)));
  }
});

test('counting says what isn’t needed or isn’t enough, never what caused it', () => {
  let round = week();
  const [messages, chat] = round.steps, on = (step: string, there: boolean[]) => { round.days.forEach((entry, index) => { round = markDay(round, step, entry.id, there[index]); }); };
  on(messages.id, [true, true, true, false, true]);
  on(chat.id, [false, false, true, false, false]);
  round = { ...round, rival: 'Meetings ran over' }; on(RIVAL, [true, false, true, false, true]);
  assert.equal(reading(tally(round, messages.id)), 'also'); assert.equal(reading(tally(round, chat.id)), 'missing'); assert.equal(reading(tally(round, RIVAL)), 'fits');
  assert.match(readingWords(tally(round, chat.id)), /There: on 1 of the 3 days it happened, and on 0 of the 2 days it didn’t. It can happen without this/);
  assert.match(readingWords(tally(round, RIVAL)), /could be chance/);
  assert.match(loopLine(round), /But it can happen without “I open chat”\./);
  assert.equal(reading({ bad: 3, ofBad: 3, allBad: 3, good: 0, ofGood: 0, allGood: 0 }), 'alone'); assert.equal(reading({ bad: 0, ofBad: 0, allBad: 0, good: 1, ofGood: 1, allGood: 1 }), 'never');
  // Days they couldn't tell are said, and nothing is claimed over them.
  const partly = readingWords({ bad: 1, ofBad: 1, allBad: 4, good: 0, ofGood: 0, allGood: 1 });
  assert.match(partly, /on 1 of the 4 days it happened \(can’t tell on 3\), and can’t tell on the one day it didn’t/); assert.doesNotMatch(partly, /no other days|That fits|all the time/);
  // A second press takes a mark away again.
  assert.equal(markDay(round, chat.id, round.days[0].id, false).marks[chat.id][round.days[0].id], undefined);
});

test('a Practice brings its days, and saying the pattern another way asks about them again', () => {
  const round = loopFromRecord({ type: 'practice', id: 'p', title: 'Walk at lunch' }, { logs: [{ id: 'b', date: day(2), actionCompleted: false, observations: 'Meeting ran over' }, { id: 'a', date: day(1), actionCompleted: true }] });
  assert.equal(round.pattern, 'I miss “Walk at lunch”');
  assert.deepEqual(round.days.map((entry) => [entry.label, entry.happened, entry.text]), [[day(1), false, 'Kept it. Nothing else noted.'], [day(2), true, 'Meeting ran over']]);
  assert.deepEqual(settle(round, 'pattern').days.map((entry) => entry.happened), [false, true]);
  for (const patternFrom of ['you', 'record'] as const) { const other = settle({ ...round, pattern: 'I get cross', patternFrom }, 'pattern'); assert.deepEqual(other.days.map((entry) => entry.happened), [null, null]); assert.equal(other.before, undefined); }
  assert.ok(isMissing(round.pattern) && !isMissing('I enjoy the quiet'));
  // Two entries for one date are one day, missed only if every one was.
  const twice = logDays([{ id: 'a', date: day(1), actionCompleted: false, observations: 'Late' }, { id: 'b', date: day(1), actionCompleted: true, observations: 'Then went' }], true);
  assert.deepEqual(twice.map((entry) => [entry.text, entry.happened]), [['Late Then went', false]]);
  assert.deepEqual(loopFromRecord({ type: 'practice', id: 'p', title: 'x' }, { logs: [{ id: 'a', date: day(1), actionCompleted: true }] }).days[0].happened, null);
});

test('changing the sentence asks each day again, and the old answers can come back', () => {
  const round = week(), now = settle({ ...round, pattern: 'I walk at lunch' }, 'pattern');
  assert.ok(now.days.every((entry) => entry.happened === null));
  assert.deepEqual(sameAnswers(now).days.map((entry) => entry.happened), round.days.map((entry) => entry.happened));
  assert.deepEqual(settle({ ...round, pattern: 'I skip my walk!' }, 'pattern').days, round.days);
  assert.equal(addDay(round, { label: day(1), text: 'Something else', from: 'you', happened: false }), round);
});

test('leading back is asked again when the first or last stop changes', () => {
  const round = week(), [a, b, c] = round.steps;
  assert.equal(addStep(round, 'Tired', 'you').closes, null); assert.equal(moveStep(round, a.id, 1).closes, null); assert.equal(dropStep(round, c.id).closes, null);
  assert.equal(dropStep(round, b.id).closes, true); assert.equal(setStep(round, b.id, { text: 'I open email' }).closes, true);
});

test('stops move, come off, come back and never repeat', () => {
  const round = week(), [a, b, c] = round.steps;
  assert.deepEqual(moveStep(round, c.id, 0).steps.map((step) => step.id), [c.id, a.id, b.id]);
  assert.equal(addStep(round, 'messages pile up!', 'you'), round);
  assert.equal(setStep(round, a.id, { text: 'No break' }), round);
  const out = dropStep(round, b.id);
  assert.deepEqual(addStep(out, b.text, 'you').steps.map((step) => step.id), [a.id, c.id, b.id]);
  assert.equal(loopMove(backTo({ ...round, done: ['pattern', 'days', 'ring', 'check', 'change'] }, 'ring')), 'ring');
});

test('a stop said another way is checked afresh', () => {
  let round = week();
  round = markDay(round, round.steps[0].id, round.days[0].id, true);
  assert.equal(setStep(round, round.steps[0].id, { text: 'Something else' }).marks[round.steps[0].id], undefined);
  assert.ok(setStep(round, round.steps[0].id, { slow: true }).marks[round.steps[0].id]);
});

test('an idea keeps its credit and gives the person’s words back', () => {
  let round = writeIn(week(), 'rival', 'Meetings');
  round = markDay(round, RIVAL, round.days[0].id, true);
  round = takeIdea(round, 'rival', 'Eating too early in the day');
  assert.equal(round.marks[RIVAL], undefined);
  assert.ok(putWordsBack(round, 'rival').marks[RIVAL]);
  assert.ok(loopMemory(round).some((line) => /Noesis suggested/.test(line)));
  let typed = writeIn(week(), 'rival', 'Hunger'); typed = markDay(typed, RIVAL, typed.days[0].id, true);
  typed = writeIn(writeIn(typed, 'rival', 'H'), 'rival', 'Headache'); assert.equal(typed.marks[RIVAL], undefined);
  assert.ok(writeIn(typed, 'rival', 'Hunger').marks[RIVAL]);
  assert.match(loopLine(writeIn(round, 'rival', 'Eating too early in the day, maybe')), /Noesis’s idea/);
  assert.equal(putWordsBack(round, 'rival').rival, 'Meetings');
  assert.doesNotMatch(loopLine(putWordsBack(round, 'rival')), /Noesis/);
});

test('a long round still fits, with every mark on the right stop and day', () => {
  let round = settle(emptyLoop('"'.repeat(280)), 'pattern');
  for (let n = 1; n <= 10; n += 1) round = addDay(round, { label: day(n), text: `${n}${'"'.repeat(270)}`, from: 'you', happened: n % 2 === 0 });
  for (let n = 1; n <= 6; n += 1) round = addStep(round, `${n}${'"'.repeat(158)}`, 'you');
  round = { ...round, closes: true, cut: round.steps[2].id, rival: '"'.repeat(280), change: '"'.repeat(280), track: '"'.repeat(280), since: '"'.repeat(280), by: day(30) };
  round = markDay(markDay(round, round.steps[5].id, round.days[9].id, true), RIVAL, round.days[0].id, false);
  const packed = packLoop(round), back = readLoop(packed)!;
  assert.ok(packed.length <= ROOM_FINDING_ROUND_LIMIT, `${packed.length}`); assert.ok(loopLine(round).length <= LOOP_LINE_LIMIT);
  assert.equal(back.marks[back.steps[5].id][back.days[9].id], true); assert.equal(back.marks[RIVAL][back.days[0].id], false); assert.equal(back.cut, back.steps[2].id);
});

test('a kept loop waits for its day, and is answered once', () => {
  const round = { ...week(), change: 'Walk first', by: '2026-06-01', done: ['pattern', 'days', 'ring', 'check', 'change'] as LoopRound['done'] };
  const kept: RoomFinding = { id: 'k', form: 'finding', kind: 'question', text: loopLine(round), prompt: 'p', game: LOOP_GAME, round: packLoop(round), dateCreated: '2026-05-06T10:00:00Z' };
  assert.deepEqual(waitingLoops([kept]).map((entry) => entry.id), ['k']);
  const answer = (id: string, turned: 'back' | 'gone', at: string): RoomFinding => ({ form: 'finding', id, dateCreated: at, ...turnedDraft(kept, turned, 'Fewer meetings') });
  const all = [kept, answer('1', 'gone', '2026-06-02T10:00:00Z'), answer('2', 'back', '2026-06-03T10:00:00Z')];
  assert.equal(waitingLoops(all).length, 0); assert.equal(turnedOf(all, kept), 'back');
  assert.deepEqual(wallFindings(all).map((entry) => entry.id), ['k', '2']);
  assert.deepEqual(earlierLoops(all, { pattern: 'I skip my walk.', started: 'now' }).map((entry) => entry.id), ['k']);
  const redrawn: RoomFinding = { ...kept, id: 'n', round: packLoop({ ...drawAgain(kept)!, by: '2026-07-01' }) };
  assert.deepEqual(waitingLoops([kept, redrawn]).map((entry) => entry.id), ['n']);
  const made: RoomFinding = { ...kept, id: 'm', kind: 'answer', round: packLoop(shelfLoop(LOOP_SHELF[0])) };
  assert.equal(waitingLoops([made]).length, 0); assert.equal(earlierLoops([made], { pattern: LOOP_SHELF[0].mode === 'days' ? LOOP_SHELF[0].pattern : '', started: 'now' }).length, 0);
});

test('Noesis waits for the person’s own loop, and is told what was counted', () => {
  const round = settle(settle(emptyLoop('x keeps happening'), 'pattern'), 'days');
  assert.ok(loopAskWaits('cause', round, false)); assert.equal(loopAskWaits('cause', round, true), null); assert.equal(loopAskWaits('ask', round, false), null);
  const sent = loopEnvelope('cause', week(), []);
  assert.equal(sent.action, 'loop_another_cause'); assert.ok(sent.itemMemory.some((line) => /own guess/.test(line) && /not checked/.test(line)));
  assert.equal(readLoop('{"use":"own"}'), null); assert.equal(readLoop('nope'), null);
});
