import assert from 'node:assert/strict';
import test from 'node:test';
import { placeAtlasRegions } from '../../src/components/Atlas/atlas-region-placement';
import { buildAtlasWorld } from '../../src/components/Atlas/AtlasTerritoryCanvas';
import type { Concept } from '../../src/lib/types';

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

test('organic placement puts overlapping regions closer and skips empty footprints', () => {
  const regions = [
    { id: 'attention', reach: 240, conceptIds: ['attention', 'habit', 'focus'] },
    { id: 'practice', reach: 240, conceptIds: ['habit', 'attention', 'routine'] },
    { id: 'ethics', reach: 240, conceptIds: ['care', 'justice'] },
    { id: 'art', reach: 240, conceptIds: ['expression'] },
    { id: 'empty', reach: 900, conceptIds: [] },
  ];
  const points = placeAtlasRegions(regions);
  assert.equal(points.size, 4);
  assert.equal(points.has('empty'), false);
  assert.deepEqual(points, placeAtlasRegions([...regions].reverse()));
  const attention = points.get('attention')!;
  assert.ok(distance(attention, points.get('practice')!) < distance(attention, points.get('ethics')!));
  assert.ok(distance(attention, points.get('practice')!) < distance(attention, points.get('art')!));
});

test('irregularly packed regions keep open water between uneven coastlines', () => {
  for (let sample = 0; sample < 24; sample++) {
    const regions = Array.from({ length: 9 }, (_, i) => ({
      id: 'region-' + sample + '-' + i, reach: i === 0 ? 1000 : 130 + (i * 61 + sample) % 190,
      conceptIds: ['c' + (i % 4), 'u' + i],
    }));
    const points = placeAtlasRegions(regions);
    regions.forEach((a, index) => regions.slice(index + 1).forEach(b => {
      assert.ok(distance(points.get(a.id)!, points.get(b.id)!) >= a.reach + b.reach + 41.99, 'coastlines share land');
    }));
    assert.equal(new Set([...points.values()].map(p => Math.round(p.y))).size, regions.length);
  }
});

test('shared members remain in each region and are drawn as one concept island', () => {
  const concepts: Concept[] = [{
    id: 'habit', name: 'Habit', description: 'An automatic response.', x: 0, y: 0, dateCreated: '',
    links: [], sourceIds: [],
  }];
  const regions = [
    { id: 'attention', name: 'Attention', conceptIds: ['habit'] },
    { id: 'practice', name: 'Practice', conceptIds: ['habit'] },
  ];
  const world = buildAtlasWorld({ regions, concepts, positions: [], inquiries: [], sources: [], practices: [] });
  assert.equal(world.concepts.length, 1);
  assert.ok(world.regionMemberships.every(ids => ids.has('habit')));
  assert.notDeepEqual(world.regionCenters[0], world.regionCenters[1]);
});
