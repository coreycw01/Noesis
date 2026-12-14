import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasConceptRoutes, boundaryLabels, buildAtlasWorld, conceptInvolvement, elevationRings, inquiryFog, positionContourCount } from '../../src/components/Atlas/AtlasTerritoryCanvas';
import type { Concept, PhilosophicalLink } from '../../src/lib/types';

const territory = buildAtlasWorld({
  regions: [
    { id: 'self', name: 'Selfhood', conceptIds: ['a'] },
    { id: 'other', name: 'Other', conceptIds: ['a', 'missing'] },
    { id: 'discipline', name: 'Discipline', conceptIds: ['b'] },
  ],
  concepts: [{ id: 'a', name: 'Agency' }, { id: 'b', name: 'Freedom' }, { id: 'c', name: 'Creativity' }] as Concept[],
  inquiries: [], positions: [], practices: [], sources: [],
});

test('duplicate regions leave no empty slots and unassigned concepts stay together', () => {
  assert.deepEqual(territory.regions.map(({ name }) => name), ['Selfhood', 'Discipline', 'Unmapped']);
  assert.deepEqual(territory.concepts.map(({ region }) => region), [0, 1, 2]);
  assert.equal(territory.regionCenters.length, 3);
});

test('map routes describe the actual visible concept link and respect timeline replay', () => {
  const link = { id: 'route', fromType: 'concept', fromId: 'a', toType: 'concept', toId: 'b', type: 'defines', dateCreated: '2026-11-02' } as PhilosophicalLink;
  const links: PhilosophicalLink[] = [link, { ...link, toType: 'position' }, { ...link, toId: 'unknown' }];
  assert.deepEqual(atlasConceptRoutes(territory.concepts, links).map(({ label }) => label), ['Agency defines Freedom']);
  assert.deepEqual(atlasConceptRoutes(territory.concepts, links, Date.parse('2026-11-01')), []);
  assert.equal(atlasConceptRoutes(territory.concepts, links, Date.parse('2026-11-02')).length, 1);
});

test('a concept rises one contour ring per doubling of what rests on it', () => {
  assert.equal(elevationRings(0), 1);
  assert.equal(elevationRings(1), 2);
  assert.equal(elevationRings(3), 3);
  assert.equal(elevationRings(7), 4);
  assert.equal(elevationRings(10_000), 8);
});

test('position contours respond to stated confidence and never exceed five rings', () => {
  assert.equal(positionContourCount(), 1);
  assert.equal(positionContourCount(49), 2);
  assert.equal(positionContourCount(86), 4);
  assert.equal(positionContourCount(150), 5);
});

test('inquiry fog clears with a working answer and returns on reopen', () => {
  assert.equal(inquiryFog('open'), 1);
  assert.equal(inquiryFog('provisionally_answered'), .45);
  assert.equal(inquiryFog('investigating', 'A working answer'), .45);
  assert.equal(inquiryFog('resolved'), 0);
  assert.equal(inquiryFog('reopened', 'An earlier answer'), 1);
});

test('ships represent only nonempty, distinct boundaries', () => {
  assert.deepEqual(boundaryLabels({}), []);
  assert.deepEqual(boundaryLabels({ notSameAs: [' Reputation ', 'Reputation', ' '], boundaryReview: '  ', counterexamples: ['Having a reputation does not establish identity.'] }), [
    'Not the same as: Reputation',
    'Counterexample: Having a reputation does not establish identity.',
  ]);
});

test('involvement counts records, notes and links that touch the concept', () => {
  const world = { concepts: [{ id: 'a' }, { id: 'b' }], records: [{ conceptId: 'a' }, { conceptId: 'a' }], notes: [{ conceptId: 'b' }] };
  const links = [{ fromType: 'concept', fromId: 'a', toType: 'concept', toId: 'b' }] as never;
  const counts = conceptInvolvement(world, links);
  assert.equal(counts.get('a'), 3);
  assert.equal(counts.get('b'), 2);
});
