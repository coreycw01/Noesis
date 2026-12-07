import 'server-only';

import type { Firestore } from 'firebase-admin/firestore';
import type { Concept, Practice, PositionVersionRecord, Question, VaultEntry } from '@/lib/types';
import {
  mapConcept,
  mapEvolution,
  mapInquiry,
  mapPosition,
  mapPractice,
  type MappingContext,
} from '@/lib/notion/mapping';
import type { NotionCollection, NotionLinkRecord, NotionRecordFields } from '@/lib/notion/types';
import { NOTION_SOURCE_COLLECTIONS } from '@/lib/notion/types';

/**
 * Server-side reads of the user's workspace.
 *
 * This is the first place in the codebase where the server reads a user's
 * philosophical records: everything else goes through the browser SDK under
 * the owner-only rules. Every read here is scoped to the authenticated uid's
 * own subtree and nothing else.
 */

export interface MappedRecord {
  noesisId: string;
  fields: NotionRecordFields;
  updatedAt: string;
}

function userCollection(db: Firestore, uid: string, name: string) {
  return db.collection(`users/${uid}/${name}`);
}

/** Caps a single sync pass so one run cannot walk an unbounded workspace. */
const MAX_RECORDS_PER_COLLECTION = 500;

export async function readMappedRecords(
  db: Firestore,
  uid: string,
  collection: NotionCollection,
  context: MappingContext,
): Promise<MappedRecord[]> {
  const source = NOTION_SOURCE_COLLECTIONS[collection];
  const snapshot = await userCollection(db, uid, source).limit(MAX_RECORDS_PER_COLLECTION).get();
  const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...(doc.data() as Record<string, unknown>) }));

  switch (collection) {
    case 'concepts':
      return docs.map((doc) => ({
        noesisId: doc.id,
        fields: mapConcept(doc as unknown as Concept, context),
        updatedAt: String((doc as { dateUpdated?: string }).dateUpdated || (doc as { dateCreated?: string }).dateCreated || ''),
      }));
    case 'inquiries':
      return docs.map((doc) => ({
        noesisId: doc.id,
        fields: mapInquiry(doc as unknown as Question, context),
        updatedAt: String((doc as { dateUpdated?: string }).dateUpdated || (doc as { dateCreated?: string }).dateCreated || ''),
      }));
    case 'positions':
      return docs.map((doc) => ({
        noesisId: doc.id,
        fields: mapPosition(doc as unknown as VaultEntry, context),
        updatedAt: String((doc as { dateUpdated?: string }).dateUpdated || ''),
      }));
    case 'practices':
      return docs.map((doc) => ({
        noesisId: doc.id,
        fields: mapPractice(doc as unknown as Practice, context),
        updatedAt: String((doc as { dateUpdated?: string }).dateUpdated || ''),
      }));
    case 'evolution':
      return readEvolutionRecords(db, uid, docs as unknown as PositionVersionRecord[], context);
    default:
      return [];
  }
}

/**
 * Evolution needs the revised side of each change, which a single snapshot does
 * not carry. Snapshots are grouped by position and ordered by date; each one's
 * revised text is the next snapshot's, or the position's current statement for
 * the most recent.
 */
async function readEvolutionRecords(
  db: Firestore,
  uid: string,
  versions: PositionVersionRecord[],
  context: MappingContext,
): Promise<MappedRecord[]> {
  const byPosition = new Map<string, PositionVersionRecord[]>();
  for (const version of versions) {
    const list = byPosition.get(version.positionId) || [];
    list.push(version);
    byPosition.set(version.positionId, list);
  }

  const positionIds = [...byPosition.keys()];
  const positions = new Map<string, VaultEntry>();
  await Promise.all(positionIds.map(async (positionId) => {
    const doc = await db.doc(`users/${uid}/vault/${positionId}`).get();
    if (doc.exists) positions.set(positionId, { id: doc.id, ...(doc.data() as object) } as VaultEntry);
  }));

  const records: MappedRecord[] = [];
  for (const [positionId, list] of byPosition) {
    const ordered = [...list].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const position = positions.get(positionId);
    ordered.forEach((version, index) => {
      const next = ordered[index + 1];
      const revisedStatement = next?.description || position?.statement || '';
      // A snapshot with nothing after it and no current statement describes no
      // change, so it is not an Evolution row.
      if (!revisedStatement || revisedStatement === version.description) return;
      records.push({
        noesisId: version.id,
        fields: mapEvolution(
          { version, revisedStatement, positionTitle: position?.title || '' },
          context,
        ),
        updatedAt: String(version.date || ''),
      });
    });
  }
  return records;
}

/* ------------------------------------------------------------------- links */

export async function readLinks(db: Firestore, uid: string, collection: NotionCollection) {
  const snapshot = await userCollection(db, uid, 'notionLinks')
    .where('collection', '==', collection)
    .limit(MAX_RECORDS_PER_COLLECTION)
    .get();
  return snapshot.docs.map((doc) => ({ ...(doc.data() as NotionLinkRecord), id: doc.id }));
}

export async function writeLink(db: Firestore, uid: string, link: NotionLinkRecord) {
  const data: Record<string, unknown> = { ...link, userId: uid };
  // Firestore rejects an explicit undefined.
  for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
  await db.doc(`users/${uid}/notionLinks/${link.id}`).set(data, { merge: true });
}

/** The workspace identifier carried on every synced record (spec §10). */
export function workspaceIdFor(uid: string) {
  // One workspace per account today. Keeping the value derived rather than
  // hard-coded means additional workspaces need no data migration later.
  return `noesis:${uid}`;
}
