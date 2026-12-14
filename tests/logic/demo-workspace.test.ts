import assert from 'node:assert/strict';
import test from 'node:test';
import { localDateKey, previousCalendarDay, recordDateKey } from '../../src/lib/calendar';
import { buildDemoWorkspace } from '../../src/lib/demo-workspace';
import { inquiryFrameGaps, isInquiryActive } from '../../src/lib/inquiry-state';
import { practiceLogDates, practiceNeedsLog, practiceScheduleState } from '../../src/lib/practice-state';

test('demo history follows the local calendar across year, leap day and daylight-saving boundaries', () => {
  for (const now of [new Date(2027, 0, 1, 0, 1), new Date(2028, 2, 1, 0, 1), new Date(2026, 2, 9, 0, 1), new Date(2026, 10, 2, 0, 1)]) {
    const demo = buildDemoWorkspace('review', now);
    const today = localDateKey(now);
    assert.equal(demo.profile.lastActiveDate, today);
    assert.equal(demo.profile.dailyActivityDates?.at(-2), previousCalendarDay(today));
    const times = [...demo.timeline.map((item) => item.date), ...demo.thinkingEvents.map((item) => item.createdAt)];
    assert.ok(times.every((value) => Date.parse(value) <= now.getTime()));
    assert.ok(times.some((value) => recordDateKey(value) === today));
    assert.ok(times.some((value) => recordDateKey(value) === previousCalendarDay(today)));
    assert.deepEqual(demo, buildDemoWorkspace('review', new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59)));
  }
});

test('demo practices include open check-ins, completed check-ins and future plans', () => {
  const now = new Date(2027, 0, 1, 0, 1);
  const { practices } = buildDemoWorkspace('review', now);
  const active = practices.filter((item) => item.status === 'active');
  assert.ok(active.every((item) => practiceScheduleState(item, now) === 'running'));
  assert.ok(active.some((item) => practiceNeedsLog(item, now)));
  assert.ok(active.some((item) => practiceLogDates(item).includes(localDateKey(now))));
  assert.ok(practices.some((item) => item.status === 'planned' && item.startDate && item.startDate > localDateKey(now)));
});

test('demo inquiry comparisons link observations to real candidates and leave room to explore', () => {
  const { questions } = buildDemoWorkspace('review');
  const active = questions.filter(isInquiryActive);
  assert.ok(active.filter((item) => inquiryFrameGaps(item).length === 0).length > active.length / 2);
  assert.ok(active.some((item) => !item.answer && (item.candidateAnswers?.length ?? 0) > 1 && item.evidenceRecords?.length));
  for (const item of questions) {
    for (const evidence of item.evidenceRecords ?? []) {
      assert.ok(item.candidateAnswers?.some((candidate) => candidate.id === evidence.candidateId), item.id);
    }
  }
});

test('all demo sources use the typeset cover fallback', () => {
  const { media } = buildDemoWorkspace('review');
  assert.ok(media.length);
  assert.ok(media.every((item) => !item.thumbnailUrl && item.title && item.creator));
});
