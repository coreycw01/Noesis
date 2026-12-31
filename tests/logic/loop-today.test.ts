import assert from 'node:assert/strict';
import test from 'node:test';
import { loopArcPath, loopNamePath, loopClosed, loopDayOf, loopToday, loopTouchedToday, LOOP_TODAY_STAGES } from '../../src/lib/loop-today';

const DAY = '2026-12-24';

test('a record is dated by its last change, not its creation', () => {
  assert.equal(loopDayOf({ dateCreated: '2026-01-02T10:00:00Z', dateUpdated: '2026-12-24T09:00:00Z' }), DAY);
  assert.equal(loopDayOf({ dateCreated: '2026-12-24T09:00:00Z' }), DAY);
  assert.equal(loopDayOf({}), '');
});

test('each kind spells its date its own way and all of them are read', () => {
  // A source says dateAdded, a concept dateCreated, a product record createdAt.
  assert.equal(loopDayOf({ dateAdded: '2026-12-24T09:00:00Z' }), DAY);
  assert.equal(loopDayOf({ createdAt: '2026-12-24T09:00:00Z' }), DAY);
  assert.equal(loopDayOf({ dateAdded: '2026-01-01T00:00:00Z', dateUpdated: '2026-12-24T09:00:00Z' }), DAY);
});

test('an undated record never counts as touched', () => {
  assert.equal(loopTouchedToday([{}, {}], DAY), false);
});

test('the reading is always all six stages in loop order', () => {
  const readings = loopToday({
    Notice: [], Outline: [], Examine: [], Stand: [], Implement: [], Survey: [],
  }, DAY);
  assert.deepEqual(readings.map((reading) => reading.stage), [...LOOP_TODAY_STAGES]);
  assert.equal(loopClosed(readings), 0);
});

test('only the stages touched today close', () => {
  const readings = loopToday({
    Notice: [{ dateUpdated: '2026-12-24T08:00:00Z' }],
    Outline: [{ dateUpdated: '2026-12-23T08:00:00Z' }],
    Examine: [], Stand: [{ dateCreated: '2026-12-24T23:59:00Z' }],
    Implement: [], Survey: [],
  }, DAY);
  assert.deepEqual(readings.filter((r) => r.touched).map((r) => r.stage), ['Notice', 'Stand']);
  assert.equal(loopClosed(readings), 2);
  assert.equal(readings[1].total, 1);
});

test('the six arcs start at the top and do not overlap', () => {
  const first = loopArcPath(0, 100, 0, 0);
  assert.match(first, /^M[-\d.]+ [-\d.]+A100 100 0 0 1 /);
  // The first arc begins just clockwise of straight up (0, -100).
  const [x, y] = first.slice(1).split('A')[0].split(' ').map(Number);
  assert.ok(Math.abs(x) < 10 && y < -99, `starts near the top, got ${x} ${y}`);
  // Six distinct arcs.
  const paths = new Set(Array.from({ length: 6 }, (_, i) => loopArcPath(i, 100, 0, 0)));
  assert.equal(paths.size, 6);
});

test('names run along their arcs, and the two at the bottom are not upside down', () => {
  const sweeps = [0, 1, 2, 3, 4, 5].map((index) => loopNamePath(index, 80, 100, 100).match(/ 0 0 ([01]) /)?.[1]);
  assert.deepEqual(sweeps, ['1', '1', '0', '0', '1', '1']);
});
