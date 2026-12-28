import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addStep, asidePlanDraft, backTo, canNeed, cutFrom, darkSteps, downstream, dropStep, emptyBackup, emptyFuse, FUSE_GAME, FUSE_LINE_LIMIT, fillFrom, fuseAskWaits, fuseContext, fuseEnvelope, fuseFromRecord, fuseKind, fuseLedger, fuseLine, fuseMemory, fuseSource, fuseStep, guessGap, ifThen, inOrder, isDue, keptPlans,
  joinEnds, lanes, lostLinks, laterPlanDraft, ledgerSays, missedBefore, nextFuseShelf, packFuse, pickBackup, planLines, plansFor, putFuseWordsBack, putStepBack, readFuse, readFuseReplies, rerun, reviewDraft, reviewReady, rewordStep, runSays, sameWiring, setBackup, setSnag, settle, shelfFuse, signEar, STEP_LIMIT, takeFuseIdea, tidy, tryAnother, typeInBox, useTry as pickTry, waitingPlans, wire, type Backup, type FuseRound, type Net, type Review,
} from '../../src/lib/fuse-round';
import { FUSE_SHELF } from '../../src/lib/fuse-shelf';
import { ROOM_FINDING_ROUND_LIMIT, wallFindings, type RoomFinding } from '../../src/lib/room-findings';

const steps = [['key', 'Dana brings the key', []], ['open', 'Open the flat', ['key']], ['cook', 'Cook lunch', ['open']], ['meet', 'Meet the train', []], ['eat', 'Sit down to lunch', ['cook', 'meet']]] as const;
const backup = (patch: Partial<Backup> = {}): Backup => ({ ...emptyBackup(), sign: 'I haven’t heard from Dana', time: 'noon', then: 'fetch the cleaner’s key', inTime: 'yes', covers: ['key'], ...patch });
const plan = (patch: Partial<FuseRound> = {}): FuseRound => ({ ...emptyFuse('Saturday’s visit'), steps: steps.map(([id, text, needs]) => ({ id, text, from: 'you', needs: [...needs] })), weak: 'key', snag: 'Dana is running late', by: '2099-01-02', done: ['wire', 'snag', 'guess', 'backup'], backup: backup(), ...patch });
let clock = 0;
const keep = (draft: { kind: RoomFinding['kind']; text: string; prompt: string; game: string; source?: RoomFinding['source']; answers?: string; round?: string }): RoomFinding => { clock += 1; return { ...draft, id: `f${clock}`, form: 'finding', dateCreated: new Date(Date.UTC(2030, 0, 1, 0, clock)).toISOString() } as RoomFinding; };
const shelve = (round: FuseRound) => keep({ kind: fuseKind(round), text: fuseLine(round), prompt: fuseContext(round), game: FUSE_GAME, source: fuseSource(round) as RoomFinding['source'], round: packFuse(round) });
const looked = (round: FuseRound, review: Review) => { const kept = shelve(round); return [kept, keep(reviewDraft(keptPlans([kept])[0], review))]; };

test('a round goes wires, snag, guess, backup, run', () => {
  let round = emptyFuse('Visit');
  assert.equal(fuseStep(settle(round, 'wire')), 'wire', 'two steps are needed');
  round = addStep(addStep(round, { id: 'a', text: 'One', from: 'you' }), { id: 'b', text: 'Two', from: 'you' });
  assert.equal(addStep(round, { id: 'c', text: ' two. ', from: 'you' }), round, 'no doubles');
  round = settle(round, 'wire'); assert.equal(fuseStep(round), 'snag');
  assert.equal(fuseStep(settle({ ...round, weak: 'a' }, 'snag')), 'snag', 'a snag has to be named');
  round = settle({ ...round, weak: 'a', snag: 'Rain' }, 'snag'); assert.equal(fuseStep(round), 'guess');
  round = settle(round, 'guess'); assert.equal(fuseStep(round), 'backup');
  assert.equal(fuseStep(settle(round, 'backup')), 'backup', 'half a backup can’t run');
  const back = backTo(plan(), 'snag');
  assert.equal(fuseStep(back), 'snag'); assert.equal(back.backup.then, 'fetch the cleaner’s key', 'words are kept');
});

test('dark follows the wires, and only the wires', () => {
  assert.deepEqual(darkSteps(plan()), ['key', 'open', 'cook', 'eat']);
  assert.deepEqual(darkSteps(plan({ weak: 'meet' })), ['meet', 'eat']);
  assert.deepEqual(darkSteps(plan({ weak: 'eat' })), ['eat']);
  const gap = guessGap(plan({ guess: ['open', 'meet'] }));
  assert.deepEqual(gap.missed.map((step) => step.id), ['cook', 'eat']); assert.deepEqual(gap.extra.map((step) => step.id), ['meet']);
});

test('wires never go in a circle, and a step that comes off can go back as it was', () => {
  const round = plan();
  assert.equal(canNeed(round.steps, 'key', 'eat'), false); assert.equal(wire(round, 'key', 'eat'), round); assert.equal(wire(round, 'key', 'key'), round);
  assert.deepEqual(wire(round, 'open', 'key').steps[1].needs, []);
  const off = dropStep(round, 'open');
  assert.deepEqual(darkSteps(off), ['key'], 'the join is gone'); assert.ok(off.steps.every((step) => !step.needs.includes('open')));
  const again = putStepBack(off, 'open');
  assert.deepEqual([...downstream(again.steps, 'key')].sort(), ['cook', 'eat', 'open']); assert.equal(again.out!.length, 0);
  let full = emptyFuse('x'); for (let i = 0; i < 12; i += 1) full = addStep(full, { id: `${i}`, text: `Step ${i}`, from: 'you' });
  assert.equal(full.steps.length, STEP_LIMIT);
  assert.equal(rewordStep(round, 'open', 'Cook lunch'), round, 'no doubles by rewording');
  const order = inOrder([...round.steps].reverse()).map((step) => step.id);
  round.steps.forEach((step) => step.needs.forEach((need) => assert.ok(order.indexOf(need) < order.indexOf(step.id))));
});

test('two wires never share a lane on the same row', () => {
  for (const size of [3, 5, 7]) for (let seed = 0; seed < 200; seed += 1) {
    const nets: Net[] = Array.from({ length: size - 1 }, (_, from) => ({ from, to: Array.from({ length: size - from - 1 }, (_, k) => from + k + 1).filter((to) => (seed * 7 + from * 13 + to * 31) % 3 === 0) })).filter((net) => net.to.length);
    const lane = lanes(nets), span = (net: Net) => [Math.min(net.from, ...net.to), Math.max(net.from, ...net.to)];
    nets.forEach((a, i) => nets.forEach((b, j) => { if (i < j && lane[i] === lane[j]) { const [a1, a2] = span(a), [b1, b2] = span(b); assert.ok(a2 < b1 || b2 < a1); } }));
  }
});

test('the second run is held to the same rule of light', () => {
  assert.deepEqual(rerun(plan()), { state: 'on', dark: [], back: ['key', 'open', 'cook', 'eat'], blocked: [] });
  const picnic = rerun(plan({ backup: backup({ covers: ['eat'] }) }));
  assert.deepEqual(picnic.back, ['eat']); assert.deepEqual(picnic.dark, ['key', 'open', 'cook']);
  assert.equal(rerun(plan({ backup: backup({ covers: ['cook'], needs: ['open'] }) })).state, 'dead', 'a backup on a dead wire does nothing');
  assert.equal(rerun(plan({ backup: backup({ needs: ['meet'] }) })).state, 'on');
  assert.equal(rerun(plan({ backup: backup({ inTime: 'no' }) })).state, 'late');
  assert.equal(rerun(plan({ backup: backup({ covers: [] }) })).state, 'none');
  assert.match(fuseLine(plan({ backup: backup({ inTime: 'unsure' }) })), /not sure there’d be time/);
});

test('every made-up round is sound, and one of its answers works', () => {
  assert.equal(new Set(FUSE_SHELF.map((entry) => entry.id)).size, FUSE_SHELF.length);
  for (const shelf of FUSE_SHELF) {
    const ids = shelf.steps.map((step) => step.id), known = (list: readonly string[]) => list.every((id) => ids.includes(id));
    assert.ok(shelf.steps.length <= STEP_LIMIT && ids.includes(shelf.snag.step) && shelf.steps.every((step) => known(step.needs)), shelf.id);
    assert.ok(ids.some((id) => !downstream(shelf.steps.map((step) => ({ ...step, from: 'example', needs: [...step.needs] })), shelf.snag.step).has(id) && id !== shelf.snag.step), `${shelf.id} leaves something lit`);
    const states: string[] = [];
    shelf.signs.forEach((_, signPick) => shelf.fixes.forEach((fix, fixPick) => {
      assert.ok(known(fix.covers) && known(fix.needs), shelf.id);
      const round = settle(pickBackup(pickBackup({ ...shelfFuse(shelf), weak: ids[0], done: ['wire', 'snag', 'guess'] }, { signPick }), { fixPick }), 'backup');
      assert.equal(fuseStep(round), 'keep'); assert.ok(fix.covers.every((id) => darkSteps(round).includes(id)), `${shelf.id}: ${fix.text} stands in for something that was lit`);
      assert.ok(runSays(round).length > 10 && fuseLine(round).startsWith('A made-up round') && fuseLine(round).length <= FUSE_LINE_LIMIT);
      states.push(rerun(round).state);
    }));
    assert.ok(states.includes('on') && states.some((state) => state !== 'on'), shelf.id);
  }
  const played: string[] = []; for (let i = 0; i < FUSE_SHELF.length; i += 1) played.push(nextFuseShelf(played).id);
  assert.equal(new Set(played).size, FUSE_SHELF.length);
});

test('the if-then reads as one sentence however it was typed', () => {
  const say = (sign: string, time: string, then: string) => ifThen({ sign, time, then });
  assert.equal(say('I haven’t heard', 'noon', 'arrange another way in'), 'If I haven’t heard by noon, I’ll arrange another way in.');
  assert.equal(say('If I haven’t heard.', 'by noon', 'then I’ll arrange another way in.'), 'If I haven’t heard by noon, I’ll arrange another way in.');
  assert.equal(say('Dana goes quiet', '', 'Call Ana'), 'If Dana goes quiet, I’ll call Ana.');
  assert.match(ifThen({ ...backup(), signFrom: 'noesis' }), /Noesis’s idea/);
});

test('the kept line says the snag, what it stops and the backup, and always fits', () => {
  assert.equal(fuseLine(plan({ snag: 'Dana is running late.' })), 'Saturday’s visit. The snag: Dana is running late. It stops Dana brings the key, and with it: Open the flat; Cook lunch; Sit down to lunch. If I haven’t heard from Dana by noon, I’ll fetch the cleaner’s key. By my wires, the rest could then go ahead, if I spot the sign.');
  const long = '"\\'.repeat(140), big = plan({ plan: '"'.repeat(120), snag: long, steps: Array.from({ length: 7 }, (_, i) => ({ id: `long-identifier-number-${i}`, text: `${i}${'"'.repeat(139)}`, from: 'noesis' as const, needs: Array.from({ length: i }, (_, k) => `long-identifier-number-${k}`) })), weak: 'long-identifier-number-0', backup: backup({ sign: long, then: long, covers: ['long-identifier-number-1'], needs: [] }), tries: [backup({ sign: long, then: long }), backup({ sign: `x${long}`, then: long }), backup({ sign: `y${long}`, then: long })], source: { type: 'work', id: 'w', title: '"'.repeat(120) } });
  assert.ok(fuseLine(big).length <= FUSE_LINE_LIMIT); assert.ok(packFuse(big).length <= ROOM_FINDING_ROUND_LIMIT, `${packFuse(big).length}`);
  assert.equal(readFuse(packFuse(big))!.steps.length, 7);
});

test('a kept round opens again the same, and broken ones are turned away', () => {
  const round = plan(), back = readFuse(packFuse(round))!;
  assert.equal(fuseLine(back), fuseLine(round)); assert.equal(packFuse(back), packFuse(round), 'packing twice changes nothing');
  assert.equal(fuseStep(back), 'keep');
  const made = settle(pickBackup(pickBackup({ ...shelfFuse(FUSE_SHELF[0]), weak: 'key', done: ['wire', 'snag', 'guess'] }, { signPick: 1 }), { fixPick: 0 }), 'backup');
  assert.equal(fuseLine(readFuse(packFuse(made))!), fuseLine(made));
  for (const bad of ['', 'x', '{}', 'null', '[]', '{"use":"plan"}', JSON.stringify({ ...round, steps: [null] }), JSON.stringify({ ...round, backup: null }), JSON.stringify({ ...made, shelf: 'gone' })]) assert.equal(readFuse(bad), null);
});

test('tidy lets go of what the new wiring no longer has', () => {
  const round = tidy({ ...plan({ guess: ['open', 'gone', 'key'] }), steps: plan().steps.map((step) => step.id === 'open' ? { ...step, needs: [] } : step), backup: backup({ covers: ['open'], needs: ['gone', 'meet'] }) });
  assert.deepEqual(round.guess, ['open']); assert.equal(round.backup.covers, null); assert.deepEqual(round.backup.needs, ['meet']); assert.equal(round.backup.then, 'fetch the cleaner’s key');
});

test('earlier tries are kept to one side and can come back', () => {
  const one = tryAnother(plan());
  assert.equal(fuseStep(one), 'backup'); assert.equal(one.backup.sign, 'I haven’t heard from Dana'); assert.equal(one.backup.then, '');
  const two = settle({ ...one, backup: backup({ then: 'call a locksmith', inTime: 'no' }) }, 'backup'), back = pickTry(two, 0);
  assert.equal(back.backup.then, 'fetch the cleaner’s key'); assert.deepEqual(back.tries.map((entry) => entry.then), ['call a locksmith']); assert.equal(fuseStep(back), 'keep');
});

test('an idea from Noesis keeps its credit, and their own words come back', () => {
  const taken = takeFuseIdea(plan(), 'snag', 'The lock has been changed'), round = { ...taken, backup: backup() };
  assert.match(fuseLine(round), /The lock has been changed \(Noesis’s idea\)/);
  const back = putFuseWordsBack(round, 'snag');
  assert.equal(back.snag, 'Dana is running late'); assert.doesNotMatch(fuseLine({ ...back, backup: backup() }), /Noesis/);
});

test('a plan waits only when it has a day, and made-up rounds never do', () => {
  assert.equal(waitingPlans([shelve(plan({ by: '' }))]).length, 0);
  const made = settle(pickBackup(pickBackup({ ...shelfFuse(FUSE_SHELF[0]), weak: 'key', by: '2020-01-01', done: ['wire', 'snag', 'guess'] }, { signPick: 1 }), { fixPick: 0 }), 'backup');
  assert.equal(keptPlans([shelve(made)]).length, 0);
  const kept = shelve(plan({ by: '2020-01-01' })), [one] = waitingPlans([kept]);
  assert.equal(isDue(one), true); assert.equal(isDue({ due: '' }), false);
  const later = keep(laterPlanDraft(one, '2099-02-02')), [moved] = waitingPlans([kept, later]);
  assert.equal(moved.due, '2099-02-02');
  const aside = keep(asidePlanDraft(one)); assert.equal(waitingPlans([kept, later, aside]).length, 0); assert.equal(keptPlans([kept, later, aside])[0].aside, true);
  assert.equal(waitingPlans([kept, later, aside, keep(laterPlanDraft(one, '2099-02-02'))]).length, 1, 'it can be put back');
});

test('two snags on one plan share one look back, and a new run gets its own', () => {
  const first = plan(), second: FuseRound = { ...sameWiring(first, true), weak: 'meet', snag: 'The train is cancelled', backup: backup({ covers: ['meet'] }), done: ['wire', 'snag', 'guess', 'backup'] };
  const kept = [shelve(first), shelve(second)], [one, ...rest] = keptPlans(kept);
  assert.equal(rest.length, 0); assert.equal(one.snags.length, 2);
  const hit = one.snags.find((entry) => entry.round.snag.startsWith('Dana'))!.kept.id, answer = keep(reviewDraft(one, { came: 'mine', hit, saw: 'time', used: 'worked' }));
  assert.match(answer.text, /Dana is running late/);
  const [done] = keptPlans([...kept, answer]);
  assert.equal(done.review!.came, 'mine'); assert.equal(waitingPlans([...kept, answer]).length, 0);
  assert.notEqual(sameWiring(first).board, first.board); assert.equal(sameWiring(first).snag, '');
  assert.equal(keptPlans([...kept, answer, keep(reviewDraft(done, { came: 'other', snag: 'A flat tyre' }))])[0].review!.came, 'other', 'a correction wins');
  assert.equal(keptPlans([...kept, answer, shelve({ ...second, started: 'later', snag: 'Rain' })])[0].review, undefined, 'a snag kept later still needs its look back');
});

test('a look back is only ready once its questions are answered', () => {
  assert.equal(reviewReady({}), false); assert.equal(reviewReady({ came: 'none' }), true);
  assert.equal(reviewReady({ came: 'other', snag: ' ' }), false); assert.equal(reviewReady({ came: 'mine', saw: 'no' }), false); assert.equal(reviewReady({ came: 'mine', saw: 'no', used: 'no' }), true);
});

test('old plans are counted plainly', () => {
  assert.deepEqual(ledgerSays(fuseLedger([])), []);
  assert.match(ledgerSays(fuseLedger(looked(plan(), { came: 'none' })))[0], /hasn’t been tested/);
  const late = (name: string) => looked(plan({ plan: name, board: `${name}${clock}` }), { came: 'other', snag: `${name} ran over`, kind: 'longer' });
  const same = [...late('Swim'), ...late('Swim'), ...late('Swim')];
  assert.equal(fuseLedger(same).missed, 3); assert.equal(fuseLedger(same).kinds.length, 0, 'one weekly plan is not a pattern');
  const two = [...same, ...late('Move')]; assert.match(ledgerSays(fuseLedger(two)).join(' '), /Two is too few/);
  const three = [...two, ...late('Party'), ...looked(plan({ board: 'm' }), { came: 'mine', saw: 'time', used: 'worked' })];
  assert.match(ledgerSays(fuseLedger(three)).join(' '), /caught you out in 3 different plans/); assert.equal(missedBefore(three)[0].snag, 'Party ran over');
});

test('housekeeping stays off the room wall, and looking back is on it', () => {
  const kept = shelve(plan()), [one] = keptPlans([kept]), all = [kept, keep(laterPlanDraft(one, '2099-02-02')), keep(asidePlanDraft(one))];
  assert.deepEqual(wallFindings(all).map((entry) => entry.id), [kept.id]);
  assert.equal(wallFindings([...all, keep(reviewDraft(one, { came: 'none' }))]).length, 2);
});

test('a Commitment is carried in the round, and other items in the finding', () => {
  const goal = plan({ source: { type: 'goal', id: 'g1', title: 'Garden' } });
  assert.equal(fuseSource(goal), undefined); assert.equal(plansFor([shelve(goal)], 'goal:g1').length, 1); assert.equal(plansFor([shelve(goal)], '').length, 0);
  assert.deepEqual(fuseSource(fuseFromRecord({ type: 'practice', id: 'p', title: 'x' })), { type: 'practice', id: 'p' });
});

test('a page of writing arrives as lines', () => {
  assert.deepEqual(planLines('<h1>Visit</h1><ul><li>Fetch the key</li><li>1) Open &amp; air the flat</li></ul><p>Fetch the key</p><p> </p>- [ ] Cook<br>Eat'), ['Visit', 'Fetch the key', 'Open & air the flat', 'Cook', 'Eat']);
});

test('a sign that is the snag itself, or only a feeling, gets a quiet word', () => {
  assert.match(signEar(plan({ backup: backup({ sign: 'Dana is running late' }) })), /the snag itself/); assert.match(signEar(plan({ backup: backup({ sign: 'It feels wrong' }) })), /someone else/); assert.equal(signEar(plan()), '');
});

test('Noesis waits for their own answer, and is told only what they have said', () => {
  const bare = settle({ ...plan({ done: [], weak: '', snag: '', backup: emptyBackup() }) }, 'wire');
  assert.ok(fuseAskWaits('snag', bare, false)); assert.equal(fuseAskWaits('snag', bare, true), null); assert.ok(fuseAskWaits('knock', bare, true)); assert.equal(fuseAskWaits('ask', bare, false), null);
  const named = settle({ ...bare, weak: 'key', snag: 'Late' }, 'snag');
  assert.ok(fuseAskWaits('knock', named, false)); assert.ok(fuseAskWaits('warning', settle(named, 'guess'), false));
  assert.doesNotMatch(fuseMemory(named).join('\n'), /Steps that stop/); assert.match(fuseMemory(settle(named, 'guess')).join('\n'), /Steps that stop.*Open the flat/);
  const hidden = { ...shelfFuse(FUSE_SHELF[0]), weak: 'cook' };
  assert.doesNotMatch(fuseMemory(hidden).join('\n'), /running late/, 'the snag stays face down'); assert.ok(fuseAskWaits('snag', hidden, true));
  assert.equal(fuseEnvelope('ask', named, [], ' why? ').userPrompt, 'why?');
  assert.equal(readFuseReplies('snag', 'KIND: IDEA || TEXT: The lock sticks || QUOTE: NONE', [])[0].text, 'The lock sticks');
});

/* ---------- From the review ---------- */
test('a saved line put over typed words can be undone, in every box', () => {
  for (const [field, read] of [['snag', (round: FuseRound) => round.snag], ['sign', (round: FuseRound) => round.backup.sign], ['then', (round: FuseRound) => round.backup.then]] as const) {
    const typed = read(plan()), over = fillFrom(plan(), field, 'A saved line', 'record');
    assert.equal(read(over), 'A saved line'); assert.equal(read(putFuseWordsBack(over, field)), typed); assert.equal(putFuseWordsBack(over, field).swapped![field]!.length, 0);
  }
  assert.equal(fillFrom(plan(), 'snag', 'A saved line', 'record').snagFrom, 'record');
});

test('an edited idea is kept when another is taken, with its credit', () => {
  const edited = typeInBox(takeFuseIdea(plan(), 'snag', 'The cleaner has changed the lock'), 'snag', 'The cleaner has changed the lock and Bea is away');
  assert.equal(edited.snagFrom, 'noesis');
  const second = takeFuseIdea(edited, 'snag', 'The train is late'), back = putFuseWordsBack(second, 'snag');
  assert.equal(back.snag, 'The cleaner has changed the lock and Bea is away'); assert.equal(back.snagFrom, 'noesis');
  assert.equal(typeInBox(back, 'snag', 'The cleaner has changed the lock and Bea is out').snagFrom, 'noesis', 'the credit follows its own idea, not the newer one');
  assert.equal(putFuseWordsBack(back, 'snag').snag, 'Dana is running late');
});

test('whether there is time is asked again when what it rests on changes', () => {
  assert.equal(setBackup(plan(), { sign: 'It is already over' }).backup.inTime, null); assert.equal(setBackup(plan(), { time: 'midnight' }).backup.inTime, null); assert.equal(setBackup(plan(), { then: 'swim' }).backup.inTime, null);
  assert.equal(setBackup(plan({ backup: backup({ time: '9:30' }) }), { time: '930' }).backup.inTime, null);
  assert.equal(setBackup(plan(), { sign: 'I haven’t heard from Dana. ' }).backup.inTime, 'yes', 'a stray space or full stop asks nothing'); assert.equal(setBackup(plan(), { covers: ['cook'] }).backup.inTime, 'yes');
  assert.equal(setSnag(plan(), { snag: 'The lock is broken' }).backup.inTime, null);
  const moved = setSnag(tryAnother(plan()), { weak: 'meet' }); assert.equal(moved.tries[0].inTime, null); assert.equal(fuseStep(pickTry(moved, 0)), 'backup', 'an old try is not run on an old answer');
  assert.equal(fuseStep(setBackup(plan(), { time: 'midnight' })), 'backup');
});

test('a backup that can’t run is never said to help', () => {
  const run = (patch: Partial<Backup>) => { const round = plan({ backup: backup({ covers: [], ...patch }) }); return [rerun(round).state, runSays(round), fuseLine(round)] as const; };
  assert.equal(run({ needs: ['open'] })[0], 'dead'); assert.match(run({ needs: ['open'] })[1], /doesn’t come on/); assert.match(run({ needs: ['open'] })[2], /needs something that’s out too/);
  assert.equal(run({ inTime: 'no' })[0], 'late'); assert.match(run({ inTime: 'no' })[2], /wouldn’t be time/);
  assert.match(run({ inTime: 'unsure' })[2], /not sure there’d be time/);
  for (const [id, words] of [['rent', 'Send another reminder'], ['login', 'Tell everyone']]) {
    const shelf = FUSE_SHELF.find((entry) => entry.id === id)!, fixPick = shelf.fixes.findIndex((fix) => fix.text.startsWith(words)), signPick = shelf.signs.findIndex((sign) => !sign.left);
    assert.equal(rerun(pickBackup(pickBackup(shelfFuse(shelf), { signPick }), { fixPick })).state, 'late');
  }
});

test('another snag on a plan keeps the day it was moved to', () => {
  const kept = shelve(plan({ by: '2099-01-02' })), later = keep(laterPlanDraft(keptPlans([kept])[0], '2099-02-02')), [one] = keptPlans([kept, later]);
  const second: FuseRound = { ...plan(), ...sameWiring(one.round, true, one.due), weak: 'meet', snag: 'Rain', backup: backup({ covers: ['meet'] }), done: ['wire', 'snag', 'guess', 'backup'] };
  assert.equal(keptPlans([kept, later, shelve(second)])[0].due, '2099-02-02');
});

test('taking out a middle step says the link went, and can join the ends', () => {
  const cut = dropStep(plan({ guess: ['cook', 'eat'] }), 'open');
  assert.deepEqual(lostLinks(cut).map((entry) => entry.ends), [[['cook', 'key']]]); assert.equal(cutFrom(cut).length, 1, 'they were right, and the board says why it differs');
  assert.equal(cutFrom({ ...cut, guess: ['meet'] }).length, 0);
  const joined = joinEnds(cut, 'open');
  assert.deepEqual(darkSteps(joined), ['key', 'cook', 'eat']); assert.equal(lostLinks(joined).length, 0);
  assert.deepEqual(putStepBack(joined, 'open').steps.find((step) => step.id === 'cook')!.needs, ['open'], 'the stand-in wire goes when the step returns');
  const two = dropStep(dropStep(plan(), 'open'), 'cook');
  assert.deepEqual(lostLinks(two).map((entry) => entry.ends), [[['eat', 'key']]], 'through two steps taken out');
  for (const order of [['open', 'cook'], ['cook', 'open']]) assert.deepEqual(darkSteps(order.reduce(putStepBack, two)).sort(), ['cook', 'eat', 'key', 'open']);
  assert.equal(lostLinks(dropStep(plan(), 'meet')).length, 0);
});

test('every step taken out can go back', () => {
  const none = plan().steps.reduce((round, step) => dropStep(round, step.id), plan());
  assert.equal(none.out!.length, 5);
  assert.deepEqual([...none.out!].map((entry) => entry.step.id).reduce(putStepBack, none).steps.map((step) => [step.id, [...step.needs].sort()]).sort(), plan().steps.map((step) => [step.id, [...step.needs].sort()]).sort());
});

test('a sign that starts with a thing loses its capital, and a name keeps it', () => {
  const say = (sign: string, then = 'Swim home') => ifThen({ sign, time: '', then });
  assert.equal(say('Rain'), 'If rain, I’ll swim home.'); assert.equal(say('Heavy traffic on the bridge'), 'If heavy traffic on the bridge, I’ll swim home.');
  assert.equal(say('Dana goes quiet'), 'If Dana goes quiet, I’ll swim home.'); assert.equal(say('I see rain'), 'If I see rain, I’ll swim home.');
});

test('the made-up times agree with each other', () => {
  const runs = FUSE_SHELF.find((entry) => entry.id === 'runs')!, [woke, late] = runs.signs;
  assert.equal(late.left - woke.left, 10 * 60, 'half past ten at night to half past eight is ten hours');
  const party = FUSE_SHELF.find((entry) => entry.id === 'party')!; assert.doesNotMatch(party.after, /minutes of a party/);
});
