import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RoomFinding } from '../../src/lib/room-findings';
import { ROOM_FINDING_ROUND_LIMIT, wallFindings } from '../../src/lib/room-findings';
import * as S from '../../src/lib/scale-round';
import { SCALE_SHELF } from '../../src/lib/scale-shelf';

const sure = <T,>(value: T | null | undefined): T => { assert.ok(value); return value; };
const start = (patch: Partial<S.ScaleRound> = {}) => S.settleHave(S.emptyScale({ amount: '2', uses: [{ id: 'u1', text: 'Catching up on work', from: 'you', size: null }], started: '2026-01-01T10:00:00.000Z', ...patch }));
/** Two hours, an invoice that has to go out, and dinner. */
function built() {
  let round = S.addUse(start(), { text: 'Send the invoice', from: 'you' });
  round = S.addUse(round, { text: 'Dinner with a friend', from: 'you' });
  round = S.sizeUse(S.sizeUse(round, 'u2', .5), 'u3', 1.5);
  round = S.settle(round, 'others');
  round = S.settle(S.answerKeeps(S.setMust(round, 'The invoice has to go out tonight'), S.PLAN, true), 'must');
  return S.keepOption({ ...S.putOn(S.putOn(round, 'u2'), 'u3'), draftKeeps: true });
}
function billed(patch: Partial<S.ScaleRound> = {}) {
  let round = S.pickOption(S.settle(built(), 'build'), 'o2');
  round = S.addCost({ ...round, protects: 'Time with a friend', reopen: 'the client calls', by: '2030-05-01', nobody: true }, 'gives', { text: 'The rest of the backlog', from: 'you' });
  return S.settle({ ...round, ...patch }, 'bill');
}
const kept = (id: string, draft: Partial<RoomFinding>, on = '2026-01-02T10:00:00.000Z') => ({ id, kind: 'answer', game: S.SCALE_GAME, prompt: '', text: '', dateCreated: on, ...draft }) as RoomFinding;
const choice = (round = billed(), id = 'k1') => kept(id, { text: S.scaleLine(round), round: S.packScale(round) });

test('an amount is read however it is typed, and nonsense is not', () => {
  assert.deepEqual(['2', '1.5', '1,5', '1,200', '$60', ' .25 ', '2.'].map(S.amountOf), [2, 1.5, 1.5, 1200, 60, .25, 2]);
  assert.deepEqual(['', '0', '-2', 'two', '1e9', '0.001', '9999999', '1,2,3'].map(S.amountOf), Array(8).fill(null));
});
test('amounts read naturally', () => {
  const words = (value: number, unit: string) => S.amountWords(value, { unit });
  assert.deepEqual([words(.5, 'hours'), words(1, 'hours'), words(1.5, 'hours'), words(2, 'hours'), words(60, '$')], ['½ hour', '1 hour', '1½ hours', '2 hours', '$60']);
  assert.equal(S.amountWords(1, { unit: '', one: true }), 'one choice');
});
test('the brass weights always add up to exactly what you have', () => {
  for (const amount of [.25, .5, 1, 1.5, 2, 3, 6, 7, 8, 45, 60, 1200, 37.33, 999_999]) { const count = S.weightCount(amount); assert.ok(Number.isInteger(count) && count >= 1 && count <= 10, String(amount)); }
});
test('the balance compares amounts, and level means it takes exactly all of it', () => {
  const round = built();
  assert.equal(S.balanceSays(round, []).way, 'empty');
  assert.equal(S.balanceSays(round, [{ use: 'u2', size: .5 }, { use: 'u3', size: 1.5 }]).way, 'level');
  assert.equal(S.balanceSays(round, [{ use: 'u3', size: 1.5 }]).words, 'It fits, with ½ hour to spare.');
  assert.match(S.balanceSays(round, [{ use: 'u1', size: 2 }, { use: 'u2', size: .5 }]).words, /^½ hour more than you have/);
  // Three tenths of an hour is still level, whatever floating point says.
  assert.equal(S.balanceSays({ ...round, amount: '0.3' }, [{ use: 'u2', size: .1 }, { use: 'u3', size: .2 }]).way, 'level');
});
test('an own round goes through its steps in order, and back again keeps what was written', () => {
  assert.equal(S.scaleStep(S.emptyScale()), 'have');
  assert.equal(S.scaleStep(start()), 'others');
  const round = built();
  assert.equal(S.scaleStep(round), 'build');
  assert.equal(S.scaleStep(S.settle(round, 'build')), 'pick');
  assert.equal(S.scaleStep(billed()), 'keep');
  const back = S.backTo(billed(), 'others');
  assert.equal(S.scaleStep(back), 'others');
  assert.equal(back.protects, 'Time with a friend');
  assert.equal(back.options.length, 2);
});
test('an option that is too big or breaks the limit cannot be kept or chosen', () => {
  const round = built();
  const big = { ...S.putOn(S.putOn(round, 'u1'), 'u2'), draftKeeps: true };
  assert.equal(S.keepOption(big), big);
  const broken = { ...S.putOn(round, 'u3'), draftKeeps: false };
  assert.equal(S.keepOption(broken), broken);
  const unsaid = S.putOn(round, 'u3');
  assert.equal(S.keepOption(unsaid), unsaid);
  assert.equal(S.chosen(S.pickOption(S.answerKeeps(round, S.PLAN, false), S.PLAN)), undefined);
});
test('new words for the limit ask every option again', () => assert.ok(S.setMust(built(), 'Home by ten').options.every((option) => option.keeps === null)));
test('nothing taken off is lost', () => {
  const round = built(), off = S.dropUse(round, 'u3');
  assert.equal(off.uses.length, 2);
  assert.equal(S.putUseBack(off, 'u3').uses.length, 3);
  assert.equal(S.dropUse(round, 'u1'), round);
  const apart = S.dropOption(round, 'o2');
  assert.deepEqual(apart.draft, round.options[1].parts);
  const struck = S.strikeCost(billed(), 'gives', 'c1');
  assert.equal(S.putCostBack(struck, 'c1').gives[0].text, 'The rest of the backlog');
});
test('what stays on the shelf includes the part that was cut', () => {
  const round = start(), parts = [{ use: 'u1', size: .5 }];
  assert.deepEqual(S.leaves(round, { parts }).map((entry) => S.leftWords(round, entry)), ['Catching up on work (1½ hours of it)']);
});
test('choosing again clears only what was said about the other option', () => {
  const round = S.pickOption(S.backTo(billed(), 'pick'), 'o1');
  assert.equal(round.protects, 'Time with a friend');
  const switched = S.pickOption(billed(), 'o1');
  assert.deepEqual(switched.gives, []);
});

test('made-up rounds: every plan and way that fits adds up', () => {
  // How many ways fit, and how many leave no room. Worked out separately by hand and by listing them.
  const counts: Record<string, [number, number]> = { hours: [5, 3], sixty: [5, 2], saturday: [9, 2], yes: [2, 2], meeting: [11, 3], savings: [4, 2], exam: [20, 5], balcony: [13, 4], helpers: [8, 4] };
  assert.equal(SCALE_SHELF.length, 9);
  assert.equal(new Set(SCALE_SHELF.map((shelf) => shelf.id)).size, 9);
  for (const shelf of SCALE_SHELF) {
    const round = S.shelfScale(shelf);
    for (const [id, size] of shelf.plan) assert.ok(shelf.uses.find((use) => use.id === id)?.sizes.includes(size), shelf.id);
    assert.ok(S.totalOf(round.draft) <= shelf.amount, shelf.id);
    assert.deepEqual([S.waysThatFit(shelf).length, S.fullWays(shelf).length], counts[shelf.id], shelf.id);
    // Only the first round's plan already keeps to its limit. Its point is that something else does too.
    assert.equal(S.keepsTo(round, S.planOption(round)), shelf.id === 'hours', shelf.id);
    assert.ok(S.waysThatFit(shelf).some((parts) => !S.isBuilt(round, parts)), shelf.id);
  }
});
test('a made-up round never waits and never counts', () => {
  const shelf = SCALE_SHELF[0];
  const round = S.settle(S.pickOption(S.settle(S.keepOption(S.putOn(S.takeOff(S.shelfScale(shelf), 'backlog'), 'dinner')), 'build'), 'o2'), 'bill');
  assert.equal(S.scaleStep(round), 'after');
  const finding = choice(round);
  assert.match(finding.text, /^A made-up round/);
  assert.deepEqual(S.waitingScale([finding]), []);
  assert.deepEqual(S.ledger([finding]).rows, []);
});

test('the kept line says it all, credits Noesis and stays within its limit', () => {
  assert.equal(S.scaleLine(billed()), `I had 2 hours, and I chose: Send the invoice (½ hour) + Dinner with a friend (1½ hours). The limit: The invoice has to go out tonight. I’m protecting: Time with a friend. I’m giving up: The rest of the backlog. I’d reopen it if: the client calls. I’ll look back on ${S.dayWords('2030-05-01')}.`);
  const credited = S.addCost(billed(), 'pays', { text: 'The client', from: 'noesis' });
  assert.match(S.scaleLine(credited), /The client \(Noesis’s idea\)/);
  assert.ok(S.usesNoesis(credited));
  const long = '"x" '.repeat(60);
  let full = billed({ protects: long, must: long, reopen: long });
  for (let index = 0; index < 8; index += 1) { full = S.addUse(full, { text: `${index} ${long}`, from: 'you' }); full = S.addCost(S.addCost(full, 'gives', { text: `${index} ${long}`, from: 'noesis' }), 'pays', { text: `${index} ${long}`, from: 'noesis' }); }
  assert.ok(S.scaleLine(full).length <= S.SCALE_LINE_LIMIT);
  assert.ok(S.packScale(full).length <= ROOM_FINDING_ROUND_LIMIT);
  assert.ok(S.readScale(S.packScale(full)));
});
test('broken saved rounds are refused', () => {
  for (const value of ['', 'x', 'null', '[]', '{"use":"own"}', JSON.stringify({ ...billed(), options: [] }), JSON.stringify({ ...billed(), use: 'shelf', shelf: 'gone' })]) assert.equal(S.readScale(value), null);
});

test('a kept choice waits, is looked back on, and can be put right', () => {
  const one = choice();
  assert.deepEqual(S.waitingScale([one]).map((entry) => entry.id), ['k1']);
  const wrong = kept('a1', S.lookDraft(one, 'An early night', 'same'), '2026-02-01T10:00:00.000Z');
  const right = kept('a2', S.lookDraft(one, 'An early night', 'other'), '2026-02-02T10:00:00.000Z');
  assert.deepEqual(S.waitingScale([one, wrong]), []);
  assert.equal(S.lookedBack([one, wrong, right], one)?.match, 'other');
  assert.match(wrong.text, /What mattered most: An early night\. I’d protected: Time with a friend/);
  assert.match(S.ledgerSays([one, right]), /can’t show a habit/);
});
test('can’t tell yet goes on waiting, with a new day or without one', () => {
  const one = choice(), unsure = kept('a1', S.lookDraft(one, 'Rest', 'unclear'), '2026-02-01T10:00:00.000Z'), later = kept('a2', S.laterDraft(one, '2030-09-09'), '2026-02-02T10:00:00.000Z');
  assert.equal(S.waitingScale([one, unsure]).length, 1);
  assert.equal(S.lookDay([one, unsure], one), '');
  const dated = kept('a3', S.lookDraft(one, 'Rest', 'unclear', '2031-01-01'), '2026-02-03T10:00:00.000Z');
  assert.equal(S.lookDay([one, unsure, later, dated], one), '2031-01-01');
  assert.match(dated.text, /I’ll look again on/);
  assert.equal(S.waitingScale([one, dated, kept('a4', S.lookDraft(one, 'Rest', 'same', '2032-01-01'), '2026-02-04T10:00:00.000Z')]).length, 0);
  assert.equal(S.waitingScale([one, unsure, later]).length, 1);
  assert.equal(S.lookDay([one, unsure, later], one), '2030-09-09');
});
test('set aside stops waiting, and can be put back', () => {
  const one = choice(), aside = kept('a1', S.asideDraft(one), '2026-02-01T10:00:00.000Z'), back = kept('a2', S.laterDraft(one, '2030-09-09'), '2026-02-02T10:00:00.000Z');
  assert.equal(S.waitingScale([one, aside]).length, 0);
  assert.equal(S.waitingScale([one, aside, back]).length, 1);
});
test('weighing again keeps the options, drops the old answers and shows the old choice', () => {
  const one = choice(), again = sure(S.weighAgain(one, [one]));
  assert.equal(S.scaleStep(again), 'others');
  assert.equal(again.options.length, 2);
  assert.ok(again.options.every((option) => option.keeps === null));
  assert.deepEqual([again.protects, again.reopen, again.by, again.pick, again.gives.length], ['', '', '', undefined, 0]);
  assert.equal(again.was?.protects, 'Time with a friend');
  assert.equal(again.after, 'k1');
  assert.deepEqual(S.waitingScale([one, kept('a1', S.againDraft(one))]), []);
});
test('housekeeping lines stay off the wall', () => {
  const one = choice();
  const list = [one, kept('a1', S.lookDraft(one, 'x', 'same')), kept('a2', S.laterDraft(one, '2030-09-09')), kept('a3', S.asideDraft(one)), kept('a4', S.againDraft(one))];
  assert.ok(!wallFindings(list).some((entry) => ['a2', 'a3', 'a4'].includes(entry.id)));
});
test('a choice about a Commitment keeps its link inside the round', () => {
  const round = billed({ source: { type: 'commitment', id: 'g1', title: 'Read more' } });
  assert.equal(S.scaleSource(round), undefined);
  const one = choice(round);
  assert.equal(S.latestChoice([one], { type: 'commitment', id: 'g1' })?.id, 'k1');
  assert.equal(S.latestChoice([one], { type: 'commitment', id: 'g2' }), undefined);
  assert.deepEqual(S.scaleSource({ source: { type: 'work', id: 'w1', title: 'x' } }), { type: 'work', id: 'w1' });
});

test('Ask Noesis waits for the person, and is told what they wrote', () => {
  const fresh = start();
  assert.ok(S.scaleAskWaits('another', fresh, false));
  assert.equal(S.scaleAskWaits('another', fresh, true), null);
  assert.ok(S.scaleAskWaits('costs', billed({ nobody: undefined }), false));
  assert.ok(S.scaleAskWaits('displaces', built(), true));
  const envelope = S.scaleEnvelope('costs', billed(), []);
  assert.equal(envelope.targetId, 'scale-round');
  assert.ok(envelope.itemMemory.some((line) => line.includes('The invoice has to go out tonight')));
  assert.ok(envelope.itemMemory.some((line) => /^Left on the shelf by that choice: Catching up on work/.test(line)));
});

/* ---------- From the review ---------- */
const uses = (round: S.ScaleRound, option = 'o2') => sure(round.options.find((entry) => entry.id === option)).parts.map((part) => [part.use, part.size]);
test('a built option is sized again when what it uses changes size, and is asked about again', () => {
  const round = S.settleOthers(S.sizeUse(S.backTo(built(), 'others'), 'u3', 6)), option = sure(round.options.find((entry) => entry.id === 'o2'));
  assert.deepEqual(uses(round), [['u2', .5], ['u3', 6]]);
  assert.equal(option.keeps, null);
  assert.match(sure(option.why), /“Dinner with a friend” now takes 6 hours/);
  assert.equal(S.workable(round, option), false);
  assert.equal(S.workable(round, { ...option, keeps: true }), false);
});
test('weighing again a year on never calls the old size workable', () => {
  let round = S.addUse(start({ amount: '4' }), { text: 'Visit Mum', from: 'you' });
  round = S.settle({ ...S.settleOthers(S.sizeUse(round, 'u2', 2)), noMust: true }, 'must');
  round = S.pickOption(S.settle(S.keepOption(S.putOn(round, 'u2')), 'build'), 'o2');
  round = S.settle({ ...round, protects: 'Mum', nothing: true, nobody: true, reopen: 'never' }, 'bill');
  const again = S.settleOthers(S.sizeUse(sure(S.weighAgain(choice(round), [])), 'u2', 6));
  assert.deepEqual(uses(again), [['u2', 6]]);
  assert.deepEqual(S.workableOptions(again).map((option) => option.id), [S.PLAN]);
});
test('a part that was cut down stays cut, and one bigger than the whole comes down to it', () => {
  const cut = (size: number) => { let round = S.addUse(start(), { text: 'Dinner', from: 'you' }); round = S.settle({ ...S.settleOthers(S.sizeUse(round, 'u2', 1.5)), noMust: true }, 'must'); return S.settleOthers(S.sizeUse(S.keepOption(S.sizePart(S.putOn(round, 'u2'), 'u2', 1)), 'u2', size)); };
  assert.deepEqual(uses(cut(3)), [['u2', 1]]);
  assert.deepEqual(uses(cut(.5)), [['u2', .5]]);
});
test('a different size for the plan asks about the limit again', () => {
  const round = built();
  assert.equal(S.planOption(S.sizeUse(round, 'u1', 1)).keeps, null);
  assert.equal(S.planOption(S.settleHave({ ...round, amount: '5' })).keeps, null);
  assert.equal(S.planOption(S.settleHave(round)).keeps, true);
});
test('taking something off keeps the options that need it, and putting it back returns them', () => {
  const round = built(), off = S.dropUse(S.dropUse(round, 'u3'), 'u2');
  assert.equal(off.options.length, 1);
  const half = S.putUseBack(off, 'u3');
  assert.equal(half.options.length, 1);
  assert.deepEqual(uses(S.putUseBack(half, 'u2')), uses(round));
  assert.deepEqual(uses(S.addUse(S.dropUse(round, 'u3'), { text: 'dinner with a friend', from: 'you' })), uses(round));
});
test('an option waiting beside a removed thing is not spared a new limit or new words', () => {
  const back = (change: (round: S.ScaleRound) => S.ScaleRound) => sure(S.putUseBack(change(S.dropUse(built(), 'u3')), 'u3').options.find((option) => option.id === 'o2'));
  assert.equal(back((round) => round).keeps, true);
  assert.equal(back((round) => S.setMust(round, 'Home by ten')).keeps, null);
  assert.equal(back((round) => S.rewordUse(round, 'u2', 'Write to the client')).keeps, null);
  assert.deepEqual(back((round) => S.sizeUse(round, 'u2', 1)).parts.map((part) => part.size), [1, 1.5]);
});
test('new words for a thing ask every option that uses it again', () => {
  const round = S.rewordUse(built(), 'u3', 'Fly to Rome');
  assert.equal(sure(round.options.find((option) => option.id === 'o2')).keeps, null);
  assert.equal(S.planOption(round).keeps, true);
  assert.equal(S.planOption(S.setPlan(built(), 'Sleeping', 'you')).keeps, null);
});
test('credit to Noesis survives taking off, crossing off and typing it out again', () => {
  const idea = { text: 'Ask a colleague', from: 'noesis' as const }, mine = { text: 'ask a colleague', from: 'you' as const };
  let round = S.addUse(start(), idea);
  round = S.addUse(S.dropUse(round, 'u2'), mine);
  assert.equal(round.uses[1].from, 'noesis');
  assert.equal(S.addCost(round, 'gives', mine).gives[0].from, 'noesis');
  const costed = S.addCost(start(), 'pays', idea);
  assert.equal(S.addCost(S.strikeCost(costed, 'pays', costed.pays[0].id), 'pays', mine).pays[0].from, 'noesis');
  assert.match(S.choiceWords(round, { parts: [{ use: 'u2', size: 1 }] }), /Noesis’s idea/);
});
test('everything the boxes can hold is kept whole', () => {
  const long = 'word '.repeat(55) + 'END';
  assert.match(S.addUse(start(), { text: long, from: 'you' }).uses[1].text, /END$/);
  assert.match(S.addCost(start(), 'gives', { text: long, from: 'you' }).gives[0].text, /END$/);
});
test('going back, or trying “only one”, never loses a size', () => {
  const half = S.sizeUse(built(), 'u1', 1);
  assert.equal(S.settleHave(S.backTo(half, 'have')).uses[0].size, 1);
  assert.equal(S.settleHave({ ...built(), amount: '3' }).uses[0].size, 3);
  const one = S.settleHave({ ...S.dropUse(half, 'u2'), one: true });
  assert.ok(one.uses.every((use) => use.size === 1));
  const split = S.putUseBack(S.settleHave({ ...one, one: undefined }), 'u2');
  assert.deepEqual(split.uses.map((use) => use.size), [1, 1.5, .5]);
  assert.deepEqual(uses(split), [['u2', .5], ['u3', 1.5]]);
});
test('a small thing on the pan can still be shrunk, by a press or by typing', () => {
  let round = S.settle({ ...S.settleOthers(S.sizeUse(S.addUse(start({ amount: '40' }), { text: 'Dinner', from: 'you' }), 'u2', 3)), noMust: true }, 'must');
  round = S.putOn(round, 'u2');
  assert.equal(S.resize(round, 'u2', -1).draft[0].size, 2.75);
  assert.equal(S.sizePart(round, 'u2', 1.1).draft[0].size, 1.1);
  assert.equal(S.sizePart(round, 'u2', 0), round);
});
test('the bill opens one line at a time and holds the open one', () => {
  const round = S.pickOption(S.settle(built(), 'build'), 'o2');
  assert.equal(S.openLine(round), 'protects');
  const typed = { ...round, line: S.openLine(round), protects: 'T' };
  assert.equal(S.openLine(typed), 'protects');
  assert.equal(S.nextLine(typed), 'gives');
  assert.equal(S.nextLine({ ...billed(), line: 'gives' }), undefined);
  assert.equal(S.lineDone({ ...round, reopen: 'it rains', by: '2020-01-01' }, 'reopen'), false);
});
test('a choice shows on its Work only when asked, and can be taken down', () => {
  const source = { type: 'work', id: 'w1', title: 'Essay' }, plain = choice(billed({ source })), asked = choice(billed({ source, show: true }), 'k2');
  assert.equal(S.shownOnWork([plain], plain), false);
  assert.equal(S.shownOnWork([asked], asked), true);
  const on = kept('a1', S.showDraft(plain, true), '2026-02-01T10:00:00.000Z'), off = kept('a2', S.showDraft(plain, false), '2026-02-02T10:00:00.000Z');
  assert.equal(S.shownOnWork([plain, on], plain), true);
  assert.equal(S.shownOnWork([plain, on, off], plain), false);
  assert.equal(S.setAside([plain, on], plain), false);
  assert.deepEqual(wallFindings([plain, on, off]).map((entry) => entry.id), ['k1']);
});
test('an option is named by what is in it', () => {
  const round = built();
  assert.equal(S.optionName(round, round.options[1]), 'Dinner with a friend and Send the invoice');
  assert.equal(S.optionName(round, { parts: [{ use: 'u1', size: 1 }] }), 'A smaller version of your plan');
  assert.equal(S.optionName(round, { parts: [{ use: 'u1', size: 1 }, { use: 'u2', size: .5 }] }), 'Send the invoice, with less of your plan');
});
