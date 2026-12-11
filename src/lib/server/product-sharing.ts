import { createHash, randomBytes } from 'node:crypto';
import { FieldPath, type Firestore, type Transaction } from 'firebase-admin/firestore';
import sanitizeHtml from 'sanitize-html';
import type { z } from 'zod';
import { artifactRecordKey, type Artifact } from '../artifacts';
import {
  publicViewport, scopeRegion, type Publication, type PublicPoint, type PublicSelection,
  type VisibleConnection, type VisiblePoint, type shareCommand,
} from '../product-sharing';
import { ApiError } from './api-error';
import { workspaceCollection } from './product-workspace';
import type { PublicProfileSnapshot } from '../types';

type Command = z.infer<typeof shareCommand>;
type Grant = { id: string; token: string; revision: number; publication: Publication; profileSlug: string | null };
type Projection = { kind: Publication['kind']; title: string; records: VisiblePoint[]; links: VisibleConnection[]; viewport: ReturnType<typeof publicViewport> };

const missingShare = () => new ApiError(404, 'This share is unavailable.', 'share_unavailable');
const changed = () => new ApiError(409, 'This share changed. Review the current preview before publishing.', 'stale_share');
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const shareRef = (db: Firestore, uid: string, id: string) => workspaceCollection(db, uid, 'productShares').doc(id);
const tokenRef = (db: Firestore, token: string) => db.collection('productShareLinks').doc(token);
const hiddenRef = (db: Firestore, uid: string, record: PublicSelection) => workspaceCollection(db, uid, 'productHidden').doc(hash(artifactRecordKey(record)));
const profileFor = (publication: Publication) => publication.kind === 'region' ? null : publication.profileSlug;

function publicText(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function activeProfile(transaction: Transaction, db: Firestore, uid: string, slug: string | null) {
  if (!slug) return true;
  const profile = (await transaction.get(db.collection('publicProfiles').doc(slug))).data();
  return profile?.enabled === true && profile.ownerId === uid;
}

async function visiblePoints(transaction: Transaction, db: Firestore, uid: string, points: PublicPoint[]) {
  const unique = [...new Map(points.map((point) => [artifactRecordKey(point), point])).values()];
  if (!unique.length) return [];
  const refs = unique.flatMap((point) => [
    workspaceCollection(db, uid, point.type === 'concept' ? 'concepts' : 'drafts').doc(point.id),
    hiddenRef(db, uid, point),
  ]);
  const snapshots = await transaction.getAll(...refs);
  return unique.flatMap((point, index): VisiblePoint[] => {
    const data = snapshots[index * 2].data();
    if (!data || data._schemaPlaceholder || snapshots[index * 2 + 1].exists || (point.type === 'work' && data.status !== 'published')) return [];
    const title = publicText(point.type === 'concept' ? data.name : data.title, 200);
    if (!title) return [];
    return [{ ...point, key: artifactRecordKey(point), title, summary: point.type === 'concept' ? publicText(data.description, 500) : '' }];
  });
}

async function atlasLinks(transaction: Transaction, db: Firestore, uid: string, linkIds: string[], records: VisiblePoint[]) {
  if (!linkIds.length || !records.length) return [];
  const eligible = new Set(records.map(({ key }) => key));
  const snapshots = await transaction.getAll(...[...new Set(linkIds)].map((id) => workspaceCollection(db, uid, 'links').doc(id)));
  return snapshots.flatMap((snapshot): VisibleConnection[] => {
    const link = snapshot.data();
    if (!link || link.acceptedByUser !== true) return [];
    const from = artifactRecordKey({ type: link.fromType, id: link.fromId });
    const to = artifactRecordKey({ type: link.toType, id: link.toId });
    return eligible.has(from) && eligible.has(to) ? [{ id: snapshot.id, from, to, label: publicText(link.type, 64) }] : [];
  });
}

async function project(transaction: Transaction, db: Firestore, uid: string, publication: Publication): Promise<Projection | null> {
  if (!await activeProfile(transaction, db, uid, profileFor(publication))) return null;
  if (publication.kind === 'artifact') {
    const artifact = (await transaction.get(workspaceCollection(db, uid, 'artifacts').doc(publication.artifactId))).data() as Artifact | undefined;
    if (!artifact) return null;
    const selected = new Map(publication.records.map((record) => [artifactRecordKey(record), record]));
    const points = artifact.nodes.flatMap(({ record, position }) => {
      const candidate = selected.get(artifactRecordKey(record));
      return candidate ? [{ ...candidate, ...position, regionId: null }] : [];
    });
    const records = await visiblePoints(transaction, db, uid, points);
    const keys = new Set(records.map(({ key }) => key));
    const approvedExplanations = new Map(publication.explanations?.map(({ id, text }) => [id, text]));
    const links = artifact.links.filter(({ id, from, to }) => publication.linkIds.includes(id) && keys.has(from) && keys.has(to))
      .map(({ id, from, to, explanation }) => ({ id, from, to, label: approvedExplanations.get(id) === explanation ? explanation : '' }));
    return { kind: publication.kind, title: artifact.title, records, links, viewport: publicViewport(records) };
  }
  let points: PublicPoint[];
  let linkIds = publication.linkIds;
  if (publication.kind === 'atlas') {
    points = publication.points;
  } else {
    const parent = (await transaction.get(shareRef(db, uid, publication.atlasId))).data() as Grant | undefined;
    if (parent?.publication?.kind !== 'atlas' || !await activeProfile(transaction, db, uid, parent.profileSlug)) return null;
    points = scopeRegion(parent.publication.points, publication.regionId, publication.records);
    const allowedLinks = new Set(parent.publication.linkIds);
    linkIds = linkIds.filter((id) => allowedLinks.has(id));
  }
  const records = await visiblePoints(transaction, db, uid, points);
  const links = await atlasLinks(transaction, db, uid, linkIds, records);
  return { kind: publication.kind, title: publication.title, records, links, viewport: publicViewport(records) };
}

export async function updateProductShare(db: Firestore, uid: string, command: Command) {
  if (command.action === 'hide') {
    const ref = hiddenRef(db, uid, command.record);
    if (command.hidden) {
      await db.runTransaction(async (transaction) => {
        const profiles = await transaction.get(db.collection('publicProfiles').where('ownerId', '==', uid));
        const field = command.record.type === 'concept' ? 'concepts' : 'works';
        for (const snapshot of profiles.docs) {
          const records: unknown = snapshot.get(field);
          if (!Array.isArray(records) || !records.some((item) => item?.id === command.record.id)) continue;
          transaction.update(snapshot.ref, { [field]: records.filter((item) => item?.id !== command.record.id) });
        }
        transaction.set(ref, command.record);
      });
    } else await ref.delete();
    return { hidden: command.hidden };
  }
  const newToken = randomBytes(24).toString('hex');
  return db.runTransaction(async (transaction) => {
    if (command.action === 'preview') {
      const projection = await project(transaction, db, uid, command.publication);
      if (!projection) throw missingShare();
      return { projection, confirmation: hash({ publication: command.publication, projection }) };
    }
    const ref = shareRef(db, uid, command.id);
    const current = (await transaction.get(ref)).data() as Grant | undefined;
    if (command.action === 'revoke') {
      if (!current) return { revoked: true };
      if (current.revision !== command.expectedRevision) throw changed();
      transaction.delete(tokenRef(db, current.token));
      transaction.delete(ref);
      return { revoked: true };
    }
    if ((current?.revision ?? null) !== command.expectedRevision) throw changed();
    const projection = await project(transaction, db, uid, command.publication);
    if (!projection) throw missingShare();
    if (command.confirmation !== hash({ publication: command.publication, projection })) throw changed();
    if (current && current.publication.kind !== command.publication.kind) throw new ApiError(409, 'Create a separate share for this kind of publication.', 'share_kind_changed');
    const grant: Grant = {
      id: command.id, publication: command.publication, profileSlug: profileFor(command.publication),
      revision: (current?.revision ?? 0) + 1, token: current?.token ?? newToken,
    };
    if (!current) transaction.create(tokenRef(db, grant.token), { ownerId: uid, shareId: grant.id });
    transaction.set(ref, grant);
    return grant;
  });
}

export async function readProductShare(db: Firestore, token: string, recordKey?: string) {
  return db.runTransaction(async (transaction) => {
    const locator = (await transaction.get(tokenRef(db, token))).data();
    if (!locator) throw missingShare();
    const grant = (await transaction.get(shareRef(db, locator.ownerId, locator.shareId))).data() as Grant | undefined;
    if (grant?.token !== token) throw missingShare();
    const projection = await project(transaction, db, locator.ownerId, grant.publication);
    if (!projection) throw missingShare();
    if (!recordKey) return projection;
    const record = projection.records.find(({ key }) => key === recordKey);
    if (!record) throw missingShare();
    const detail = (await transaction.get(workspaceCollection(db, locator.ownerId, record.type === 'concept' ? 'concepts' : 'drafts').doc(record.id))).data();
    if (!detail) throw missingShare();
    if (record.type === 'concept') return { ...record, definition: publicText(detail.description, 5000) };
    return {
      ...record,
      contentHtml: sanitizeHtml(publicText(detail.finalContent, 48_000), {
        allowedTags: ['p', 'br', 'em', 'strong', 'ul', 'ol', 'li', 'blockquote', 'h2', 'h3'], allowedAttributes: {},
      }),
    };
  }, { readOnly: true });
}

export async function productProfileShares(db: Firestore, slug: string) {
  return db.runTransaction(async (transaction) => {
    const profile = (await transaction.get(db.collection('publicProfiles').doc(slug))).data();
    if (!profile || profile.enabled !== true || typeof profile.ownerId !== 'string') throw missingShare();
    const results = await transaction.get(workspaceCollection(db, profile.ownerId, 'productShares').where('profileSlug', '==', slug).limit(25));
    const entries = await Promise.all(results.docs.map(async (snapshot) => {
      const { publication, token } = snapshot.data() as Grant;
      if (publication.kind === 'region') return null;
      if (publication.kind === 'atlas') return { token, kind: publication.kind, title: publication.title };
      const artifact = (await transaction.get(workspaceCollection(db, profile.ownerId, 'artifacts').doc(publication.artifactId))).data();
      return artifact ? { token, kind: publication.kind, title: publicText(artifact.title, 120) } : null;
    }));
    return entries.filter((item) => item !== null);
  }, { readOnly: true });
}

export async function workspaceShares(db: Firestore, uid: string) {
  const { docs } = await workspaceCollection(db, uid, 'productShares').orderBy(FieldPath.documentId()).limit(100).get();
  return docs.map((snapshot) => snapshot.data() as Grant);
}

export async function withoutHiddenProfileRecords(db: Firestore, profile: PublicProfileSnapshot, ownerId: string) {
  const selections: PublicSelection[] = [
    ...(profile.concepts ?? []).map(({ id }) => ({ type: 'concept' as const, id })),
    ...(profile.works ?? []).map(({ id }) => ({ type: 'work' as const, id })),
  ];
  if (!selections.length) return profile;
  const snapshots = await db.getAll(...selections.map((record) => hiddenRef(db, ownerId, record)));
  const hidden = new Set(selections.filter((_, index) => snapshots[index].exists).map(artifactRecordKey));
  return {
    ...profile,
    concepts: (profile.concepts ?? []).filter(({ id }) => !hidden.has(artifactRecordKey({ type: 'concept', id }))),
    works: (profile.works ?? []).filter(({ id }) => !hidden.has(artifactRecordKey({ type: 'work', id }))),
  };
}

export async function removeOwnedProductShares(db: Firestore, uid: string) {
  const query = db.collection('productShareLinks').where('ownerId', '==', uid);
  for (;;) {
    const count = await db.runTransaction(async (transaction) => {
      const page = await transaction.get(query.limit(100));
      for (const doc of page.docs) transaction.delete(doc.ref);
      return page.size;
    });
    if (count < 100) return;
  }
}
