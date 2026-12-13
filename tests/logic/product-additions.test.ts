import assert from 'node:assert/strict';
import test from 'node:test';
import { artifactRecordKey, moveArtifactNode, newArtifactNode, prepareArtifactSave, removeArtifactNode, type Artifact } from '../../src/lib/artifacts';
import { prepareCrucibleRevision, startCrucible } from '../../src/lib/crucible';
import { applyDemoChanges, applyDemoOverrides } from '../../src/lib/demo-session';
import { buildDemoWorkspace } from '../../src/lib/demo-workspace';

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
  initial.nodes[0] = moveArtifactNode(nodeA, 8, 4);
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
