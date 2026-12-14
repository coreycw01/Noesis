import assert from 'node:assert/strict';
import test from 'node:test';
import { isNotionOwner, notionOwnerConfigured, requireNotionOwner } from '../../src/lib/server/notion/owner';
import { noesisIdFilter } from '../../src/lib/notion/payload';

function withOwner<T>(value: string | undefined, run: () => T): T {
  const previous = process.env.NOTION_OWNER_UID;
  if (value === undefined) delete process.env.NOTION_OWNER_UID;
  else process.env.NOTION_OWNER_UID = value;
  try { return run(); } finally {
    if (previous === undefined) delete process.env.NOTION_OWNER_UID;
    else process.env.NOTION_OWNER_UID = previous;
  }
}

test('with no owner configured the integration is closed to everyone', () => {
  withOwner(undefined, () => {
    assert.equal(notionOwnerConfigured(), false);
    assert.equal(isNotionOwner('anyone'), false);
    assert.throws(() => requireNotionOwner({ uid: 'anyone' }), (error: unknown) => {
      const api = error as { status: number; code: string };
      return api.status === 503 && api.code === 'notion_owner_not_configured';
    });
  });
});

test('an empty owner value is not a wildcard', () => {
  withOwner('   ', () => {
    assert.equal(isNotionOwner(''), false);
    assert.equal(isNotionOwner('   '), false);
    assert.throws(() => requireNotionOwner({ uid: '' }));
  });
});

test('only the owning account passes the gate', () => {
  withOwner('owner-uid', () => {
    assert.equal(isNotionOwner('owner-uid'), true);
    assert.doesNotThrow(() => requireNotionOwner({ uid: 'owner-uid' }));

    for (const other of ['another-uid', 'owner-uid ', 'OWNER-UID', '']) {
      assert.equal(isNotionOwner(other), false, `${other} must not pass`);
      assert.throws(() => requireNotionOwner({ uid: other }), (error: unknown) => {
        const api = error as { status: number; code: string };
        return api.status === 403 && api.code === 'notion_not_owner';
      }, `${other} must be refused`);
    }
  });
});

test('the duplicate lookup is scoped by workspace as well as record', () => {
  const filter = noesisIdFilter('concept-1', 'noesis:owner-uid') as {
    and: Array<{ property: string; rich_text: { equals: string } }>;
  };
  assert.equal(filter.and.length, 2);
  assert.deepEqual(filter.and[0], { property: 'Noesis ID', rich_text: { equals: 'concept-1' } });
  assert.deepEqual(filter.and[1], { property: 'Workspace ID', rich_text: { equals: 'noesis:owner-uid' } });
});
