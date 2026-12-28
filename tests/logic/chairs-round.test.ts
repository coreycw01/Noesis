import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../src/lib/chairs-round';
import { CHAIRS_SHELF } from '../../src/lib/chairs-shelf';
import { KEPT_AGAIN, wallFindings, ROOM_FINDING_ROUND_LIMIT, ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_TEXT_LIMIT, type RoomFinding } from '../../src/lib/room-findings';
import type { PieceRecord } from '../../src/lib/record-pieces';

const you = (text: string, id = 'h1', exact = true): C.Heard => ({ id, text, from: 'you', exact });
const guessed = () => C.settle({ ...C.settle({ ...C.emptyChairs('Sam', 'Chores'), side: 'I do half.' }, 'side'), guess: 'Wants fewer chores.' }, 'guess');
const heard = () => C.settle(C.hear(guessed(), you('I’m tired of noticing. I want to stop assigning them.')), 'hear');
const finished = () => C.settle({ ...C.settle({ ...C.settle({ ...heard(), missed: ['h1:0'] }, 'compare'), back: 'Sam wants to stop being the one who notices.' }, 'say'), ask: 'What would that look like?' }, 'ask');
const kept = (round: C.ChairsRound, extra: Partial<RoomFinding> = {}): RoomFinding =>
  ({ id: 'k1', form: 'finding', kind: C.chairsKind(round), text: C.chairsLine(round), prompt: C.chairsContext(round), game: C.CHAIRS_GAME, round: C.packChairs(round), dateCreated: '2026-01-01T00:00:00Z', ...extra }) as RoomFinding;

test('the round moves one step at a time, and typing alone never moves it', () => {
  assert.equal(C.chairsStep(C.emptyChairs('Sam', '')), 'who');
  assert.equal(C.chairsStep({ ...C.emptyChairs('Sam', 'Chores'), side: 'I do half' }), 'side');
  assert.equal(C.chairsStep(guessed()), 'hear');
  assert.equal(C.chairsStep(heard()), 'compare');
  assert.equal(C.chairsStep(finished()), 'keep');
});
test('with no words of theirs the round goes straight to a question, or leaves the chair empty', () => {
  const none = C.settle(guessed(), 'hear');
  assert.equal(C.chairsStep(none), 'ask');
  assert.equal(C.chairsStep(C.settle(none, 'ask')), 'ask');
  assert.match(C.chairsLine(C.settle({ ...none, quiet: true }, 'ask')), /still a guess.*leaving the chair empty/);
});
test('the guess stays locked once they have been heard, even if their words are taken out', () => {
  assert.equal(C.guessLocked(guessed()), false);
  const out = C.unhear(heard(), 'h1');
  assert.equal(C.guessLocked(out), true);
  assert.equal(C.chairsStep(out), 'hear');
});
test('new words reopen what was missed and the retelling, and keep the text', () => {
  const more = C.hear(finished(), you('And the shopping.', 'h2'));
  assert.equal(C.chairsStep(more), 'compare');
  assert.equal(more.back, finished().back);
});
test('their words get quotation marks only when they are word for word', () => {
  assert.match(C.saidLine('Sam', you('No.')), /Sam said: “No\.”/);
  assert.doesNotMatch(C.saidLine('Sam', you('No.', 'a', false)), /[“”]/);
  assert.match(C.saidLine('Sam', you('No.', 'a', false)), /^As I remember it/);
});
test('a retelling only claims agreement when they gave it', () => {
  assert.match(C.chairsLine(finished()), /not checked with Sam/);
  assert.match(C.chairsLine({ ...finished(), nod: 'yes' }), /and Sam agreed/);
  assert.match(C.chairsLine({ ...finished(), nod: 'no' }), /not it yet/);
});
test('every made-up reply splits into parts that add up to the reply', () => {
  for (const shelf of CHAIRS_SHELF) for (const text of [...shelf.asks.map((ask) => ask.reply), ...(shelf.said ?? [])]) {
    const parts = C.partsOf(you(text));
    assert.equal(parts.map((part) => part.text).join(' '), text);
    assert.equal(new Set(parts.map((part) => part.key)).size, parts.length);
  }
});
test('only highlights count as someone else’s words, and they arrive face down', () => {
  const media = [{ id: 's', title: 'Letters', creator: 'Seneca', annotations: [{ id: 'a', type: 'highlight', text: 'Time is ours.' }, { id: 'b', type: 'thought', text: 'I waste it.' }] }] as never;
  const quotes = C.savedQuotes(media);
  assert.deepEqual(quotes.map((quote) => quote.id), ['a']);
  const record = (id: string, text: string) => ({ key: `annotation:s:${id}`, type: 'annotation', id, parent: 's', title: text, linked: [], pieces: [{ id: 'p', role: 'passage', text }] }) as unknown as PieceRecord;
  const round = C.chairsFromRecord(record('a', 'Time is ours.'), quotes);
  assert.equal(round.sealed?.text, 'Time is ours.');
  assert.doesNotMatch(JSON.stringify({ ...round, sealed: null }), /Time is ours/);
  assert.doesNotMatch(C.chairsMemory(round).join(), /Time is ours/);
  const mine = C.chairsFromRecord(record('b', 'I waste it.'), quotes);
  assert.equal(mine.sealed, undefined); assert.equal(mine.side, 'I waste it.');
});
test('questions are read for the room they leave', () => {
  const shape = (text: string) => C.askShape(text, 'She hates my music');
  assert.equal(shape('What are your evenings like?'), 'open');
  assert.equal(shape('Is it because you hate my music?'), 'guess');
  assert.equal(shape('Shall I book it?'), 'closed');
  assert.equal(shape('Can’t you just wear earplugs?'), 'push');
  assert.equal(shape('Did I get that right?'), 'check');
  assert.equal(shape('I want it louder'), 'statement');
});
test('a kept round fits its limits at its longest, and reads back whole', () => {
  const long = (n: number) => 'word “quoted" '.repeat(80).slice(0, n);
  const big: C.ChairsRound = { ...finished(), who: long(60), matter: long(160), side: long(280), guess: long(280), guessFrom: 'noesis', back: long(280), ask: long(280), askFrom: 'noesis',
    heard: [1, 2, 3].map((n) => ({ ...you(`${n} ${long(590)}`, crypto.randomUUID()), label: long(100), href: '/annotations?source=abc&id=def' })), missed: [], ideas: { guess: { text: long(280), from: 'noesis' }, ask: { text: long(280), from: 'noesis' } } };
  big.missed = C.allParts(big).map((part) => part.key);
  assert.ok(C.chairsLine(big).length > 0);
  assert.ok(C.chairsLine(big).length <= C.CHAIRS_LINE_LIMIT, String(C.chairsLine(big).length));
  assert.ok(C.CHAIRS_LINE_LIMIT + C.askByLine('30 September 2026').length + 1 <= ROOM_FINDING_TEXT_LIMIT);
  assert.ok(C.chairsContext({ ...big, shelf: 'music' }).length <= ROOM_FINDING_PROMPT_LIMIT);
  assert.ok(C.packChairs(big).length <= ROOM_FINDING_ROUND_LIMIT, String(C.packChairs(big).length));
  assert.deepEqual(C.readChairs(C.packChairs(finished()))?.missed, ['h0:0']);
  assert.equal(C.readChairs('{"who":1}'), null);
});
test('a kept question waits until it is heard back or left', () => {
  const question = kept(finished());
  const answer = (text: string): RoomFinding => ({ ...question, id: 'a1', kind: 'answer', text, answers: 'k1', round: undefined, dateCreated: '2026-02-01T00:00:00Z' });
  assert.equal(C.waitingChairs([question]).length, 1);
  assert.equal(C.waitingChairs([question, answer('Not yet. I’ll ask by 1 March 2026.')]).length, 1);
  assert.equal(C.chairsDueNow([question, answer('Not yet. I’ll ask by 1 March 2026.')], question), '1 March 2026');
  assert.equal(C.waitingChairs([question, answer(`${C.HEARD_BACK}. Yes`)]).length, 0);
  assert.equal(C.waitingChairs([question, answer(C.LEFT_IT)]).length, 0);
});
test('hearing back puts the new words in the chair beside the old guess', () => {
  const round = C.hearBack(kept(finished()), you('A list we both check.', 'n'))!;
  assert.equal(C.chairsStep(round), 'compare');
  assert.equal(round.heard.at(-1)?.asked, 'What would that look like?');
  assert.equal(round.guess, 'Wants fewer chores.'); assert.equal(round.ask, '');
});
test('earlier misses are for the same person, before this round, and never mix with made-up ones', () => {
  const now = C.emptyChairs('sam', 'Dinner');
  assert.deepEqual(C.pastMisses([kept(finished())], now)[0].missed, ['I’m tired of noticing']);
  assert.equal(C.pastMisses([kept(finished())], { ...now, shelf: 'chores' }).length, 0);
  assert.equal(C.pastMisses([kept(finished(), { dateCreated: '2999-01-01' })], now).length, 0);
});
test('Noesis waits for the person, and is told which words are a guess', () => {
  assert.ok(C.chairsAskWaits('strongest', C.emptyChairs('Sam', 'Chores'), true));
  assert.ok(C.chairsAskWaits('question', { ...guessed(), guess: '' }, false));
  assert.equal(C.chairsAskWaits('strongest', { ...guessed(), guess: '' }, true), null);
  assert.ok(C.chairsAskWaits('compare', guessed(), true));
  assert.ok(C.chairsAskWaits('compare', heard(), true));
  assert.match(C.chairsMemory(guessed()).join('\n'), /a guess, not their words.*\n.*has not heard/);
});
test('being heard is not the same as giving a reason', () => {
  const round = { ...finished(), missed: [], unsaid: true };
  assert.match(C.chairsLine(round), /Sam didn’t say why, so my guess is still a guess/);
  assert.doesNotMatch(C.chairsLine(round), /My guess had it/);
  assert.equal(C.hear(round, you('More.', 'h9')).unsaid, undefined);
});
test('a question about a book goes back to the text', () => {
  const book = { ...finished(), heard: [{ ...you('x y z'), from: 'record' as const }] };
  assert.equal(C.onPage(book), true); assert.equal(C.canCheck(book), false); assert.equal(C.onPage(finished()), false);
  assert.equal(C.chairsDue(kept(book, { text: `x ${C.askByLine('1 May 2027', true)}` })), '1 May 2027');
});
test('the reviewer’s cases', () => {
  // Better words replace the old ones in place, and never leave the chair empty.
  const fixed = C.rehear(finished(), 'h1', 'I’m tired of asking.', true);
  assert.equal(fixed.heard.length, 1); assert.equal(C.chairsStep(fixed), 'compare'); assert.equal(C.rehear(finished(), 'h1', '  ', true).heard[0].text, finished().heard[0].text);
  // Hearing back names the question it answers, which goes on waiting until the round is kept.
  assert.equal(C.hearBack(kept(finished()), you('Yes.', 'n'))?.answers, 'k1');
  // A date with a full stop in it can be read back.
  assert.equal(C.chairsDue(kept(finished(), { text: `x ${C.askByLine('3. Januar 2027')}` })), '3. Januar 2027');
  for (const blame of ['Why are you so lazy about this?', 'What is wrong with you?', 'Why do you always do this?', 'When will you grow up?']) assert.equal(C.askShape(blame, ''), 'push', blame);
  assert.equal(C.askShape('Why did you leave?', ''), 'why'); assert.equal(C.askShape('Would you mind telling me what matters?', ''), 'open');
  // A made-up person never joins the list of people to ask, and says so.
  const pretend = { ...finished(), shelf: 'chores' };
  assert.equal(C.chairsKind(pretend), 'answer'); assert.match(C.chairsLine(pretend), /^A made-up round with Sam/);
});
test('a face-down passage stays hidden wherever it was copied', () => {
  const long = 'Meaning borrowed from prestige collapses under difficulty, again and again. '.repeat(12).trim();
  const quote = { key: 'annotation:s:a', text: long, source: 'Essays', who: 'Ada', sourceId: 's', id: 'a', about: 'Meaning' };
  const piece = (id: string, text: string) => ({ id, role: 'passage', text });
  const record = { key: 'annotation:s:a', type: 'annotation', id: 'a', parent: 's', title: long, linked: [], pieces: [piece('1', long)] } as unknown as PieceRecord;
  const source = { key: 'source:s', type: 'source', id: 's', title: 'Essays', linked: [], pieces: [piece('2', long), piece('3', 'My note')] } as unknown as PieceRecord;
  const round = C.chairsFromRecord(record, [quote]);
  assert.deepEqual(C.withoutSealed([record, source], round).map((entry) => entry.pieces.map((one) => one.text)), [['My note']]);
  assert.equal(C.coverPassages([record], [quote])[0].title, 'Ada, Essays: on meaning');
});
test('the second review’s cases', () => {
  // The words given as the answer are the ones logged, even when more are added after.
  const back = C.hearBack(kept(finished()), you('Half each.', 'n'))!;
  assert.equal(back.reply, 'n');
  assert.equal(C.hear(back, you('Also the sink.', 'm')).reply, 'n');
  // Everything taken out can go back, whatever happened since, and leaves the list once it has.
  const two = C.hear(finished(), you('Ask me first.', 'z'));
  const out = C.hear(C.unhear(two, 'z'), you('Something new.', 'y'));
  assert.deepEqual(out.out?.map((entry) => entry.text), ['Ask me first.']);
  assert.deepEqual(C.hear(out, out.out![0]).out, []);
  // A tick stays with its words, not its place.
  const ticked = C.toggleMissed(C.hear(C.emptyChairs('Ana', 'x'), you('I work at four. I like you.', 'a')), 'a:0');
  assert.deepEqual(C.missedParts(C.rehear(ticked, 'a', 'I like you. I work at four.', false)).map((part) => part.text), ['I work at four.']);
  assert.deepEqual(C.missedParts(C.rehear(ticked, 'a', 'I like you. I start early.', false)), []);
  assert.deepEqual(C.missedParts(C.rehear(ticked, 'a', 'I work at five. I like you.', false)).map((part) => part.text), ['I work at five.']);
  for (const good of ['What would it look like if you never had to ask?', 'What do you always look forward to?', 'What went wrong with your day?', 'How can you tell when it’s too much?']) assert.equal(C.askShape(good, ''), 'open', good);
  for (const bad of ['How can you be so cold?', 'What is it with you people?', 'Why do you never help?', 'What is wrong with you?']) assert.equal(C.askShape(bad, ''), 'push', bad);
});
test('a cut title does not give a face-down passage away', () => {
  const long = 'Meaning borrowed from prestige collapses under difficulty, and what is left over is only the part that was yours. '.repeat(3).trim();
  const quote = { key: 'annotation:s:a', text: long, source: 'Essays', who: 'Ada', sourceId: 's', id: 'a' };
  const record = { key: 'annotation:s:a', type: 'annotation', id: 'a', parent: 's', title: `${long.slice(0, 88)}…`, linked: [], pieces: [{ id: '1', role: 'passage', text: long }, { id: '2', role: 'claim', text: 'My own note' }] } as unknown as PieceRecord;
  assert.deepEqual(C.withoutSealed([record], C.chairsFromRecord(record, [quote])), []);
});
test('housekeeping stays off the room’s wall, and a round kept again shows once', () => {
  const answer = (id: string, text: string, answers = 'k1') => ({ ...kept(finished()), id, text, answers, round: undefined });
  const old = kept(finished()), now = { ...old, id: 'k2' };
  assert.deepEqual(wallFindings([now, answer('a', `${KEPT_AGAIN}.`), old]).map((entry) => entry.id), ['k2']);
  assert.deepEqual(wallFindings([answer('b', 'Not yet. I’ll ask by May 2.'), answer('c', 'Left unasked.'), answer('d', 'Heard back. Sam said: “Yes.”'), old]).map((entry) => entry.id), ['d', 'k1']);
});
test('the last review’s cases', () => {
  // A fourth thing said sets the first aside, where it can be put back.
  const three = C.hear(C.hear({ ...finished(), heard: [you('One thing.', 'a')], missed: [] }, you('Two things.', 'b')), you('Three things.', 'c'));
  const back = C.hearBack({ ...kept(finished()), round: C.packChairs(three) }, you('Four things.', 'n'))!;
  assert.deepEqual(back.heard.map((entry) => entry.text), ['Two things.', 'Three things.', 'Four things.']);
  assert.deepEqual(back.out?.map((entry) => entry.text), ['One thing.']);
  const again = C.hearBack({ ...kept(finished()), round: C.packChairs(three) }, you('One thing.', 'n'))!;
  assert.equal(again.heard.length, 3); assert.equal(again.heard.find((entry) => entry.id === again.reply)?.text, 'One thing.');
  for (const good of ['What did you find most dramatic?', 'What makes you feel unreasonable for asking?']) assert.equal(C.askShape(good, ''), 'open', good);
  for (const bad of ['When have you ever helped?', 'What were you thinking?', 'Why do you have to be so dramatic?', 'Are you always this selfish?']) assert.equal(C.askShape(bad, ''), 'push', bad);
  const line = (id: string, day: string) => ({ ...kept(finished()), id, text: `Heard back. Sam said: “${id}”`, answers: 'k1', dateCreated: day });
  assert.deepEqual(wallFindings([line('new', '2026-05-02'), line('old', '2026-05-01')]).map((entry) => entry.id), ['new']);
});
