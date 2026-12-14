import { localDateKey } from './calendar';
import { isPracticeConcluded, practiceCalendarDate, practiceCheckInDays, practiceScheduleState } from './practice-state';
import type { Practice, PracticeLog, PracticeRun } from './types';

export function practiceRunBounds(practice: Partial<Practice>) {
  const startDate = practiceCalendarDate(practice.startDate);
  const endDate = [practiceCalendarDate(practice.endDate), practiceCalendarDate(practice.runClosedOn)].filter(Boolean).sort()[0] || '';
  return { startDate, endDate };
}

export function inPracticeRun(day: string, run: { startDate: string; endDate: string }) {
  return Boolean(day && (!run.startDate || day >= run.startDate) && (!run.endDate || day <= run.endDate));
}

export function groupPracticeRunLogs(practice: Practice, logs: readonly PracticeLog[]) {
  const current = { ...practiceRunBounds(practice), logs: [] as PracticeLog[] };
  const past = [...(practice.pastRuns || [])].reverse().map(run => ({ ...run, logs: [] as PracticeLog[] }));
  const outside: PracticeLog[] = [];
  const windows = [...past, current];
  for (const log of logs) {
    const day = practiceCalendarDate(log.date);
    const run = windows.find(group => inPracticeRun(day, group));
    (run?.logs || outside).push(log);
  }
  return { current, past, outside };
}

export function practiceRunPeriodLabel(run: { startDate: string; endDate: string; endDateInferred?: boolean }) {
  const label = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const start = run.startDate ? label(run.startDate) : 'Start not recorded';
  const end = run.endDate ? `${run.endDateInferred ? 'History through ' : ''}${label(run.endDate)}` : 'No end date recorded';
  return `${start} · ${end}`;
}

export function practiceRunDates(practice: Partial<Practice>) {
  const bounds = practiceRunBounds(practice);
  const days = [...practiceCheckInDays(practice)].filter(([day]) => inPracticeRun(day, bounds));
  return { kept: days.filter(([, entry]) => entry.kept).map(([day]) => day).sort(), missed: days.filter(([, entry]) => !entry.kept).map(([day]) => day).sort() };
}

export function canStartAnotherPracticeRun(practice: Partial<Practice>, now = new Date()) {
  return isPracticeConcluded(practice) || practiceScheduleState(practice, now) === 'review';
}

export function practiceRunHasStarted(practice: Practice, day: string) {
  const { startDate } = practiceRunBounds(practice);
  const { kept, missed } = practiceRunDates(practice);
  return isPracticeConcluded(practice) || Boolean(['active', 'paused'].includes(practice.status) && startDate && startDate <= day) || kept.length + missed.length > 0;
}

export function practiceRunSetupLocked(practice: Practice) {
  const { kept, missed } = practiceRunDates(practice);
  return Boolean(practice.runClosedOn) || isPracticeConcluded(practice) || kept.length + missed.length > 0;
}

export function practiceRunEditProblem(previous: Practice | undefined, next: Partial<Practice>, day: string) {
  const start = practiceCalendarDate(next.startDate);
  const end = practiceCalendarDate(next.endDate);
  if (start && end && end < start) return 'The end date must be on or after the start date.';
  if (!previous) return '';
  if (start && previous.pastRuns?.some(run => start <= run.endDate)) return 'This schedule must start after the earlier runs.';
  if (practiceRunSetupLocked(previous) && (['type', 'action', 'hypothesis', 'observationMethod', 'expectedOutcome', 'durationMode', 'durationDays'] as const)
    .some(field => previous[field] != null && previous[field] !== '' && previous[field] !== next[field])) {
    return 'The setup for a recorded run is fixed. Schedule another run to try a different setup.';
  }
  const old = practiceRunBounds(previous);
  const started = practiceRunHasStarted(previous, day);
  if (!started) return '';
  const closed = isPracticeConcluded(previous) || Boolean(previous.runClosedOn);
  if (closed && next.status !== previous.status && !isPracticeConcluded(next)) return 'Start a new run to continue without replacing the earlier result.';
  if (closed && end !== practiceCalendarDate(previous.endDate)) return 'The dates on a closed run cannot be changed.';
  if (start !== old.startDate) return 'The start date of this run is already set. Start a new run for a different schedule.';
  if (end && [...practiceCheckInDays(previous).keys()].some(date => inPracticeRun(date, old) && date > end)) {
    return 'The end date cannot exclude a check-in already recorded for this run.';
  }
  return '';
}

export function beginNextPracticeRun(practice: Practice, start: string, end: string, now = new Date()): Practice {
  if (!canStartAnotherPracticeRun(practice, now)) throw new Error('End the current run before starting another.');
  const today = localDateKey(now);
  if (!start || practiceCalendarDate(start) !== start || (end && (practiceCalendarDate(end) !== end || end < start))) {
    throw new Error('Choose a start date and an optional end date on or after it.');
  }
  const bounds = practiceRunBounds(practice);
  const recordedDates = [...practiceCheckInDays(practice).keys()].sort();
  const legacyClose = isPracticeConcluded(practice) ? practiceCalendarDate(practice.dateUpdated) : '';
  const close = bounds.endDate || legacyClose;
  const endDate = close && close <= today && (!bounds.startDate || close >= bounds.startDate) ? close : today;
  const latestDay = [bounds.startDate, endDate, recordedDates.at(-1), ...(practice.pastRuns || []).map(run => run.endDate)]
    .filter(Boolean).sort().at(-1);
  if (latestDay && start <= latestDay) throw new Error('Start the next run after the previous run and its recorded check-ins.');
  const run: PracticeRun = {
    startDate: bounds.startDate,
    endDate,
    endDateInferred: endDate !== bounds.endDate,
    status: practice.status,
    action: practice.action || '',
    hypothesis: practice.hypothesis || '',
    observationMethod: practice.observationMethod || '',
    expectedOutcome: practice.expectedOutcome || '',
    outcome: practice.conclusion?.whatHappened || practice.observedOutcome || '',
    interpretation: practice.interpretation || '',
    effectOnPosition: practice.effectOnPosition || '',
    alternativeExplanation: practice.alternativeExplanation || '',
    conclusion: practice.conclusion || {},
    aiOutcomeReview: practice.aiOutcomeReview || '',
    outcomeProvenance: practice.outcomeProvenance || null,
  };
  return {
    ...practice,
    startDate: start, endDate: end, status: 'active', runClosedOn: '',
    pastRuns: [...(practice.pastRuns || []), run],
    observedOutcome: '', interpretation: '', effectOnPosition: '', alternativeExplanation: '',
    conclusion: {}, aiOutcomeReview: '', outcomeProvenance: null,
    dateUpdated: now.toISOString(),
  };
}
