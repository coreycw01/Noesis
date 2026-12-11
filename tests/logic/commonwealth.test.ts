import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMONWEALTH, COMMONWEALTH_PRESETS, runCommonwealth } from '../../src/lib/worlds';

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
