import assert from 'node:assert/strict';
import test from 'node:test';
import { artifactCopy, copyName, sameArtifactContent, saveArtifact, saveDemoArtifact, saveProblem, type StoredArtifact } from '../../src/lib/artifact-saving';
import { artifactRecordKey, prepareArtifactSave, type ArtifactRecord } from '../../src/lib/artifacts';

const concept: ArtifactRecord = { type: 'concept', id: 'agency' }, position: ArtifactRecord = { type: 'position', id: 'identity' };
const opened: StoredArtifact = {
  id: 'one', title: 'Agency', recordRevision: 1, dateCreated: '2026-01-01', dateUpdated: '2026-01-01',
  nodes: [{ record: concept, position: { x: 10, y: 10 } }, { record: position, position: { x: 40, y: 10 } }],
  links: [{ id: 'link', from: artifactRecordKey(concept), to: artifactRecordKey(position), explanation: 'Why' }],
  look: { ink: 'ice', frame: 'ring' },
};
const stale = () => Object.assign(new Error('This record changed. Open the latest version and try again.'), { code: 'stale_record' });

/* The server's own rules: a save must name the revision it replaces. */
function server(first?: StoredArtifact) {
  const held = new Map(first ? [[first.id, first]] : []);
  const state = {
    held, saves: 0, loseReply: false, failReads: false,
    async save(sent: StoredArtifact) {
      state.saves += 1;
      const current = held.get(sent.id);
      if ((current?.recordRevision ?? null) !== (sent.recordRevision ?? null)) throw stale();
      const look = sent.look ?? current?.look;
      const stored = { ...prepareArtifactSave({ ...sent, look }, 'now'), recordRevision: (current?.recordRevision ?? 0) + 1 };
      held.set(sent.id, stored);
      if (state.loseReply) { state.loseReply = false; throw new TypeError('Failed to fetch'); }
      return stored;
    },
    async reopen(id: string) {
      if (state.failReads) throw new TypeError('Failed to fetch');
      return held.get(id) ?? null;
    },
  };
  return state;
}

test('content is the same whatever the server sets, and different when anything written is', () => {
  // The database may give fields back in another order, and the server trims and drops an empty look.
  const stored: StoredArtifact = { ...opened, recordRevision: 9, dateCreated: 'x', dateUpdated: 'y', look: { frame: 'ring', ink: 'ice' } };
  assert.ok(sameArtifactContent({ ...opened, title: ' Agency ' }, stored));
  assert.ok(sameArtifactContent({ ...opened, look: {} }, { ...opened, look: undefined }));
  const balanced = { ...opened, crescentMode: 'balanced' as const };
  assert.ok(sameArtifactContent(balanced, prepareArtifactSave(balanced, 'now')));
  for (const other of [
    { ...opened, id: 'two' }, { ...opened, title: 'Agency 2' }, { ...opened, nodes: opened.nodes.toReversed() }, { ...opened, links: [] }, { ...opened, look: { ink: 'ice' as const } },
    { ...opened, links: [{ ...opened.links[0], explanation: 'Why not' }] }, { ...opened, nodes: [opened.nodes[0], { ...opened.nodes[1], position: { x: 50, y: 10 } }] },
  ]) assert.ok(!sameArtifactContent(opened, other), JSON.stringify(other));
});

test('a save whose reply was lost is recognised, and what was written since is saved over it', async () => {
  for (const first of [opened, undefined]) {
    const at = server(first);
    const sent: StoredArtifact[] = [];
    const draft: StoredArtifact = first ? { ...opened, title: 'First words' } : { ...opened, title: 'First words', recordRevision: undefined, dateCreated: '' };
    at.loseReply = true;
    await assert.rejects(saveArtifact({ draft, sent, ...at }), TypeError);
    const result = await saveArtifact({ draft: { ...draft, title: 'More words' }, sent, ...at });
    assert.ok('saved' in result);
    assert.equal(result.saved.title, 'More words');
    assert.equal(result.saved.recordRevision, first ? 3 : 2);
    assert.equal(sent.length, 0);
    // The next one is an ordinary save.
    const before = at.saves;
    assert.ok('saved' in await saveArtifact({ draft: { ...result.saved, title: 'Again' }, sent, ...at }));
    assert.equal(at.saves, before + 1);
  }
});

test('the same words sent twice are not written twice', async () => {
  const at = server(opened);
  const sent: StoredArtifact[] = [];
  const draft = { ...opened, title: 'Once' };
  at.loseReply = true;
  await assert.rejects(saveArtifact({ draft, sent, ...at }));
  const result = await saveArtifact({ draft, sent, ...at });
  assert.ok('saved' in result);
  assert.equal(result.saved.recordRevision, 2);
  assert.equal(at.held.get('one')?.recordRevision, 2);
});

test('a version from somewhere else is given back and never written over', async () => {
  const at = server({ ...opened, title: 'Theirs', recordRevision: 2 });
  const result = await saveArtifact({ draft: { ...opened, title: 'Mine' }, sent: [], ...at });
  assert.ok('latest' in result);
  assert.equal(result.latest?.title, 'Theirs');
  assert.equal(at.held.get('one')?.title, 'Theirs');
  assert.equal(at.saves, 1);
});

test('a change made elsewhere after a lost reply is still a conflict', async () => {
  const at = server(opened);
  const sent: StoredArtifact[] = [];
  at.loseReply = true;
  await assert.rejects(saveArtifact({ draft: { ...opened, title: 'Mine' }, sent, ...at }));
  at.held.set('one', { ...opened, title: 'Theirs', recordRevision: 3 });
  const result = await saveArtifact({ draft: { ...opened, title: 'Mine, and more' }, sent, ...at });
  assert.ok('latest' in result && result.latest?.title === 'Theirs');
  assert.equal(at.held.get('one')?.title, 'Theirs');
});

test('an Artifact deleted elsewhere gives back nothing, and is not made again by itself', async () => {
  const at = server();
  assert.deepEqual(await saveArtifact({ draft: opened, sent: [], ...at }), { latest: null });
  assert.equal(at.held.size, 0);
});

test('when the latest version cannot be read the person is told, and can try again', async () => {
  const at = server({ ...opened, title: 'Theirs', recordRevision: 2 });
  const sent: StoredArtifact[] = [];
  at.failReads = true;
  await assert.rejects(saveArtifact({ draft: opened, sent, ...at }), /could not be checked.*still here/i);
  at.failReads = false;
  assert.ok('latest' in await saveArtifact({ draft: opened, sent, ...at }));
});

test('other refusals are passed on as they are', async () => {
  const refusal = Object.assign(new Error('This record is unavailable.'), { code: 'record_unavailable' });
  await assert.rejects(saveArtifact({ draft: opened, sent: [], save: async () => { throw refusal; }, reopen: async () => assert.fail('nothing to reopen') }), refusal);
  assert.equal(saveProblem(refusal), 'This record is unavailable.');
  assert.match(saveProblem(new TypeError('Failed to fetch')), /still here/);
});

test('a copy is new, keeps its records, connections and look, and has a name of its own', async () => {
  const copy = artifactCopy({ ...opened, title: 'Agency' }, 'two', ['Agency']);
  assert.deepEqual(copy, { id: 'two', title: 'Agency (copy)', nodes: opened.nodes, links: opened.links, look: opened.look, dateCreated: '', dateUpdated: '' });
  const at = server(opened);
  const result = await saveArtifact({ draft: copy, sent: [], ...at });
  assert.ok('saved' in result && result.saved.recordRevision === 1);
  assert.deepEqual(at.held.get('one'), opened);

  assert.equal(copyName('Mine', ['Theirs']), 'Mine');
  assert.equal(copyName('Agency', ['agency ', 'Agency (copy)']), 'Agency (copy 2)');
  assert.equal(copyName('Agency (copy)', ['Agency (copy)']), 'Agency (copy 2)');
  const long = 'a'.repeat(120);
  assert.equal(copyName(long, [long]), `${'a'.repeat(113)} (copy)`);
  const pictures = `${'a'.repeat(112)}${'😀'.repeat(4)}`;
  const cut = copyName(pictures, [pictures]);
  assert.ok(cut.length <= 120 && cut.isWellFormed(), cut);
});

test('a draft that cannot be saved is never sent, and does not stop later saves', async () => {
  const cases: [StoredArtifact, RegExp][] = [
    [{ ...opened, title: ' ' }, /Enter an Artifact name/],
    [{ ...opened, title: 'Mine', links: [{ ...opened.links[0], explanation: '' }] }, /explanation/],
  ];
  for (const [broken, says] of cases) {
    const at = server({ ...opened, title: 'Theirs', recordRevision: 2 });
    const sent: StoredArtifact[] = [];
    assert.ok('latest' in await saveArtifact({ draft: { ...opened, title: 'Mine' }, sent, ...at }));
    const before = at.saves;
    await assert.rejects(saveArtifact({ draft: artifactCopy(broken, 'two', []), sent, ...at }), says);
    assert.equal(at.saves, before);
    // Once it is put right, the person is asked again and the copy can be saved.
    assert.ok('latest' in await saveArtifact({ draft: { ...opened, title: 'Mine, fixed' }, sent, ...at }));
    const copied = await saveArtifact({ draft: artifactCopy({ ...opened, title: 'Mine, fixed' }, 'two', []), sent, ...at });
    assert.ok('saved' in copied && copied.saved.title === 'Mine, fixed');
    assert.equal(at.held.get('one')?.title, 'Theirs');
  }
});

test('the demo refuses a save over a newer or deleted Artifact, as the server does', () => {
  const { recordRevision: _none, ...seeded } = opened;
  const first = saveDemoArtifact(seeded, { ...seeded, title: 'Mine' }, 'now');
  assert.equal(first.recordRevision, 2);
  assert.equal(saveDemoArtifact(first, first, 'later').recordRevision, 3);
  const refused = (stored: StoredArtifact | undefined, draft: StoredArtifact) => assert.throws(() => saveDemoArtifact(stored, draft, 'now'), { code: 'stale_record' });
  refused(first, seeded);
  refused(undefined, seeded);
  refused(first, { ...seeded, dateCreated: '' });
  assert.equal(saveDemoArtifact(undefined, { ...seeded, dateCreated: '' }, 'now').recordRevision, 1);
});
