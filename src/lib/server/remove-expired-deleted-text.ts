import { FieldValue, type DocumentData, type DocumentReference, type Firestore } from 'firebase-admin/firestore';
import { RECOVERY_RETENTION_MS } from '@/lib/deleted-items';

/** Where each kind of item lives, and the saved copies that belong only to it. */
const homes: Record<string, { collection: string; copies?: { collection: string; field: string } }> = {
  source: { collection: 'media', copies: { collection: 'annotations', field: 'sourceId' } },
  annotation: { collection: 'annotations' },
  concept: { collection: 'concepts' },
  inquiry: { collection: 'questions' },
  position: { collection: 'vault', copies: { collection: 'positionVersions', field: 'positionId' } },
  work: { collection: 'drafts', copies: { collection: 'workRevisions', field: 'workId' } },
  practice: { collection: 'practices', copies: { collection: 'practiceLogs', field: 'practiceId' } },
};

function eventTime(value: unknown) {
  if (typeof value === 'string') return Date.parse(value);
  return value && typeof value === 'object' && 'toMillis' in value ? (value as { toMillis(): number }).toMillis() : NaN;
}

/**
 * Deleted items can be restored for 30 days from a copy kept in the history.
 * After that, this removes the text and keeps only that something happened, and when.
 * This can't be undone.
 */
export async function removeExpiredDeletedText(db: Firestore, uid: string, now = Date.now()) {
  const workspace = db.doc(`users/${uid}`);
  const events = workspace.collection('thinkingEvents');
  const deletions = await events.where('eventType', 'in', ['deleted', 'abandoned'])
    .select('eventType', 'entityType', 'entityId', 'createdAt', 'summary', 'textRemovedAt').get();

  const latest = new Map<string, { type: string; id: string; time: number; done: boolean }>();
  for (const { data } of deletions.docs.map((snapshot) => ({ data: snapshot.data() }))) {
    if (data.eventType === 'abandoned' && !(data.entityType === 'annotation' && (data.textRemovedAt || data.summary === 'Deleted annotation.'))) continue;
    const time = eventTime(data.createdAt);
    if (!homes[data.entityType] || typeof data.entityId !== 'string' || !data.entityId || data.entityId.includes('/') || !Number.isFinite(time)) continue;
    const key = `${data.entityType}/${data.entityId}`;
    const previous = latest.get(key);
    if (!previous || time > previous.time) latest.set(key, { type: data.entityType, id: data.entityId, time, done: Boolean(data.textRemovedAt) });
  }
  const expired = [...latest.values()].filter(({ time, done }) => !done && now - time > RECOVERY_RETENTION_MS);
  if (!expired.length) return 0;

  const provenance = await workspace.collection('aiProvenance').select('targets').get();
  const writer = db.bulkWriter();
  const failures: unknown[] = [];
  const run = (write: Promise<unknown>) => { write.catch((error) => failures.push(error)); };
  const update = (ref: DocumentReference, data: DocumentData) => run(writer.update(ref, data));
  let removed = 0;

  for (const { type, id } of expired) {
    const { collection, copies } = homes[type];
    // Restored, or made again under the same id: it is not deleted any more.
    if ((await workspace.collection(collection).doc(id).get()).exists) continue;
    const history = (await events.where('entityId', '==', id).select('entityType').get()).docs;
    for (const { ref } of history.filter((snapshot) => snapshot.get('entityType') === type)) {
      update(ref, {
        before: null, after: null, diff: null, userReason: null, aiReason: null, metadata: {},
        summary: 'Text removed 30 days after deletion', textRemovedAt: FieldValue.serverTimestamp(),
      });
    }
    if (copies) {
      const saved = await workspace.collection(copies.collection).where(copies.field, '==', id).select().get();
      saved.docs.forEach(({ ref }) => run(writer.delete(ref)));
    }
    for (const record of provenance.docs) {
      const targets = record.get('targets');
      if (!Array.isArray(targets) || !targets.length || !targets.every((target) => target?.type === type && target?.id === id)) continue;
      update(record.ref, { precursor: null, userPrompt: FieldValue.delete(), acceptedText: FieldValue.delete(), state: 'target-deleted' });
    }
    removed += 1;
  }
  await writer.close();
  if (failures.length) throw failures[0];
  return removed;
}
