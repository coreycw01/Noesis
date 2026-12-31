import assert from 'node:assert/strict';
import test from 'node:test';
import { carSpeed, SECTION, sectionAt, trackPoint, TRACK_LENGTH } from '../../src/lib/loop-track';
import { loopDeed, loopLatest, loopToday, LOOP_TODAY_STAGES } from '../../src/lib/loop-today';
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

test('the track is six equal lengths that meet, and comes back to where it began', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((index) => sectionAt((index + .5) * SECTION)), [0, 1, 2, 3, 4, 5]);
  const start = trackPoint(0), end = trackPoint(TRACK_LENGTH - .01);
  assert.ok(Math.hypot(start.x - end.x, start.y - end.y) < .1);
  assert.equal(sectionAt(-1), 5, 'just behind the line is the last stage');
  const out = trackPoint(SECTION / 2, 20), middle = trackPoint(SECTION / 2);
  assert.ok(Math.abs(Math.hypot(out.x - middle.x, out.y - middle.y) - 20) < .01);
  assert.ok(out.y < middle.y, 'aside is outwards: above the track along the top');
});

test('the car goes faster on lit track, and slows to a stop when let go', () => {
  const after = (lit: boolean, held: boolean, cruise: number, from = 0) => Array.from({ length: 300 }).reduce<number>((speed) => carSpeed(speed, 1 / 60, { lit, held, cruise }), from);
  assert.ok(after(true, true, 0) > 2 * after(false, true, 0));
  assert.ok(after(true, false, 0, 300) < .5);
  assert.ok(Math.abs(after(true, false, 34) - 34) < 1);
});
