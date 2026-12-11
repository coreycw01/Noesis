import assert from 'node:assert/strict';
import test from 'node:test';
import { syncCollection, type SyncDependencies } from '../../src/lib/server/notion/sync';
import type { NotionLinkRecord, NotionRecordFields } from '../../src/lib/notion/types';

const fields = (name: string, definition: string): NotionRecordFields => ({
  name,
  specific: { Definition: definition },
  stage: 'Developing',
  endorsement: 'Exploring',
  development: 50,
  reviewPriority: 'Normal',
  sourceUrl: 'https://example.test/concepts/c1/',
  userWords: 'What the user wrote.',
  aiAnalysis: '',
});

interface Call { path: string; method: string; body: unknown }

/** A fake Notion that records every call and behaves like the real paging API. */
function fakeNotion(options: { existingRows?: Array<{ id: string; noesisId: string; edited: string; workspaceId?: string }> } = {}) {
  const calls: Call[] = [];
  let editCounter = 0;
  const rows = options.existingRows || [];

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const path = url.replace('https://api.notion.com/v1', '');
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ path, method: init?.method || 'GET', body });

    const text = (content: string) => ({
      type: 'rich_text',
      rich_text: content ? [{ type: 'text', text: { content }, plain_text: content }] : [],
    });

    if (path.endsWith('/query')) {
      // The real filter is a compound `and` over Noesis ID and Workspace ID.
      // The filter runs server-side on the real values, so it is applied here —
      // but the response carries ONLY the title property, which is what API
      // version 2026-12-01 actually returns. Anything that needs another
      // property has to retrieve the page.
      const clauses: Array<{ property: string; rich_text?: { equals: string } }> = body?.filter?.and || [];
      const wantedId = clauses.find((clause) => clause.property === 'Noesis ID')?.rich_text?.equals;
      const wantedWorkspace = clauses.find((clause) => clause.property === 'Workspace ID')?.rich_text?.equals;
      const matches = rows
        .filter((row) => row.noesisId === wantedId && (row.workspaceId ?? '') === (wantedWorkspace ?? ''))
        .map((row) => ({
          object: 'page',
          id: row.id,
          last_edited_time: row.edited,
          created_time: row.edited,
          properties: { Name: { type: 'title', title: [] } },
        }));
      return new Response(JSON.stringify({ object: 'list', results: matches, has_more: false, next_cursor: null }), {
        status: 200, headers: { 'content-type': 'application/json' },
      });
    }

    if (path.startsWith('/pages/') && (init?.method || 'GET') === 'GET') {
      const id = path.slice('/pages/'.length);
      const row = rows.find((entry) => entry.id === id);
      // Retrieving a page returns the full property set, unlike a query.
      return new Response(JSON.stringify({
        object: 'page', id, archived: false, in_trash: false,
        last_edited_time: row?.edited ?? '2026-12-01T00:00:00.000Z',
        created_time: '2026-12-01T00:00:00.000Z',
        properties: row ? {
          'Noesis ID': text(row.noesisId),
          'Workspace ID': text(row.workspaceId ?? ''),
        } : {},
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }

    // Create or update: both return a fresh last_edited_time, as Notion does.
    editCounter += 1;
    const edited = `2026-12-07T00:00:0${editCounter}.000Z`;
    const id = path === '/pages' ? `page-new-${editCounter}` : path.slice('/pages/'.length);
    const row = rows.find((entry) => entry.id === id);
    if (row) row.edited = edited; else rows.push({ id, noesisId: 'unknown', edited });
    return new Response(JSON.stringify({
      object: 'page', id, last_edited_time: edited, created_time: edited, properties: {},
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  return { fetchImpl, calls, rows };
}

function deps(overrides: Partial<SyncDependencies> & { fetchImpl: typeof fetch }): SyncDependencies {
  const links: NotionLinkRecord[] = [];
  let ids = 0;
  return {
    auth: { token: 't', version: '2026-12-01', fetchImpl: overrides.fetchImpl, sleepImpl: async () => {} },
    dataSourceId: () => 'ds-concepts',
    readRecords: async () => [],
    readLinks: async () => links,
    writeLink: async (link) => {
      const index = links.findIndex((entry) => entry.noesisId === link.noesisId);
      if (index >= 0) links[index] = link; else links.push(link);
    },
    onConflict: async () => {},
    workspaceId: 'workspace-1',
    newId: () => `link-${(ids += 1)}`,
    now: () => '2026-12-07T00:00:00.000Z',
    ...overrides,
  };
}

test('a new record creates one page and records both sides of the link', async () => {
  const notion = fakeNotion();
  const written: NotionLinkRecord[] = [];
  const dependencies = deps({
    fetchImpl: notion.fetchImpl,
    readRecords: async () => [{ noesisId: 'c1', fields: fields('Attention', 'A definition.'), updatedAt: '2026-12-05T00:00:00.000Z' }],
    readLinks: async () => [],
    writeLink: async (link) => { written.push({ ...link }); },
  });

  const outcome = await syncCollection(dependencies, 'concepts');

  assert.equal(outcome.created, 1);
  assert.equal(outcome.conflicts, 0);
  const creates = notion.calls.filter((call) => call.path === '/pages' && call.method === 'POST');
  assert.equal(creates.length, 1);
  assert.deepEqual((creates[0].body as { parent: unknown }).parent, { data_source_id: 'ds-concepts' });

  const link = written.at(-1)!;
  assert.ok(link.syncedContentHash);
  assert.equal(link.syncedNotionEditedAt, '2026-12-07T00:00:01.000Z');
  assert.equal(link.conflictState, 'clean');
});

test('an existing Notion row for the same record is adopted, never duplicated', async () => {
  const notion = fakeNotion({
    existingRows: [{ id: 'page-existing', noesisId: 'c1', edited: '2026-12-02T00:00:00.000Z', workspaceId: 'workspace-1' }],
  });
  const dependencies = deps({
    fetchImpl: notion.fetchImpl,
    readRecords: async () => [{ noesisId: 'c1', fields: fields('Attention', 'A definition.'), updatedAt: '2026-12-05T00:00:00.000Z' }],
    readLinks: async () => [],
  });

  const outcome = await syncCollection(dependencies, 'concepts');

  assert.equal(outcome.adopted, 1);
  assert.equal(outcome.created, 0, 'adoption must not also create a page');
  assert.equal(notion.calls.filter((call) => call.path === '/pages' && call.method === 'POST').length, 0);
  // The adopted page is updated in place.
  assert.equal(notion.calls.filter((call) => call.path === '/pages/page-existing' && call.method === 'PATCH').length, 1);
});

test('a second pass over unchanged data writes nothing — the push does not read back as a change', async () => {
  const notion = fakeNotion();
  const links: NotionLinkRecord[] = [];
  const record = { noesisId: 'c1', fields: fields('Attention', 'A definition.'), updatedAt: '2026-12-05T00:00:00.000Z' };
  const dependencies = deps({
    fetchImpl: notion.fetchImpl,
    readRecords: async () => [record],
    readLinks: async () => links,
    writeLink: async (link) => {
      const index = links.findIndex((entry) => entry.noesisId === link.noesisId);
      if (index >= 0) links[index] = link; else links.push(link);
    },
  });

  const first = await syncCollection(dependencies, 'concepts');
  assert.equal(first.created, 1);

  const writesAfterFirst = notion.calls.filter((call) => call.method === 'POST' || call.method === 'PATCH').length;
  const second = await syncCollection(dependencies, 'concepts');

  assert.equal(second.unchanged, 1);
  assert.equal(second.created, 0);
  assert.equal(second.pushed, 0);
  assert.equal(
    notion.calls.filter((call) => call.method === 'POST' || call.method === 'PATCH').length,
    writesAfterFirst,
    'an unchanged second pass must write nothing',
  );
});

test('a change on both sides becomes a conflict and writes nothing to Notion', async () => {
  const notion = fakeNotion({ existingRows: [{ id: 'page-1', noesisId: 'c1', edited: '2026-12-06T00:00:00.000Z' }] });
  const conflicts: string[] = [];
  const existingLink: NotionLinkRecord = {
    id: 'link-1', collection: 'concepts', noesisId: 'c1', workspaceId: 'workspace-1',
    notionPageId: 'page-1', notionDataSourceId: 'ds-concepts',
    syncedContentHash: 'stale-hash',
    syncedNoesisUpdatedAt: '2026-12-01T00:00:00.000Z',
    syncedNotionEditedAt: '2026-12-01T00:00:00.000Z',
    lastSyncedAt: '2026-12-01T00:00:00.000Z', lastDirection: 'push',
    conflictState: 'clean', schemaVersion: 1,
  };

  const dependencies = deps({
    fetchImpl: notion.fetchImpl,
    readRecords: async () => [{ noesisId: 'c1', fields: fields('Attention', 'Edited in Noesis.'), updatedAt: '2026-12-06T12:00:00.000Z' }],
    readLinks: async () => [existingLink],
    onConflict: async ({ reason }) => { conflicts.push(reason); },
  });

  const outcome = await syncCollection(dependencies, 'concepts');

  assert.equal(outcome.conflicts, 1);
  assert.equal(outcome.pushed, 0);
  assert.equal(conflicts.length, 1);
  assert.match(conflicts[0], /changed in Noesis and in Notion/);
  assert.equal(
    notion.calls.filter((call) => call.method === 'PATCH' || call.method === 'POST').length,
    0,
    'a conflict must not write to Notion',
  );
});

test('a record deleted in Noesis leaves its Notion page alone and is reported', async () => {
  const notion = fakeNotion();
  const orphanLink: NotionLinkRecord = {
    id: 'link-1', collection: 'concepts', noesisId: 'gone', workspaceId: 'workspace-1',
    notionPageId: 'page-orphan', notionDataSourceId: 'ds-concepts',
    syncedContentHash: 'h', syncedNoesisUpdatedAt: '', syncedNotionEditedAt: '',
    lastSyncedAt: '', lastDirection: 'push', conflictState: 'clean', schemaVersion: 1,
  };
  const dependencies = deps({
    fetchImpl: notion.fetchImpl,
    readRecords: async () => [],
    readLinks: async () => [orphanLink],
  });

  const outcome = await syncCollection(dependencies, 'concepts');

  assert.deepEqual(outcome.orphanedPages, ['page-orphan']);
  assert.equal(notion.calls.filter((call) => call.method !== 'GET').length, 0);
});

test('one failing record does not abort the rest of the collection', async () => {
  let calls = 0;
  const notion = fakeNotion();
  const failing: typeof fetch = async (input, init) => {
    calls += 1;
    if (calls === 1) {
      return new Response(JSON.stringify({ object: 'error', status: 400, code: 'validation_error', message: 'bad' }), {
        status: 400, headers: { 'content-type': 'application/json' },
      });
    }
    return notion.fetchImpl(input, init);
  };

  const dependencies = deps({
    fetchImpl: failing,
    readRecords: async () => [
      { noesisId: 'c1', fields: fields('One', 'a'), updatedAt: '2026-12-05T00:00:00.000Z' },
      { noesisId: 'c2', fields: fields('Two', 'b'), updatedAt: '2026-12-05T00:00:00.000Z' },
    ],
    readLinks: async () => [],
  });

  const outcome = await syncCollection(dependencies, 'concepts');

  assert.equal(outcome.failed.length, 1);
  assert.equal(outcome.failed[0].noesisId, 'c1');
  assert.equal(outcome.created, 1, 'the second record still syncs');
});

test('a row carrying another workspace\'s id is never adopted', async () => {
  const notion = fakeNotion({
    existingRows: [{ id: 'page-other-tenant', noesisId: 'c1', edited: '2026-12-02T00:00:00.000Z', workspaceId: 'workspace-2' }],
  });
  const dependencies = deps({
    fetchImpl: notion.fetchImpl,
    readRecords: async () => [{ noesisId: 'c1', fields: fields('Attention', 'A definition.'), updatedAt: '2026-12-05T00:00:00.000Z' }],
    readLinks: async () => [],
  });

  const outcome = await syncCollection(dependencies, 'concepts');

  assert.equal(outcome.adopted, 0, 'another workspace\'s row must not be adopted');
  assert.equal(outcome.created, 1, 'a fresh page is created instead');
  assert.equal(
    notion.calls.filter((call) => call.path === '/pages/page-other-tenant').length,
    0,
    'the other workspace\'s page must never be written to',
  );
});

test('a query response carries only the title, so adoption must retrieve the page', async () => {
  const notion = fakeNotion({
    existingRows: [{ id: 'page-existing', noesisId: 'c1', edited: '2026-12-02T00:00:00.000Z', workspaceId: 'workspace-1' }],
  });
  const dependencies = deps({
    fetchImpl: notion.fetchImpl,
    readRecords: async () => [{ noesisId: 'c1', fields: fields('Attention', 'A definition.'), updatedAt: '2026-12-05T00:00:00.000Z' }],
    readLinks: async () => [],
  });

  await syncCollection(dependencies, 'concepts');

  // The guarantee this protects: API version 2026-12-01 returns only the title
  // property from a data-source query. If the identity re-check read the query
  // row instead of a retrieved page it would compare undefined, find no match,
  // and create a duplicate page for a record that already has one.
  assert.ok(
    notion.calls.some((call) => call.path === '/pages/page-existing' && call.method === 'GET'),
    'adoption must retrieve the candidate page to read its Noesis ID',
  );
  assert.equal(
    notion.calls.filter((call) => call.path === '/pages' && call.method === 'POST').length,
    0,
    'a page that already exists must never be duplicated',
  );
});
