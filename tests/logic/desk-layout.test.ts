import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_DESK, DESK_SECTIONS, dropSection, isDefaultDesk, readDeskLayout, resizeSection, showSection, stepSection } from '../../src/lib/desk-layout';

const ids = (layout: readonly { id: string }[]) => layout.map((item) => item.id).join(' ');

test('the default desk opens with today, then the middle and the shelf', () => {
  assert.equal(ids(DEFAULT_DESK), 'today middle shelf loop heat practice think');
  assert.equal(DEFAULT_DESK.length, DESK_SECTIONS.length);
  for (const bad of [null, '', '{', '{}', '[]', '[null,3]']) assert.ok(isDefaultDesk(readDeskLayout(bad)));
});

test('a section steps past hidden ones and stops at the ends', () => {
  const hidden = showSection(DEFAULT_DESK, 'middle', false);
  assert.equal(ids(stepSection(hidden, 'today', 1)), 'middle shelf today loop heat practice think');
  assert.equal(ids(stepSection(DEFAULT_DESK, 'today', -1)), ids(DEFAULT_DESK));
  assert.equal(ids(stepSection(DEFAULT_DESK, 'think', 1)), ids(DEFAULT_DESK));
});

test('dropping puts a section in the place of the one under it', () => {
  assert.equal(ids(dropSection(DEFAULT_DESK, 'heat', 'today')), 'heat today middle shelf loop practice think');
  assert.equal(ids(dropSection(DEFAULT_DESK, 'today', 'heat')), 'middle shelf loop heat today practice think');
});

test('a saved layout comes back as it was, with later sections added', () => {
  const mine = showSection(resizeSection(dropSection(DEFAULT_DESK, 'loop', 'today'), 'loop', 'full'), 'shelf', false);
  assert.deepEqual(readDeskLayout(JSON.stringify(mine)), mine);
  const older = mine.filter((item) => item.id !== 'think');
  assert.equal(readDeskLayout(JSON.stringify([...older, { id: 'gone', size: 'full' }, older[0]])).length, DESK_SECTIONS.length);
  assert.ok(isDefaultDesk(showSection(showSection(DEFAULT_DESK, 'heat', false), 'heat', true)));
});
