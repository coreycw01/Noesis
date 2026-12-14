/**
 * Live inbound-import verification against the real Notion workspace.
 *
 * This is the direction that did not exist: a row created in Notion by a person
 * or an assistant becoming a Noesis record. It runs the real discovery and
 * commit code against api.notion.com, with an in-memory stand-in for Firestore,
 * because this container has no Google Cloud credentials.
 *
 * It is read-only against Notion unless --commit is passed. Discovery alone
 * writes nothing anywhere.
 *
 *   npx tsx scripts/notion-live-import-check.ts            # discover only
 *   npx tsx scripts/notion-live-import-check.ts --commit    # also import
 */

import { randomUUID } from 'node:crypto';
import { EnvHttpProxyAgent, setGlobalDispatcher } from 'undici';
import {
  commitApprovedImport,
  discoverImportCandidates,
  readUnidentifiedRows,
} from '../src/lib/server/notion/import';
import { appOrigin, dataSourceId, notionApiVersion } from '../src/lib/server/notion/resource-ids';
import type { NotionAuth } from '../src/lib/server/notion/client';
import { importReview } from '../src/lib/notion/import-decision';

if (process.env.HTTPS_PROXY || process.env.https_proxy) {
  setGlobalDispatcher(new EnvHttpProxyAgent());
}

const token = process.env.NOTION_API_TOKEN?.trim();
if (!token) { console.error('NOTION_API_TOKEN is not set.'); process.exit(1); }

const auth: NotionAuth = { token, version: notionApiVersion() };
const COMMIT = process.argv.includes('--commit');
const WORKSPACE_ID = 'noesis:live-import-check';

import { randomUUID as uuid } from 'node:crypto';
import { shouldRaise } from '../src/lib/notion/attention';
import type { NotionLinkRecord, NotionReviewItem } from '../src/lib/notion/types';
import type { Question } from '../src/lib/types';

/**
 * In-memory stand-ins for the Firestore writes the routes supply. This
 * container has no Google Cloud credentials, so persistence is simulated while
 * every Notion call is real.
 */
const items: NotionReviewItem[] = [];
const questions = new Map<string, Question>();
const links = new Map<string, NotionLinkRecord>();

const persistence = {
  readReviewItems: async () => [...items],
  raiseReviewItem: async (
    item: Omit<NotionReviewItem, 'id' | 'createdAt' | 'updatedAt'>,
    existing: readonly NotionReviewItem[],
  ) => {
    const decision = shouldRaise(item.dedupeKey, existing);
    if (!decision.raise) return null;
    const now = new Date().toISOString();
    const stored: NotionReviewItem = { ...item, id: uuid(), createdAt: now, updatedAt: now };
    items.push(stored);
    return stored;
  },
  writeQuestion: async (question: Question) => { questions.set(question.id, question); },
  writeLink: async (link: NotionLinkRecord) => { links.set(link.id, link); },
  patchLink: async (linkId: string, patch: Partial<NotionLinkRecord>) => {
    const existing = links.get(linkId);
    if (existing) links.set(linkId, { ...existing, ...patch });
  },
};

function check(label: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) process.exitCode = 1;
}

const deps = {
  auth,
  dataSourceId,
  workspaceId: WORKSPACE_ID,
  newId: () => randomUUID(),
  now: () => new Date().toISOString(),
  appOrigin: appOrigin(),
  ...persistence,
};

async function main() {
  // ---- Discovery -----------------------------------------------------------
  const rows = await readUnidentifiedRows(deps, 'inquiries');
  check('a row created in Notion is found at all', rows.length > 0,
    `${rows.length} unidentified ${rows.length === 1 ? 'row' : 'rows'} in Inquiries`);
  if (!rows.length) {
    console.log('\nNothing to import. Every row in Inquiries already carries a Noesis ID.');
    return;
  }

  for (const row of rows) {
    console.log(`\n  ${row.notionPageId}`);
    console.log(`  question : ${row.question || row.title}`);
    console.log(`  stage    : ${row.stage} / ${row.endorsement}`);
    console.log(`  words    : ${JSON.stringify(row.userWords)}`);
    console.log(`  answers  : ${row.candidateAnswers.length}`);
    for (const answer of row.candidateAnswers) console.log(`     · ${answer.statement}`);
  }
  console.log('');

  const target = rows[0];

  check('the row reads back its own question text',
    Boolean(target.question || target.title));

  const preview = importReview({ workspaceId: WORKSPACE_ID, row: target });
  check('the row produces a pending Import review item, not an import',
    preview.kind === 'Import' && preview.decision === 'Pending');

  const discovery = await discoverImportCandidates(deps, 'inquiries');
  check('discovery raises one Attention Center item per row',
    discovery.raised === rows.length,
    `found=${discovery.found} raised=${discovery.raised} suppressed=${discovery.suppressed}`);

  const again = await discoverImportCandidates(deps, 'inquiries');
  check('a second pass raises nothing new',
    again.raised === 0 && again.suppressed === rows.length,
    `raised=${again.raised} suppressed=${again.suppressed}`);

  check('discovery created no Noesis record — approval is the gate',
    questions.size === 0, `${questions.size} records`);

  // Discovery is non-destructive; confirm the row is untouched in Notion.
  const afterDiscovery = await readUnidentifiedRows(deps, 'inquiries');
  check('the Notion row still carries no Noesis ID after discovery',
    afterDiscovery.some((row) => row.notionPageId === target.notionPageId));

  if (!COMMIT) {
    console.log('\nDiscovery verified. Re-run with --commit to import and claim the row.');
    return;
  }

  // ---- Commit --------------------------------------------------------------
  console.log('\n--- committing ---\n');
  const result = await commitApprovedImport(deps, {
    item: { notionPageId: target.notionPageId }, collection: 'inquiries',
  });
  check('approval imports the row', result.status === 'imported',
    `${result.status}${result.reason ? ` (${result.reason})` : ''}`);
  if (result.status !== 'imported') return;

  const record = questions.get(result.noesisId!)!;
  check('the inquiry exists in Noesis with the question text',
    record?.text === (target.question || target.title),
    JSON.stringify(record?.text));

  const answers = record?.candidateAnswers;
  check('the candidate answers came across as structured records',
    (answers?.length ?? 0) === target.candidateAnswers.filter((a) => a.statement.trim()).length,
    `${answers?.length ?? 0} of ${target.candidateAnswers.length}`);

  const notes = record?.investigationNotes;
  const mine = notes?.find((note) => note.origin === 'user');
  check("the user's own words survived verbatim",
    !target.userWords.trim() || mine?.text === target.userWords,
    JSON.stringify(mine?.text));

  check('a link was stored joining the record to the page',
    links.size === 1 && [...links.values()][0].notionPageId === target.notionPageId);

  const remaining = await readUnidentifiedRows(deps, 'inquiries');
  check('the Notion row now carries its Noesis ID, so it is no longer unidentified',
    !remaining.some((row) => row.notionPageId === target.notionPageId),
    `${remaining.length} unidentified rows left`);

  const replay = await commitApprovedImport(deps, {
    item: { notionPageId: target.notionPageId }, collection: 'inquiries',
  });
  check('approving twice does not create a second record',
    replay.status === 'already_imported' && replay.noesisId === result.noesisId,
    replay.status);
  check('still exactly one Noesis record for this row',
    questions.size === 1, `${questions.size} records`);

  console.log(`\nImported as ${result.noesisId}. The Notion row now points at it.`);
}

main().catch((error) => {
  console.error('Live import check failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
