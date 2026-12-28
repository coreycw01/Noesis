import { FieldPath, FieldValue, type DocumentData, type DocumentReference, type Firestore, type Transaction } from 'firebase-admin/firestore';
import type { z } from 'zod';
import { artifactRecordKey, prepareArtifactSave, type Artifact } from '../artifacts';
import { crucibleMatchesPosition, prepareCrucibleRevision, startCrucible, type CrucibleSession } from '../crucible';
import { thinkingHistoryDate } from '../evolution-history';
import {
  capsuleReady, contextualThoughtGamePrompts, type artifactInput, type capsuleInput, type CollectionReference,
  type crucibleInput, type echoInput, type reflectionInput, type roomFindingInput, type thoughtGameInput,
  type worldDecisionInput,
} from '../product-records';
import type { VaultEntry } from '../types';
import { worldScenario } from '../worlds';
import { ApiError } from './api-error';

export const productCollections = {
  artifacts: 'artifacts', crucible: 'crucibleSessions', thoughtgames: 'thoughtGameSessions', mirror: 'reflections',
  echoes: 'echoes', capsules: 'timeCapsules', worlds: 'worldDecisions',
} as const;

export type ProductArea = keyof typeof productCollections;
type Stored = { id: string; recordRevision: number; dateCreated: string; dateUpdated: string };
type SaveIdentity = { id: string; expectedRevision: number | null };
export type ProductReader = { getAll(...refs: DocumentReference[]): Promise<FirebaseFirestore.DocumentSnapshot[]> };

const unavailable = () => new ApiError(404, 'This record is unavailable.', 'record_unavailable');
const sealed = () => new ApiError(409, 'This capsule is sealed until its date. It can be read and changed once it opens.', 'capsule_sealed');
const stale = () => new ApiError(409, 'This record changed. Open the latest version and try again.', 'stale_record');

export function workspaceCollection(db: Firestore, uid: string, name: string) {
  return db.collection('users').doc(uid).collection(name);
}

const recordPaths = {
  concept: { collection: 'concepts', title: 'name' }, inquiry: { collection: 'questions', title: 'text' },
  position: { collection: 'vault', title: 'title' }, practice: { collection: 'practices', title: 'title' },
  work: { collection: 'drafts', title: 'title' }, source: { collection: 'media', title: 'title' },
  annotation: { collection: 'annotations', title: 'text' },
} as const;

export async function resolveProductRecords(reader: ProductReader, db: Firestore, uid: string, refs: CollectionReference[]) {
  const paths = new Map<string, DocumentReference>();
  for (const record of refs) {
    const ref = workspaceCollection(db, uid, recordPaths[record.type].collection).doc(record.id);
    paths.set(ref.path, ref);
    if (record.type === 'annotation') {
      const source = workspaceCollection(db, uid, 'media').doc(record.annotationSourceId);
      paths.set(source.path, source);
    }
  }
  if (!paths.size) return [];
  const documents = new Map((await reader.getAll(...paths.values())).map((snapshot) => [snapshot.ref.path, snapshot.data()]));
  return refs.map((record) => {
    const { collection, title } = recordPaths[record.type];
    let data = documents.get(workspaceCollection(db, uid, collection).doc(record.id).path);
    if (record.type === 'annotation') {
      const parent = documents.get(workspaceCollection(db, uid, 'media').doc(record.annotationSourceId).path);
      const legacy = Array.isArray(parent?.annotations) ? parent.annotations.find((item) => item?.id === record.id) : undefined;
      data = parent ? (data?.sourceId === record.annotationSourceId ? data : legacy) : undefined;
    }
    const value: unknown = data?.[title];
    return { record, title: typeof value === 'string' ? value.slice(0, 250) : '', available: Boolean(data && !data._schemaPlaceholder) };
  });
}

async function saveProduct<T extends DocumentData>(
  db: Firestore, uid: string, area: ProductArea, input: SaveIdentity,
  save: (transaction: Transaction, current: (Stored & DocumentData) | undefined, identity: Stored) => Promise<T>,
) {
  const ref = workspaceCollection(db, uid, productCollections[area]).doc(input.id);
  const now = new Date().toISOString();
  try {
    return await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const current = snapshot.data() as (Stored & DocumentData) | undefined;
      if ((current?.recordRevision ?? null) !== input.expectedRevision) throw stale();
      const identity = { id: ref.id, dateCreated: current?.dateCreated ?? now, dateUpdated: now, recordRevision: (current?.recordRevision ?? 0) + 1 };
      const record = { ...await save(transaction, current, identity), ...identity };
      transaction.set(ref, record);
      return record;
    });
  } catch (error) {
    const transactionError = error as { code?: number; details?: string };
    if (transactionError.code !== 10 && !(transactionError.code === 3 && transactionError.details === 'Transaction is invalid or closed.')) throw error;
    const observed = await ref.get();
    if ((observed.get('recordRevision') ?? null) !== input.expectedRevision) throw stale();
    throw new ApiError(503, 'The record is busy. Try saving again.', 'workspace_busy', 1);
  }
}

export function saveProductArtifact(db: Firestore, uid: string, input: z.infer<typeof artifactInput>) {
  return saveProduct(db, uid, 'artifacts', input, async (transaction, current, identity) => {
    const { title, nodes, links } = input;
    const crescentMode = input.crescentMode ?? current?.crescentMode;
    /* The look is the person's own, so an edit that does not mention it keeps
       what they last chose. */
    const look = (input.look ?? current?.look) as Artifact['look'];
    let artifact: Artifact;
    try { artifact = prepareArtifactSave({ ...identity, title, nodes, links, ...(crescentMode ? { crescentMode } : {}), ...(look ? { look } : {}) }, identity.dateUpdated); }
    catch (error) { throw new ApiError(400, (error as Error).message, 'invalid_artifact'); }
    if (new Set(links.map(({ id }) => id)).size !== links.length) throw new ApiError(400, 'Each connection needs a distinct ID.', 'invalid_artifact');
    const saved = new Set(((current?.nodes ?? []) as Artifact['nodes']).map(({ record }) => artifactRecordKey(record)));
    const newReferences = input.nodes.map(({ record }) => record).filter((record) => !saved.has(artifactRecordKey(record)));
    const oldPraxis: string[] = current?.praxisIds ?? [];
    const praxisIds = [...new Set(input.praxisIds ?? oldPraxis)];
    const newPraxis = praxisIds.filter((id) => !oldPraxis.includes(id)).map((id) => ({ type: 'practice' as const, id }));
    if ((await resolveProductRecords(transaction, db, uid, [...newReferences, ...newPraxis])).some(({ available }) => !available)) throw unavailable();
    return { ...artifact, praxisIds };
  });
}

export function saveProductCrucible(db: Firestore, uid: string, input: z.infer<typeof crucibleInput>) {
  return saveProduct(db, uid, 'crucible', input, async (transaction, current, identity) => {
    const positionRef = workspaceCollection(db, uid, 'vault').doc(input.positionId);
    const positionData = (await transaction.get(positionRef)).data() as VaultEntry | undefined;
    const position = positionData && { ...positionData, id: positionRef.id, dateUpdated: positionData.dateUpdated ?? '' };
    if (!current && !position?.statement?.trim()) throw unavailable();
    if (current && (current.positionId !== input.positionId || current.outcome !== 'draft')) throw stale();
    const origin = current as (Stored & CrucibleSession) | undefined ?? startCrucible(input.id, position!);
    const { assumptions, support, challenge, reconsideration, revision, outcome, previewedRevision } = input;
    const session = { ...origin, assumptions, support, challenge, reconsideration, revision };
    if (outcome === 'applied') {
      if (!current || previewedRevision !== revision.trim() || current.revision.trim() !== previewedRevision) {
        throw new ApiError(400, 'Save, review, and confirm the proposed revision before applying.', 'approval_required');
      }
      if (!position || !crucibleMatchesPosition(session, position)) throw stale();
      let requested: ReturnType<typeof prepareCrucibleRevision>;
      try { requested = prepareCrucibleRevision(session, position, uid, identity.dateUpdated); }
      catch (error) { throw new ApiError(400, (error as Error).message, 'invalid_revision'); }
      const { patch, version } = requested;
      const before = { statement: session.originalStatement };
      const after = { statement: patch.statement };
      transaction.update(positionRef, { ...patch, serverUpdatedAt: FieldValue.serverTimestamp() });
      transaction.create(workspaceCollection(db, uid, 'positionVersions').doc(version.id), version);
      transaction.create(workspaceCollection(db, uid, 'thinkingEvents').doc(version.id), {
        id: version.id, eventId: version.id, idempotencyKey: version.id, sourceActionId: session.id,
        schemaVersion: 2, userId: uid, actorId: uid, entityId: position.id, targetId: position.id,
        entityType: 'position', targetType: 'position', eventType: 'position_revised', actionType: 'position_revised',
        origin: 'user', sourceType: 'user', visibility: 'private', importance: 'medium',
        summary: `Position revised in Crucible: ${position.title}`.slice(0, 2000),
        before, after, diff: { statement: { before: before.statement, after: after.statement } },
        changedFields: ['statement'], createdAt: FieldValue.serverTimestamp(),
      });
    }
    return { ...session, outcome };
  });
}

export function saveProductReflection(db: Firestore, uid: string, input: z.infer<typeof reflectionInput>) {
  return saveProduct(db, uid, 'mirror', input, async (transaction) => {
    const { title, body, references } = input;
    if ((await resolveProductRecords(transaction, db, uid, references)).some(({ available }) => !available)) throw unavailable();
    return { title, body, references };
  });
}

/* A finding kept from a round card. The record it was about is checked the
   same way a contextual round checks its own, and its title is captured so the
   kept line still reads after the record is renamed. */
function saveRoomFinding(db: Firestore, uid: string, input: z.infer<typeof roomFindingInput>) {
  return saveProduct(db, uid, 'thoughtgames', input, async (transaction, current) => {
    const { form, kind, text, prompt, game, source, answers, round } = input;
    if (current && current.form !== 'finding') throw stale();
    let anchor = typeof current?.anchor === 'string' ? current.anchor : '';
    if (source) {
      const [resolved] = await resolveProductRecords(transaction, db, uid, [source]);
      if (!resolved?.available) throw unavailable();
      anchor = resolved.title;
    }
    return { form, kind, text, prompt, game, ...(source ? { source, anchor } : {}), ...(answers ? { answers } : {}), ...(round ? { round } : {}) };
  });
}

export function saveContextualThoughtGame(db: Firestore, uid: string, input: z.infer<typeof thoughtGameInput>) {
  if ('form' in input) return saveRoomFinding(db, uid, input);
  return saveProduct(db, uid, 'thoughtgames', input, async (transaction, current) => {
    const { source, answers, complete } = input;
    if (current && (current.form === 'finding' || artifactRecordKey(current.source) !== artifactRecordKey(source) || current.complete)) throw stale();
    const prompts = contextualThoughtGamePrompts[source.type];
    if (current) return { source, anchor: current.anchor, prompts, answers, complete };
    const { collection, title } = recordPaths[source.type];
    const data = (await transaction.get(workspaceCollection(db, uid, collection).doc(source.id))).data();
    if (!data || typeof data[title] !== 'string' || !data[title].trim()) throw unavailable();
    const supporting = source.type === 'concept' ? data.description : source.type === 'practice' ? data.hypothesis : data.answer;
    return { source, anchor: { title: data[title].slice(0, 5000), supporting: typeof supporting === 'string' ? supporting.slice(0, 5000) : '' }, prompts, answers, complete };
  });
}

export function saveProductEcho(db: Firestore, uid: string, input: z.infer<typeof echoInput>) {
  return saveProduct(db, uid, 'echoes', input, async (transaction, current) => {
    if (current && current.eventId !== input.eventId) throw stale();
    const { eventId, reflection } = input;
    const event = (await transaction.get(workspaceCollection(db, uid, 'thinkingEvents').doc(eventId))).data();
    const time = thinkingHistoryDate(event?.createdAt);
    if (!event || typeof event.summary !== 'string' || !Number.isFinite(time) || time <= 0) throw unavailable();
    return { eventId, occurredAt: new Date(time).toISOString(), summary: event.summary.slice(0, 2000), reflection };
  });
}

export async function saveProductCapsule(db: Firestore, uid: string, input: z.infer<typeof capsuleInput>) {
  const { title, body, revisitDate, timeZone } = input;
  // A capsule is sealed until its date: it can be written once, then it waits.
  // Editing it before it opens would make it a draft rather than a letter.
  const record = await saveProduct(db, uid, 'capsules', input, async (_transaction, current) => {
    if (current && !capsuleReady(current.revisitDate, current.timeZone, new Date())) throw sealed();
    return { title, body, revisitDate, timeZone };
  });
  return { ...record, ready: capsuleReady(revisitDate, timeZone, new Date()) };
}

export function saveWorldDecision(db: Firestore, uid: string, input: z.infer<typeof worldDecisionInput>) {
  const { action, rationale } = input;
  return saveProduct(db, uid, 'worlds', input, async () => ({ scenarioId: worldScenario.id, action, rationale, result: worldScenario.actions[action] }));
}

export async function readProduct(db: Firestore, uid: string, area: ProductArea, id: string) {
  const record = (await workspaceCollection(db, uid, productCollections[area]).doc(id).get()).data();
  if (!record) throw unavailable();
  if (area === 'crucible') {
    const positionRef = workspaceCollection(db, uid, 'vault').doc(record.positionId);
    const positionData = (await positionRef.get()).data() as VaultEntry | undefined;
    const position = positionData && { ...positionData, id: positionRef.id, dateUpdated: positionData.dateUpdated ?? '' };
    return { ...record, sourceState: !position ? 'unavailable' : crucibleMatchesPosition(record as CrucibleSession, position) ? 'current' : 'changed' };
  }
  if (area === 'artifacts' || area === 'mirror') {
    const refs: CollectionReference[] = area === 'artifacts'
      ? [...record.nodes.map((node: { record: CollectionReference }) => node.record), ...(record.praxisIds ?? []).map((id: string) => ({ id, type: 'practice' as const }))]
      : record.references;
    return { ...record, sources: await resolveProductRecords(db, db, uid, refs) };
  }
  return area === 'capsules' ? { ...record, ready: capsuleReady(record.revisitDate, record.timeZone, new Date()) } : record;
}

/* An Artifact is drawn from its own records and the look chosen for it, so the
   shelf of Artifacts carries them. Records and connections are bounded by
   ARTIFACT_NODE_LIMIT and ARTIFACT_LINK_LIMIT. */
export function artifactListItem(id: string, data: Record<string, unknown>) {
  const { dateCreated, dateUpdated, recordRevision, title, nodes, links, crescentMode, look } = data;
  return {
    id, dateCreated, dateUpdated, recordRevision, title, nodes: nodes ?? [], links: links ?? [],
    ...(crescentMode ? { crescentMode } : {}), ...(look ? { look } : {}),
  };
}

export async function listProduct(db: Firestore, uid: string, area: ProductArea, after?: string, positionId?: string) {
  const collection = workspaceCollection(db, uid, productCollections[area]);
  const scope = area === 'crucible' && positionId ? collection.where('positionId', '==', positionId) : collection;
  const query = scope.orderBy(FieldPath.documentId());
  const { docs } = await (after ? query.startAfter(after) : query).limit(26).get();
  const records = docs.slice(0, 25).map((doc) => {
    const data = doc.data();
    const { id, dateCreated, dateUpdated, recordRevision } = data;
    const common = { id, dateCreated, dateUpdated, recordRevision };
    if (area === 'crucible') return { ...common, positionId: data.positionId, outcome: data.outcome };
    /* A kept finding is its own line, so the shelf and the inquiry's Pull
       drawer need the line itself, not only that a record exists. Each field
       is bounded by roomFindingInput, so the page stays small. A contextual
       round keeps the shape it had. */
    if (area === 'thoughtgames') return data.form === 'finding'
      ? { ...common, form: data.form, kind: data.kind, text: data.text, prompt: data.prompt, game: data.game,
          ...(data.source ? { source: data.source, anchor: data.anchor ?? '' } : {}),
          ...(data.answers ? { answers: data.answers } : {}), ...(data.round ? { round: data.round } : {}) }
      : { ...common, source: data.source, complete: data.complete };
    if (area === 'echoes') return { ...common, eventId: data.eventId, summary: data.summary, occurredAt: data.occurredAt };
    if (area === 'capsules') return { ...common, title: data.title, revisitDate: data.revisitDate, timeZone: data.timeZone, ready: capsuleReady(data.revisitDate, data.timeZone, new Date()) };
    if (area === 'worlds') return { ...common, scenarioId: data.scenarioId, action: data.action };
    if (area === 'artifacts') return artifactListItem(doc.id, data);
    return { ...common, title: data.title };
  });
  return { records, next: docs.length > 25 ? docs[24].id : null };
}

export async function deleteProduct(db: Firestore, uid: string, area: ProductArea, input: SaveIdentity) {
  const ref = workspaceCollection(db, uid, productCollections[area]).doc(input.id);
  await db.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data();
    if (!current) return;
    if (current.recordRevision !== input.expectedRevision) throw stale();
    if (area === 'crucible' && current.outcome === 'applied') throw new ApiError(409, 'This session is part of the Position history.', 'record_in_history');
    transaction.delete(ref);
  });
}
