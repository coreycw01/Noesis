import assert from 'node:assert/strict';
import test from 'node:test';
import { writtenPortrait } from '../../src/lib/profile-portrait';

const none = { concepts: [], inquiries: [], sources: [], practices: [], works: [] };
const read = (sentence: ReturnType<typeof writtenPortrait>[number]) => sentence.parts.map((part) => typeof part === 'string' ? part : part.label).join('');

test('a portrait says nothing that has no record behind it', () => {
  assert.deepEqual(writtenPortrait(none), []);
  assert.deepEqual(writtenPortrait({ ...none, works: [{ id: 'w', label: 'Field notes' }] }).map(read), ['And you are writing Field notes.']);
});

test('records are named in plain sentences, and each one keeps its id', () => {
  const portrait = writtenPortrait({ ...none, concepts: ['A', 'B', 'C', 'D'].map((label) => ({ id: label, label })), position: { id: 'p', label: 'Attention comes first.', confidence: 85.6 } });
  assert.deepEqual(portrait.map(read), ['You keep returning to A, B and C.', 'What you hold most firmly is “Attention comes first”, at 86%.']);
  assert.deepEqual(portrait[1].parts[1], { id: 'p', label: '“Attention comes first”', kind: 'position', confidence: 85.6 });
});
