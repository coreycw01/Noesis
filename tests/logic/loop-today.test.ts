import assert from 'node:assert/strict';
import test from 'node:test';
import { loopArcPath, loopDeed, loopLatest, loopNamePath, loopToday, LOOP_TODAY_STAGES } from '../../src/lib/loop-today';
import type { ThinkingEvent } from '../../src/lib/types';

const DAY = '2026-12-24';
const event = (entityType: string, eventType: string, more: Partial<ThinkingEvent> = {}) =>
  ({ entityType, eventType, entityId: `${entityType}-1`, origin: 'user', createdAt: `${DAY}T10:00:00`, ...more }) as ThinkingEvent;
const lit = (...events: ThinkingEvent[]) => loopToday(events, DAY).filter(({ deeds }) => deeds.length).map(({ stage }) => stage);

test('the reading is always all six stages in loop order', () => {
  assert.deepEqual(loopToday([], DAY).map(({ stage }) => stage), [...LOOP_TODAY_STAGES]);
  assert.deepEqual(lit(), []);
  assert.equal(loopLatest(loopToday([], DAY)), undefined);
});

test('each stage lights from work done in it', () => {
  assert.deepEqual(lit(
    event('annotation', 'annotation_created'), event('concept', 'concept_defined'), event('inquiry', 'question_created'),
    event('position', 'evidence_added'), event('practice', 'practice_logged'), event('work', 'work_revised'),
  ), [...LOOP_TODAY_STAGES]);
});

test('nothing lights that the person did not do, or did not do today', () => {
  assert.deepEqual(lit(
    event('concept', 'created', { origin: 'ai' }), event('position', 'confidence_changed', { origin: 'system' }),
    event('concept', 'deleted'), event('work', 'restored'), event('link', 'link_created'), event('source', 'edited'),
    event('position', 'suggestion_accepted'), event('inquiry', 'question_created', { createdAt: '2026-12-23T10:00:00' }),
    event('concept', 'concept_defined', { createdAt: undefined }),
  ), []);
});

test('a blank new document and housekeeping light nothing', () => {
  assert.equal(loopDeed(event('work', 'created', { after: { contentLength: 0 } })), null);
  assert.equal(loopDeed(event('work', 'created', { after: { contentLength: 40 } }))?.stage, 'Survey');
  assert.equal(loopDeed(event('concept', 'edited', { changedFields: ['dateUpdated', 'x', 'y'] })), null);
  assert.equal(loopDeed(event('concept', 'edited', { changedFields: ['dateUpdated', 'examples'] }))?.did, 'Worked on');
});

test('a record worked on twice is one line, the newest first', () => {
  const [, outline] = loopToday([
    event('concept', 'concept_defined', { createdAt: `${DAY}T08:00:00` }),
    event('concept', 'concept_redefined', { createdAt: `${DAY}T12:00:00` }),
    event('concept', 'created', { entityId: 'other', createdAt: `${DAY}T09:00:00` }),
  ], DAY);
  assert.deepEqual(outline.deeds.map(({ did, entityId }) => `${did} ${entityId}`), ['Redefined concept-1', 'Named other']);
  assert.equal(loopLatest(loopToday([event('position', 'position_created', { createdAt: `${DAY}T13:00:00` }), event('concept', 'created')], DAY))?.stage, 'Stand');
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
