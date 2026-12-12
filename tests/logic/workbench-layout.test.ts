import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultWorkbenchLayout, isDefaultWorkbenchLayout, moveWorkbenchPanel, readWorkbenchLayouts,
  reconcileWorkbenchLayout, setWorkbenchWidth, shuffleWorkbenchLayout, workbenchWidth,
} from '../../src/lib/workbench-layout';

const PRIMARY = ['define', 'boundary', 'relations'];
const SECONDARY = ['tools', 'stands'];

test('the arrangement a page ships with interleaves its two columns', () => {
  const layout = defaultWorkbenchLayout(PRIMARY, SECONDARY);
  assert.deepEqual(layout.order, ['define', 'tools', 'boundary', 'stands', 'relations']);
  assert.deepEqual(layout.width, {});
  assert.equal(workbenchWidth(layout, 'define'), 'normal');
  assert.equal(isDefaultWorkbenchLayout(layout, PRIMARY, SECONDARY), true);
});

test('a panel moves up and down, and never off the ends', () => {
  const layout = defaultWorkbenchLayout(PRIMARY, SECONDARY);
  assert.deepEqual(moveWorkbenchPanel(layout, 'boundary', -1).order, ['define', 'boundary', 'tools', 'stands', 'relations']);
  assert.deepEqual(moveWorkbenchPanel(layout, 'define', -1).order, layout.order);
  assert.deepEqual(moveWorkbenchPanel(layout, 'relations', 1).order, layout.order);
  assert.deepEqual(moveWorkbenchPanel(layout, 'define', 99).order, ['tools', 'boundary', 'stands', 'relations', 'define']);
  assert.deepEqual(moveWorkbenchPanel(layout, 'missing', 1), layout);
});

test('a width is one of three, and normal is simply the absence of a choice', () => {
  const layout = defaultWorkbenchLayout(PRIMARY, SECONDARY);
  const wide = setWorkbenchWidth(layout, 'boundary', 'wide');
  assert.equal(workbenchWidth(wide, 'boundary'), 'wide');
  assert.equal(isDefaultWorkbenchLayout(wide, PRIMARY, SECONDARY), false);
  const back = setWorkbenchWidth(wide, 'boundary', 'normal');
  assert.deepEqual(back.width, {});
  assert.equal(isDefaultWorkbenchLayout(back, PRIMARY, SECONDARY), true);
  // The original is never changed under the caller.
  assert.deepEqual(layout.width, {});
});

test('a saved arrangement survives a workbench gaining and losing a stop', () => {
  const saved = { order: ['stands', 'gone', 'define'], width: { stands: 'narrow' as const, gone: 'wide' as const } };
  const layout = reconcileWorkbenchLayout(saved, ['define', 'stands', 'arrived']);
  assert.deepEqual(layout.order, ['stands', 'define', 'arrived']);
  assert.deepEqual(layout.width, { stands: 'narrow' });
});

test('a rearrangement is still a board: never all wide, never all narrow', () => {
  const layout = defaultWorkbenchLayout(PRIMARY, SECONDARY);
  // A random that always picks the folding branch and the last candidate.
  const eager = () => 0.0;
  for (const random of [eager, () => 0.99, () => 0.5]) {
    const next = shuffleWorkbenchLayout(layout, random);
    assert.deepEqual([...next.order].sort(), [...layout.order].sort());
    assert.ok(Object.values(next.width).filter((width) => width === 'wide').length <= 1);
    assert.ok(Object.values(next.width).filter((width) => width === 'narrow').length <= 1);
  }
  // A panel that must not be folded or widened is left at its normal width.
  const held = shuffleWorkbenchLayout(layout, eager, { fixed: PRIMARY.concat(SECONDARY) });
  assert.deepEqual(held.width, {});
});

test('stored arrangements survive anything that is not one', () => {
  assert.deepEqual(readWorkbenchLayouts(null), {});
  assert.deepEqual(readWorkbenchLayouts('nonsense'), {});
  assert.deepEqual(readWorkbenchLayouts('[]'), {});
  assert.deepEqual(readWorkbenchLayouts('{"concept":{"order":"no"}}'), {});
  assert.deepEqual(
    readWorkbenchLayouts('{"concept":{"order":["a","b"],"width":{"a":"wide","b":"huge"}}}'),
    { concept: { order: ['a', 'b'], width: { a: 'wide' } } },
  );
});
