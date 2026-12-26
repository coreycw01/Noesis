import { test } from 'node:test';
import assert from 'node:assert/strict';
import { constellationOf, layoutConstellations, moveToConstellation, parseConstellationChoices, renameConstellation, suggestConstellation, UNSORTED_CONSTELLATION } from '../../src/lib/artifact-constellations';

test('an Artifact is suggested the region most of its records belong to', () => {
  assert.equal(suggestConstellation([{ regions: ['Ethics'], textRegions: [] }, { regions: ['Ethics', 'Selfhood'], textRegions: [] }, { regions: [], textRegions: ['Selfhood'] }]), 'Ethics');
  assert.equal(suggestConstellation([{ regions: [], textRegions: [] }]), UNSORTED_CONSTELLATION);
});

test('moving and renaming override the suggestion, and moving back clears the override', () => {
  let choices = parseConstellationChoices(null);
  choices = moveToConstellation(choices, 'a1', 'Night work', 'Ethics');
  assert.equal(constellationOf('a1', 'Ethics', choices), 'Night work');
  choices = renameConstellation(choices, 'Night work', 'Late hours', ['Ethics']);
  assert.equal(constellationOf('a1', 'Ethics', choices), 'Late hours');
  choices = renameConstellation(choices, 'Ethics', 'Conduct', ['Ethics']);
  assert.equal(constellationOf('a2', 'Ethics', choices), 'Conduct');
  choices = moveToConstellation(choices, 'a1', 'Conduct', 'Ethics');
  assert.deepEqual(choices.assign, {});
  assert.deepEqual(parseConstellationChoices('{"assign":{"x":3,"y":"Ok"}}'), { assign: { y: 'Ok' }, renames: {} });
});

test('every constellation is one connected figure and constellations do not overlap', () => {
  const layout = layoutConstellations([{ name: 'A', ids: ['1', '2', '3', '4'] }, { name: 'B', ids: ['5'] }, { name: 'C', ids: ['6', '7'] }]);
  assert.equal(layout[0].lines.length, 3);
  assert.equal(layout[1].lines.length, 1);
  for (const one of layout) for (const other of layout) if (one !== other)
    assert.ok(Math.hypot(one.x - other.x, one.y - other.y) > Math.max(one.radius, other.radius), `${one.name} overlaps ${other.name}`);
});
