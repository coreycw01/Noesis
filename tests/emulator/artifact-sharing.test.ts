import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { artifactShareId } from '../../src/lib/artifact-sharing';
import { artifactRecordKey, type Artifact, type ArtifactRecordType } from '../../src/lib/artifacts';
import type { Publication, PublicProjection } from '../../src/lib/product-sharing';
import { readProductShare, updateProductShare, workspaceShares } from '../../src/lib/server/product-sharing';

/* What a signed-out visitor can get out of an Artifact's link. Everything the
   owner keeps private is written here with SECRET in it: titles, text, IDs. */

const projectId = 'demo-noesis-artifact-sharing';
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^(127\.0\.0\.1|localhost):/);
const app = initializeApp({ projectId }, 'artifact-sharing');
const db = getFirestore(app);
after(async () => { await db.terminate(); await deleteApp(app); });

type ArtifactPublication = Extract<Publication, { kind: 'artifact' }>;
const COLLECTIONS = { concept: 'concepts', inquiry: 'questions', position: 'vault', practice: 'practices', work: 'drafts', source: 'media', annotation: 'annotations' } as const;
const FIELDS = { concept: 'name', inquiry: 'text', position: 'title', practice: 'title', work: 'title', source: 'title', annotation: 'text' } as const;
const key = (type: ArtifactRecordType, id: string) => artifactRecordKey({ type, id });
const idea = key('concept', 'idea'), essay = key('work', 'essay');
const unavailable = { status: 404, code: 'share_unavailable', message: 'This share is unavailable.' };

async function workspace() {
  const uid = `owner-${randomUUID()}`;
  const user = db.collection('users').doc(uid);
  const add = (type: ArtifactRecordType, id: string, more: object = {}) =>
    user.collection(COLLECTIONS[type]).doc(id).set({ id, [FIELDS[type]]: `SECRET title ${id}`, description: 'SECRET text', ...more });
  await Promise.all([
    add('concept', 'idea', { name: 'An idea', description: 'What it means.', rationale: 'SECRET rationale' }),
    add('work', 'essay', { title: 'An essay', status: 'published', finalContent: '<p>Published words</p>', draftContent: 'SECRET draft' }),
    add('concept', 'SECRET-unticked'), add('work', 'SECRET-draft', { status: 'drafting', finalContent: 'SECRET words' }),
    add('inquiry', 'SECRET-inquiry'), add('position', 'SECRET-position'), add('practice', 'SECRET-practice'), add('source', 'SECRET-source'),
  ]);
  const artifact: Artifact = {
    id: `SECRET-artifact-${randomUUID()}`, title: 'What I keep', dateCreated: '', dateUpdated: '',
    look: { figure: 'key', mainStar: key('inquiry', 'SECRET-inquiry'), frame: 'double' },
    nodes: ([['inquiry', 'SECRET-inquiry'], ['concept', 'idea'], ['position', 'SECRET-position'], ['work', 'essay'], ['concept', 'SECRET-unticked'],
      ['work', 'SECRET-draft'], ['practice', 'SECRET-practice'], ['source', 'SECRET-source'], ['concept', 'SECRET-deleted']] as const)
      .map(([type, id], index) => ({ record: { type, id }, position: { x: 10 + index, y: 80 - index } })),
    links: [
      { id: 'SECRET-link-open', from: idea, to: essay, explanation: 'SECRET why they meet' },
      { id: 'SECRET-link-half', from: idea, to: key('inquiry', 'SECRET-inquiry'), explanation: 'SECRET half' },
      { id: 'SECRET-link-shut', from: key('inquiry', 'SECRET-inquiry'), to: key('position', 'SECRET-position'), explanation: 'SECRET shut' },
    ],
  };
  const saved = user.collection('artifacts').doc(artifact.id);
  await saved.set(artifact);
  /* The owner asks for everything, even what may never be public. */
  const publication = (figure?: 'whole' | 'public', more: Partial<ArtifactPublication> = {}): ArtifactPublication => ({
    kind: 'artifact', artifactId: artifact.id, profileSlug: null, linkIds: artifact.links.map(({ id }) => id),
    records: artifact.nodes.flatMap(({ record: { type, id } }) => id !== 'SECRET-unticked' && (type === 'concept' || type === 'work') ? [{ type, id }] : []),
    ...(figure ? { figure } : {}), ...more,
  });
  const id = artifactShareId(artifact.id);
  async function publish(body: ArtifactPublication, expectedRevision: number | null = null) {
    const preview = await updateProductShare(db, uid, { action: 'preview', publication: body }) as { projection: PublicProjection; confirmation: string };
    const grant = await updateProductShare(db, uid, { action: 'publish', id, publication: body, confirmation: preview.confirmation, expectedRevision }) as { token: string; revision: number };
    assert.deepEqual(await readProductShare(db, grant.token), preview.projection);
    return grant;
  }
  return { uid, user, add, artifact, saved, publication, publish, id };
}
const opened = async (token: string) => await readProductShare(db, token) as PublicProjection;
const readable = ({ records }: PublicProjection) => records.map((record) => record.key).sort();

test('a whole figure sends every part and nothing private', async () => {
  const { publication, publish, artifact } = await workspace();
  const seen = await opened((await publish(publication('whole'))).token);
  assert.doesNotMatch(JSON.stringify(seen), /SECRET/);
  assert.equal(seen.figure?.parts.length, artifact.nodes.length);
  assert.deepEqual(readable(seen), [idea, essay].sort());
  assert.deepEqual(seen.links, [{ id: 'connection-1', from: idea, to: essay, label: '' }]);
  const main = seen.figure?.parts.find((part) => part.key === seen.figure?.mainKey);
  assert.deepEqual([main?.kind, main?.degree, /^private-\d+$/.test(main?.key ?? '')], ['inquiry', 0, true]);
});

test('connections the owner did not share, or to private records, leave no trace', async () => {
  const { publication, publish, saved, artifact } = await workspace();
  const [open, half, shut] = artifact.links;
  let revision: number | null = null;
  for (const figure of ['whole', 'public'] as const) {
    for (const mainStar of [key('inquiry', 'SECRET-inquiry'), null]) {
      const look = { figure: 'key', frame: 'double', ...(mainStar ? { mainStar } : {}) };
      await saved.update({ look, links: [open, half, shut] });
      const grant = await publish(publication(figure), revision);
      revision = grant.revision;
      const before = await opened(grant.token);
      assert.ok(before.figure!.parts.every((part) => !part.key.startsWith('private-') || part.degree === 0));
      // Without the private ones.
      await saved.update({ links: [open] });
      assert.deepEqual(await opened(grant.token), before);
      // With more added since, between readable records and to a private one.
      await saved.update({ links: [open, half, shut, { ...open, id: 'SECRET-later' }, { ...half, id: 'SECRET-later-half', to: key('position', 'SECRET-position') }] });
      assert.deepEqual(await opened(grant.token), before);
    }
  }
  // Updating the link is what shows the new one.
  const updated = await publish(publication('whole', { linkIds: [open.id, 'SECRET-later'] }), revision);
  const seen = await opened(updated.token);
  assert.deepEqual([seen.links.length, seen.figure?.parts.find((part) => part.key === idea)?.degree], [2, 2]);
});

test('public records only sends no sign of the others', async () => {
  const { publication, publish } = await workspace();
  const seen = await opened((await publish(publication('public'))).token);
  assert.doesNotMatch(JSON.stringify(seen), /SECRET|private/);
  assert.deepEqual(seen.figure?.parts, [{ key: idea, kind: 'concept', degree: 1 }, { key: essay, kind: 'work', degree: 1 }]);
  assert.equal(seen.figure?.mainKey, undefined);
});

test('an explanation is sent only when its words were approved, and until they change', async () => {
  const { publication, publish, saved, artifact } = await workspace();
  const { token } = await publish(publication('whole', { explanations: artifact.links.map(({ id, explanation }) => ({ id, text: explanation })) }));
  const seen = await opened(token);
  assert.deepEqual(seen.links.map(({ label }) => label), ['SECRET why they meet']);
  assert.doesNotMatch(JSON.stringify(seen), /SECRET (half|shut)|SECRET-/);
  await saved.update({ links: artifact.links.map((link) => ({ ...link, explanation: `${link.explanation}, edited` })) });
  assert.doesNotMatch(JSON.stringify(await opened(token)), /SECRET/);
});

test('hiding, unpublishing and deleting a shared record take it back at once', async () => {
  const { uid, user, publication, publish } = await workspace();
  const [whole, only] = [await publish(publication('whole')), 'public'] as const;
  const parts = (await opened(whole.token)).figure!.parts.length;
  await updateProductShare(db, uid, { action: 'hide', record: { type: 'concept', id: 'idea' }, hidden: true });
  let seen = await opened(whole.token);
  assert.deepEqual([readable(seen), seen.figure?.parts.length, seen.links], [[essay], parts, []]);
  assert.doesNotMatch(JSON.stringify(seen), /SECRET|An idea|"idea|\\"idea|What it means/);
  await assert.rejects(readProductShare(db, whole.token, idea), unavailable);

  await user.collection('drafts').doc('essay').update({ status: 'drafting' });
  seen = await opened(whole.token);
  assert.deepEqual([readable(seen), seen.figure?.parts.length], [[], parts]);
  assert.doesNotMatch(JSON.stringify(seen), /SECRET|An essay|essay/);
  await assert.rejects(readProductShare(db, whole.token, essay), unavailable);

  await updateProductShare(db, uid, { action: 'hide', record: { type: 'concept', id: 'idea' }, hidden: false });
  await publish(publication(only), whole.revision);
  assert.deepEqual((await opened(whole.token)).figure?.parts.map((part) => part.key), [idea]);
  await user.collection('concepts').doc('idea').delete();
  seen = await opened(whole.token);
  assert.deepEqual([seen.records, seen.figure?.parts], [[], []]);
});

test('a record added after publishing is anonymous in one mode and absent in the other', async () => {
  const { saved, artifact, add, publication, publish } = await workspace();
  const { token, revision } = await publish(publication('whole'));
  await add('source', 'SECRET-late');
  await saved.update({ nodes: [...artifact.nodes, { record: { type: 'source', id: 'SECRET-late' }, position: { x: 50, y: 50 } }] });
  const seen = await opened(token);
  assert.equal(seen.figure?.parts.length, artifact.nodes.length + 1);
  assert.equal(seen.figure?.parts.filter(({ kind }) => kind === 'source').length, 2);
  assert.doesNotMatch(JSON.stringify(seen), /SECRET/);
  await publish(publication('public'), revision);
  assert.equal((await opened(token)).figure?.parts.length, 2);
});

test('a private record cannot be asked for by its real key or its anonymous one', async () => {
  const { artifact, publication, publish } = await workspace();
  const { token } = await publish(publication('whole'));
  for (const { record } of artifact.nodes) {
    const asked = artifactRecordKey(record);
    if (asked === idea || asked === essay) continue;
    await assert.rejects(readProductShare(db, token, asked), unavailable, asked);
  }
  for (const { key: anonymous } of (await opened(token)).figure!.parts.filter((part) => part.key.startsWith('private-'))) {
    await assert.rejects(readProductShare(db, token, anonymous), unavailable, anonymous);
  }
  const detail = JSON.stringify([await readProductShare(db, token, idea), await readProductShare(db, token, essay)]);
  assert.match(detail, /What it means\..*<p>Published words<\/p>/);
  assert.doesNotMatch(detail, /SECRET/);
});

test('a link published before figures were shared opens as it did', async () => {
  const { uid, user, id, artifact, publication } = await workspace();
  const token = randomUUID().replaceAll('-', '').padEnd(48, 'a');
  await db.collection('productShareLinks').doc(token).set({ ownerId: uid, shareId: id });
  await user.collection('productShares').doc(id).set({ id, token, revision: 1, profileSlug: null, publication: publication() });
  const place = (index: number) => ({ ...artifact.nodes[index].position, regionId: null });
  assert.deepEqual(await opened(token), {
    kind: 'artifact', title: 'What I keep', viewport: { left: 11, top: 77, right: 13, bottom: 79 },
    records: [
      { type: 'concept', id: 'idea', ...place(1), key: idea, title: 'An idea', summary: 'What it means.' },
      { type: 'work', id: 'essay', ...place(3), key: essay, title: 'An essay', summary: '' },
    ],
    links: [{ id: 'SECRET-link-open', from: idea, to: essay, label: '' }],
  });
});

test('stopping ends the link, and nobody else can publish or stop it', async () => {
  const { uid, id, publication, publish } = await workspace();
  const { token, revision } = await publish(publication('whole'));
  assert.deepEqual((await workspaceShares(db, uid, id)).map((grant) => grant.token), [token]);
  const other = `other-${randomUUID()}`;
  assert.deepEqual(await workspaceShares(db, other, id), []);
  await assert.rejects(updateProductShare(db, other, { action: 'preview', publication: publication('whole') }), unavailable);
  await assert.rejects(updateProductShare(db, other, { action: 'publish', id, publication: publication('whole'), confirmation: '0'.repeat(64), expectedRevision: null }), unavailable);
  await updateProductShare(db, other, { action: 'revoke', id, expectedRevision: revision });
  await opened(token);

  await assert.rejects(updateProductShare(db, uid, { action: 'revoke', id, expectedRevision: revision + 1 }), { status: 409 });
  await updateProductShare(db, uid, { action: 'revoke', id, expectedRevision: revision });
  await assert.rejects(readProductShare(db, token), unavailable);
  await assert.rejects(readProductShare(db, token, idea), unavailable);
  assert.deepEqual(await workspaceShares(db, uid, id), []);
  // Published again, it has a new address.
  assert.notEqual((await publish(publication('whole'))).token, token);
});
