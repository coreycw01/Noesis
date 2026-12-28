import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutText, placeLabels, type LabelBox } from '../../src/lib/artifact-map-labels';

const field = { width: 600, height: 400 };
const rect = (left: number, top: number, width: number, height: number) =>
  ({ x: left, y: top, left, top, width, height, right: left + width, bottom: top + height }) as DOMRectReadOnly;
const label = (key: string, x: number, y: number, priority = 0, width = 90, height = 20): LabelBox => ({ key, x, y, width, height, priority });
const covers = (a: { left: number; top: number; width: number; height: number }, b: typeof a) =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

/* A crowded but fixed scatter: 60 icons, each with a name. */
const icons = Array.from({ length: 60 }, (_, i) => ({ x: 20 + (i * 97) % 560, y: 20 + (i * 61) % 360, size: 22 }));
const crowd = icons.map(({ x, y }, i) => label(`r${i}`, x, y, i % 5));
const boxesOf = (labels: readonly LabelBox[], placed: ReadonlyMap<string, { left: number; top: number }>) =>
  labels.flatMap(({ key, width, height }) => placed.has(key) ? [{ key, ...placed.get(key)!, width, height }] : []);

test('a label never covers an icon or another label', () => {
  const boxes = boxesOf(crowd, placeLabels(crowd, icons, field, []));
  assert.ok(boxes.length > 5, 'some labels are placed');
  for (const box of boxes) {
    for (const { x, y, size } of icons) assert.ok(!covers(box, rect(x - size / 2, y - size / 2, size, size)), `${box.key} covers an icon`);
    for (const other of boxes) if (other !== box) assert.ok(!covers(box, other), `${box.key} covers ${other.key}`);
  }
});

test('labels stay inside the field and out of blocked areas', () => {
  const blocked = [rect(0, 0, 160, 110), rect(200, 340, 200, 60)];
  const boxes = boxesOf(crowd, placeLabels(crowd, icons, field, blocked));
  assert.ok(boxes.length > 3);
  for (const box of boxes) {
    assert.ok(box.left >= 0 && box.top >= 0 && box.left + box.width <= field.width && box.top + box.height <= field.height, `${box.key} leaves the field`);
    for (const area of blocked) assert.ok(!covers(box, area), `${box.key} is under a control`);
  }
});

test('a label with no room is left out', () => {
  const one = label('one', 100, 100);
  assert.equal(placeLabels([one], [{ x: 100, y: 100, size: 20 }], field, [rect(0, 0, 600, 400)]).size, 0);
  assert.equal(placeLabels([label('wide', 100, 100, 0, 900)], [], field, []).size, 0);
});

test('higher priority is placed first', () => {
  const small = { width: 130, height: 40 };
  const at = [{ x: 14, y: 12, size: 20 }];
  const both = [label('low', 14, 12, 1), label('high', 14, 12, 2)];
  assert.deepEqual([...placeLabels(both, at, small, []).keys()], ['high']);
});

test('right is tried first, then left, below and above', () => {
  const at = [{ x: 300, y: 200, size: 20 }];
  const only = (...blocked: DOMRectReadOnly[]) => placeLabels([label('a', 300, 200)], at, field, blocked).get('a')!;
  const right = rect(311, 0, 289, 400), left = rect(0, 0, 289, 400), below = rect(0, 211, 600, 189);
  assert.ok(only().left > 300);
  assert.ok(only(right).left + 90 < 300);
  assert.ok(only(rect(400, 0, 200, 400), rect(0, 0, 200, 400), rect(311, 190, 60, 20), rect(229, 190, 60, 20)).top > 200);
  assert.ok(only(rect(311, 190, 60, 20), rect(229, 190, 60, 20), below).top < 190);
  assert.equal(only(right, left), undefined);
});

test('a long name is cut to the room it was given, and a short one is left alone', () => {
  const measure = (text: string) => text.length * 8.4;
  const long = cutText('The long and winding sky where every question about duty, love and certainty is kept', 260, measure);
  assert.ok(measure(long) <= 260 && long.endsWith('…') && long.length > 20, long);
  assert.equal(cutText('Ethics', 260, measure), 'Ethics');
});
