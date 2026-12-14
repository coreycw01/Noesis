import assert from 'node:assert/strict';
import test from 'node:test';
import { experimentReadings, practiceRhythm } from '../../src/lib/instrument-readings';
import { canBackfillPracticeCheckIn } from '../../src/lib/practice-observations';
import { beginNextPracticeRun, groupPracticeRunLogs, practiceRunDates, practiceRunEditProblem, practiceRunHasStarted } from '../../src/lib/practice-runs';
import { completedPracticeResult, practiceScheduleState } from '../../src/lib/practice-state';
import type { Practice } from '../../src/lib/types';

const closed = {
  id: 'repeat', status: 'concluded', type: 'experiment', startDate: '2026-08-01', endDate: '2026-08-31', runClosedOn: '2026-08-12',
  dateUpdated: '2026-08-12T17:00:00Z', action: 'Read before opening my phone', hypothesis: 'I will finish more pages',
  observedOutcome: 'I finished more pages on quiet mornings only.', alternativeExplanation: 'Quiet may explain the difference.',
  logDates: ['2026-08-10', '2026-08-11'], logs: [{ id: 'old', date: '2026-08-11', actionCompleted: true, outcome: 'One extra page' }],
} as Practice;
const now = new Date('2026-11-30T12:00:00');

test('saved check-ins belong to one date range, and gaps stay outside recorded runs', () => {
  const next = beginNextPracticeRun(closed, '2026-10-01', '', now);
  const logs = [
    { ...closed.logs![0], id: 'current', date: '2026-10-01' },
    { ...closed.logs![0], id: 'gap', date: '2026-08-13' },
    closed.logs![0],
  ];
  const { current, past, outside } = groupPracticeRunLogs(next, logs);
  assert.deepEqual(current.logs.map(log => log.id), ['current']);
  assert.deepEqual(past[0].logs.map(log => log.id), ['old']);
  assert.deepEqual(outside.map(log => log.id), ['gap']);
});

test('a later run reuses the record without carrying forward the old result or check-ins', () => {
  const next = beginNextPracticeRun(closed, '2026-12-01', '', now);
  assert.equal(next.id, closed.id);
  assert.equal(next.endDate, '');
  assert.equal(next.status, 'active');
  assert.equal(practiceScheduleState(next, now), 'scheduled');
  assert.equal(practiceRunHasStarted(next, '2026-11-30'), false);
  assert.deepEqual(next.logDates, closed.logDates);
  assert.equal(next.pastRuns?.[0].endDate, '2026-08-12');
  assert.equal(next.pastRuns?.[0].outcome, closed.observedOutcome);
  assert.equal(next.pastRuns?.[0].hypothesis, closed.hypothesis);
  assert.equal(next.observedOutcome, '');
  assert.deepEqual(practiceRunDates(next), { kept: [], missed: [] });
  assert.equal(practiceRhythm(next, '2026-12-02').keptSteps, 0);
  assert.deepEqual(experimentReadings(next), []);
  assert.equal(completedPracticeResult(next)?.recordedOn, '2026-08-12');
  assert.equal(completedPracticeResult(next, false), null);
});

test('a closed run can be followed retrospectively, but runs cannot overlap', () => {
  assert.equal(beginNextPracticeRun(closed, '2026-09-12', '2026-10-01', now).startDate, '2026-09-12');
  assert.throws(() => beginNextPracticeRun(closed, '2026-08-12', '', now), /after the previous/);
  assert.throws(() => beginNextPracticeRun({ ...closed, status: 'active', endDate: '', runClosedOn: '' }, '2026-12-01', '', now), /End the current run/);
  assert.equal(canBackfillPracticeCheckIn(closed, '2026-08-15', '2026-11-30'), false);
});

test('editing an existing schedule cannot erase check-ins or reopen a closed run', () => {
  const active: Practice = { ...closed, status: 'active', runClosedOn: '' };
  assert.match(practiceRunEditProblem(active, { ...active, startDate: '2026-11-01', endDate: '' }, '2026-11-30'), /start date/);
  assert.match(practiceRunEditProblem(active, { ...active, endDate: '2026-08-09' }, '2026-11-30'), /exclude a check-in/);
  assert.match(practiceRunEditProblem(closed, { ...closed, status: 'active' }, '2026-11-30'), /new run/);
  const next = beginNextPracticeRun(closed, '2026-12-01', '', now);
  assert.match(practiceRunEditProblem(next, { ...next, startDate: '2026-08-12' }, '2026-11-30'), /after the earlier runs/);
});

test('ending an experiment without reviewing it does not produce a concluded result', () => {
  const ended: Practice = { ...closed, status: 'paused' };
  assert.equal(practiceScheduleState(ended, now), 'review');
  const next = beginNextPracticeRun(ended, '2026-12-01', '', now);
  assert.equal(next.pastRuns?.[0].status, 'paused');
  assert.equal(next.pastRuns?.[0].outcome, ended.observedOutcome);
  assert.equal(completedPracticeResult(next), null);
});
