import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { aiSlotRef, reserveAiSlot } from '../../src/lib/server/ai-concurrency';
import { removeAccountRecords } from '../../src/lib/server/remove-account-records';
import { removeExpiredDeletedText } from '../../src/lib/server/remove-expired-deleted-text';
import { saveContentReport } from '../../src/lib/server/content-reports';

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
