import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CALIPER_ASKS, CALIPER_GAME, allWordAnswers, asksOf, besideClash, caliperAskWaits, caliperContext, caliperEnvelope, caliperFromConcept, caliperLine, caliperPatch, caliperStep, caliperVerdict, casesToFile, clashing, emptyCaliper, goWithWording, isMadeUpWord, latestKept,
  judge, keepLooking, keepOverNewer, keptWord, keptWording, measure, measureAgain, moved, newCase, newerDefinition, nextCaliperShelf, packCaliper, readCaliper, readCaliperReplies, recase, restStay, reword, shelfCaliper, shelfReadings, sweep, takeNewer, toAsk, waitingFor, waitingWords, wordingHistory,
  type CaliperRound, type Side,
} from '../../src/lib/caliper-round';
import { CALIPER_SHELF } from '../../src/lib/caliper-shelf';
import { isContextualAiRequestCompatible } from '../../src/lib/contextual-ai';
import { whose } from '../../src/lib/instrument-round';
import { ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_ROUND_LIMIT, ROOM_FINDING_TEXT_LIMIT, type RoomFinding } from '../../src/lib/room-findings';
import type { Concept } from '../../src/lib/types';

const dayOff = (mine: readonly Side[], says: readonly Side[] = []): CaliperRound => {
  let round: CaliperRound = { ...emptyCaliper('a day off', 'a day when I do no work'), cases: ['An hour on my own writing', 'Ten minutes answering my boss', 'Cooking all day'].map((text, index) => newCase(`c${index}`, text)) };
  mine.forEach((side, index) => { round = judge(round, `c${index}`, side); });
  if (says.length) round = { ...round, measuring: true };
  says.forEach((side, index) => { round = measure(round, `c${index}`, side); });
  return round;
};
const kept = (round: CaliperRound, extra: Partial<RoomFinding> = {}): RoomFinding => ({ id: 'k1', kind: 'boundary', game: CALIPER_GAME, text: caliperLine(round), prompt: caliperContext(round), round: packCaliper(round), dateCreated: '2026-01-02T00:00:00.000Z', ...extra } as RoomFinding);

test('the round moves on only when a move has been made', () => {
  assert.equal(caliperStep(emptyCaliper()), 'word');
  assert.equal(caliperStep(emptyCaliper('rest')), 'define');
  assert.equal(caliperStep(emptyCaliper('rest', 'doing nothing')), 'cases');
  assert.equal(caliperStep(dayOff(['in'])), 'sort');
  assert.equal(caliperStep(dayOff(['in', 'out', 'in'])), 'close');
  assert.equal(caliperStep(dayOff(['in', 'out', 'in'], ['out'])), 'measure');
  assert.equal(caliperStep(dayOff(['in', 'out', 'in'], ['out', 'out', 'in'])), 'fix');
  assert.equal(caliperStep({ ...dayOff(['in', 'out', 'in'], ['out', 'out', 'in']), left: true }), 'keep');
  assert.equal(caliperStep(dayOff(['in', 'out', 'in'], ['in', 'out', 'in'])), 'keep');
});

test('a clash is set beside the case the wording treats the same and the person does not', () => {
  const round = dayOff(['in', 'out', 'in'], ['out', 'out', 'in']);
  const [clash] = clashing(round);
  assert.equal(clash.text, 'An hour on my own writing');
  assert.equal(besideClash(round, clash)?.text, 'Ten minutes answering my boss');
  assert.equal(besideClash(dayOff(['in', 'in', 'in'], ['out', 'in', 'in']), clash), undefined);
});

test('a case the person cannot place never counts against the wording', () => {
  const round = dayOff(['edge', 'out', 'in'], ['in', 'out', 'in']);
  assert.equal(clashing(round).length, 0);
  assert.match(caliperVerdict(round), /agree on 2 cases, and 1 you can’t place yet/);
  assert.match(caliperVerdict(dayOff(['edge', 'edge', 'edge'], ['in', 'in', 'in'])), /can’t test the wording/);
});

test('new wording asks for every case again and reports which ones moved', () => {
  let round = reword(dayOff(['in', 'out', 'in'], ['out', 'out', 'in']), 'a day when nobody can ask me for anything', 'you');
  assert.equal(caliperStep(round), 'measure');
  assert.ok(round.cases.every((item) => asksOf(round, item) === 'says'));
  round = restStay(measure(round, 'c0', 'in'));
  assert.deepEqual(moved(round).map((item) => item.id), ['c0']);
  assert.equal(caliperStep(round), 'keep');
  assert.equal(moved(restStay(reword(round, 'a day nobody can ask me for anything', 'you'))).length, 0);
});

test('every case can be read against new words at once', () => {
  const round = reword(dayOff(['in', 'out', 'in'], ['out', 'out', 'edge']), 'a day when nobody can ask me for anything', 'you');
  const swept = sweep({ ...round, picked: ['c0', 'c2'] });
  assert.deepEqual(moved(swept).map((item) => item.id), ['c0']);
  assert.equal(swept.cases[0].says, 'in');
  assert.equal(asksOf(swept, swept.cases[1]), null);
  assert.equal(asksOf(swept, swept.cases[2]), 'says');
  assert.equal(moved(sweep(round)).length, 0);
  assert.equal(caliperStep(sweep(round)), 'fix');
  assert.equal(reword(swept, 'something else', 'you').swept, undefined);
  const late = { ...round, cases: [...round.cases, newCase('n', 'A bath')] };
  assert.deepEqual(toAsk(late).map((item) => item.id), ['n', 'c0', 'c1', 'c2']);
  assert.equal(toAsk(judge(late, 'n', 'in'))[0].id, 'n');
  assert.equal(toAsk(measure(judge(late, 'n', 'in'), 'n', 'in'))[0].id, 'c0');
});

test('the same words with new punctuation ask nothing again', () => {
  const round = dayOff(['in', 'out', 'in'], ['in', 'out', 'in']);
  assert.equal(caliperStep(reword(round, 'A day when I do no work.', 'you')), 'keep');
  assert.equal(reword({ ...round, draft: 'x' }, '  ', 'you').draft, undefined);
});

test('the person can give way to the wording instead', () => {
  const round = goWithWording(dayOff(['in', 'out', 'in'], ['out', 'out', 'in']), 'c0');
  assert.equal(round.cases[0].mine, 'out');
  assert.equal(caliperStep(round), 'keep');
});

test('a reworded case is another case, and is theirs', () => {
  const round = recase(shelfCaliper(CALIPER_SHELF[0]), 'shelf-0', 'She calls every week.');
  assert.deepEqual([round.cases[0].text, round.cases[0].from, round.cases[0].mine], ['She calls every week.', 'you', null]);
  const theirs = { ...round, cases: [newCase('n', 'She keeps every secret but never tells you the truth.', 'noesis')] };
  assert.equal(recase(theirs, 'n', 'She keeps every secret but never tells you the truth').cases[0].from, 'noesis');
  assert.equal(recase(recase(theirs, 'n', 'Something else'), 'n', 'She keeps every secret but never tells the truth').cases[0].from, 'noesis');
  assert.equal(recase(round, 'shelf-1', 'She calls every week.'), round);
});

test('the verdict never says the wording is right', () => {
  assert.match(caliperVerdict(dayOff(['in', 'out', 'in'], ['in', 'out', 'in'])), /agree on all 3 cases\. That doesn’t prove it/);
  assert.match(caliperVerdict(dayOff(['in', 'out', 'in'], ['out', 'out', 'in'])), /1 case still doesn’t fit/);
});

test('the line keeps the old wording and says when the new one is Noesis’s', () => {
  const round = restStay(reword(dayOff(['in', 'out', 'in'], ['in', 'out', 'in']), 'no one can ask me for anything', 'noesis'));
  assert.equal(caliperLine(round), 'By “a day off” I mean “no one can ask me for anything” (Noesis’s idea). Before, I said “a day when I do no work”.');
  assert.match(caliperContext(round), /came from Ask Noesis/);
  assert.equal(caliperLine(dayOff(['in'])), '');
  const sentence = { ...dayOff(['in', 'out', 'in'], ['in', 'out', 'in']), word: 'Rest', wording: 'Rest is what gives energy back.', first: '' };
  sentence.cases = sentence.cases.map((item) => ({ ...item, under: 'rest is what gives energy back' }));
  assert.match(caliperLine(sentence), /^My definition of “Rest”: “Rest is what/);
});

test('undoing an edit gives Noesis the credit back', () => {
  const idea = { text: 'no one can ask me for anything', from: 'noesis' as const };
  assert.equal(whose(idea, ''), 'you');
  assert.equal(whose(idea, idea.text), 'noesis');
});

test('every made-up round can be played, and reads its own words literally', () => {
  assert.equal(new Set(CALIPER_SHELF.map((round) => round.id)).size, 10);
  for (const shelf of CALIPER_SHELF) {
    let round = shelfCaliper(shelf);
    assert.equal(round.cases.length, 5);
    assert.ok(round.cases.every((item) => !item.mine && item.from === 'example'));
    round = { ...round, measuring: true, cases: round.cases.map((item) => ({ ...item, mine: 'in' as const })) };
    for (const item of round.cases) round = measure(round, item.id, shelf.cases.find((entry) => entry.text === item.text)!.reads ?? 'in');
    assert.deepEqual(shelfReadings(round), []);
    assert.ok(isMadeUpWord(kept({ ...round, left: true })), shelf.id);
  }
  const round = measure({ ...shelfCaliper(CALIPER_SHELF[0]), measuring: true }, 'shelf-3', 'in');
  assert.match(shelfReadings(round)[0], /He lied to your boss.*keeps this out/);
  assert.equal(nextCaliperShelf(['friend']).id, 'rich');
});

const concept = { id: 'c1', name: 'Rest', description: 'doing nothing', examples: ['A nap'], counterexamples: ['A shift at work'], edgeCases: ['A hard hike'], caseReasons: { 'A nap': 'Obvious' }, dateUpdated: 'x' } as unknown as Concept;

test('a Concept opens with its own definition and cases, where they were left', () => {
  const round = caliperFromConcept(concept);
  assert.equal(round.wording, 'doing nothing');
  assert.deepEqual(round.cases.map(({ text, mine }) => [text, mine]), [['A nap', 'in'], ['A shift at work', 'out'], ['A hard hike', 'edge']]);
  assert.equal(caliperStep(round), 'close');
  assert.equal(casesToFile(concept, round), 0);
});

test('saving changes the wording and files each case where the person put it', () => {
  let round = judge(caliperFromConcept(concept), 'saved-2', 'in');
  round = { ...round, cases: [...round.cases, newCase('n', 'Scrolling for two hours', 'noesis', 'out'), newCase('m', 'Never sorted')] };
  round = reword(round, 'what leaves me with more energy', 'you');
  assert.equal(casesToFile(concept, round), 2);
  const patch = caliperPatch(concept, round, true);
  assert.equal(patch.description, 'what leaves me with more energy');
  assert.deepEqual([patch.examples, patch.edgeCases, patch.counterexamples], [['A nap', 'A hard hike'], [], ['A shift at work', 'Scrolling for two hours']]);
  assert.equal(patch.caseReasons?.['A nap'], 'Obvious');
  assert.equal(patch.caseReasons?.['Scrolling for two hours'], 'A case Noesis suggested');
  assert.equal(patch.aiReviewHistory, undefined);
  assert.deepEqual(Object.keys(caliperPatch(concept, round, false)), ['description']);
  assert.equal(caliperPatch(concept, reword(round, 'what restores me', 'noesis'), false).aiReviewHistory?.length, 1);
});

test('a definition changed elsewhere is never overwritten, but a second save from the same round is allowed', () => {
  const round = reword(caliperFromConcept(concept), 'what restores me', 'you');
  assert.throws(() => caliperPatch({ ...concept, description: 'something newer' }, round, false), /changed while the round was open/);
  assert.equal(caliperPatch({ ...concept, description: 'what restores me' }, reword({ ...round, filed: 'what restores me' }, 'what gives energy back', 'you'), false).description, 'what gives energy back');
});

test('a kept word waits, a newer wording replaces it, and it comes back with its cases', () => {
  const one = kept(dayOff(['in', 'out', 'in'], ['in', 'out', 'in']));
  const two = kept(reword({ ...dayOff(['in', 'out', 'in'], ['in', 'out', 'in']), left: true }, 'A day when I do no work.', 'you'), { id: 'k2', dateCreated: '2027-01-02T00:00:00.000Z' });
  assert.deepEqual(waitingWords([two, one]).map((finding) => finding.id), ['k2']);
  assert.equal(keptWord(one), 'a day off');
  assert.equal(keptWording(one), 'a day when I do no work');
  const reply = (label: string) => ({ id: 'a', kind: 'answer', game: CALIPER_GAME, text: `${label}. x`, prompt: '', answers: 'k1' }) as unknown as RoomFinding;
  assert.equal(waitingWords([reply('I can’t tell yet'), one]).length, 1);
  assert.equal(waitingWords([reply('This one breaks it'), one]).length, 0);
  assert.equal(waitingFor([one], { type: 'concept', id: 'c1' }).length, 0);
  const again = measureAgain(one, 'A birthday spent travelling', 'z');
  assert.equal(caliperStep(again), 'sort');
  assert.deepEqual(again.cases.map((item) => item.mine), ['in', 'out', 'in', null]);
  assert.equal(again.wording, 'a day when I do no work');
});

test('the wording’s history starts with what was said first', () => {
  const first = kept(restStay(reword(dayOff(['in', 'out', 'in'], ['in', 'out', 'in']), 'no one can ask me for anything', 'you')));
  assert.deepEqual(wordingHistory([first], { word: 'A day off' }).map((entry) => entry.text), ['a day when I do no work', 'no one can ask me for anything']);
  assert.deepEqual(wordingHistory([first], { word: 'rest' }), []);
});

test('a made-up word never stands in for the person’s own', () => {
  const own = kept({ ...dayOff(['in', 'out', 'in'], ['in', 'out', 'in']), word: 'rest' });
  const example = kept({ ...dayOff(['in', 'out', 'in'], ['in', 'out', 'in']), word: 'rest', shelf: 'rest', first: 'doing nothing', firstFrom: 'example' }, { id: 'k9' });
  assert.deepEqual(waitingWords([example, own]).map((finding) => finding.id), ['k9', 'k1']);
  assert.equal(wordingHistory([example, own], { word: 'rest' }).length, 1);
  assert.match(example.text, /The example said “doing nothing”/);
});

test('Noesis keeps the credit for a wording that comes back and is changed', () => {
  const again = measureAgain(kept({ ...dayOff(['in', 'out', 'in'], ['in', 'out', 'in']), wordingFrom: 'noesis' }), '', '');
  let round = reword({ ...again, measuring: true }, 'nobody can ask', 'you');
  for (const item of round.cases) round = measure(round, item.id, item.mine);
  assert.match(caliperLine(round), /Before, it was “a day when I do no work” \(Noesis’s idea\)/);
});

test('a definition changed elsewhere is offered when the round is opened', () => {
  const round = caliperFromConcept(concept), later = { ...concept, description: 'what restores me' };
  assert.equal(newerDefinition(concept, round), null);
  assert.equal(newerDefinition(later, round), 'what restores me');
  assert.equal(takeNewer(round, 'what restores me').cases.length, 3);
  assert.equal(newerDefinition(later, keepOverNewer(round, 'what restores me')), null);
  assert.equal(caliperPatch(later, keepOverNewer(round, 'what restores me'), false).description, 'doing nothing');
  assert.equal(measureAgain(kept({ ...round, left: true }), '', '', later).wording, 'what restores me');
});

test('a definition cleared elsewhere is said, and can be given again', () => {
  const round = caliperFromConcept(concept), cleared = { ...concept, description: '' };
  assert.equal(newerDefinition(cleared, round), '');
  assert.throws(() => caliperPatch(cleared, round, false), /changed while the round was open/);
  assert.equal(caliperPatch(cleared, keepOverNewer(round, ''), false).description, 'doing nothing');
  assert.equal(newerDefinition(cleared, caliperFromConcept(cleared)), null);
});

test('the history keeps the order things were written, page included', () => {
  const settle = (round: CaliperRound) => { let now = { ...round, measuring: true }; for (const item of now.cases) now = measure(now, item.id, item.mine) as typeof now; return now; };
  const source = { type: 'concept' as const, id: 'c1' };
  const one = kept(settle(reword(caliperFromConcept(concept), 'what restores me', 'you')), { source });
  const two = kept(settle(reword(caliperFromConcept({ ...concept, description: 'time off' }), 'what gives energy back', 'you')), { id: 'k2', source });
  assert.deepEqual(wordingHistory([two, one], { word: 'Rest', source: { ...source, title: 'Rest' } }).map((entry) => [entry.text, Boolean(entry.page)]), [['doing nothing', false], ['what restores me', false], ['time off', true], ['what gives energy back', false]]);
  const stayed = settle(keepOverNewer(caliperFromConcept(concept), 'time off'));
  assert.doesNotMatch(caliperLine(stayed), /Before/);
  assert.deepEqual(wordingHistory([kept(stayed, { source })], { word: 'Rest', source: { ...source, title: 'Rest' } }).map((entry) => entry.text), ['doing nothing', 'time off', 'doing nothing']);
});

test('looking again another year keeps the new case and what was said', () => {
  const one = kept(dayOff(['in', 'out', 'in'], ['in', 'out', 'in']));
  const two = { ...one, id: 'k2', round: keepLooking(one, 'A birthday spent travelling', 'z') };
  assert.equal(readCaliper(two.round!)!.cases[3].text, 'A birthday spent travelling');
  assert.equal(caliperStep(measureAgain(two, '', '')), 'sort');
  const said = { id: 'a', kind: 'answer', game: CALIPER_GAME, text: 'It still fits. x', prompt: '', answers: 'k1' } as unknown as RoomFinding;
  assert.deepEqual(allWordAnswers([two, said, one], two).map((entry) => entry.id), ['a']);
  assert.deepEqual(waitingWords([two, said, one]).map((finding) => finding.id), ['k2']);
  assert.equal(latestKept([two, one], { word: 'a day off' })?.id, 'k2');
});

test('a Concept with a long list opens with a fair share of each side', () => {
  const round = caliperFromConcept({ ...concept, examples: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] });
  assert.equal(round.cases.length, 6);
  assert.deepEqual([...new Set(round.cases.map((item) => item.mine))].sort(), ['edge', 'in', 'out']);
  assert.equal(caliperFromConcept({ ...concept, examples: ['a', 'b', 'c'], counterexamples: [], edgeCases: [] }).cases.length, 3);
});

test('a full round fits what can be stored', () => {
  const long = (seed: string) => seed.repeat(400).slice(0, 280);
  let round: CaliperRound = { ...emptyCaliper('w'.repeat(80), long('a')), measuring: true, cases: Array.from({ length: 8 }, (_, index) => newCase(`${index}`, long(String(index)), 'noesis', 'in')) };
  round = reword(round, long('b'), 'noesis');
  for (const item of round.cases) round = measure(round, item.id, 'out');
  round = { ...round, left: true };
  assert.ok(caliperLine(round).length + 40 <= ROOM_FINDING_TEXT_LIMIT);
  assert.ok(caliperContext(round).length <= ROOM_FINDING_PROMPT_LIMIT);
  assert.ok(packCaliper(round).length <= ROOM_FINDING_ROUND_LIMIT);
  assert.equal(readCaliper(packCaliper(round))?.cases.length, 8);
  assert.equal(readCaliper('{"word":1}'), null);
});

test('Noesis waits for the person, reads only the round, and its replies are bounded', () => {
  const start = dayOff(['in']);
  assert.match(caliperAskWaits('case', start, false)!, /Sort your own cases first/);
  assert.equal(caliperAskWaits('case', start, true), null);
  assert.match(caliperAskWaits('shorter', dayOff(['in', 'out', 'in']), false)!, /Measure your cases first/);
  assert.match(caliperAskWaits('ask', emptyCaliper('rest'), true)!, /Say what you mean first/);
  for (const ask of Object.keys(CALIPER_ASKS) as (keyof typeof CALIPER_ASKS)[]) {
    const envelope = caliperEnvelope(ask, dayOff(['in', 'out', 'in'], ['out', 'out', 'in']), [], 'Why?');
    assert.ok(isContextualAiRequestCompatible(envelope));
    assert.equal(envelope.userPrompt, ask === 'ask' ? 'Why?' : undefined);
    assert.ok(envelope.itemMemory.includes('Case: An hour on my own writing (The user counts it; the wording keeps it out)'));
    assert.deepEqual(envelope.linkedMemory, []);
  }
  const line = 'KIND: EXAMPLE || TEXT: A quiet shift with no calls. || QUOTE: NONE';
  assert.equal(readCaliperReplies('case', [line, line.replace('quiet', 'busy'), line.replace('quiet', 'long')].join('\n'), []).length, 2);
  assert.equal(readCaliperReplies('shorter', `${line}\n${line}`, []).length, 1);
});
