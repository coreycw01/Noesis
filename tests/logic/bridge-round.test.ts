import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accountOf, backTo, bridgeAnswers, bridgeAskWaits, bridgeEnvelope, bridgeFromRecord, bridgeKind, bridgeLine, bridgeMark, bridgeMemory, bridgeStep, callOf, callReady, changes, comparisonIn, conceptLink, crossAgain, emptyBridge, familiarOffer, comparedWith, inquiryPatch, layPlank, layShelf, liftPlank, lookDraft, madeUp, makeCall, newProblem,
  nextBridgeShelf, noteCase, packBridge, pastBridges, pickCall, plankAt, pushFor, putFamiliarBack, putPlankBack, readBridge, readBridgeReplies, recallCase, rethink, returnCase, rewordPlank, sendCase, settle, shelfBridge, splitAnalogy, standing, takeFamiliar, takeMine, tested, typeFamiliar, typeMine, waitingCase, practiceBridge, putMineBack, beforeOf, withMark, workPassages, type BridgeRound, type Call,
} from '../../src/lib/bridge-round';
import { BRIDGE_SHELF, FAMILIAR } from '../../src/lib/bridge-shelf';
import { wallFindings, type RoomFinding } from '../../src/lib/room-findings';
import type { Question } from '../../src/lib/types';

const laid = (): BridgeRound => {
  let round = settle({ ...emptyBridge('My notes are a mess.'), familiar: 'a junk drawer' }, 'bring');
  round = layPlank(round, { id: 'a', text: 'What I use most should be easiest to find.', from: 'you' });
  return settle(layPlank(round, { id: 'b', text: 'Each thing has one place.', from: 'you' }), 'lay');
};
const judge = (round: BridgeRound, id: string, text: string, call: Call, note = '') => makeCall(noteCase(pickCall(sendCase(round, id, { id: `${id}${text}`, text, from: 'you' }), id, call), id, note), id);
const full = () => settle({ ...settle(judge(judge(laid(), 'a', 'A note I open daily', 'if', 'If I use it every week'), 'b', 'A note about my boss and about conflict', 'breaks', 'One note can belong in two places'), 'test'), design: 'Link notes wherever they’re useful' }, 'try');
let clock = 0;
const keep = (draft: { kind: RoomFinding['kind']; text: string; prompt: string; game: string; source?: RoomFinding['source']; answers?: string; round?: string }, id = `f${++clock}`): RoomFinding => ({ ...draft, id, form: 'finding', dateCreated: new Date(Date.UTC(2026, 0, 1, 0, clock)).toISOString() });
const kept = (round: BridgeRound, id?: string) => keep({ kind: bridgeKind, text: bridgeLine(round), prompt: 'x', game: 'The bridge', round: packBridge(round) }, id);

test('a bridge goes two sides, planks, cases, something to try, keep', () => {
  let round = emptyBridge('My notes are a mess.');
  assert.equal(bridgeStep(round), 'bring');
  assert.equal(bridgeStep(settle(round, 'bring')), 'bring', 'one bank is not a bridge');
  round = settle({ ...round, familiar: 'a junk drawer' }, 'bring'); assert.equal(bridgeStep(round), 'lay');
  round = laid(); assert.equal(bridgeStep(round), 'test');
  assert.equal(bridgeStep(settle(round, 'test')), 'test', 'an untested bridge cannot be called tested');
  assert.equal(bridgeStep(settle(judge(round, 'a', 'x', 'holds'), 'test')), 'try');
  assert.equal(bridgeStep(full()), 'keep');
  assert.equal(bridgeStep(backTo(full(), 'lay')), 'lay');
});

test('a plank cannot be reworded or taken up once a case has been seen', () => {
  const round = laid(), sent = sendCase(round, 'a', { id: 'c', text: 'A case', from: 'you' });
  assert.equal(rewordPlank(round, 'a', 'Something else').planks[0].text, 'Something else');
  assert.equal(rewordPlank(sent, 'a', 'Something else'), sent); assert.equal(liftPlank(sent, 'a'), sent);
  const up = liftPlank(round, 'a'); assert.equal(up.planks.length, 1); assert.equal(putPlankBack(up, 'a').planks.length, 2);
  assert.equal(layPlank(round, { id: 'z', text: ' each thing HAS one place. ', from: 'you' }), round, 'never the same plank twice');
});

test('a case needs a call, and a condition has to be said', () => {
  let round = sendCase(laid(), 'a', { id: 'c', text: 'A case', from: 'you' });
  assert.equal(callReady(round, plankAt(round)!), false); assert.equal(makeCall(round, 'a'), round);
  round = pickCall(round, 'a', 'if'); assert.equal(callReady(round, plankAt(round)!), false);
  assert.equal(sendCase(round, 'a', { id: 'd', text: 'Another', from: 'you' }), round, 'one case at a time');
  round = makeCall(noteCase(round, 'a', 'I use it weekly'), 'a'); assert.equal(callOf(round.planks[0]), 'if');
  const again = rethink(round, 'a'); assert.equal(waitingCase(again.planks[0])?.note, 'I use it weekly', 'changing a call keeps the words');
  const back = returnCase(sendCase(laid(), 'a', { id: 'c', text: 'A case', from: 'you' }), 'a');
  assert.equal(back.planks[0].cases.length, 0); assert.equal(recallCase(back).planks[0].cases[0].text, 'A case');
});

test('the plank under test does not move on by itself, and one broken plank leaves the rest', () => {
  const round = judge(laid(), 'a', 'x', 'breaks');
  assert.equal(plankAt(round)?.id, 'a'); assert.equal(callOf(round.planks[1]), undefined); assert.equal(tested(round).length, 1);
  assert.match(accountOf(round), /Not tested: Each thing has one place/);
});

test('the kept line says how it was tested, and never that it was proved', () => {
  const line = bridgeLine(full());
  assert.match(line, /“My notes are a mess” is like a junk drawer/); assert.match(line, /with a condition: What I use most should be easiest to find, if I use it every week/);
  assert.match(line, /Stops here: Each thing has one place \(One note can belong in two places\)/); assert.match(line, /I’ll try: Link notes/);
  assert.match(bridgeLine(judge(laid(), 'a', 'x', 'holds')), /Carries across so far:/); assert.doesNotMatch(line, /prove|true|correct/i);
  assert.match(bridgeLine({ ...full(), familiarFrom: 'noesis', planks: full().planks.map((plank) => ({ ...plank, from: 'noesis' as const })) }), /junk drawer \(Noesis’s idea\).*find \(Noesis’s idea\)/);
});

test('the longest round, full of quotation marks, still fits and reads back', () => {
  const long = '"\\'.repeat(140);
  let round: BridgeRound = settle({ ...emptyBridge(long), mine: long, familiar: long.slice(0, 160), works: long, design: long, source: { type: 'inquiry', id: 'q', title: long } }, 'bring');
  for (let plank = 0; plank < 6; plank += 1) { round = layPlank(round, { id: `${plank}`, text: `${plank}${long}`.slice(0, 280), from: 'you', there: long.slice(0, 80), here: long.slice(0, 80) }); for (let turn = 0; turn < 3; turn += 1) round = judge(round, `${plank}`, `${turn}${long}`.slice(0, 280), 'if', long); }
  assert.equal(round.planks.length, 6); assert.ok(packBridge(round).length <= 6000, `${packBridge(round).length}`);
  assert.equal(readBridge(packBridge(round))?.planks[5].cases.length, 3); assert.ok(bridgeLine(round).length <= 900);
});

test('a broken or strange packed round is refused', () => {
  for (const value of [null, '', 'x', '{}', 'null', '{"use":"own"}', JSON.stringify({ ...full(), planks: [null] }), JSON.stringify({ ...shelfBridge(BRIDGE_SHELF[0]), shelf: 'gone' }), JSON.stringify({ ...full(), planks: [{ ...full().planks[0], cases: [{ id: 'a', text: 'b', note: '', call: 'maybe' }] }] })]) assert.equal(readBridge(value), null);
});

test('it finds a comparison already being made, and leaves ordinary “like” alone', () => {
  assert.equal(comparisonIn('My saved notes feel like a junk drawer. I can never find the one I need.'), 'a junk drawer');
  assert.equal(comparisonIn('Writing is like riding a bike, really'), 'riding a bike');
  for (const words of ['I like the quiet', 'I’d like a rest', 'People like a good story', 'Things like that', '']) assert.equal(comparisonIn(words), '');
});

test('an idea takes the bank without losing the words that were there', () => {
  const own = typeFamiliar(emptyBridge('x'), 'a junk drawer'), now = takeFamiliar(own, { familiar: 'a triage desk', works: 'The sickest go first.', familiarFrom: 'noesis' });
  assert.equal(now.familiarFrom, 'noesis'); assert.equal(putFamiliarBack(now).familiar, 'a junk drawer'); assert.notEqual(putFamiliarBack(now).familiarFrom, 'noesis');
  assert.equal(typeFamiliar(now, 'a triage desk at night').familiarFrom, 'noesis', 'a light edit keeps the credit');
  assert.deepEqual(splitAnalogy('A triage desk: the sickest go first.'), { familiar: 'A triage desk', works: 'the sickest go first.' });
  assert.deepEqual(splitAnalogy('A triage desk.'), { familiar: 'A triage desk', works: '' });
});

test('made-up rounds stay out of history, and no save place takes one', () => {
  const shelf = makeCall(pickCall(layShelf(shelfBridge(BRIDGE_SHELF[0]), [1, 0]), 's0', 'holds'), 's0');
  assert.equal(plankAt(shelf)?.id, 's0', 'the plank just judged stays in view');
  assert.equal(shelf.planks.length, 2); assert.equal(shelf.planks[0].slot, 0); assert.equal(bridgeStep(settle(shelf, 'test')), 'keep');
  assert.match(bridgeLine(shelf), /^A made-up round/); assert.equal(pastBridges([kept(shelf), kept(full(), 'mine')]).length, 1);
  assert.ok(nextBridgeShelf(BRIDGE_SHELF.slice(0, 3).map((entry) => entry.id)).id === BRIDGE_SHELF[3].id); assert.ok(nextBridgeShelf(BRIDGE_SHELF.map((entry) => entry.id)));
});

test('coming back keeps the old bridge, and tests its planks afresh', () => {
  const was = kept(full(), 'first'), look = keep(lookDraft(was, 'part', 'I linked ten notes', 'I forget what my notes mean'));
  assert.equal(bridgeAnswers([was, look], was).length, 1); assert.match(look.text, /helps with part of it.*linked ten notes.*forget what my notes mean/);
  assert.equal(wallFindings([was, look]).length, 2, 'the first one stays on the wall');
  const next = crossAgain(was, 'I forget what my notes mean', true)!;
  assert.equal(bridgeStep(next), 'lay'); assert.equal(next.mine, 'I forget what my notes mean'); assert.ok(next.planks.every((plank) => !plank.cases.length)); assert.deepEqual(next.planks.map((plank) => plank.before), ['if', 'breaks']); assert.equal(next.after, 'first');
  assert.deepEqual(changes(next), [], 'nothing has changed until it is tested again');
  assert.deepEqual(changes(judge(settle(next, 'lay'), next.planks[0].id, 'x', 'breaks')).map(({ was: before, now }) => [before, now]), [['if', 'breaks']]);
  const other = crossAgain(was, 'New', false)!; assert.equal(other.familiar, ''); assert.equal(other.planks.length, 0);
});

test('page saves add beside what is there, once', () => {
  const round = full(), question = { id: 'q', text: 'Q', candidateAnswers: [{ id: 'old', statement: 'Mine' }], investigationNotes: [{ id: 'n', title: 't', text: 'x', origin: 'user', date: '' }] } as unknown as Question;
  const patch = inquiryPatch(question, round, ['explanation', 'idea'], 'the line', 'now');
  assert.equal(patch.candidateAnswers?.length, 2); assert.equal(patch.candidateAnswers?.[0].statement, 'Mine'); assert.equal(patch.candidateAnswers?.[1].confidence, undefined, 'no confidence is made up');
  assert.match(patch.candidateAnswers?.[1].statement ?? '', /easiest to find, if I use it every week\./); assert.match(patch.candidateAnswers?.[1].objection ?? '', /stops at: Each thing has one place/); assert.doesNotMatch(patch.candidateAnswers?.[1].statement ?? '', /one place/);
  assert.equal(patch.investigationNotes?.length, 2);
  const twice = inquiryPatch({ ...question, ...patch } as Question, round, ['explanation', 'idea'], 'the line', 'now'); assert.equal(twice.candidateAnswers?.length, 2); assert.equal(twice.investigationNotes?.length, 2);
  assert.deepEqual(inquiryPatch(question, round, [], '', ''), {});
  const broken = judge(laid(), 'a', 'x', 'breaks'); assert.equal(standing(broken).length, 0); assert.deepEqual(inquiryPatch(question, broken, ['explanation'], '', ''), {});
  const mark = bridgeMark(round, 'A passage', 'the line', 'now'), other = { ...mark, id: 'other' }; assert.equal(withMark(withMark([other], mark), mark).length, 2);
  const link = conceptLink(round, { id: 'a', name: 'Identity' }, { id: 'b', name: 'Habit' }); assert.match(link.note ?? '', /Identity compared with Habit.*Stops here/); assert.equal(link.acceptedByUser, true);
});

test('a Work gives up its paragraphs as pieces, without its markup', () => {
  assert.deepEqual(workPassages({ body: '<p>One idea &amp; another here.</p><style>p{color:red}</style><p>Short</p><p>One idea &amp; another here.</p><h2>A <b>bold</b> new heading</h2>' } as never), ['One idea & another here.', 'A bold new heading']);
  assert.ok(workPassages({ body: `<p>${'A sentence of some words. '.repeat(40)}</p>` } as never).every((text) => text.length <= 280));
  assert.equal(bridgeFromRecord({ type: 'work', id: 'w', title: 'T' }, 'words', 'words').passage, 'words');
});

test('Noesis waits for the person, and is told what is made up and what is not judged', () => {
  const start = emptyBridge('Stuck');
  assert.ok(bridgeAskWaits('analogy', start, false)); assert.equal(bridgeAskWaits('analogy', start, true), null); assert.equal(bridgeAskWaits('analogy', { ...start, familiar: 'x' }, false), null);
  assert.ok(bridgeAskWaits('breaks', settle({ ...start, familiar: 'x' }, 'bring'), true)); assert.equal(bridgeAskWaits('breaks', laid(), false), null);
  assert.ok(bridgeAskWaits('breaks', sendCase(laid(), 'a', { id: 'c', text: 'A case', from: 'you' }), true)); assert.ok(bridgeAskWaits('carry', settle({ ...start, familiar: 'x' }, 'bring'), false));
  assert.match(bridgeMemory(sendCase(laid(), 'a', { id: 'c', text: 'A case', from: 'you' })).join('\n'), /has not judged it yet/); assert.match(bridgeMemory(shelfBridge(BRIDGE_SHELF[0])).join('\n'), /made-up/);
  assert.equal(bridgeEnvelope('breaks', laid(), [], 'secret').userPrompt, undefined); assert.equal(bridgeEnvelope('ask', laid(), [], ' why ').userPrompt, 'why');
  assert.equal(readBridgeReplies('analogy', Array.from({ length: 5 }, (_, i) => `KIND: IDEA || TEXT: thing ${i} || QUOTE: NONE`).join('\n'), []).length, 3);
});

test('the sums on the shelf are right, and the shelf is complete', () => {
  assert.ok(BRIDGE_SHELF.length >= 8 && BRIDGE_SHELF.length <= 10); assert.equal(new Set(BRIDGE_SHELF.map((entry) => entry.id)).size, BRIDGE_SHELF.length);
  assert.ok(BRIDGE_SHELF.every((entry) => entry.planks.length === 3 && entry.planks.some((plank) => /breaks/.test(plank.say))));
  assert.equal(Math.round(1000 * 1.05 ** 40), 7040); assert.equal(Math.round(2000 * 1.05 ** 20), 5307); assert.equal(Math.round(1000 * 1.05 ** 14 * .05), 99); assert.equal(Math.round((1 - 1.03 / 1.06) * 100), 3);
  assert.equal(36.84 / 4, 9.21); assert.equal(2 ** 10, 1024); assert.ok(1836 / 1837 > .999); assert.equal((13.6 / 4).toFixed(1), '3.4');
  assert.ok(FAMILIAR.every((entry) => entry.pushes.length === 2)); assert.equal(new Set([0, 1, 2, 3].flatMap((turn) => familiarOffer(turn).map((entry) => entry.id))).size, 12); assert.ok(pushFor(laid(), 99));
});

test('every case counts: a condition found once is not lost, and not being able to tell never counts as holding', () => {
  const twice = judge(judge(laid(), 'a', 'x', 'if', 'I use it every week'), 'a', 'harder', 'holds');
  assert.equal(callOf(twice.planks[0]), 'if'); assert.match(bridgeLine(twice), /easiest to find, if I use it every week/); assert.match(inquiryPatch({ id: 'q', text: 'Q' } as Question, twice, ['explanation'], '', '').candidateAnswers![0].statement, /if I use it every week/);
  assert.equal(callOf(judge(judge(laid(), 'a', 'x', 'breaks'), 'a', 'y', 'holds').planks[0]), 'breaks');
  const both = judge(judge(laid(), 'a', 'x', 'if', 'If it’s dry'), 'a', 'y', 'if', 'nobody minds'); assert.match(bridgeLine(both), /if it’s dry and if nobody minds/i);
  const lost = judge(laid(), 'a', 'x', 'unsure', 'A week of trying');
  assert.equal(standing(lost).length, 0); assert.equal(bridgeStep(settle(lost, 'test')), 'try', 'it does not block the way on');
  assert.match(bridgeLine(lost), /Can’t tell yet: What I use most should be easiest to find \(A week of trying\)/); assert.doesNotMatch(bridgeLine(lost), /Carries/);
  assert.deepEqual(inquiryPatch({ id: 'q', text: 'Q' } as Question, lost, ['explanation'], '', ''), {});
  assert.equal(callOf(judge(judge(laid(), 'a', 'x', 'holds'), 'a', 'y', 'unsure').planks[0]), 'holds'); assert.match(bridgeLine(judge(judge(laid(), 'a', 'x', 'holds'), 'a', 'y', 'unsure')), /one case I can’t tell/);
  assert.equal(readBridge(packBridge(lost))?.planks[0].cases[0].call, 'unsure');
  assert.equal(bridgeStep({ ...settle(laid(), 'test'), skipped: true }), 'try', 'nobody is stuck for want of a case'); assert.match(bridgeLine(laid()), /Not tested/);
});

test('a condition is never turned into a reason', () => {
  let round = noteCase(pickCall(sendCase(laid(), 'a', { id: 'c', text: 'A case', from: 'you' }), 'a', 'if'), 'a', 'I use it weekly');
  round = pickCall(round, 'a', 'breaks'); assert.equal(waitingCase(round.planks[0])?.note, '');
  round = pickCall(noteCase(round, 'a', 'It has two homes'), 'a', 'if'); assert.equal(waitingCase(round.planks[0])?.note, 'I use it weekly'); assert.equal(waitingCase(pickCall(round, 'a', 'breaks').planks[0])?.note, 'It has two homes');
});

test('last time is only shown for the same words between the same two sides', () => {
  const was = kept(judge(laid(), 'a', 'x', 'holds'), 'k'), next = crossAgain(was, '', true)!, [a, b] = next.planks;
  assert.equal(beforeOf(next, a), 'holds'); assert.equal(beforeOf(next, b), undefined); assert.equal(newProblem(next), false); assert.equal(newProblem(crossAgain(was, 'Something new', true)!), true);
  assert.equal(beforeOf(next, rewordPlank(next, a.id, 'Bananas are yellow').planks[0]), undefined);
  assert.equal(beforeOf({ ...next, familiar: 'a submarine crew' }, a), undefined); assert.equal(beforeOf({ ...next, mine: 'Another thing' }, a), undefined);
  // Tested once, left alone the next time: the older answer isn't last time's.
  const second = kept(next, 'k2'); assert.equal(beforeOf(crossAgain(second, '', true)!, crossAgain(second, '', true)!.planks[0]), undefined);
  assert.equal(JSON.parse(packBridge(rewordPlank(next, a.id, 'Bananas are yellow'))).planks[0].before, undefined);
});

test('two Concepts are only linked when they are the two compared', () => {
  const identity = { id: 'i', name: 'Identity', description: 'What stays the same.' }, start = bridgeFromRecord({ type: 'concept', id: 'i', title: 'Identity' }, 'Identity: What stays the same.');
  const compared = takeFamiliar(start, { familiar: 'Habit', works: '', familiarFrom: 'record', concept: 'h' });
  assert.equal(comparedWith(compared, identity), 'h'); assert.equal(comparedWith(typeFamiliar(compared, 'a junk drawer'), identity), undefined); assert.equal(comparedWith(start, identity), undefined);
  assert.equal(comparedWith(typeMine(compared, 'My notes are a mess'), identity), undefined); assert.equal(comparedWith(typeMine(compared, 'Why identity feels fixed'), identity), 'h');
});

test('Noesis keeps its credit on an Inquiry, and nothing made up is offered as support', () => {
  let round: BridgeRound = { ...laid(), familiarFrom: 'noesis' }; round = { ...round, planks: round.planks.map((plank) => plank.id === 'a' ? { ...plank, from: 'noesis' as const } : plank) };
  const send = (now: BridgeRound, id: string, from: 'noesis' | 'you', text: string) => makeCall(pickCall(sendCase(now, id, { id: text, text, from }), id, 'holds'), id);
  const made = inquiryPatch({ id: 'q', text: 'Q' } as Question, send(round, 'a', 'noesis', 'An invented librarian'), ['explanation'], '', '').candidateAnswers![0];
  assert.match(made.statement, /find \(Noesis’s idea\)/); assert.match(made.support ?? '', /junk drawer \(Noesis’s idea\)/); assert.doesNotMatch(made.support ?? '', /librarian|It held for/); assert.match(made.support ?? '', /isn’t evidence/);
  const real = inquiryPatch({ id: 'q', text: 'Q' } as Question, send(send(round, 'a', 'noesis', 'An invented librarian'), 'a', 'you', 'My tax folder'), ['explanation'], '', '').candidateAnswers![0];
  assert.match(real.support ?? '', /It held for: My tax folder\./); assert.doesNotMatch(real.support ?? '', /librarian/);
  assert.match(bridgeLine(send(round, 'a', 'noesis', 'An invented librarian')), /tried only on a case from Noesis/);
  const memory = bridgeMemory(send(send(laid(), 'a', 'noesis', 'An invented librarian'), 'b', 'you', 'My tax folder')).join('\n'); assert.match(memory, /\(made up by Noesis, not something that happened\): An invented librarian/); assert.match(memory, /\(the user’s own\): My tax folder/);
});

test('nothing they typed on either bank is lost when something else is put there', () => {
  const offer = (round: BridgeRound, name: string) => takeFamiliar(round, { familiar: name, works: `How ${name} works`, familiarFrom: 'example', thing: name });
  const typed = offer({ ...emptyBridge('x'), works: 'MY OWN WORDS' }, 'a relay'); assert.equal(putFamiliarBack(typed).works, 'MY OWN WORDS');
  const rewritten = typeFamiliar({ ...typed, works: 'MY SECOND WORDS' }, 'cooking for ten'); assert.equal(rewritten.works, 'MY SECOND WORDS'); assert.equal(typeFamiliar(typed, 'cooking for ten').works, '', 'an idea takes its own words with it');
  let round = offer({ ...typed, works: 'THIRD' }, 'a garden'); const back: string[] = [];
  for (let turn = 0; turn < 3; turn += 1) { round = putFamiliarBack(round); back.push(round.works); } assert.deepEqual(back.slice(0, 2), ['THIRD', 'MY OWN WORDS']); assert.equal(back[2], 'THIRD', 'and round again');
  const mine = takeMine(emptyBridge('What I typed'), { mine: 'A saved line', mineFrom: 'record' }); assert.equal(putMineBack(mine).mine, 'What I typed'); assert.equal(putMineBack(takeMine(typeMine(mine, 'Second go'), { mine: 'Another', mineFrom: 'record' })).mine, 'Second go');
});

test('a made-up problem stays made up, until they make it their own', () => {
  const round = settle({ ...judge(settle(layPlank(settle({ ...practiceBridge(), familiar: 'cooking' }, 'bring'), { id: 'a', text: 'x', from: 'you' }), 'lay'), 'a', 'y', 'breaks'), design: '' }, 'test');
  assert.ok(madeUp(round)); assert.match(bridgeLine(round), /^A made-up problem: /); assert.equal(pastBridges([kept(round)]).length, 0); assert.match(bridgeMemory(round).join('\n'), /made-up practice/);
  assert.equal(madeUp(typeMine(practiceBridge(), 'My choir never starts on time')), false);
});
