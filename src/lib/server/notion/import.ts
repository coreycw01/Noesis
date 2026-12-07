/**
 * Inbound synchronization: Notion → Noesis (the direction that did not exist).
 *
 * Two halves, deliberately separated:
 *
 *  - `discoverImportCandidates` reads rows carrying no Noesis ID and raises one
 *    Attention Center item each. It writes nothing to Firestore records and
 *    nothing to Notion.
 *  - `commitApprovedImport` runs only on the user's approval. It creates the
 *    Noesis record, then writes the identifier back into the Notion row, which
 *    turns the row into an ordinary linked record so no later pass duplicates
 *    it.
 *
 * The order inside the commit matters: Firestore first, Notion second. If the
 * write-back fails, Noesis holds a record whose link is already stored, so the
 * next pass finds the page by its stored link rather than creating a second
 * one. The reverse order could leave a Notion row claiming an identifier for a
 * record that was never created.
 */

import {
  checkImportable,
  importReview,
  importedQuestion,
  IMPORTABLE_COLLECTIONS,
  type DiscoveredAnswer,
  type DiscoveredRow,
} from '@/lib/notion/import-decision';
import { contentHash } from '@/lib/notion/mapping';
import { readNumber, readSelect, readText } from '@/lib/notion/properties';
import { mapInquiry } from '@/lib/notion/mapping';
import {
  NOTION_ENDORSEMENTS,
  NOTION_SCHEMA_VERSION,
  NOTION_STAGES,
  type NotionCollection,
  type NotionEndorsement,
  type NotionLinkRecord,
  type NotionReviewItem,
  type NotionStage,
} from '@/lib/notion/types';
import type { Question } from '@/lib/types';
import {
  queryDataSource,
  retrievePage,
  updatePage,
  type NotionAuth,
  type NotionPage,
} from './client';

/** How many unidentified rows one pass will look at. */
export const MAX_DISCOVERED_ROWS = 100;

export function notionPageUrl(pageId: string) {
  return `https://www.notion.so/${pageId.replace(/-/g, '')}`;
}

/** The two properties that claim a row for a Noesis record, and nothing else. */
function identityProperties(noesisId: string, workspaceId: string) {
  return {
    'Noesis ID': { rich_text: [{ type: 'text', text: { content: noesisId } }] },
    'Workspace ID': { rich_text: [{ type: 'text', text: { content: workspaceId } }] },
  };
}

function asStage(value: string): NotionStage {
  return (NOTION_STAGES as readonly string[]).includes(value) ? (value as NotionStage) : 'Draft';
}

function asEndorsement(value: string): NotionEndorsement {
  return (NOTION_ENDORSEMENTS as readonly string[]).includes(value)
    ? (value as NotionEndorsement)
    : 'Exploring';
}

/** Rows with no Noesis ID: everything Noesis has never seen. */
function unidentifiedFilter() {
  return { property: 'Noesis ID', rich_text: { is_empty: true } };
}

interface AnswerPage extends NotionPage {
  properties: Record<string, unknown>;
}

/**
 * Reads the candidate answers related to one inquiry row.
 *
 * Queried by relation rather than read from the inquiry's own properties,
 * because the relation is the structure that lets each answer keep its own
 * support, objection and consequence.
 *
 * Each row is then retrieved individually: a data-source query under API
 * version 2026-12-01 returns only the title property, so Statement, Support,
 * Objection and Consequence are simply absent from the query response.
 */
async function readCandidateAnswers(
  auth: NotionAuth,
  candidateAnswersDataSourceId: string,
  inquiryPageId: string,
): Promise<DiscoveredAnswer[]> {
  const answers: DiscoveredAnswer[] = [];
  for await (const row of queryDataSource<AnswerPage>(
    auth,
    candidateAnswersDataSourceId,
    { filter: { property: 'Inquiry', relation: { contains: inquiryPageId } } },
    { pageSize: 100, maxPages: 2 },
  )) {
    const page = await retrievePage(auth, row.id) as AnswerPage;
    if (page.archived || page.in_trash) continue;
    const statement = readText(page.properties.Statement) || readText(page.properties.Name);
    if (!statement.trim()) continue;
    const confidence = readNumber(page.properties.Confidence);
    answers.push({
      notionPageId: page.id,
      statement,
      ...(typeof confidence === 'number' ? { confidence } : {}),
      support: readText(page.properties.Support) || undefined,
      objection: readText(page.properties.Objection) || undefined,
      consequence: readText(page.properties.Consequence) || undefined,
    });
  }
  return answers;
}

/**
 * Persistence is injected, exactly as it is for `syncCollection`: this module
 * holds no credentials and talks to no database directly, so the whole inbound
 * path is testable without Firestore and without `server-only`.
 */
export interface DiscoverDependencies {
  auth: NotionAuth;
  dataSourceId: (key: NotionCollection | 'candidateAnswers') => string;
  workspaceId: string;
  /** Items already raised, so the user is not asked twice about one row. */
  readReviewItems: () => Promise<NotionReviewItem[]>;
  /** Stores an item unless it is a duplicate. Returns null when suppressed. */
  raiseReviewItem: (
    item: Omit<NotionReviewItem, 'id' | 'createdAt' | 'updatedAt'>,
    existing: readonly NotionReviewItem[],
  ) => Promise<NotionReviewItem | null>;
}

/** Reads unidentified rows for a collection. No writes of any kind. */
export async function readUnidentifiedRows(
  deps: DiscoverDependencies,
  collection: NotionCollection,
): Promise<DiscoveredRow[]> {
  const rows: DiscoveredRow[] = [];
  const wantAnswers = collection === 'inquiries';

  for await (const row of queryDataSource<AnswerPage>(
    deps.auth,
    deps.dataSourceId(collection),
    { filter: unidentifiedFilter() },
    { pageSize: 50, maxPages: 2 },
  )) {
    if (rows.length >= MAX_DISCOVERED_ROWS) break;
    // Retrieved one by one: a query response carries only the title property
    // under API version 2026-12-01, so every field that decides what this row
    // means — Question, User words, Stage — is missing from the query result.
    const page = await retrievePage(deps.auth, row.id) as AnswerPage;
    if (page.archived || page.in_trash) continue;
    // Re-checked on the way back in: a filter is a request, not a guarantee.
    if (readText(page.properties['Noesis ID']).trim()) continue;

    rows.push({
      collection,
      notionPageId: page.id,
      notionUrl: notionPageUrl(page.id),
      title: readText(page.properties.Name),
      question: readText(page.properties.Question),
      conclusion: readText(page.properties.Conclusion),
      userWords: readText(page.properties['User words']),
      aiAnalysis: readText(page.properties['AI analysis']),
      stage: asStage(readSelect(page.properties.Stage)),
      endorsement: asEndorsement(readSelect(page.properties.Endorsement)),
      lastEditedTime: page.last_edited_time,
      candidateAnswers: wantAnswers
        ? await readCandidateAnswers(deps.auth, deps.dataSourceId('candidateAnswers'), page.id)
        : [],
    });
  }

  return rows;
}

export interface DiscoverOutcome {
  collection: NotionCollection;
  found: number;
  raised: number;
  suppressed: number;
  notImportable: number;
}

/**
 * Finds rows Noesis has never seen and asks the user about each one.
 *
 * Nothing is imported here. A row in Notion is a request: anything with write
 * access to the database can create one, so approval is what turns it into a
 * Noesis record.
 */
export async function discoverImportCandidates(
  deps: DiscoverDependencies,
  collection: NotionCollection,
): Promise<DiscoverOutcome> {
  const outcome: DiscoverOutcome = {
    collection, found: 0, raised: 0, suppressed: 0, notImportable: 0,
  };
  if (!IMPORTABLE_COLLECTIONS.includes(collection)) return outcome;

  const rows = await readUnidentifiedRows(deps, collection);
  outcome.found = rows.length;
  if (!rows.length) return outcome;

  const existing = await deps.readReviewItems();

  for (const row of rows) {
    const check = checkImportable(row);
    if (!check.importable) { outcome.notImportable += 1; continue; }

    const raised = await deps.raiseReviewItem(
      importReview({ workspaceId: deps.workspaceId, row, check }), existing,
    );
    if (raised) { outcome.raised += 1; existing.push(raised); } else outcome.suppressed += 1;
  }

  return outcome;
}

export type ImportCommitStatus =
  | 'imported'
  | 'already_imported'
  | 'row_gone'
  | 'not_importable'
  | 'write_back_failed';

export interface ImportCommitResult {
  status: ImportCommitStatus;
  noesisId?: string;
  notionPageId?: string;
  reason?: string;
}

export interface CommitDependencies extends DiscoverDependencies {
  newId: () => string;
  now: () => string;
  appOrigin: string;
  /** Creates the Noesis record. Called before anything is written to Notion. */
  writeQuestion: (question: Question) => Promise<void>;
  writeLink: (link: NotionLinkRecord) => Promise<void>;
  /** Updates the stored link after the row has been claimed. */
  patchLink: (linkId: string, patch: Partial<NotionLinkRecord>) => Promise<void>;
}

/**
 * Creates the Noesis record for an approved row and claims the row for it.
 *
 * Idempotent on the only thing that matters: if the row already carries a
 * Noesis ID, nothing is created. That makes a double-approval, or a retry after
 * a partial failure, safe.
 */
export async function commitApprovedImport(
  deps: CommitDependencies,
  input: { item: Pick<NotionReviewItem, 'notionPageId'>; collection: NotionCollection },
): Promise<ImportCommitResult> {
  const pageId = input.item.notionPageId;
  if (!pageId) return { status: 'row_gone', reason: 'The review item does not name a Notion page.' };
  if (!IMPORTABLE_COLLECTIONS.includes(input.collection)) {
    return { status: 'not_importable', reason: `${input.collection} rows are not imported.` };
  }

  let page: AnswerPage;
  try {
    page = await retrievePage(deps.auth, pageId) as AnswerPage;
  } catch {
    return { status: 'row_gone', notionPageId: pageId, reason: 'The Notion row could no longer be read.' };
  }
  if (page.archived || page.in_trash) {
    return { status: 'row_gone', notionPageId: pageId, reason: 'The Notion row has been archived.' };
  }

  // The claim check. Re-read here rather than trusted from discovery, because
  // the row may have been imported between the two.
  const claimed = readText(page.properties['Noesis ID']).trim();
  if (claimed) {
    return { status: 'already_imported', noesisId: claimed, notionPageId: pageId };
  }

  const row: DiscoveredRow = {
    collection: input.collection,
    notionPageId: pageId,
    notionUrl: notionPageUrl(pageId),
    title: readText(page.properties.Name),
    question: readText(page.properties.Question),
    conclusion: readText(page.properties.Conclusion),
    userWords: readText(page.properties['User words']),
    aiAnalysis: readText(page.properties['AI analysis']),
    stage: asStage(readSelect(page.properties.Stage)),
    endorsement: asEndorsement(readSelect(page.properties.Endorsement)),
    lastEditedTime: page.last_edited_time,
    candidateAnswers: await readCandidateAnswers(
      deps.auth, deps.dataSourceId('candidateAnswers'), pageId,
    ),
  };

  const check = checkImportable(row);
  if (!check.importable) {
    return { status: 'not_importable', notionPageId: pageId, reason: check.explanation };
  }

  const now = deps.now();
  const noesisId = deps.newId();
  const { question, answerIds } = importedQuestion(row, { now, newId: deps.newId });

  // 1. The record, in the user's own workspace subtree.
  const record: Question = { ...question, id: noesisId };
  await deps.writeQuestion(record);

  // 2. The link, stored before the write-back so a failure at step 3 cannot
  //    produce a duplicate on the next pass.
  const fields = mapInquiry(record, { appOrigin: deps.appOrigin, workspaceId: deps.workspaceId });
  const link: NotionLinkRecord = {
    id: deps.newId(),
    collection: input.collection,
    noesisId,
    workspaceId: deps.workspaceId,
    notionPageId: pageId,
    notionDataSourceId: deps.dataSourceId(input.collection),
    syncedContentHash: await contentHash(fields),
    syncedNoesisUpdatedAt: record.dateUpdated || now,
    syncedNotionEditedAt: page.last_edited_time,
    lastSyncedAt: now,
    lastDirection: 'pull',
    conflictState: 'clean',
    schemaVersion: NOTION_SCHEMA_VERSION,
  };
  await deps.writeLink(link);

  // 3. Claim the row, and each answer row, for the record just created.
  //
  //    Only the two identifiers are written. Writing the full mapped record
  //    back would be destructive: import puts the user's words into an
  //    investigation note, while `mapInquiry` derives "User words" from other
  //    fields entirely, so a full write-back would blank the very text the row
  //    was created to carry.
  //
  //    The link still stores the hash of what Noesis *would* push, and the edit
  //    time the claim produced. The next pass therefore sees no change on either
  //    side and leaves both alone. The two sides read slightly differently until
  //    someone edits one on purpose, which is the honest outcome: a projection
  //    is not a copy, and neither side gets to silently overwrite the other.
  try {
    const updated = await updatePage(deps.auth, pageId, {
      properties: identityProperties(noesisId, deps.workspaceId),
    });
    await deps.patchLink(link.id, {
      syncedNotionEditedAt: updated.last_edited_time,
      lastSyncedAt: deps.now(),
    });

    for (const answer of answerIds) {
      await updatePage(deps.auth, answer.notionPageId, {
        properties: identityProperties(answer.answerId, deps.workspaceId),
      });
    }
  } catch (error) {
    return {
      status: 'write_back_failed',
      noesisId,
      notionPageId: pageId,
      reason: error instanceof Error
        ? `The inquiry was created in Noesis, but the Notion row could not be updated: ${error.message}`
        : 'The inquiry was created in Noesis, but the Notion row could not be updated.',
    };
  }

  return { status: 'imported', noesisId, notionPageId: pageId };
}
