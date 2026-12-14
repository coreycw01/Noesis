import assert from 'node:assert/strict';
import test from 'node:test';
import { capsuleReady, collectionReference } from '../../src/lib/product-records';
import { publicViewport, scopeRegion } from '../../src/lib/product-sharing';

test('a capsule becomes ready at the start of its revisit date in the saved timezone', () => {
  const earlier = new Date('2026-12-10T04:59:59.000Z');
  const boundary = new Date('2026-12-10T05:00:00.000Z');
  assert.equal(capsuleReady('2026-12-10', 'America/New_York', earlier), false);
  assert.equal(capsuleReady('2026-12-10', 'America/New_York', boundary), true);
  assert.equal(capsuleReady('2026-12-10', 'Europe/London', earlier), true);
});

test('region grants intersect typed explicit selection with the parent region', () => {
  const first = { type: 'concept' as const, id: 'same-id', regionId: 'a', x: 10, y: 20 };
  const second = { ...first, type: 'work' as const, x: 30, y: 70 };
  const outside = { ...first, id: 'outside', regionId: 'b', x: 90, y: 90 };
  const scope = scopeRegion([first, second, outside], 'a', [first, outside]);
  assert.deepEqual(scope, [first]);
  assert.deepEqual(publicViewport(scope), { left: 10, right: 10, top: 20, bottom: 20 });
  assert.equal(publicViewport(scopeRegion([first], 'a', [])), null);
});

test('canonical references require a valid document ID and the parent source for annotations', () => {
  assert.equal(collectionReference.safeParse({ type: 'concept', id: '../outside' }).success, false);
  assert.equal(collectionReference.safeParse({ type: 'annotation', id: 'excerpt' }).success, false);
  assert.equal(collectionReference.safeParse({ type: 'annotation', id: 'excerpt', annotationSourceId: 'source' }).success, true);
});
