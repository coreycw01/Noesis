import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { describeValidationIssue } from '../../src/lib/validation-message';

const schema = z.object({
  title: z.string().trim().min(1).max(120),
  crescentMode: z.enum(['single', 'double']).optional(),
  nodes: z.array(z.object({
    position: z.object({ x: z.number().min(10).max(90) }).strict(),
  }).strict()).max(2),
}).strict();

function message(value: unknown) {
  const result = schema.safeParse(value);
  assert.equal(result.success, false);
  return describeValidationIssue(result.success ? undefined : result.error.issues[0]);
}

test('an empty field is named, not described by its type', () => {
  assert.equal(message({ title: '', nodes: [] }), 'Title cannot be empty.');
});

test('a missing field says which one is missing', () => {
  assert.equal(message({ nodes: [] }), 'Title is missing, or is not the kind of value this field takes.');
});

test('a field inside a list is named with its place in the list', () => {
  assert.equal(
    message({ title: 'A crest', nodes: [{ position: { x: 20 } }, { position: { x: 2 } }] }),
    'Nodes #2 position x must be 10 or more.',
  );
});

test('a field over its limit says the limit', () => {
  assert.equal(message({ title: 'x'.repeat(121), nodes: [] }), 'Title can hold at most 120 characters.');
});

test('with no field to name, the raw message stands', () => {
  assert.equal(describeValidationIssue(undefined), 'The request is invalid.');
});
