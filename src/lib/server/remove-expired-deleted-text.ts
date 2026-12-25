import { FieldPath, FieldValue, type DocumentSnapshot, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { RECOVERY_EVENT_TYPES, RECOVERY_RETENTION_MS } from '@/lib/deleted-items';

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

interface Deletion { type: string; id: string; time: number; deleted: boolean; done: boolean; sourceId?: string }

/** A source's history repeats its annotations, so a deleted one also has to leave those copies. */
const annotationCopies = [['before', 'annotations'], ['after', 'annotations'], ['diff', 'annotations', 'before'], ['diff', 'annotations', 'after']]
  .map((path) => new FieldPath(...path));

function annotationIds(value: unknown): string[] {
  return Array.isArray(value) ? value.flatMap((item) => typeof item?.id === 'string' && item.id && !item.id.includes('/') ? [item.id] : []) : [];
}

/**
 * Deleted items can be restored for 30 days from a copy kept in the history.
 * After that, this removes the text and keeps only that something happened, and when.
 * This can't be undone.
 */
export async function removeExpiredDeletedText(db: Firestore, uid: string, now = Date.now()) {
  const events = db.collection(`users/${uid}/thinkingEvents`);
  const recorded = await events.where('eventType', 'in', [...RECOVERY_EVENT_TYPES])
    .select('eventType', 'entityType', 'entityId', 'createdAt', 'summary', 'textRemovedAt', 'relatedEntityIds').get();

  const latest = new Map<string, Deletion>();
  for (const snapshot of recorded.docs) {
    const data = snapshot.data();
    const legacyDeletion = data.eventType === 'abandoned' && data.entityType === 'annotation' && (data.textRemovedAt || data.summary === 'Deleted annotation.');
    if (data.eventType === 'abandoned' && !legacyDeletion) continue;
    const time = eventTime(data.createdAt);
    if (!Object.hasOwn(homes, data.entityType) || typeof data.entityId !== 'string' || !data.entityId || data.entityId.includes('/') || !Number.isFinite(time)) continue;
    const deleted = data.eventType === 'deleted' || Boolean(legacyDeletion);
    const key = `${data.entityType}/${data.entityId}`;
    const previous = latest.get(key);
    // When a deletion and a restore share a time, trust the restore.
    if (previous && (time < previous.time || (time === previous.time && deleted))) continue;
    const sources = data.relatedEntityIds?.sourceIds;
    latest.set(key, { type: data.entityType, id: data.entityId, time, deleted, done: Boolean(data.textRemovedAt), sourceId: sources?.length === 1 ? sources[0] : undefined });
  }
  const expired = [...latest.values()].filter(({ time, deleted, done }) => deleted && !done && now - time > RECOVERY_RETENTION_MS);

  let removed = 0;
  const failures: unknown[] = [];
  for (const item of expired) {
    // All or nothing: a failure leaves the item whole for the next run, and a restore can't slip in between.
    try { if (await db.runTransaction((transaction) => removeItemText(db, transaction, uid, item))) removed += 1; }
    catch (error) { failures.push(error); }
  }
  if (failures.length) throw failures[0];
  return removed;
}

async function removeItemText(db: Firestore, transaction: Transaction, uid: string, { type, id, time, sourceId }: Deletion) {
  const workspace = db.doc(`users/${uid}`);
  const events = workspace.collection('thinkingEvents');
  const { collection, copies } = homes[type];
  // Restored, or made again under the same id: it is not deleted any more.
  if ((await transaction.get(workspace.collection(collection).doc(id))).exists) return false;

  const wiped = (await transaction.get(events.where('entityId', '==', id).select('entityType', ...annotationCopies))).docs
    .filter((snapshot) => snapshot.get('entityType') === type);
  const saved = copies ? (await transaction.get(workspace.collection(copies.collection).where(copies.field, '==', id).select())).docs : [];
  const trimmed: DocumentSnapshot[] = [];

  if (type === 'source') {
    const ids = new Set([...saved.map((snapshot) => snapshot.id), ...wiped.flatMap((snapshot) => annotationCopies.flatMap((path) => annotationIds(snapshot.get(path))))]);
    for (const annotationId of ids) {
      const annotation = await transaction.get(workspace.collection('annotations').doc(annotationId));
      if (annotation.exists && annotation.get('sourceId') !== id) continue;
      const history = await transaction.get(events.where('entityId', '==', annotationId).select('entityType'));
      wiped.push(...history.docs.filter((snapshot) => snapshot.get('entityType') === 'annotation'));
    }
  }
  if (type === 'annotation' && sourceId && !sourceId.includes('/')) {
    const source = await transaction.get(workspace.collection('media').doc(sourceId));
    if (annotationIds(source.get('annotations')).includes(id)) return false;
    const history = await transaction.get(events.where('entityId', '==', sourceId).select('entityType', 'createdAt', ...annotationCopies));
    // Later copies can only hold it if it came back, so they are left alone. The minute covers events saved with the deletion.
    trimmed.push(...history.docs.filter((snapshot) => snapshot.get('entityType') === 'source' && eventTime(snapshot.get('createdAt')) <= time + 60_000));
  }
  const provenance = (await transaction.get(workspace.collection('aiProvenance').select('targets'))).docs.filter((snapshot) => {
    const targets = snapshot.get('targets');
    return Array.isArray(targets) && targets.length > 0 && targets.every((target) => target?.type === type && target?.id === id);
  });

  for (const { ref } of wiped) {
    transaction.update(ref, {
      before: null, after: null, diff: null, userReason: null, aiReason: null, metadata: {},
      summary: 'Text removed 30 days after deletion', textRemovedAt: FieldValue.serverTimestamp(),
    });
  }
  for (const snapshot of trimmed) {
    for (const path of annotationCopies) {
      const list = snapshot.get(path);
      if (annotationIds(list).includes(id)) transaction.update(snapshot.ref, path, list.filter((entry: { id?: unknown } | null) => entry?.id !== id));
    }
  }
  saved.forEach(({ ref }) => transaction.delete(ref));
  for (const { ref } of provenance) {
    transaction.update(ref, { precursor: null, userPrompt: FieldValue.delete(), acceptedText: FieldValue.delete(), state: 'target-deleted' });
  }
  return true;
}
