import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMONWEALTH, COMMONWEALTH_PRESETS, commonwealthCurve, commonwealthReturns, runCommonwealth } from '../../src/lib/worlds';

test('full cooperation multiplies what everyone holds', () => {
  const run = runCommonwealth({ yours: 10, others: 10, multiplier: 2 });
  assert.equal(run.fund, 40);
  assert.equal(run.you, 20);
  assert.equal(run.society, 80);
});

test('nobody contributing leaves every citizen with the endowment', () => {
  const run = runCommonwealth({ yours: 0, others: 0, multiplier: 2 });
  assert.equal(run.fund, 0);
  assert.equal(run.you, COMMONWEALTH.endowment);
  assert.equal(run.society, COMMONWEALTH.endowment * COMMONWEALTH.citizens);
});

test('holding the others fixed, keeping a resource beats contributing it below a multiplier of four', () => {
  const contributed = runCommonwealth({ yours: 10, others: 10, multiplier: 2 });
  const kept = runCommonwealth({ yours: 0, others: 10, multiplier: 2 });
  assert.ok(kept.you > contributed.you);
  assert.ok(contributed.society > kept.society);
  assert.equal(contributed.keepingPays, true);
});

test('a multiplier equal to the number of citizens removes the private advantage', () => {
  assert.equal(runCommonwealth({ yours: 5, others: 5, multiplier: COMMONWEALTH.citizens }).keepingPays, false);
});

test('every preset stays inside the endowment', () => {
  for (const preset of COMMONWEALTH_PRESETS) {
    assert.ok(preset.yours >= 0 && preset.yours <= COMMONWEALTH.endowment);
    assert.ok(preset.others >= 0 && preset.others <= COMMONWEALTH.endowment);
  }
});

test('the curve runs the same model across every contribution you could make', () => {
  const curve = commonwealthCurve({ others: 5, multiplier: 2 });
  assert.equal(curve.length, COMMONWEALTH.endowment + 1);
  assert.deepEqual(curve.map(({ yours }) => yours), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const point of curve) {
    const run = runCommonwealth({ yours: point.yours, others: 5, multiplier: 2 });
    assert.equal(point.you, run.you);
    assert.equal(point.society, run.society);
  }
  /* Below a multiplier of four, your own line falls while the commonwealth's
     rises: that opposition is the whole world, so guard it. */
  assert.ok(curve[10].you < curve[0].you);
  assert.ok(curve[10].society > curve[0].society);
  const even = commonwealthCurve({ others: 5, multiplier: 4 });
  assert.equal(even[10].you, even[0].you);
});

test('a contributed resource is worth one thing to you and another to everyone', () => {
  assert.deepEqual(commonwealthReturns(2), { toYou: 0.5, toAll: 2 });
  assert.deepEqual(commonwealthReturns(4), { toYou: 1, toAll: 4 });
});
