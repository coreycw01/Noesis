import assert from 'node:assert/strict';
import test from 'node:test';
import { trailDays } from '../../src/components/Practices/FlagTrail';

test('a long run shows the last fortnight, ending today', () => {
  const days = trailDays('2026-12-24', '2026-01-01');
  assert.equal(days.length, 14);
  assert.deepEqual([days[0], days[13]], ['2026-12-11', '2026-12-24']);
});

test('a bounded run shows its own days, with the ones to come', () => {
  assert.deepEqual(trailDays('2026-12-24', '2026-12-22', 7), ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
  assert.equal(trailDays('2026-12-24', '2026-12-10', 30).at(-1), '2026-12-24');
});

test('a run begun today, or with no start, still has a week', () => {
  assert.deepEqual(trailDays('2026-12-24', '2026-12-24').length, 7);
  assert.deepEqual([trailDays('2026-12-24')[0], trailDays('2026-12-24').at(-1)], ['2026-12-18', '2026-12-24']);
});
