/**
 * The synchronization engine (spec §11).
 *
 * Dependencies are injected so the engine can be tested without Firestore or
 * the network. What it guarantees:
 *
 *  - No duplicates. Before creating a page it looks for one already carrying
 *    this record's Noesis ID and adopts it (acceptance test 2).
 *  - No sync loops. A push writes the hash it just sent into the link, so the
 *    write it caused is not read back as a change.
 *  - No silent overwrites. A change on both sides becomes a conflict the user
 *    resolves; the engine picks no winner (acceptance test 10).
 *  - Nothing is deleted. A record gone from Noesis leaves its Notion page
 *    alone and is reported.
 *
 * The profile is unreachable from here: it is not a NotionCollection.
 */

import { contentHash } from '@/lib/notion/mapping';
import { noesisIdFilter, notionProperties, overflowBlocks, readNoesisId, readWorkspaceId } from '@/lib/notion/payload';
import { conflictStateFor, decideSync, syncedLink, type SyncAction } from '@/lib/notion/sync-decision';
import {
  NOTION_SCHEMA_VERSION,
  type NotionCollection,
  type NotionLinkRecord,
  type NotionRecordFields,
} from '@/lib/notion/types';
import {
  createPage,
  queryDataSource,
  retrievePage,
  updatePage,
  NotionApiError,
  type NotionAuth,
  type NotionPage,
} from './client';

export interface SyncDependencies {
  auth: NotionAuth;
  dataSourceId: (collection: NotionCollection) => string;
  /** Mapped records for a collection, read from Firestore by the caller. */
  readRecords: (collection: NotionCollection) => Promise<Array<{
    noesisId: string;
    fields: NotionRecordFields;
    updatedAt: string;
  }>>;
  readLinks: (collection: NotionCollection) => Promise<NotionLinkRecord[]>;
  writeLink: (link: NotionLinkRecord) => Promise<void>;
  /** Called when a record changed on both sides. The engine writes nothing. */
  onConflict: (input: { link: NotionLinkRecord; reason: string }) => Promise<void>;
  workspaceId: string;
  newId: () => string;
  now: () => string;
}

export interface SyncOutcome {
  collection: NotionCollection;
  created: number;
  pushed: number;
  adopted: number;
  conflicts: number;
  unchanged: number;
  failed: Array<{ noesisId: string; reason: string }>;
  /** Pages in Notion with no matching Noesis record. Reported, never deleted. */
  orphanedPages: string[];
}

function emptyOutcome(collection: NotionCollection): SyncOutcome {
  return {
    collection,
    created: 0, pushed: 0, adopted: 0, conflicts: 0, unchanged: 0,
    failed: [], orphanedPages: [],
  };
}

/**
 * Finds a page already carrying this Noesis ID, so nothing is duplicated.
 *
 * The filter runs server-side against the real values, but the rows a query
 * returns carry only the title property under API version 2026-12-01 — every
 * other property is omitted from the response. The re-check below therefore
 * reads a freshly retrieved page rather than the query row: against the trimmed
 * row it would compare `undefined`, fail every time, and this function would
 * report no match for a page that exists, which is precisely how a duplicate
 * gets created.
 */
async function findExistingPage(
  deps: SyncDependencies,
  dataSourceId: string,
  noesisId: string,
): Promise<NotionPage | null> {
  for await (const row of queryDataSource<NotionPage>(
    deps.auth,
    dataSourceId,
    { filter: noesisIdFilter(noesisId, deps.workspaceId) },
    { pageSize: 2, maxPages: 1 },
  )) {
    const page = await retrievePage(deps.auth, row.id);
    if (page.archived || page.in_trash) continue;
    // Re-checked on the way back in: a filter is a request, not a guarantee.
    if (readNoesisId(page.properties) === noesisId
      && readWorkspaceId(page.properties) === deps.workspaceId) return page;
  }
  return null;
}

async function remoteStateFor(deps: SyncDependencies, link: NotionLinkRecord) {
  try {
    const page = await retrievePage(deps.auth, link.notionPageId);
    return {
      exists: !(page.archived || page.in_trash),
      archived: Boolean(page.archived || page.in_trash),
      lastEditedTime: page.last_edited_time,
    };
  } catch (error) {
    if (error instanceof NotionApiError && error.status === 404) {
      return { exists: false, archived: true, lastEditedTime: '' };
    }
    throw error;
  }
}

function newLink(input: {
  collection: NotionCollection;
  noesisId: string;
  workspaceId: string;
  notionPageId: string;
  notionDataSourceId: string;
  id: string;
}): NotionLinkRecord {
  return {
    ...input,
    syncedContentHash: '',
    syncedNoesisUpdatedAt: '',
    syncedNotionEditedAt: '',
    lastSyncedAt: '',
    lastDirection: 'none',
    conflictState: 'clean',
    schemaVersion: NOTION_SCHEMA_VERSION,
  };
}

/**
 * Pushes one collection. Pull is handled separately: a Notion-side edit is
 * surfaced for review rather than written straight back into Noesis, because
 * the Notion row is a projection and not every property maps home cleanly.
 */
export async function syncCollection(
  deps: SyncDependencies,
  collection: NotionCollection,
): Promise<SyncOutcome> {
  const outcome = emptyOutcome(collection);
  const dataSourceId = deps.dataSourceId(collection);
  const [records, links] = await Promise.all([deps.readRecords(collection), deps.readLinks(collection)]);
  const linksByRecord = new Map(links.map((link) => [link.noesisId, link]));
  const seenPages = new Set<string>();

  for (const record of records) {
    try {
      const hash = await contentHash(record.fields);
      let link = linksByRecord.get(record.noesisId) ?? null;

      // Adopt an existing row rather than creating a second one. This also
      // repairs a link lost to a failed write on an earlier pass.
      if (!link) {
        const existing = await findExistingPage(deps, dataSourceId, record.noesisId);
        if (existing) {
          link = newLink({
            collection,
            noesisId: record.noesisId,
            workspaceId: deps.workspaceId,
            notionPageId: existing.id,
            notionDataSourceId: dataSourceId,
            id: deps.newId(),
          });
          // Adopting records the page's current edit time so an edit made
          // before adoption is not misread as a change caused by this sync.
          link.syncedNotionEditedAt = existing.last_edited_time;
          await deps.writeLink(link);
          outcome.adopted += 1;
        }
      }

      const remote = link && link.notionPageId ? await remoteStateFor(deps, link) : null;
      if (link?.notionPageId) seenPages.add(link.notionPageId);

      const decision = decideSync({
        link,
        local: { contentHash: hash, updatedAt: record.updatedAt },
        remote,
      });

      await applyDecision(deps, {
        decision: decision.action,
        reason: decision.reason,
        collection,
        dataSourceId,
        record,
        hash,
        link,
        outcome,
      });
    } catch (error) {
      outcome.failed.push({
        noesisId: record.noesisId,
        reason: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  // A link whose record no longer exists in Noesis. The page is left exactly
  // as it is: deletion is destructive and needs the user (spec §11).
  for (const link of links) {
    if (!records.some((record) => record.noesisId === link.noesisId) && link.notionPageId) {
      outcome.orphanedPages.push(link.notionPageId);
    }
  }

  return outcome;
}

async function applyDecision(
  deps: SyncDependencies,
  input: {
    decision: SyncAction;
    reason: string;
    collection: NotionCollection;
    dataSourceId: string;
    record: { noesisId: string; fields: NotionRecordFields; updatedAt: string };
    hash: string;
    link: NotionLinkRecord | null;
    outcome: SyncOutcome;
  },
) {
  const { decision, record, hash, link, outcome } = input;
  const identity = { noesisId: record.noesisId, workspaceId: deps.workspaceId };

  if (decision === 'none') { outcome.unchanged += 1; return; }

  if (decision === 'conflict' || decision === 'resolve-pending') {
    outcome.conflicts += 1;
    if (link) {
      const flagged: NotionLinkRecord = {
        ...link,
        conflictState: conflictStateFor(decision),
        lastError: input.reason,
      };
      await deps.writeLink(flagged);
      await deps.onConflict({ link: flagged, reason: input.reason });
    }
    return;
  }

  if (decision === 'create') {
    const page = await createPage(deps.auth, {
      parent: { data_source_id: input.dataSourceId },
      properties: notionProperties(record.fields, identity),
      children: overflowBlocks(record.fields) as unknown[],
    });
    await deps.writeLink(syncedLink(
      newLink({
        collection: input.collection,
        noesisId: record.noesisId,
        workspaceId: deps.workspaceId,
        notionPageId: page.id,
        notionDataSourceId: input.dataSourceId,
        id: deps.newId(),
      }),
      {
        contentHash: hash,
        noesisUpdatedAt: record.updatedAt,
        // Recording the edit time the write produced is what stops the next
        // pass reading our own write as a Notion-side change.
        notionEditedAt: page.last_edited_time,
        direction: 'push',
        at: deps.now(),
      },
    ));
    outcome.created += 1;
    return;
  }

  if (decision === 'push' && link) {
    const page = await updatePage(deps.auth, link.notionPageId, {
      properties: notionProperties(record.fields, identity),
    });
    await deps.writeLink(syncedLink(link, {
      contentHash: hash,
      noesisUpdatedAt: record.updatedAt,
      notionEditedAt: page.last_edited_time,
      direction: 'push',
      at: deps.now(),
    }));
    outcome.pushed += 1;
    return;
  }

  if (decision === 'pull' && link) {
    // An authorized Notion edit is real information, but writing it straight
    // back into Noesis would let a projection overwrite the source record.
    // It is raised for review instead.
    outcome.conflicts += 1;
    await deps.onConflict({ link, reason: input.reason });
  }
}
