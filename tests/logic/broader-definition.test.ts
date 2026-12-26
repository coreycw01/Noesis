import assert from 'node:assert/strict';
import test from 'node:test';
import { CALIPER_SPAN, countWords } from '../../src/lib/broader-definition';
import { mapConcept } from '../../src/lib/notion/mapping';
import type { Concept } from '../../src/lib/types';

const concept = (patch: Partial<Concept> = {}): Concept => ({
  id: 'c1', name: 'Courage', description: 'Doing what is right.', links: [], sourceIds: [], dateCreated: '2026-01-01', x: 0, y: 0, ...patch,
});

test('words are counted the way a reader would', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('  \n '), 0);
  assert.equal(countWords('Courage'), 1);
  assert.equal(countWords(' It isn’t the\nsame  thing. '), 5);
});

test('the caliper draws any count, and shows the true number past the end of the beam', async () => {
  const loaded = await import('../../prototypes/instruments/masters.js');
  const { svg } = (loaded.default ?? loaded) as unknown as { svg: (name: string, options: object) => string };
  for (const count of [0, 1, CALIPER_SPAN, 400, 3000]) {
    const markup = svg('caliper', { way: 'up', jaw: 190, tally: { left: count, count, total: Math.max(CALIPER_SPAN, count) } });
    assert.doesNotMatch(markup, /NaN|undefined/);
    assert.ok(markup.includes(`>${count}</text>`));
  }
});

test('the broader definition reaches Notion beside the working one, never in its place', () => {
  const context = { appOrigin: 'https://example.com' } as Parameters<typeof mapConcept>[1];
  const both = mapConcept(concept({ broaderDefinition: 'Feeling the fear and choosing anyway.' }), context);
  assert.equal(both.specific.Definition, 'Doing what is right.');
  assert.deepEqual((both.overflow ?? []).filter(part => part.heading === 'Broader definition'), [{ heading: 'Broader definition', body: 'Feeling the fear and choosing anyway.' }]);
  assert.equal(mapConcept(concept(), context).overflow?.length ?? 0, 0);
});
