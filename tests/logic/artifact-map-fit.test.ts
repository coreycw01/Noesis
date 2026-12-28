import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detailRange, fitView, mapLevels } from '../../src/lib/artifact-map-fit';

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });
const square = [[-190, -190], [190, -190], [-190, 190], [190, 190]].map(([x, y]) => ({ x: x + 1000, y: y - 500 }));
const onScreen = (view: { x: number; y: number; zoom: number }, field: { width: number; height: number }) =>
  square.map(({ x, y }) => ({ x: (x - view.x) * view.zoom + field.width / 2, y: (y - view.y) * view.zoom + field.height / 2 }));

test('a fitted view keeps every point in the field and clear of the controls', () => {
  for (const field of [{ width: 1280, height: 530 }, { width: 366, height: 540 }]) {
    const blocked = [rect(12, 12, 150, 104), rect(field.width - 66, 12, 54, 250), rect(12, field.height - 56, field.width - 24, 44)];
    const view = fitView(square, field, blocked, { pad: 14, min: 0.1, max: 4 });
    assert.ok(view.zoom > 0.5);
    for (const { x, y } of onScreen(view, field)) {
      assert.ok(x >= 14 && y >= 14 && x <= field.width - 14 && y <= field.height - 14);
      for (const area of blocked) assert.ok(x < area.left || x > area.right || y < area.top || y > area.bottom);
    }
  }
});

test('with nothing in the way the points are centred, no closer than the limit', () => {
  const view = fitView(square, { width: 1000, height: 800 }, [], { pad: 10, min: 0.1, max: 1.5 });
  assert.equal(view.zoom, 1.5);
  assert.ok(Math.abs(view.x - 1000) < 1 && Math.abs(view.y + 500) < 1);
});

test('each zoom level shows more than the one before, on every size of map', () => {
  for (const [width, height, phone] of [[1280, 530, false], [366, 514, true], [1900, 1000, false], [340, 300, true]] as const) {
    const levels = mapLevels({ width, height }, phone);
    for (const overview of [levels.overview, levels.overview / 8]) {
      const { from, to } = detailRange(overview, levels);
      assert.ok(overview < from && from < to && to <= levels.least && levels.least < levels.records && levels.records < levels.closest);
    }
  }
});
