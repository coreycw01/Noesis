/**
 * Live sync verification against the real Notion workspace (spec §12, tests
 * 2, 3 and 11). Unlike tests/logic/notion-sync.test.ts, which uses a fake
 * Notion, this drives the real sync engine against api.notion.com.
 *
 * It writes one clearly-labelled record into the Concepts database, runs a
 * second pass to prove nothing is duplicated and nothing is rewritten, checks
 * that a verbatim quotation survives the round trip unaltered, and then
 * archives the page it created so the workspace is left as it was found.
 *
 * Run: NOTION_API_TOKEN=... npx tsx scripts/notion-live-sync-check.ts
 */

import { EnvHttpProxyAgent, setGlobalDispatcher } from 'undici';
import { syncCollection, type SyncDependencies } from '../src/lib/server/notion/sync';
import { dataSourceId, notionApiVersion } from '../src/lib/server/notion/resource-ids';
import { retrievePage, updatePage, type NotionAuth } from '../src/lib/server/notion/client';
import { readFields, readNoesisId, readWorkspaceId } from '../src/lib/notion/payload';
import type { NotionLinkRecord, NotionRecordFields } from '../src/lib/notion/types';

if (process.env.HTTPS_PROXY || process.env.https_proxy) {
  setGlobalDispatcher(new EnvHttpProxyAgent());
}

const token = process.env.NOTION_API_TOKEN?.trim();
if (!token) {
  console.error('NOTION_API_TOKEN is not set.');
  process.exit(1);
}

const auth: NotionAuth = { token, version: notionApiVersion() };

/** A quotation with the kinds of characters that get silently normalised. */
const QUOTATION = [
  'He said:  "the  map  is not the territory" — and then,',
  '',
  "   leaving the line indented, added: 'nor is the menu the meal'.",
].join('\n');

const NOESIS_ID = `live-check-${Date.now()}`;
const WORKSPACE_ID = 'noesis:live-check';

const fields: NotionRecordFields = {
  name: 'Live connection check (safe to delete)',
  specific: { Definition: 'A temporary record written by scripts/notion-live-sync-check.ts.' },
  stage: 'Draft',
  endorsement: 'Exploring',
  development: 0,
  reviewPriority: 'Normal',
  sourceUrl: 'https://example.invalid/live-check/',
  userWords: QUOTATION,
  aiAnalysis: '',
};

const links = new Map<string, NotionLinkRecord>();
const conflicts: string[] = [];
let ids = 0;

const deps: SyncDependencies = {
  auth,
  dataSourceId: (collection) => dataSourceId(collection),
  readRecords: async () => [{ noesisId: NOESIS_ID, fields, updatedAt: new Date().toISOString() }],
  readLinks: async () => [...links.values()],
  writeLink: async (link) => { links.set(link.noesisId, { ...link }); },
  onConflict: async ({ reason }) => { conflicts.push(reason); },
  workspaceId: WORKSPACE_ID,
  newId: () => `link-${(ids += 1)}`,
  now: () => new Date().toISOString(),
};

function check(label: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  console.log(`Writing test record ${NOESIS_ID} to the Concepts database.\n`);

  const first = await syncCollection(deps, 'concepts');
  check('test 2a · a new record creates exactly one page',
    first.created === 1 && first.failed.length === 0,
    `created=${first.created} failed=${first.failed.length}${first.failed[0] ? ` (${first.failed[0].reason})` : ''}`);

  const link = links.get(NOESIS_ID);
  if (!link?.notionPageId) {
    console.error('No page was created; stopping before the remaining checks.');
    return;
  }
  const pageId = link.notionPageId;
  console.log(`  page: ${pageId}\n`);

  const second = await syncCollection(deps, 'concepts');
  check('test 2b · a second pass adopts nothing new and writes nothing',
    second.created === 0 && second.pushed === 0 && second.adopted === 0 && second.unchanged === 1,
    `created=${second.created} pushed=${second.pushed} adopted=${second.adopted} unchanged=${second.unchanged}`);

  const page = await retrievePage(auth, pageId);

  check('test 3 · the push is not read back as a Notion-side change',
    link.syncedNotionEditedAt === page.last_edited_time,
    `link=${link.syncedNotionEditedAt} notion=${page.last_edited_time}`);

  check('tenancy · the row carries the workspace identifier it was written with',
    readNoesisId(page.properties) === NOESIS_ID && readWorkspaceId(page.properties) === WORKSPACE_ID,
    `noesisId=${readNoesisId(page.properties)} workspaceId=${readWorkspaceId(page.properties)}`);

  const readBack = readFields(page.properties, ['Definition']);
  check('test 11 · the quotation survives the round trip byte for byte',
    readBack.userWords === QUOTATION,
    readBack.userWords === QUOTATION
      ? `${QUOTATION.length} characters unchanged`
      : `sent ${JSON.stringify(QUOTATION)} got ${JSON.stringify(readBack.userWords)}`);

  check('no conflict was raised for a record only Noesis changed',
    conflicts.length === 0, conflicts.join('; '));

  await updatePage(auth, pageId, { in_trash: true });
  const archived = await retrievePage(auth, pageId);
  check('cleanup · the test page was archived', archived.archived === true || archived.in_trash === true);
}

main().catch((error) => {
  console.error('Live sync check failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
