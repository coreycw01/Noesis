import assert from 'node:assert/strict';
import test from 'node:test';
import { readArtifactPins, toggleArtifactPin } from '../../src/lib/artifact-pins';

test('pins are kept per device and survive bad stored values', () => {
  assert.deepEqual(readArtifactPins(null), []);
  assert.deepEqual(readArtifactPins('not json'), []);
  assert.deepEqual(readArtifactPins('{"a":1}'), []);
  assert.deepEqual(readArtifactPins('["a","a","b",3,""]'), ['a', 'b']);
  assert.deepEqual(toggleArtifactPin(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleArtifactPin(['a', 'b'], 'a'), ['b']);
});
