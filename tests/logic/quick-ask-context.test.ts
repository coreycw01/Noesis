import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { CommandPaletteItem } from '../../src/components/Shell';
import { findQuickAskContext } from '../../src/lib/quick-ask-context';

const record = (id: string, fields: Partial<CommandPaletteItem> = {}): CommandPaletteItem => ({
  id, label: 'Reading', section: 'Concepts', description: '', summary: 'Notes on attention.',
  view: 'concepts', targetType: 'concept', targetId: id, kind: 'object', ...fields,
});

test('quick Ask ranks titles over text and excludes commands and unmatched records', () => {
  const result = findQuickAskContext('What have I written about attention?', [
    record('body'),
    record('title', { label: 'Attention' }),
    record('navigation', { label: 'Attention', kind: 'navigation' }),
    record('next', { label: 'Attention', section: 'Next Action' }),
    record('partial', { summary: 'No inattention mentioned.' }),
  ]);
  assert.deepEqual(result.map(({ id }) => id), ['title', 'body']);
  assert.deepEqual(findQuickAskContext('What about this?', [record('body')]), []);
});

test('quick Ask caps the number of records and bounds their excerpts', () => {
  const records = Array.from({ length: 12 }, (_, i) => record(String(i), { label: 'Attention', summary: 'x'.repeat(1200) }));
  const result = findQuickAskContext('attention', records);
  assert.equal(result.length, 6);
  assert.ok(result.every(({ excerpt }) => excerpt.length === 900));
});
