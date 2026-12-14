import { strict as assert } from 'node:assert';
import test from 'node:test';
import { settleSignature } from '../../src/components/shared/collection-grid';

test('the same list gives the same signature, so a render that changed nothing does not restage', () => {
  assert.equal(settleSignature(['a', 'b', 'c']), settleSignature(['a', 'b', 'c']));
});

test('a filtered-down list gives a different signature', () => {
  assert.notEqual(settleSignature(['a', 'b', 'c']), settleSignature(['a', 'c']));
});

test('the same records in a different order restage, because sorting is a change you asked for', () => {
  assert.notEqual(settleSignature(['a', 'b']), settleSignature(['b', 'a']));
});

test('ids are separated, so a different split of the same characters differs', () => {
  assert.notEqual(settleSignature(['ab', 'c']), settleSignature(['a', 'bc']));
});

test('an empty list has a signature of its own', () => {
  assert.equal(settleSignature([]), settleSignature([]));
  assert.notEqual(settleSignature([]), settleSignature(['a']));
});
