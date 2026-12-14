import assert from 'node:assert/strict';
import test from 'node:test';
import { decideSync, syncedLink } from '../../src/lib/notion/sync-decision';
import type { NotionLinkRecord } from '../../src/lib/notion/types';

const link = (overrides: Partial<NotionLinkRecord> = {}): NotionLinkRecord => ({
  id: 'link-1',
  collection: 'concepts',
  noesisId: 'concept-1',
  workspaceId: 'workspace-1',
  notionPageId: 'page-1',
  notionDataSourceId: 'ds-1',
  syncedContentHash: 'hash-synced',
  syncedNoesisUpdatedAt: '2026-12-01T00:00:00.000Z',
  syncedNotionEditedAt: '2026-12-01T00:00:00.000Z',
  lastSyncedAt: '2026-12-01T00:00:00.000Z',
  lastDirection: 'push',
  conflictState: 'clean',
  schemaVersion: 1,
  ...overrides,
});

const local = (hash: string) => ({ contentHash: hash, updatedAt: '2026-12-05T00:00:00.000Z' });
const remote = (edited: string, extra: Partial<{ archived: boolean; exists: boolean }> = {}) =>
  ({ lastEditedTime: edited, exists: true, ...extra });

test('a record with no link is created', () => {
  const decision = decideSync({ link: null, local: local('hash-a'), remote: null });
  assert.equal(decision.action, 'create');
});

test('an unchanged record on both sides does nothing', () => {
  const decision = decideSync({
    link: link(),
    local: local('hash-synced'),
    remote: remote('2026-12-01T00:00:00.000Z'),
  });
  assert.equal(decision.action, 'none');
});

test('a change in Noesis alone pushes', () => {
  const decision = decideSync({
    link: link(),
    local: local('hash-new'),
    remote: remote('2026-12-01T00:00:00.000Z'),
  });
  assert.equal(decision.action, 'push');
  assert.equal(decision.localChanged, true);
  assert.equal(decision.remoteChanged, false);
});

test('an authorized Notion edit alone pulls', () => {
  const decision = decideSync({
    link: link(),
    local: local('hash-synced'),
    remote: remote('2026-12-06T12:00:00.000Z'),
  });
  assert.equal(decision.action, 'pull');
  assert.equal(decision.remoteChanged, true);
});

test('a change on both sides is a conflict, never an overwrite', () => {
  const decision = decideSync({
    link: link(),
    local: local('hash-new'),
    remote: remote('2026-12-06T12:00:00.000Z'),
  });
  assert.equal(decision.action, 'conflict');
  assert.equal(decision.localChanged, true);
  assert.equal(decision.remoteChanged, true);
});

test('a standing conflict is not re-decided by a later pass', () => {
  const decision = decideSync({
    link: link({ conflictState: 'conflict' }),
    // Even with the remote now quiet, the conflict stands until resolved.
    local: local('hash-new'),
    remote: remote('2026-12-01T00:00:00.000Z'),
  });
  assert.equal(decision.action, 'resolve-pending');
});

test('an archived or deleted Notion page is reported, not recreated', () => {
  for (const state of [{ archived: true }, { exists: false }]) {
    const decision = decideSync({
      link: link(),
      local: local('hash-synced'),
      remote: remote('2026-12-06T12:00:00.000Z', state),
    });
    assert.equal(decision.action, 'conflict');
  }
});

test('a successful sync records both sides together and clears the error', () => {
  const updated = syncedLink(link({ conflictState: 'error', lastError: 'earlier failure' }), {
    contentHash: 'hash-new',
    noesisUpdatedAt: '2026-12-05T00:00:00.000Z',
    notionEditedAt: '2026-12-07T00:00:00.000Z',
    direction: 'push',
    at: '2026-12-07T00:00:01.000Z',
  });

  assert.equal(updated.syncedContentHash, 'hash-new');
  assert.equal(updated.syncedNotionEditedAt, '2026-12-07T00:00:00.000Z');
  assert.equal(updated.syncedNoesisUpdatedAt, '2026-12-05T00:00:00.000Z');
  assert.equal(updated.conflictState, 'clean');
  assert.equal(updated.lastError, undefined);

  // The next pass over the same state must be a no-op.
  assert.equal(
    decideSync({
      link: updated,
      local: local('hash-new'),
      remote: remote('2026-12-07T00:00:00.000Z'),
    }).action,
    'none',
  );
});
