import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../../src/lib/server/api-error';
import { unreadableLinkError } from '../../src/lib/server/link-errors';

test('a blocked or unknown address keeps its own message and status', () => {
  const blocked = new ApiError(400, 'Local or internal URLs cannot be imported.', 'private_url');
  assert.equal(unreadableLinkError(blocked), blocked);
});

test('any other unreadable page is the link\'s fault, not a server fault', () => {
  const error = unreadableLinkError(new Error('socket hang up'));
  assert.equal(error.status, 422);
  assert.match(error.message, /enter the source details/);
  assert.doesNotMatch(error.message, /socket/);
});
