import assert from 'node:assert/strict';
import test from 'node:test';
import { threadIsTaut, threadPath, threadSag } from '../../src/lib/commitment-thread';

test('nothing held hangs fully slack, everything held is taut', () => {
  assert.equal(threadSag(0), 26);
  assert.equal(threadSag(100), 0);
  assert.equal(threadIsTaut(100), true);
  assert.equal(threadIsTaut(0), false);
});

test('the sag is clamped, so bad data cannot invert the thread', () => {
  assert.equal(threadSag(-40), 26);
  assert.equal(threadSag(400), 0);
});

test('the thread hangs below the posts, never above', () => {
  const path = threadPath(25, 200, 10);
  assert.equal(path, 'M0 10Q100.00 49.00 200 10');
  const taut = threadPath(100, 200, 10);
  assert.equal(taut, 'M0 10Q100.00 10.00 200 10');
});

test('more progress always means less sag', () => {
  const sags = [0, 20, 50, 80, 100].map((p) => threadSag(p));
  for (let i = 1; i < sags.length; i += 1) assert.ok(sags[i] < sags[i - 1], `${sags[i]} < ${sags[i - 1]}`);
});
