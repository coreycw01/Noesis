import { FieldPath, FieldValue, type DocumentReference, type Firestore, type QueryDocumentSnapshot, type Transaction } from 'firebase-admin/firestore';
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
  const pastRecovery = (key: string) => {
    const last = latest.get(key);
    return Boolean(last?.deleted && now - last.time > RECOVERY_RETENTION_MS);
  };
  const expired = [...latest].filter(([key, { done }]) => !done && pastRecovery(key)).map(([, item]) => item);
  if (!expired.length) return 0;
  const provenance = (await db.collection(`users/${uid}/aiProvenance`).select('targets').get()).docs;

  let removed = 0;
  const failures: unknown[] = [];
  for (const item of expired) {
    try { if (await removeItemText(db, uid, item, provenance, pastRecovery)) removed += 1; }
    catch (error) { failures.push(error); }
  }
  if (failures.length) throw failures[0];
  return removed;
}

/** An event can be close to 1 MiB and a transaction can hold 10, so long histories are changed a few at a time. */
const TRIM_BATCH = 4;
const WIPE_BATCH = 25;

const wipe = (transaction: Transaction, ref: DocumentReference) => transaction.update(ref, {
  before: null, after: null, diff: null, userReason: null, aiReason: null, metadata: {},
  summary: 'Text removed 30 days after deletion', textRemovedAt: FieldValue.serverTimestamp(),
});

/**
 * The item's latest deletion is marked last. If anything fails before that, the
 * next run starts this item again, and repeating a finished step changes nothing.
 */
async function removeItemText(db: Firestore, uid: string, { type, id, time, sourceId }: Deletion, provenance: QueryDocumentSnapshot[], pastRecovery: (key: string) => boolean) {
  const workspace = db.doc(`users/${uid}`);
  const events = workspace.collection('thinkingEvents');
  const { collection, copies } = homes[type];
  const item = workspace.collection(collection).doc(id);
  const source = type === 'annotation' && sourceId && !sourceId.includes('/') ? workspace.collection('media').doc(sourceId) : null;

  // Every step checks again that the item is still gone, so one that comes back is left alone.
  const step = (change: (transaction: Transaction) => Promise<void> | void) => db.runTransaction(async (transaction) => {
    if ((await transaction.get(item)).exists) return false;
    if (source && annotationIds((await transaction.get(source)).get('annotations')).includes(id)) return false;
    await change(transaction);
    return true;
  });
  const inBatches = async (refs: DocumentReference[], size: number, change: (transaction: Transaction, batch: DocumentReference[]) => Promise<void> | void) => {
    for (let start = 0; start < refs.length; start += size) {
      if (!await step((transaction) => change(transaction, refs.slice(start, start + size)))) return false;
    }
    return true;
  };
  const historyOf = async (entityType: string, entityId: string) => (await events.where('entityId', '==', entityId)
    .select('entityType', 'eventType', 'createdAt').get()).docs.filter((snapshot) => snapshot.get('entityType') === entityType);

  if (!await step(() => undefined)) return false;
  const own = await historyOf(type, id);
  const saved = copies ? (await workspace.collection(copies.collection).where(copies.field, '==', id).select().get()).docs : [];
  const going = new Set([`${type}/${id}`]);

  if (type === 'source') {
    // Deleting a source takes its annotations too, so their own history goes with it.
    const ids = new Set(saved.map((snapshot) => snapshot.id));
    for (let start = 0; start < own.length; start += WIPE_BATCH) {
      const copiesInHistory = await db.getAll(...own.slice(start, start + WIPE_BATCH).map(({ ref }) => ref), { fieldMask: annotationCopies });
      for (const snapshot of copiesInHistory) for (const path of annotationCopies) annotationIds(snapshot.get(path)).forEach((found) => ids.add(found));
    }
    for (const annotationId of ids) {
      const annotation = await workspace.collection('annotations').doc(annotationId).get();
      if (annotation.exists && annotation.get('sourceId') !== id) continue;
      going.add(`annotation/${annotationId}`);
      const history = await historyOf('annotation', annotationId);
      if (!await inBatches(history.map(({ ref }) => ref), WIPE_BATCH, (transaction, batch) => batch.forEach((ref) => wipe(transaction, ref)))) return false;
    }
  }

  if (source) {
    // Later copies can only hold it if it came back, so they are left alone. The minute covers events saved with the deletion.
    const history = (await historyOf('source', source.id)).filter((snapshot) => eventTime(snapshot.get('createdAt')) <= time + 60_000);
    const trimmed = await inBatches(history.map(({ ref }) => ref), TRIM_BATCH, async (transaction, batch) => {
      for (const snapshot of await transaction.getAll(...batch, { fieldMask: annotationCopies })) {
        for (const path of annotationCopies) {
          const list = snapshot.get(path);
          if (annotationIds(list).includes(id)) transaction.update(snapshot.ref, path, list.filter((entry: { id?: unknown } | null) => entry?.id !== id));
        }
      }
    });
    if (!trimmed) return false;
  }

  // A record about several items goes only when none of them can come back.
  const records: DocumentReference[] = [];
  for (const snapshot of provenance) {
    const targets = snapshot.get('targets');
    if (!Array.isArray(targets) || !targets.length) continue;
    const keys = targets.map((target) => `${target?.type}/${target?.id}`);
    if (!keys.some((key) => going.has(key)) || !keys.every((key) => going.has(key) || pastRecovery(key))) continue;
    const others = keys.filter((key) => !going.has(key)).map((key) => {
      const [otherType, otherId] = key.split('/');
      return workspace.collection(homes[otherType].collection).doc(otherId);
    });
    if (others.length && (await db.getAll(...others)).some((other) => other.exists)) continue;
    records.push(snapshot.ref);
  }
  if (!await inBatches(records, WIPE_BATCH, (transaction, batch) => batch.forEach((ref) => transaction.update(ref, {
    precursor: null, userPrompt: FieldValue.delete(), acceptedText: FieldValue.delete(), state: 'target-deleted',
  })))) return false;

  if (!await inBatches(saved.map(({ ref }) => ref), WIPE_BATCH, (transaction, batch) => batch.forEach((ref) => transaction.delete(ref)))) return false;
  const isDeletion = (snapshot: QueryDocumentSnapshot) => ['deleted', 'abandoned'].includes(snapshot.get('eventType'));
  if (!await inBatches(own.filter((snapshot) => !isDeletion(snapshot)).map(({ ref }) => ref), WIPE_BATCH, (transaction, batch) => batch.forEach((ref) => wipe(transaction, ref)))) return false;
  const deletions = own.filter(isDeletion).sort((left, right) => eventTime(left.get('createdAt')) - eventTime(right.get('createdAt')));
  return inBatches(deletions.map(({ ref }) => ref), WIPE_BATCH, (transaction, batch) => batch.forEach((ref) => wipe(transaction, ref)));
}
