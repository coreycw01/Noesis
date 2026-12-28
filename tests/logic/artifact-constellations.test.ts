import { test } from 'node:test';
import assert from 'node:assert/strict';
import { constellationOf, groupSkies, layoutConstellations, moveToConstellation, parseConstellationChoices, renameConstellation, suggestConstellation, UNSORTED_CONSTELLATION } from '../../src/lib/artifact-constellations';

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

/* A figure is drawn from -190 to 190 about its place, with its name below. */
const FIGURE = 192;
const members = (layout: ReturnType<typeof layoutConstellations>) => layout.flatMap((sky) => sky.members.map((member) => ({ ...member, sky })));

test('skies do not overlap with figures at full size', () => {
  const sizes = [14, 9, 8, 7, 5, 4, 2, 1];
  const groups = sizes.map((count, sky) => ({ name: `Sky ${sky}`, ids: Array.from({ length: count }, (_, index) => `artifact-${sky}-${index}`) }));
  for (const [aspect, phone] of [[1.6, false], [0.75, true]] as const) {
    const layout = layoutConstellations(groups, aspect, phone);
    assert.equal(members(layout).length, 50);
    for (const { x, y, sky } of members(layout)) {
      assert.ok(Math.abs(x - sky.x) + FIGURE <= sky.width / 2 && Math.abs(y - sky.y) + FIGURE <= sky.height / 2, `${sky.name} holds its figures`);
    }
    for (const one of layout) for (const other of layout) if (one !== other) {
      assert.ok(Math.abs(one.x - other.x) >= (one.width + other.width) / 2 || Math.abs(one.y - other.y) >= (one.height + other.height) / 2, `${one.name} overlaps ${other.name}`);
    }
    const all = members(layout);
    for (const one of all) for (const other of all) if (one !== other) {
      assert.ok(Math.abs(one.x - other.x) >= FIGURE * 2 || Math.abs(one.y - other.y) >= FIGURE * 2, `${one.id} overlaps ${other.id}`);
    }
  }
});

test('the layout is the same every time, and follows the order it is given', () => {
  const groups = [{ name: 'B', ids: ['5'] }, { name: 'A', ids: ['1', '2', '3', '4'] }, { name: 'C', ids: ['6', '7'] }];
  assert.deepEqual(layoutConstellations(groups), layoutConstellations(groups));
  assert.deepEqual(layoutConstellations(groups).map(({ name }) => name), ['B', 'A', 'C']);
  assert.deepEqual(layoutConstellations([]), []);
});

test('sorting orders the skies by their first Artifact and leaves each sky as it was', () => {
  const [a, b, c, d] = [
    { id: 'a', constellation: 'Ethics', created: '2026-01-04' }, { id: 'b', constellation: 'Selfhood', created: '2026-01-03' },
    { id: 'c', constellation: 'Ethics', created: '2026-01-02' }, { id: 'd', constellation: 'Craft', created: '2026-01-01' },
  ];
  assert.deepEqual(groupSkies([a, b, c, d]), [{ name: 'Ethics', ids: ['c', 'a'] }, { name: 'Selfhood', ids: ['b'] }, { name: 'Craft', ids: ['d'] }]);
  assert.deepEqual(groupSkies([d, c, b, a]), [{ name: 'Craft', ids: ['d'] }, { name: 'Ethics', ids: ['c', 'a'] }, { name: 'Selfhood', ids: ['b'] }]);
});
