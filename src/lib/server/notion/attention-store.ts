import 'server-only';

import { randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { dedupeKeyFor, deferUntil, shouldRaise } from '@/lib/notion/attention';
import type { NotionLinkRecord, NotionReviewItem } from '@/lib/notion/types';
import { COLLECTION_LABELS } from '@/lib/notion/mapping';

/**
 * Persistence for Attention Center items.
 *
 * Attention in the rest of the app is derived on the fly from collection state
 * (deriveWorkspaceAttention). These items are different: they have to remember
 * that the user already dismissed or deferred an observation, so they are
 * stored rather than recomputed (spec §8).
 */

const MAX_OPEN_ITEMS = 500;

export async function readReviewItems(db: Firestore, uid: string): Promise<NotionReviewItem[]> {
  const snapshot = await db.collection(`users/${uid}/attention`).limit(MAX_OPEN_ITEMS).get();
  return snapshot.docs.map((doc) => ({ ...(doc.data() as NotionReviewItem), id: doc.id }));
}

type NewItem = Omit<NotionReviewItem, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Stores an observation unless the user has already seen or settled it.
 * Returns the stored item, or null when it was suppressed.
 */
export async function raiseReviewItem(
  db: Firestore,
  uid: string,
  item: NewItem,
  existing?: readonly NotionReviewItem[],
): Promise<NotionReviewItem | null> {
  const current = existing ?? await readReviewItems(db, uid);
  const decision = shouldRaise(item.dedupeKey, current);
  if (!decision.raise) return null;

  const now = new Date().toISOString();
  // A deferral that has run out reopens the item it already has, so the user
  // sees one history rather than a fresh duplicate each time it returns.
  const id = decision.existingId || randomUUID();
  const record: NotionReviewItem = {
    ...item,
    id,
    decision: 'Pending',
    snoozedUntil: undefined,
    createdAt: current.find((entry) => entry.id === id)?.createdAt || now,
    updatedAt: now,
  };

  const data: Record<string, unknown> = { ...record, userId: uid };
  for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
  await db.doc(`users/${uid}/attention/${id}`).set(data, { merge: true });
  return record;
}

/** Records a sync conflict as something the user is asked to resolve. */
export async function recordConflict(
  db: Firestore,
  uid: string,
  input: { link: NotionLinkRecord; reason: string; workspaceId: string },
) {
  const label = COLLECTION_LABELS[input.link.collection];
  const subject = `conflict:${input.link.collection}:${input.link.noesisId}`;
  await raiseReviewItem(db, uid, {
    reviewId: `conflict-${input.link.collection}-${input.link.noesisId}`,
    workspaceId: input.workspaceId,
    kind: 'Qualification',
    priority: 'High',
    decision: 'Pending',
    name: `Conflicting edit in ${label}`,
    evidence: input.reason,
    proposedChange: '',
    sourceUrl: '',
    comparisonUrl: `https://www.notion.so/${input.link.notionPageId.replace(/-/g, '')}`,
    userDecision: '',
    decisionDate: '',
    dedupeKey: dedupeKeyFor({ kind: 'Qualification', workspaceId: input.workspaceId, subject }),
  });
}

export type ReviewDecision = 'Discussing' | 'Approved' | 'Rejected' | 'Deferred';

/**
 * Records the user's decision on an item. Deferring sets the date after which
 * it may be raised again; dismissing it as rejected silences it for good.
 */
export async function decideReviewItem(
  db: Firestore,
  uid: string,
  input: { itemId: string; decision: ReviewDecision; note?: string; deferDays?: number },
) {
  const ref = db.doc(`users/${uid}/attention/${input.itemId}`);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;

  const now = new Date().toISOString();
  const update: Record<string, unknown> = {
    decision: input.decision,
    userDecision: input.note || '',
    decisionDate: now,
    updatedAt: now,
  };
  if (input.decision === 'Deferred') update.snoozedUntil = deferUntil(input.deferDays);

  await ref.set(update, { merge: true });
  return { ...(snapshot.data() as NotionReviewItem), ...update, id: input.itemId } as NotionReviewItem;
}
