import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { aiSlotRef, reserveAiSlot } from '../../src/lib/server/ai-concurrency';
import { removeAccountRecords } from '../../src/lib/server/remove-account-records';
import { removeExpiredDeletedText } from '../../src/lib/server/remove-expired-deleted-text';
import { publicPageExists, saveContentReport } from '../../src/lib/server/content-reports';

const projectId = 'demo-noesis-account-data';
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^(127\.0\.0\.1|localhost):/);
const app = initializeApp({ projectId }, 'account-data');
const db = getFirestore(app);
after(async () => { await db.terminate(); await deleteApp(app); });

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 25);
const daysAgo = (days: number) => Timestamp.fromMillis(NOW - days * DAY);

test('deleting an account removes its usage counters, AI slot and reports, and nobody else\'s', async () => {
  const [gone, stays] = ['gone', 'stays'].map((name) => `${name}-${randomUUID()}`);
  for (const uid of [gone, stays]) {
    await db.doc(`apiUsage/${uid}_ai_d_1`).set({ uid, count: 3 });
    await reserveAiSlot(db, uid);
    await saveContentReport(db, { kind: 'ai', reason: 'harmful', details: 'd', content: 'c' }, uid);
  }
  const held = async (uid: string) => [
    (await db.collection('apiUsage').where('uid', '==', uid).get()).size,
    (await aiSlotRef(db, uid).get()).exists,
    (await db.collection('contentReports').where('reporterId', '==', uid).get()).size,
  ];
  assert.deepEqual(await held(gone), [1, true, 1]);
  await removeAccountRecords(db, gone);
  assert.deepEqual(await held(gone), [0, false, 0]);
  assert.deepEqual(await held(stays), [1, true, 1]);
});

test('deleted text is removed after 30 days, while recoverable, restored and live items keep theirs', async () => {
  const uid = `writer-${randomUUID()}`;
  const events = db.collection(`users/${uid}/thinkingEvents`);
  const event = (id: string, eventType: string, entityId: string, days: number) => events.doc(id).set({
    id, eventType, entityType: 'position', entityId, createdAt: daysAgo(days),
    before: { id: entityId, title: 'secret' }, after: null, diff: { title: { before: 'secret', after: null } }, summary: `${eventType}: secret`, userReason: 'secret',
  });
  await event('old-edit', 'updated', 'old', 90);
  await event('old-delete', 'deleted', 'old', 31);
  await event('recent-delete', 'deleted', 'recent', 29);
  await event('restored-delete', 'deleted', 'restored', 60);
  await db.doc(`users/${uid}/vault/restored`).set({ id: 'restored', title: 'secret' });
  await db.doc(`users/${uid}/positionVersions/v-old`).set({ positionId: 'old', text: 'secret' });
  await db.doc(`users/${uid}/positionVersions/v-recent`).set({ positionId: 'recent', text: 'secret' });
  await db.doc(`users/${uid}/aiProvenance/p-old`).set({ targets: [{ type: 'position', id: 'old' }], acceptedText: 'secret', precursor: 'secret', userPrompt: 'secret' });

  assert.equal(await removeExpiredDeletedText(db, uid, NOW), 1);
  const text = async (path: string) => JSON.stringify((await db.doc(`users/${uid}/${path}`).get()).data() ?? null);
  for (const path of ['thinkingEvents/old-edit', 'thinkingEvents/old-delete', 'positionVersions/v-old', 'aiProvenance/p-old']) assert.doesNotMatch(await text(path), /secret/, path);
  for (const path of ['thinkingEvents/recent-delete', 'thinkingEvents/restored-delete', 'positionVersions/v-recent', 'vault/restored']) assert.match(await text(path), /secret/, path);
  // The history itself stays: what happened and when.
  const kept = (await events.doc('old-delete').get()).data();
  assert.equal(kept?.eventType, 'deleted');
  assert.equal(kept?.createdAt.toMillis(), NOW - 31 * DAY);
  assert.equal(await removeExpiredDeletedText(db, uid, NOW), 0);
});

test('deleted annotations also leave the source history, but never one that came back', async () => {
  const uid = `notes-${randomUUID()}`;
  const at = (path: string) => db.doc(`users/${uid}/${path}`);
  const note = (id: string) => ({ id, text: `text-${id}` });
  const event = (id: string, eventType: string, entityType: string, entityId: string, days: number, data = {}) => at(`thinkingEvents/${id}`).set({
    eventType, entityType, entityId, createdAt: daysAgo(days), before: null, after: null, diff: null, relatedEntityIds: { sourceIds: ['live'] }, ...data,
  });
  // One annotation deleted from a source that is still in use.
  await at('media/live').set({ id: 'live' });
  await at('annotations/kept').set({ sourceId: 'live', text: 'text-kept' });
  await event('live-edit', 'updated', 'source', 'live', 90, {
    before: { id: 'live', title: 'Title', annotations: [note('kept'), note('gone')] }, after: { id: 'live', annotations: [note('kept'), note('gone')] },
    diff: { annotations: { before: [note('gone')], after: [note('kept'), note('gone')] } },
  });
  await event('gone-delete', 'deleted', 'annotation', 'gone', 40, { before: note('gone') });
  // Deleted, restored, then deleted 5 days ago along with its source: still recoverable.
  await event('back-delete', 'deleted', 'annotation', 'back', 60, { before: note('back'), relatedEntityIds: { sourceIds: ['recent'] } });
  await event('back-restore', 'restored', 'annotation', 'back', 50, { relatedEntityIds: { sourceIds: ['recent'] } });
  await event('recent-delete', 'deleted', 'source', 'recent', 5, { before: { id: 'recent', annotations: [note('back')] } });
  // The same without a restore event, as an older version may have left it.
  await event('quiet-delete', 'deleted', 'annotation', 'quiet', 60, { relatedEntityIds: { sourceIds: ['later'] } });
  await event('later-delete', 'deleted', 'source', 'later', 5, { before: { id: 'later', annotations: [note('quiet')] } });
  // A whole source past its 30 days takes its annotations' own history with it.
  await event('old-delete', 'deleted', 'source', 'old', 40, { before: { id: 'old', annotations: [note('inside')] } });
  await event('inside-edit', 'updated', 'annotation', 'inside', 80, { after: note('inside') });

  assert.equal(await removeExpiredDeletedText(db, uid, NOW), 3);
  const text = async (path: string) => JSON.stringify((await at(path).get()).data() ?? null);
  assert.doesNotMatch(await text('thinkingEvents/live-edit'), /text-gone/);
  assert.match(await text('thinkingEvents/live-edit'), /Title.*text-kept|text-kept.*Title/);
  assert.match(await text('annotations/kept'), /text-kept/);
  assert.match(await text('thinkingEvents/recent-delete'), /text-back/);
  assert.match(await text('thinkingEvents/later-delete'), /text-quiet/);
  assert.doesNotMatch(await text('thinkingEvents/old-delete'), /text-inside/);
  assert.doesNotMatch(await text('thinkingEvents/inside-edit'), /text-inside/);
});

test('one item that fails does not stop the others and is finished next time', async () => {
  const uid = `retry-${randomUUID()}`;
  for (const id of ['first', 'second']) {
    await db.doc(`users/${uid}/thinkingEvents/${id}`).set({ eventType: 'deleted', entityType: 'position', entityId: id, createdAt: daysAgo(40), before: { text: 'secret' } });
    await db.doc(`users/${uid}/positionVersions/${id}`).set({ positionId: id, text: 'secret' });
  }
  // Fails at the first item's last step, after its saved copy is gone.
  let calls = 0;
  const failing = new Proxy(db, { get(target, key) {
    if (key === 'runTransaction') return (run: any) => { calls += 1; return calls === 3 ? Promise.reject(new Error('offline')) : target.runTransaction(run); };
    const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  } });
  const versions = async () => (await db.collection(`users/${uid}/positionVersions`).get()).size;
  await assert.rejects(removeExpiredDeletedText(failing, uid, NOW), /offline/);
  const unfinished = async () => (await db.collection(`users/${uid}/thinkingEvents`).get()).docs.filter((snapshot) => !snapshot.get('textRemovedAt')).length;
  assert.equal(await unfinished(), 1);
  assert.equal(await removeExpiredDeletedText(db, uid, NOW), 1);
  assert.deepEqual([await versions(), await unfinished()], [0, 0]);
});

test('only pages that are public right now can be reported', async () => {
  const slug = `page-${randomUUID()}`;
  await db.doc(`publicProfiles/${slug}`).set({ enabled: true });
  assert.equal(await publicPageExists(db, `/p/${slug}/`), true);
  await db.doc(`publicProfiles/${slug}`).set({ enabled: false });
  assert.equal(await publicPageExists(db, `/p/${slug}/`), false);
  assert.equal(await publicPageExists(db, `/share/${randomUUID()}/`), false);
});

test('a deleted annotation leaves a long source history that is too big for one transaction', async () => {
  const uid = `long-${randomUUID()}`;
  const annotations = Array.from({ length: 200 }, (_, index) => ({ id: `n${index}`, text: `note ${index} `.padEnd(600, 'x') }));
  const events = db.collection(`users/${uid}/thinkingEvents`);
  const copies = { before: { id: 's', annotations }, after: { id: 's', annotations } };
  for (let start = 0; start < 60; start += 10) {
    await Promise.all(Array.from({ length: 10 }, (_, index) => events.doc(`e${start + index}`).set({ eventType: 'updated', entityType: 'source', entityId: 's', createdAt: daysAgo(90), ...copies })));
  }
  await db.doc(`users/${uid}/media/s`).set({ id: 's' });
  await events.doc('gone').set({ eventType: 'deleted', entityType: 'annotation', entityId: 'n7', createdAt: daysAgo(40), relatedEntityIds: { sourceIds: ['s'] }, before: annotations[7] });
  assert.equal(await removeExpiredDeletedText(db, uid, NOW), 1);
  for (const { ref } of (await events.where('entityType', '==', 'source').select().get()).docs) {
    const data = (await ref.get()).data()!;
    assert.deepEqual([data.before.annotations.length, data.after.annotations.length], [199, 199]);
    assert.doesNotMatch(JSON.stringify(data), /note 7 /);
  }
});

test('AI records go with everything they are about, and stay while any of it can come back', async () => {
  const uid = `ai-${randomUUID()}`;
  const at = (path: string) => db.doc(`users/${uid}/${path}`);
  const gone = (id: string, entityType: string, entityId: string, days: number, before = {}) => at(`thinkingEvents/${id}`).set({ eventType: 'deleted', entityType, entityId, createdAt: daysAgo(days), before });
  await gone('d1', 'source', 'old', 40, { annotations: [{ id: 'inside', text: 'x' }] });
  await gone('d2', 'concept', 'expired', 50);
  await gone('d3', 'concept', 'recent', 5);
  await at('concepts/live').set({ id: 'live' });
  const record = (id: string, ...targets: string[]) => at(`aiProvenance/${id}`).set({ acceptedText: 'secret', targets: targets.map((key) => ({ type: key.split('/')[0], id: key.split('/')[1] })) });
  await record('inside', 'annotation/inside');
  await record('both', 'annotation/inside', 'concept/expired');
  await record('with-recent', 'source/old', 'concept/recent');
  await record('with-live', 'source/old', 'concept/live');
  await removeExpiredDeletedText(db, uid, NOW);
  const kept = await Promise.all(['inside', 'both', 'with-recent', 'with-live'].map(async (id) => (await at(`aiProvenance/${id}`).get()).get('acceptedText') === 'secret'));
  assert.deepEqual(kept, [false, false, true, true]);
});
