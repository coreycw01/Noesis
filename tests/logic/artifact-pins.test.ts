import assert from 'node:assert/strict';
import test from 'node:test';
import { readArtifactLines, readArtifactPins, sortArtifactsByPin, toggleArtifactPin } from '../../src/lib/artifact-pins';

test('pins are kept per device, survive bad stored values, and sort pinned first', () => {
  assert.deepEqual(readArtifactPins(null), []);
  assert.deepEqual(readArtifactPins('not json'), []);
  assert.deepEqual(readArtifactPins('{"a":1}'), []);
  assert.deepEqual(readArtifactPins('["a","a","b",3,""]'), ['a', 'b']);
  assert.deepEqual(toggleArtifactPin(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleArtifactPin(['a', 'b'], 'a'), ['b']);
  const artifacts = [
    { id: 'old', dateUpdated: '2026-01-01' },
    { id: 'new', dateUpdated: '2026-12-01' },
    { id: 'pinned', dateUpdated: '2025-01-01' },
  ];
  assert.deepEqual(sortArtifactsByPin(artifacts, ['pinned']).map(({ id }) => id), ['pinned', 'new', 'old']);
  assert.deepEqual(sortArtifactsByPin(artifacts, []).map(({ id }) => id), ['new', 'old', 'pinned']);
  assert.deepEqual(readArtifactLines('{"a":true,"b":"yes"}'), { a: true });
  assert.deepEqual(readArtifactLines('[]'), {});
});
