import assert from 'node:assert/strict';
import test from 'node:test';
import { artifactLookChange, artifactRecordKey, balanceCrescentNodes, demoArtifactData, newArtifactNode, prepareArtifactSave, removeArtifactNode, type Artifact, type ArtifactLook } from '../../src/lib/artifacts';
import { CLEARED_LOOK, changeArtifactLook, openArtifactDraft } from '../../src/lib/artifact-editing';
import { prepareCrucibleRevision, startCrucible } from '../../src/lib/crucible';
import { applyDemoChanges, applyDemoOverrides } from '../../src/lib/demo-session';
import { buildDemoWorkspace } from '../../src/lib/demo-workspace';
import { artifactInput } from '../../src/lib/product-records';
import { artifactListItem, saveProductArtifact } from '../../src/lib/server/product-workspace';

const uid = 'product-additions-test';
const now = '2026-12-10T18:00:00.000Z';

test('saved Artifacts retain their layout, references and explanations across reopen', () => {
  const base = buildDemoWorkspace(uid);
  const originals = structuredClone({ concepts: base.concepts, maps: base.atlasMaps, links: base.links });
  const [first, second, third] = base.concepts;
  const initial: Artifact = { id: 'constellation', title: ' Agency ', nodes: [], links: [], dateCreated: '', dateUpdated: '' };
  for (const concept of [first, second, third]) initial.nodes.push(newArtifactNode({ id: concept.id, type: 'concept' }, initial.nodes));
  const [nodeA, nodeB] = initial.nodes;
  const from = artifactRecordKey(nodeA.record);
  const to = artifactRecordKey(nodeB.record);
  initial.nodes[0] = { ...nodeA, position: { x: 18, y: 14 } };
  initial.links.push({ id: 'connection', from, to, explanation: ' A relationship specific to this composition. ' });
  const composition = prepareArtifactSave(initial, now);
  const relatedComposition = prepareArtifactSave({ ...initial, id: 'second', nodes: [nodeA], links: [] }, now);
  const overrides = applyDemoChanges(base, {}, uid, [composition, relatedComposition].map((item) => ({
    path: `users/${uid}/artifacts/${item.id}`, operation: 'create', data: item,
  })));
  const reopened = applyDemoOverrides(base, JSON.parse(JSON.stringify(overrides)));

  // The demo workspace seeds Artifacts of its own, so this asserts that the
  // two saved here come back untouched, not that they are the only ones.
  const saved = reopened.artifacts.filter((item) => item.id === 'constellation' || item.id === 'second');
  assert.deepEqual(saved, [composition, relatedComposition]);
  assert.equal(saved[0].title, 'Agency');
  assert.deepEqual(saved[0].nodes[0].position, { x: 18, y: 14 });
  assert.equal(saved[0].links[0].explanation, 'A relationship specific to this composition.');
  assert.deepEqual({ concepts: reopened.concepts, maps: reopened.atlasMaps, links: reopened.links }, originals);
  assert.deepEqual(removeArtifactNode(saved[0], from).links, []);
  assert.throws(() => prepareArtifactSave({ ...composition, nodes: composition.nodes.slice(1) }, now), /two different records/);
});

test('Crucible saves private reasoning and guards an explicit revision against a stale Position', () => {
  const base = buildDemoWorkspace(uid);
  const position = base.vault[0];
  const session = { ...startCrucible('first-session', position), challenge: 'Consider how a story changes behavior.', revision: 'Action and narrative both shape identity.' };
  const overrides = applyDemoChanges(base, {}, uid, [{ path: `users/${uid}/crucibleSessions/${session.id}`, operation: 'create', data: session }]);
  const reopened = applyDemoOverrides(base, JSON.parse(JSON.stringify(overrides)));
  assert.deepEqual(reopened.crucibleSessions, [session]);
  assert.deepEqual(reopened.vault, base.vault);
  assert.deepEqual(reopened.profile, base.profile);
  assert.throws(() => prepareCrucibleRevision(session, undefined, uid, now), /Position changed/);
  assert.throws(() => prepareCrucibleRevision(session, { ...position, statement: 'A later claim' }, uid, now), /Position changed/);
  const { patch, version } = prepareCrucibleRevision(session, position, uid, now);
  assert.equal(patch.statement, session.revision);
  assert.equal(patch.versionHistory.length, (position.versionHistory?.length ?? 0) + 1);
  assert.equal(version.id, 'crucible-first-session');
  assert.throws(() => prepareCrucibleRevision(session, { ...position, ...patch }, uid, now), /Position changed/);
});

const lookNodes = ['one', 'two'].map((id) => ({ record: { type: 'concept' as const, id }, position: { x: 50, y: 50 } }));
const [keyOne, keyTwo] = lookNodes.map(({ record }) => artifactRecordKey(record));
const goneKey = artifactRecordKey({ type: 'concept', id: 'gone' });
const chosen: ArtifactLook = { figure: 'ship', mainStar: keyTwo, frame: 'ring' };
const request = { id: 'looked', expectedRevision: null, title: 'Looked', nodes: lookNodes, links: [] };
const looked = (look?: ArtifactLook): Artifact => ({
  id: 'looked', title: 'Looked', nodes: lookNodes, links: [], dateCreated: '', dateUpdated: '', ...(look ? { look } : {}),
});

/* One stored document, enough for a save that adds no new record. */
function storeWith(stored: Record<string, unknown>) {
  let saved = stored;
  const ref = { id: 'looked', collection: () => ({ doc: () => ref }) };
  const db = {
    collection: () => ({ doc: () => ref }),
    runTransaction: (run: (transaction: unknown) => unknown) => run({
      get: async () => ({ data: () => saved }),
      set: (_ref: unknown, data: Record<string, unknown>) => { saved = data; },
    }),
  };
  return db as unknown as Parameters<typeof saveProductArtifact>[0];
}

/* The demo's own save and reopen, as the Artifacts page does them without a server. */
function demoResave(before: Artifact, after: Artifact) {
  const base = buildDemoWorkspace(uid);
  const path = `users/${uid}/artifacts/${before.id}`;
  const created = applyDemoChanges(base, {}, uid, [{ path, operation: 'create', data: prepareArtifactSave(before, now) }]);
  const saved = prepareArtifactSave(after, now);
  const updated = applyDemoChanges(base, created, uid, [{ path, operation: 'update', data: demoArtifactData(after, saved) }]);
  return applyDemoOverrides(base, JSON.parse(JSON.stringify(updated))).artifacts.find(({ id }) => id === before.id)!;
}

test('a chosen figure, main star and frame survive save and reopen', async () => {
  const parsed = artifactInput.parse({ ...request, look: chosen });
  assert.deepEqual(parsed.look, chosen);
  for (const look of [{ figure: 'tree' }, { frame: 'gilded' }, { mainStar: 'x'.repeat(1501) }]) {
    assert.equal(artifactInput.safeParse({ ...request, look }).success, false, JSON.stringify(look));
  }
  assert.deepEqual(demoResave(looked(), looked(chosen)).look, chosen);

  const db = storeWith({ recordRevision: 1, nodes: lookNodes, look: chosen });
  const kept = await saveProductArtifact(db, uid, artifactInput.parse({ ...request, expectedRevision: 1 }));
  assert.deepEqual(kept.look, chosen, 'a request with no look keeps the stored one');
  const narrowed = await saveProductArtifact(db, uid, artifactInput.parse({ ...request, expectedRevision: 2, look: { frame: 'double' } }));
  assert.deepEqual(narrowed.look, { frame: 'double' }, 'a field left out is removed');
  const cleared = await saveProductArtifact(db, uid, artifactInput.parse({ ...request, expectedRevision: 3, look: {} }));
  assert.equal('look' in cleared, false);
});

test('a main star for a record not in the Artifact is dropped on save', async () => {
  assert.deepEqual(prepareArtifactSave(looked({ frame: 'plain', mainStar: goneKey }), now).look, { frame: 'plain' });
  assert.equal('look' in prepareArtifactSave(looked({ mainStar: goneKey }), now), false);
  const db = storeWith({ recordRevision: 1, nodes: lookNodes });
  const saved = await saveProductArtifact(db, uid, artifactInput.parse({ ...request, expectedRevision: 1, look: { mainStar: goneKey } }));
  assert.equal('look' in saved, false);
  assert.equal(demoResave(looked(chosen), looked({ mainStar: goneKey })).look, undefined);
  assert.equal(demoResave(looked(chosen), looked({})).look, undefined, 'an empty look clears in the demo too');
});

test('removing a record clears it as main star', () => {
  assert.deepEqual(removeArtifactNode(looked(chosen), keyTwo).look, { figure: 'ship', frame: 'ring' });
  assert.deepEqual(removeArtifactNode(looked(chosen), keyOne).look, chosen);
  assert.equal(removeArtifactNode(looked(), keyOne).look, undefined);
  const before = looked({ mainStar: keyTwo });
  assert.equal(demoResave(before, removeArtifactNode(before, keyTwo)).look, undefined);
});

test('an old Artifact with crescentMode, base, rings and core still validates and keeps those fields', () => {
  const look: ArtifactLook = { base: 'shield', rings: 3, core: 'concept', ink: 'moss', line: 'organic' };
  const parsed = artifactInput.parse({ ...request, crescentMode: 'balanced', look });
  assert.deepEqual(parsed.look, look);
  const saved = prepareArtifactSave({ ...looked(look), crescentMode: 'balanced' }, now);
  assert.equal(saved.crescentMode, 'balanced');
  assert.deepEqual(saved.look, look);
});

test('clearing every choice stores no look', () => {
  const full: ArtifactLook = { ...chosen, ink: 'moss', line: 'organic' };
  assert.equal(artifactLookChange(full, CLEARED_LOOK), undefined);
  const one = (['figure', 'ink', 'mainStar', 'line', 'frame'] as const)
    .reduce<ArtifactLook | undefined>((look, choice) => artifactLookChange(look, { [choice]: undefined }), full);
  assert.equal(one, undefined, 'one at a time comes to the same');
  assert.equal(artifactLookChange(undefined, { ink: undefined }), undefined);
});

test('changing the figure keeps ink, line and frame', () => {
  const look: ArtifactLook = { figure: 'owl', ink: 'wine', line: 'organic', frame: 'double' };
  assert.deepEqual(artifactLookChange(look, { figure: 'key' }), { ...look, figure: 'key' });
  assert.deepEqual(artifactLookChange(look, { figure: undefined }), { ink: 'wine', line: 'organic', frame: 'double' });
  assert.equal(look.figure, 'owl', 'the look it was given is not changed');
});

test('changing the look keeps old stored fields', () => {
  const old: ArtifactLook = { base: 'shield', rings: 0, core: 'concept' };
  assert.deepEqual(artifactLookChange({ ...old, ink: 'moss' }, { ink: 'ice', figure: 'ship' }), { ...old, ink: 'ice', figure: 'ship' });
  assert.deepEqual(artifactLookChange({ ...old, ink: 'moss', figure: 'ship' }, CLEARED_LOOK), old);
});

test('a look cleared in the editor stays cleared after save and reopen', async () => {
  const before = looked({ ...chosen, ink: 'moss' });
  const cleared = changeArtifactLook(before, CLEARED_LOOK);
  assert.deepEqual(cleared.look, {}, 'an empty look is sent, because leaving it out keeps the stored one');
  assert.equal('look' in demoResave(before, cleared) && demoResave(before, cleared).look !== undefined, false);
  const db = storeWith({ recordRevision: 1, nodes: lookNodes, look: before.look });
  const sent = artifactInput.parse({ ...request, expectedRevision: 1, look: cleared.look });
  assert.equal('look' in await saveProductArtifact(db, uid, sent), false);
});

test('a figure or frame from a later version is dropped on open, so the Artifact can be saved', async () => {
  const later = looked({ figure: 'griffin', frame: 'gilded', ink: 'moss' } as unknown as ArtifactLook);
  assert.equal(artifactInput.safeParse({ ...request, look: later.look }).success, false);
  const draft = openArtifactDraft(later);
  assert.deepEqual(draft.look, { ink: 'moss' });
  assert.equal(artifactInput.safeParse({ ...request, look: draft.look }).success, true);

  const only = openArtifactDraft(looked({ figure: 'griffin' } as unknown as ArtifactLook));
  const db = storeWith({ recordRevision: 1, nodes: lookNodes, look: { figure: 'griffin' } });
  assert.equal('look' in await saveProductArtifact(db, uid, artifactInput.parse({ ...request, expectedRevision: 1, look: only.look })), false);

  const known = looked({ ...chosen, base: 'shield' });
  assert.equal(openArtifactDraft(known), known, 'nothing to drop, nothing changed');
});

test('saving an old crescent spaces its records again, and leaves placed ones alone', () => {
  const nodes = [lookNodes[0], { ...lookNodes[1], position: { x: 30, y: 47 } }];
  const artifact = { ...looked(), nodes };
  assert.deepEqual(prepareArtifactSave({ ...artifact, crescentMode: 'balanced' }, now).nodes, balanceCrescentNodes(artifact.id, nodes));
  assert.deepEqual(prepareArtifactSave({ ...artifact, crescentMode: 'freeform' }, now).nodes, nodes);
  assert.deepEqual(prepareArtifactSave(artifact, now).nodes, nodes);
});

test('the Artifact list includes look', () => {
  const data = { id: 'looked', recordRevision: 2, dateCreated: now, dateUpdated: now, title: 'Looked', nodes: lookNodes, links: [], praxisIds: ['p'] };
  const { praxisIds: _private, ...listed } = data;
  assert.deepEqual(artifactListItem('looked', data), listed);
  assert.deepEqual(artifactListItem('looked', { ...data, crescentMode: 'freeform', look: chosen }), { ...listed, crescentMode: 'freeform', look: chosen });
});
